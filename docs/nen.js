/* Nến của BTCUSDT.P và XAUUSDT.P cho app Trading: nến ngày, nến 1 giờ, nến 5 phút (nến tuần, tháng, 25 phút thì app.js gộp từ ba loại này).
   Nến ngày có các lớp, lớp sau bù cho lớp trước:
   1. tệp gốc trong data/ (nến đã đóng tới lúc đóng gói app, xem được cả khi mất mạng);
   2. nến đã lấy ở những lần mở trước, giữ trong bộ nhớ của trình duyệt;
   3. nến mới hỏi thẳng Binance Futures; app hỏi liên tục khi đang mở;
   4. không vào được Binance Futures thì dùng số tạm cho tới khi vào lại được: nến đã đóng lấy từ kho công khai
      data.binance.vision (số thật, chậm một đến hai ngày), các ngày kho chưa có và nến đang chạy tính từ giá giao ngay.
   Nến 1 giờ và 5 phút chỉ lấy khi mở khung nhỏ: lần đầu hỏi Binance cả đoạn (LOAI.giu nến), giữ trong bộ nhớ Cache của trình duyệt,
   lần sau chỉ hỏi phần còn thiếu. Không vào được Futures thì cả phần thiếu tính từ giá giao ngay.
   Một nến là [giờ mở (giây, UTC), mở, cao, thấp, đóng, khối lượng]. */
