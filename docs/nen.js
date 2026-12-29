/* Nến ngày của BTCUSDT.P và XAUUSDT.P cho app Trading (nến tuần, tháng thì app.js gộp từ nến ngày). Có các lớp, lớp sau bù cho lớp trước:
   1. tệp gốc trong data/ (nến đã đóng tới lúc đóng gói app, xem được cả khi mất mạng);
   2. nến đã lấy ở những lần mở trước, giữ trong bộ nhớ của trình duyệt;
   3. nến mới hỏi thẳng Binance Futures; app hỏi liên tục khi đang mở;
   4. không vào được Binance Futures thì dùng số tạm cho tới khi vào lại được: nến đã đóng lấy từ kho công khai
      data.binance.vision (số thật, chậm một đến hai ngày), các ngày kho chưa có và nến đang chạy tính từ giá giao ngay.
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
const LAI = 90;                   // bấm nút tải lại thì lấy lại chừng này nến gần nhất
const nowS = () => Date.now() / 1000;
const today = () => Math.floor(nowS() / DAY) * DAY;   // giờ mở của nến đang chạy
const wait = ms => new Promise(r => setTimeout(r, ms));
// mã → { rows, closed, at, src, live, tu }: closed = giờ mở của nến đã đóng gần nhất có số thật (nến sau đó đang chạy, hoặc là số tạm);
// at = lúc lấy được giá đang chạy; src = 'binance' | 'tam' | ''; live = lần lấy vừa rồi có giá đang chạy;
// tu = ngày đầu tiên khác tệp gốc, từ ngày này trở đi thì giữ trong máy
const CUR = {};

const okRow = r => Array.isArray(r) && r.length >= 6 && r.slice(0, 6).every(x => typeof x === 'number' && isFinite(x))
  && r[0] % DAY === 0 && r[3] > 0 && r[2] >= r[3] && r[1] >= r[3] && r[1] <= r[2] && r[4] >= r[3] && r[4] <= r[2] && r[5] >= 0;
function check(rows, from) {      // nến lấy về phải bắt đầu đúng chỗ cần, liền ngày, số hợp lệ
  if (!rows.length || !rows.every(okRow)) throw new Error('số liệu nhận về không hợp lệ');
  rows.forEach((r, i) => { if (r[0] !== from + i * DAY) throw new Error('số liệu nhận về thiếu nến'); });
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
async function ask(url, pair, from) {   // nến ngày từ from tới nay; mỗi lần hỏi được tối đa 1.500 nến (giao ngay 1.000)
  const limit = Math.min(url === SPOT ? 1000 : 1500, Math.max(99, Math.round((today() - from) / DAY) + 3));
  const r = await get(`${url}?symbol=${pair}&interval=1d&startTime=${from * 1000}&limit=${limit}`, limit > 500 ? 15e3 : 8000);
  if (!r.ok) throw new Error('Binance trả mã ' + r.status);
  const js = JSON.parse(new TextDecoder().decode(r.body));
  if (!Array.isArray(js)) throw new Error('Binance trả lời lạ');
  return check(js.map(k => [k[0] / 1000, +k[1], +k[2], +k[3], +k[4], +k[5]]), from);
}
let door = 0, doorAt = 0;         // cửa vừa trả lời: trong 5 phút tới hỏi cửa đó trước, sau đó lại bắt đầu từ cửa chính
async function fromApi(pair, from) {   // cửa đầu hỏng, hoặc quá 2,5 giây chưa trả lời, thì hỏi thêm cửa kia; ai trả lời trước thì lấy
  const d0 = Date.now() - doorAt < 300e3 ? door : 0, run = [];
  let got = null;
  for (let i = 0; i < API.length && !got; i++) {
    const n = (d0 + i) % API.length;
    run.push(ask(API[n], pair, from).then(rows => ({ n, rows })));
    got = await Promise.race([Promise.any(run).catch(() => null), wait(2500)]);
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

/* ---------- dùng trong app ---------- */
function pack(sym) {              // dạng mảng mà biểu đồ dùng
  const { rows, closed, at, src, live } = CUR[sym], N = rows.length;
  const D = { N, start: 0, asOf: at, tam: src === 'tam', live, forming: rows[N - 1][0] > closed };
  ['t', 'o', 'h', 'l', 'c', 'v'].forEach((k, j) => { const a = D[k] = new Float64Array(N); for (let i = 0; i < N; i++) a[i] = rows[i][j]; });
  return D;
}
async function load(sym) {        // tệp gốc + nến đã giữ trong máy, không cần mạng
  if (CUR[sym]) return pack(sym);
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
const KEPT = {};                  // mã → { ms, closed } của lần ghi vào bộ nhớ trình duyệt gần nhất
function keep(sym, now) {         // giá đổi liên tục: chỉ ghi khi có nến vừa đóng, mỗi phút một lần, và lúc rời app (now)
  const c = CUR[sym], k = KEPT[sym];
  if (!c || !c.src || (k && (now ? c.at * 1000 <= k.ms : c.closed === k.closed && Date.now() - k.ms < 60e3))) return;
  KEPT[sym] = { ms: Date.now(), closed: c.closed };
  try { localStorage.setItem(keyOf(sym), JSON.stringify({ closed: c.closed, at: c.at, src: c.src, rows: c.rows.filter(r => r[0] >= c.tu).slice(-1500) })); }
  catch (e) { /* máy hết chỗ hoặc cấm lưu: lần sau lấy lại từ Binance */ }
}
const SEQ = {}, DONE = {};        // mã → số thứ tự lần hỏi, lần đã nhận gần nhất: câu trả lời cũ về trễ thì bỏ
let up = true, rest = 0;          // up: lần thử gần nhất có vào được Futures không; không vào được thì tới lúc rest (ms) mới thử lại, trong khi đó dùng số tạm
// Hỏi từ nến đã đóng gần nhất trở đi, vì nến lúc trước còn đang chạy thì nay số đã khác. full (bấm nút tải lại): lấy lại hẳn LAI nến gần nhất.
async function update(sym, full) {
  const n = SEQ[sym] = (SEQ[sym] || 0) + 1, s = CUR[sym], from = full ? s.closed - LAI * DAY : s.closed;
  let got = null, err = null;
  if (full || Date.now() >= rest) {
    const run = fromApi(SRC[sym].pair, from);
    run.then(() => { up = true; rest = 0; }, () => {});      // trả lời trễ cũng tính là vào được: lần hỏi kế tiếp lấy số thật
    const most = full ? 10e3 : up ? 5000 : 0;                // chờ tối đa bấy lâu rồi dùng số tạm; lần trước không vào được thì thử ở phía sau, khỏi chờ
    try {
      const rows = await Promise.race([run, wait(most).then(() => { throw new Error('mạng chậm'); })]);
      got = { rows, closed: rows.length > 1 ? rows[rows.length - 2][0] : s.closed, src: 'binance', live: true };   // nến cuối Binance trả về là nến đang chạy
    } catch (e) { err = e; up = false; rest = Date.now() + 30e3; }
  }
  if (!got) try {
    if (!navigator.onLine) throw err = new Error('máy đang mất mạng');
    got = await fromTam(sym, s);
  } catch (e) { up = true; rest = 0; throw err || e; }        // không vào được cả hai nơi là tại mạng: lần sau lại hỏi Futures trước
  if (n < (DONE[sym] || 0)) return pack(sym);
  DONE[sym] = n;
  const c = CUR[sym], { rows, closed, src, live } = got;
  CUR[sym] = { rows: merge(c.rows, rows), closed, src, live, at: live ? Math.floor(nowS()) : c.at, tu: Math.min(c.tu, rows[0][0]) };
  keep(sym);
  return pack(sym);
}
if (window.caches) caches.delete('nen-trading-v1').catch(() => {});   // nến nhỏ mà các bản 1.4 tới 2.2 giữ riêng, từ 2.3 không dùng nữa
window.Nen = { load, update, keep: () => { for (const sym in CUR) keep(sym, true); } };
})();
