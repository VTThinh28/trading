/* Nến ngày của BTCUSDT.P và XAUUSDT.P cho app Trading.
   Ba lớp, lớp sau bù cho lớp trước:
   1. tệp gốc trong data/ (nến đã đóng tới lúc đóng gói app, xem được cả khi mất mạng);
   2. nến đã lấy ở những lần mở trước, giữ trong bộ nhớ của trình duyệt;
   3. nến mới lấy thẳng từ Binance Futures mỗi lần mở app. Binance không trả lời thì lấy nến đã đóng từ
      kho công khai data.binance.vision (cùng số liệu, chậm một đến hai ngày).
   Một nến là [giờ mở (giây, UTC), mở, cao, thấp, đóng, khối lượng]. */
(() => {
'use strict';
const DAY = 86400;
const SRC = {
  btc: { pair: 'BTCUSDT', file: 'data/btcusdt-1d.json' },
  xau: { pair: 'XAUUSDT', file: 'data/xauusdt-1d.json' }
};
const API = 'https://fapi.binance.com/fapi/v1/klines';
const KHO = 'https://data.binance.vision/data/futures/um';
const keyOf = sym => 'trading-app:nen:v1:' + sym;
const nowS = () => Date.now() / 1000;
const today = () => Math.floor(nowS() / DAY) * DAY;     // giờ mở của nến ngày đang chạy
const CUR = {};      // mã → { rows, closed, at, src }: closed = giờ mở của nến đã đóng gần nhất, at = lúc lấy, src = 'binance' | 'kho' | ''

const okRow = r => Array.isArray(r) && r.length >= 6 && r.slice(0, 6).every(x => typeof x === 'number' && isFinite(x))
  && r[0] % DAY === 0 && r[3] > 0 && r[2] >= r[3] && r[1] >= r[3] && r[1] <= r[2] && r[4] >= r[3] && r[4] <= r[2] && r[5] >= 0;
function check(rows, from) {      // nến lấy về phải liền ngày, bắt đầu đúng ngày cần, số hợp lệ
  if (!rows.length || !rows.every(okRow)) throw new Error('số liệu nhận về không hợp lệ');
  if (rows[0][0] !== from) throw new Error('số liệu nhận về thiếu ngày');
  for (let i = 1; i < rows.length; i++) if (rows[i][0] - rows[i - 1][0] !== DAY) throw new Error('số liệu nhận về thiếu ngày');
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
async function fromApi(pair, from) {
  const limit = Math.min(1500, Math.max(5, Math.round((today() - from) / DAY) + 2));
  const r = await get(`${API}?symbol=${pair}&interval=1d&startTime=${from * 1000}&limit=${limit}`, 9000);
  if (!r.ok) throw new Error('Binance trả mã ' + r.status);
  const js = JSON.parse(new TextDecoder().decode(r.body));
  if (!Array.isArray(js)) throw new Error('Binance trả lời lạ');
  return check(js.map(k => [k[0] / 1000, +k[1], +k[2], +k[3], +k[4], +k[5]]), from);
}

/* ---------- dự phòng: tệp zip trong kho data.binance.vision ---------- */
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

/* ---------- dùng trong app ---------- */
function pack(sym) {              // dạng mảng mà biểu đồ dùng
  const { rows, closed, at, src } = CUR[sym], N = rows.length;
  const D = { N, start: 0, asOf: at, src, forming: rows[N - 1][0] > closed };
  ['t', 'o', 'h', 'l', 'c', 'v'].forEach((k, j) => { const a = D[k] = new Float64Array(N); for (let i = 0; i < N; i++) a[i] = rows[i][j]; });
  return D;
}
async function load(sym) {        // tệp gốc + nến đã giữ trong máy; không cần mạng
  if (CUR[sym]) return pack(sym);
  const res = await fetch(SRC[sym].file);
  if (!res.ok) throw new Error('máy chủ trả mã ' + res.status);
  const js = await res.json();
  if (!js || !Array.isArray(js.rows) || !js.rows.length) throw new Error('tệp dữ liệu rỗng');
  const s = { rows: js.rows, closed: js.last_closed, at: 0, src: '' };
  try {
    const o = JSON.parse(localStorage.getItem(keyOf(sym)) || 'null');
    if (o && Array.isArray(o.rows) && o.rows.length && o.closed >= s.closed && o.rows[0][0] <= s.closed + DAY) {
      check(o.rows, o.rows[0][0]);
      s.rows = merge(s.rows, o.rows); s.closed = o.closed; s.at = o.at; s.src = o.src;
    }
  } catch (e) { /* phần giữ trong máy hỏng thì bỏ, lần lấy tới sẽ có lại */ }
  if (!CUR[sym]) CUR[sym] = s;
  return pack(sym);
}
const BUSY = {};
function update(sym) {            // lấy từ nến đã đóng gần nhất trở đi, vì nến lúc trước còn đang chạy thì nay số đã khác
  if (BUSY[sym]) return BUSY[sym];
  return BUSY[sym] = (async () => {
    const s = CUR[sym], from = s.closed, pair = SRC[sym].pair;
    let rows, src = 'binance';
    try { rows = await fromApi(pair, from); }
    catch (e1) {
      if (!navigator.onLine) throw new Error('máy đang mất mạng');
      try { rows = await fromKho(pair, from); src = 'kho'; } catch (e2) { throw e1; }
    }
    const t0 = today(), last = rows[rows.length - 1][0], closed = last >= t0 ? last - DAY : last;
    // kho chậm hơn: đang có nến mới hơn (lấy từ Binance trước đó) thì giữ bản đang có
    if (src === 'kho' && last < s.rows[s.rows.length - 1][0]) throw new Error('chưa vào được Binance');
    CUR[sym] = { rows: merge(s.rows, rows), closed, at: Math.floor(nowS()), src };
    try {
      const base = CUR[sym].rows, keep = base.slice(Math.max(0, base.length - 1500)), old = JSON.parse(localStorage.getItem(keyOf(sym)) || 'null');
      const t1 = old && Array.isArray(old.rows) && old.rows.length && old.rows[0][0] < from ? old.rows[0][0] : from;
      localStorage.setItem(keyOf(sym), JSON.stringify({ closed, at: CUR[sym].at, src, rows: keep.filter(r => r[0] >= t1) }));
    } catch (e) { /* máy hết chỗ hoặc cấm lưu: lần sau lấy lại từ Binance */ }
    return pack(sym);
  })().finally(() => { delete BUSY[sym]; });
}
window.Nen = { load, update };
})();