(() => {
'use strict';
const DAY = 86400;
const SRC = {
  btc: { pair: 'BTCUSDT', spot: 'BTCUSDT', file: 'data/btcusdt-1d.json' },
  xau: { pair: 'XAUUSDT', spot: 'XAUTUSDT', file: 'data/xauusdt-1d.json' }
};
const API = ['https://fapi.binance.com/fapi/v1/klines', 'https://www.binance.com/fapi/v1/klines'];   // hai cửa vào cùng một nguồn nến Futures
const SPOT = 'https://data-api.binance.vision/api/v3/klines';
const KHO = 'https://data.binance.vision/data/futures/um';
const keyOf = sym => 'trading-app:nen:v1:' + sym;
// ba loại nến hỏi thẳng Binance. sec: số giây một nến; lai: bấm nút tải lại thì lấy lại chừng này nến; giu: nến nhỏ giữ chừng này nến gần nhất
const LOAI = { '1d': { sec: DAY, lai: 90 }, '1h': { sec: 3600, lai: 480, giu: 2990 }, '5m': { sec: 300, lai: 480, giu: 5990 } };
const idOf = (sym, loai) => loai === '1d' ? sym : sym + ':' + loai;
const nowS = () => Date.now() / 1000;
const barNow = sec => Math.floor(nowS() / sec) * sec;   // giờ mở của nến đang chạy
const today = () => barNow(DAY);
const wait = ms => new Promise(r => setTimeout(r, ms));
// mã (nến ngày) hoặc mã:loại (nến nhỏ) → { rows, closed, at, src, live, tu, k }: closed = giờ mở của nến đã đóng gần nhất có số thật (nến
// sau đó đang chạy, hoặc là số tạm); at = lúc lấy được giá đang chạy; src = 'binance' | 'tam' | ''; live = lần lấy vừa rồi có giá đang chạy;
// tu = ngày đầu tiên khác tệp gốc, từ ngày này trở đi thì giữ trong máy; k = tỉ lệ giá hợp đồng chia giá giao ngay của số tạm (nến nhỏ)
const CUR = {};

const okRow = (r, sec) => Array.isArray(r) && r.length >= 6 && r.slice(0, 6).every(x => typeof x === 'number' && isFinite(x))
  && r[0] % sec === 0 && r[3] > 0 && r[2] >= r[3] && r[1] >= r[3] && r[1] <= r[2] && r[4] >= r[3] && r[4] <= r[2] && r[5] >= 0;
// nến lấy về phải bắt đầu đúng chỗ cần, liền nhau, số hợp lệ. Nến nhỏ thì cho phép hở dưới nửa ngày, vì sàn có lúc nghỉ bảo trì
function check(rows, from, sec = DAY) {
  const ho = sec === DAY ? DAY : DAY / 2;
  if (!rows.length || !rows.every(r => okRow(r, sec))) throw new Error('số liệu nhận về không hợp lệ');
  if (sec === DAY ? rows[0][0] !== from : rows[0][0] < from || rows[0][0] - from > ho) throw new Error('số liệu nhận về thiếu nến');
  for (let i = 1; i < rows.length; i++) { const d = rows[i][0] - rows[i - 1][0]; if (d < sec || d > ho) throw new Error('số liệu nhận về thiếu nến'); }
  return rows;
}
function merge(a, b) {            // b ghi đè a từ ngày đầu tiên của b
  if (!b.length) return a;
  const t = b[0][0];
  let n = a.length;
  while (n && a[n - 1][0] >= t) n--;
  return a.slice(0, n).concat(b);
}
async function get(url, ms) {
  const c = new AbortController(), timer = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(url, { signal: c.signal, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' });
    return { status: r.status, ok: r.ok, body: r.ok ? await r.arrayBuffer() : null };
  } finally { clearTimeout(timer); }
}

/* ---------- lấy thẳng từ Binance Futures ---------- */
async function trang(url, pair, loai, from, limit, end) {
  const r = await get(`${url}?symbol=${pair}&interval=${loai}&startTime=${from * 1000}${end ? '&endTime=' + (end * 1000 - 1) : ''}&limit=${limit}`, limit > 500 ? 15e3 : 8000);
  if (!r.ok) throw new Error('Binance trả mã ' + r.status);
  const js = JSON.parse(new TextDecoder().decode(r.body));
  if (!Array.isArray(js)) throw new Error('Binance trả lời lạ');
  return js.map(k => [k[0] / 1000, +k[1], +k[2], +k[3], +k[4], +k[5]]);
}
const soNen = (from, loai) => Math.round((barNow(LOAI[loai].sec) - from) / LOAI[loai].sec) + 3;   // số nến từ from tới nay, dư vài nến
async function ask(url, pair, from, loai = '1d') {   // mỗi lần hỏi được tối đa 1.500 nến (giao ngay 1.000), dài hơn thì hỏi nhiều trang cùng lúc
  const { sec } = LOAI[loai], most = url === SPOT ? 1000 : 1500, n = soNen(from, loai), run = [];
  for (let i = 0; i < n; i += most) run.push(trang(url, pair, loai, from + i * sec, Math.min(most, Math.max(99, n - i)), i + most < n ? from + (i + most) * sec : 0));
  return check((await Promise.all(run)).flat(), from, sec);
}
let door = 0, doorAt = 0;         // cửa vừa trả lời: trong 5 phút tới hỏi cửa đó trước, sau đó lại bắt đầu từ cửa chính
async function fromApi(pair, from, loai) {   // cửa đầu hỏng, hoặc quá 2,5 giây (hỏi cả đoạn dài thì 6 giây) chưa trả lời, thì hỏi thêm cửa kia; ai trả lời trước thì lấy
  const d0 = Date.now() - doorAt < 300e3 ? door : 0, run = [], most = soNen(from, loai) > 1500 ? 6000 : 2500;
  let got = null;
  for (let i = 0; i < API.length && !got; i++) {
    const n = (d0 + i) % API.length;
    run.push(ask(API[n], pair, from, loai).then(rows => ({ n, rows })));
    got = await Promise.race([Promise.any(run).catch(() => null), wait(most)]);
  }
  if (!got) got = await Promise.any(run).catch(e => { throw e.errors[0]; });
  if (got.n !== door) { door = got.n; doorAt = Date.now(); }
  return got.rows;
}

/* ---------- dự phòng 1: tệp zip trong kho data.binance.vision ---------- */
async function unzip(buf) {       // tệp zip của kho chỉ có một tệp CSV bên trong
  const v = new DataView(buf);
  let e = buf.byteLength - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('tệp nén hỏng');
  const c = v.getUint32(e + 16, true), how = v.getUint16(c + 10, true), size = v.getUint32(c + 20, true), h = v.getUint32(c + 42, true);
  const at = h + 30 + v.getUint16(h + 26, true) + v.getUint16(h + 28, true), raw = new Uint8Array(buf, at, size);
  if (how === 0) return new TextDecoder().decode(raw);
  return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
}
async function khoFile(path) {    // null: kho chưa có tệp này
  const r = await get(KHO + path, 15000);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error('kho dữ liệu trả mã ' + r.status);
  const out = [];
  for (const line of (await unzip(r.body)).split('\n')) {
    const f = line.split(',');
    if (!/^\d+$/.test(f[0])) continue;      // dòng tiêu đề, dòng trống
    let t = +f[0];
    while (t > 1e11) t /= 1000;              // mili giây (hoặc micro giây) ra giây
    out.push([t, +f[1], +f[2], +f[3], +f[4], +f[5]]);
  }
  return out;
}
async function fromKho(pair, from) {
  const end = today(), jobs = [], iso = t => new Date(t * 1000).toISOString();
  const day = t => khoFile(`/daily/klines/${pair}/1d/${pair}-1d-${iso(t).slice(0, 10)}.zip`);
  const days = (a, b) => { const l = []; for (let t = a; t < b; t += DAY) l.push(day(t)); return Promise.all(l).then(x => x.filter(Boolean).flat()); };
  for (let t = from; t < end;) {
    const d = new Date(t * 1000), next = Math.min(end, Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1) / 1000), a = t;
    const whole = next < end && (next - a) / DAY > 5;     // tháng đã trọn: một tệp tháng thay cho nhiều tệp ngày
    jobs.push(whole ? khoFile(`/monthly/klines/${pair}/1d/${pair}-1d-${iso(a).slice(0, 7)}.zip`).then(x => x ? x.filter(r => r[0] >= a) : days(a, next)) : days(a, next));
    t = next;
  }
  const rows = (await Promise.all(jobs)).flat().sort((x, y) => x[0] - y[0]);
  let n = 0;
  while (n < rows.length && rows[n][0] === from + n * DAY) n++;   // chỉ nhận đoạn liền ngày
  return check(rows.slice(0, n), from);
}

/* ---------- dự phòng 2: giá giao ngay ---------- */
// Giá giao ngay lệch giá hợp đồng nhưng hai giá đi gần như song song, nên nhân với tỉ lệ ở nến thật gần nhất. Đo trên 116 ngày
// (1/9 đến 25/12/2026): giá đóng cửa tính ra lệch trung bình 0,01% với BTC, 0,1% với vàng (dùng XAUT, sát hơn PAXG).
// Khối lượng giao ngay không so được với khối lượng hợp đồng nên ghi 0.
async function fromSpot(pair, real) {   // real: nến thật gần nhất; trả về các nến sau nó
  const rows = await ask(SPOT, pair, real[0]), k = real[4] / rows[0][4], x = p => Math.round(p * k * 100) / 100;
  return rows.slice(1).map(r => [r[0], x(r[1]), x(r[2]), x(r[3]), x(r[4]), 0]);
}
const KHO_AT = {};                // mã → lần xem kho gần nhất: kho mỗi ngày chỉ thêm một tệp nên 20 phút xem lại một lần
async function fromTam(sym, s) {
  const { pair, spot } = SRC[sym];
  let real = s.rows.filter(r => r[0] === s.closed), more = null;
  if (s.closed < today() - DAY && !(Date.now() - KHO_AT[sym] < 20 * 60e3)) {
    KHO_AT[sym] = Date.now();
    try { real = await fromKho(pair, s.closed); } catch (e) { /* kho không trả lời thì vẫn còn giá giao ngay */ }
  }
  const last = real[real.length - 1];
  try { more = await fromSpot(spot, last); }
  catch (e) { if (real.length < 2) throw e; }                              // chỉ thêm được nến đã đóng từ kho thì cũng nhận
  return { rows: real.concat(more || s.rows.filter(r => r[0] > last[0])), closed: last[0], src: 'tam', live: !!more };
}

// nến nhỏ: kho không có ngay nên lấy cả từ giá giao ngay. Tỉ lệ tính ở nến thật gần nhất cùng loại; chưa có nến thật nào thì ở nến ngày đã
// đóng gần nhất. Đang dùng số tạm rồi thì giữ tỉ lệ cũ, chỉ hỏi tiếp từ nến tạm vừa đóng
async function tamNho(sym, s, loai, dau) {
  const { spot } = SRC[sym], tiep = s.src === 'tam' && s.k && s.rows.length > 1, from = tiep ? s.rows[s.rows.length - 2][0] : Math.max(s.closed, dau);
  const rows = await ask(SPOT, spot, from, loai), real = !tiep && rows[0][0] === s.closed ? s.rows.find(r => r[0] === s.closed) : null;
  let k = s.k;
  if (real) k = real[4] / rows[0][4];
  else if (!tiep) { const d = CUR[sym], q = d.rows.find(r => r[0] === d.closed); k = q[4] / (await ask(SPOT, spot, d.closed))[0][4]; }
  const x = p => Math.round(p * k * 100) / 100, out = rows.map(r => [r[0], x(r[1]), x(r[2]), x(r[3]), x(r[4]), 0]);
  if (real) out[0] = real;
  return { rows: out, closed: s.closed, src: 'tam', live: true, k, tiep };
}

/* ---------- dùng trong app ---------- */
function pack(id) {               // dạng mảng mà biểu đồ dùng
  const { rows, closed, at, src, live } = CUR[id], N = rows.length;
  const D = { N, start: 0, asOf: at, tam: src === 'tam', live, forming: rows[N - 1][0] > closed };
  ['t', 'o', 'h', 'l', 'c', 'v'].forEach((k, j) => { const a = D[k] = new Float64Array(N); for (let i = 0; i < N; i++) a[i] = rows[i][j]; });
  return D;
}
const HOP = 'nen-trading-v1';     // hộp trong bộ nhớ Cache để giữ nến nhỏ (không bỏ vào localStorage vì các app khác cùng địa chỉ cũng dùng chỗ đó)
const nhan = id => new URL('nen/' + id.replace(':', '-'), location.href).href;
const dauOf = loai => { const { sec, giu } = LOAI[loai]; return giu ? barNow(sec) - (giu - 1) * sec : 0; };   // nến nhỏ: chỉ lấy từ đây trở đi
async function loadNho(sym, loai) {   // nến nhỏ đã giữ trong máy; chưa có, hoặc cũ quá, thì hỏi Binance cả đoạn
  const id = idOf(sym, loai);
  try {
    const r = await (await caches.open(HOP)).match(nhan(id)), o = r && await r.json();
    if (o && o.closed > dauOf(loai) && !CUR[id]) {
      check(o.rows, o.rows[0][0], LOAI[loai].sec);
      CUR[id] = { rows: o.rows, closed: o.closed, at: o.at, src: '', live: false, tu: 0 };
    }
  } catch (e) { /* không đọc được phần đã giữ thì lấy lại */ }
  return CUR[id] ? pack(id) : update(sym, false, loai);
}
async function load(sym, loai = '1d') {   // nến ngày: tệp gốc + nến đã giữ trong máy, không cần mạng
  if (CUR[idOf(sym, loai)]) return pack(idOf(sym, loai));
  if (loai !== '1d') return loadNho(sym, loai);
  const res = await fetch(SRC[sym].file);
  if (!res.ok) throw new Error('máy chủ trả mã ' + res.status);
  const js = await res.json();
  if (!js || !Array.isArray(js.rows) || !js.rows.length) throw new Error('tệp dữ liệu rỗng');
  const s = { rows: js.rows, closed: js.last_closed, at: 0, src: '', live: false, tu: Infinity };
  try {
    const o = JSON.parse(localStorage.getItem(keyOf(sym)) || 'null');
    if (o && Array.isArray(o.rows) && o.rows.length && o.closed >= s.closed && o.rows[0][0] <= s.closed + DAY) {
      check(o.rows, o.rows[0][0]);
      s.rows = merge(s.rows, o.rows); s.closed = o.closed; s.at = o.at; s.tu = o.rows[0][0];
    }
  } catch (e) { /* phần giữ trong máy hỏng thì bỏ, lần lấy tới sẽ có lại */ }
  if (!CUR[sym]) CUR[sym] = s;
  return pack(sym);
}
const KEPT = {};                  // như CUR → { ms, closed } của lần ghi vào bộ nhớ trình duyệt gần nhất
function keep(id, now) {          // giá đổi liên tục: chỉ ghi khi có nến vừa đóng, mỗi phút một lần (nến nhỏ thì thôi), và lúc rời app (now)
  const c = CUR[id], k = KEPT[id], [sym, loai] = id.split(':');
  if (!c || !c.src || (k && (now ? c.at * 1000 <= k.ms : c.closed === k.closed && (loai || Date.now() - k.ms < 60e3)))) return;
  if (loai && c.src !== 'binance') return;                                 // nến nhỏ tạm tính thì không giữ
  KEPT[id] = { ms: Date.now(), closed: c.closed };
  if (loai) { keepNho(id, c, LOAI[loai].giu).catch(() => { /* máy hết chỗ hoặc cấm lưu: lần sau lấy lại từ Binance */ }); return; }
  try { localStorage.setItem(keyOf(sym), JSON.stringify({ closed: c.closed, at: c.at, src: c.src, rows: c.rows.filter(r => r[0] >= c.tu).slice(-1500) })); }
  catch (e) { /* máy hết chỗ hoặc cấm lưu: lần sau lấy lại từ Binance */ }
}
async function keepNho(id, c, giu) { await (await caches.open(HOP)).put(nhan(id), new Response(JSON.stringify({ closed: c.closed, at: c.at, rows: c.rows.slice(-giu) }))); }
const SEQ = {}, DONE = {};        // như CUR → số thứ tự lần hỏi, lần đã nhận gần nhất: câu trả lời cũ về trễ thì bỏ
let up = true, rest = 0;          // up: lần thử gần nhất có vào được Futures không; không vào được thì tới lúc rest (ms) mới thử lại, trong khi đó dùng số tạm
// Hỏi từ nến đã đóng gần nhất trở đi, vì nến lúc trước còn đang chạy thì nay số đã khác. full (bấm nút tải lại): lấy lại hẳn LOAI.lai nến gần nhất.
// Nến nhỏ chưa có gì, hoặc cái đang có đã quá cũ, thì lấy cả đoạn (moi).
async function update(sym, full, loai = '1d') {
  const id = idOf(sym, loai), { sec, lai } = LOAI[loai], dau = dauOf(loai), n = SEQ[id] = (SEQ[id] || 0) + 1;
  const s = CUR[id] || { rows: [], closed: 0, at: 0, src: '', live: false, tu: 0 }, moi = s.closed <= dau, from = Math.max(dau, full ? s.closed - lai * sec : s.closed);
  let got = null, err = null;
  if (full || Date.now() >= rest) {
    const run = fromApi(SRC[sym].pair, from, loai);
    run.then(() => { up = true; rest = 0; }, () => {});      // trả lời trễ cũng tính là vào được: lần hỏi kế tiếp lấy số thật
    const most = !up && !full ? 0 : full || soNen(from, loai) > 1500 ? 10e3 : 5000;   // chờ tối đa bấy lâu rồi dùng số tạm; lần trước không vào được thì thử ở phía sau, khỏi chờ
    try {
      const rows = await Promise.race([run, wait(most).then(() => { throw new Error('mạng chậm'); })]);
      got = { rows, closed: rows.length > 1 ? rows[rows.length - 2][0] : s.closed, src: 'binance', live: true };   // nến cuối Binance trả về là nến đang chạy
    } catch (e) { err = e; up = false; rest = Date.now() + 30e3; }
  }
  if (!got) try {
    if (!navigator.onLine) throw err = new Error('máy đang mất mạng');
    got = loai === '1d' ? await fromTam(sym, s) : await tamNho(sym, s, loai, dau);
  } catch (e) { up = true; rest = 0; throw err || e; }        // không vào được cả hai nơi là tại mạng: lần sau lại hỏi Futures trước
  if (n < (DONE[id] || 0)) return pack(id);
  DONE[id] = n;
  const c = CUR[id] || s, { rows, closed, src, live, k, tiep } = got;
  CUR[id] = { rows: moi && !tiep ? rows : merge(c.rows, rows), closed, src, live, k, at: live ? Math.floor(nowS()) : c.at, tu: Math.min(c.tu, rows[0][0]) };
  keep(id);
  return pack(id);
}
window.Nen = { load, update, keep: () => { for (const id in CUR) keep(id, true); } };
})();
