/* Nến ngày của BTCUSDT.P, 1000LUNCUSDT.P, XAUUSDT.P, XAUUSD cho app Trading (nến tuần, tháng thì app.js gộp từ nến ngày). Có các lớp, lớp sau bù cho lớp trước:
   1. tệp gốc trong data/ (nến đã đóng tới lúc đóng gói app, xem được cả khi mất mạng);
   2. nến đã lấy ở những lần mở trước, giữ trong bộ nhớ của trình duyệt;
   3. nến mới, app hỏi liên tục khi đang mở: ba hợp đồng (tên có chữ .P) hỏi thẳng Binance Futures, XAUUSD hỏi chỉ số giá vàng giao ngay của OKX;
   4. không vào được nơi đó thì dùng số tạm cho tới khi vào lại được. Ba hợp đồng: nến đã đóng lấy từ kho công khai data.binance.vision (số thật,
      chậm một đến hai ngày), các ngày kho chưa có và nến đang chạy tính từ giá giao ngay. XAUUSD: tính từ chỉ số giá vàng của Binance.
   Một nến là [ngày (0 giờ UTC, tính bằng giây), mở, cao, thấp, đóng, khối lượng]; vàng giao ngay không có khối lượng nên ghi 0. */
(() => {
'use strict';
const DAY = 86400, GIO = 3600;
// key: chỗ giữ nến trong máy (tới bản 2.3 mã vàng là hợp đồng XAUUSDT.P, giữ ở 'xau', nay đã xóa; đừng dùng lại khóa đó)
const SRC = {
  btc: { file: 'data/btcusdt-1d.json', key: 'btc' },
  lunc: { file: 'data/1000luncusdt-1d.json', key: '1000luncusdt' },
  xau: { file: 'data/xauusd-1d.json', key: 'xauusd' },
  xaup: { file: 'data/xauusdt-1d.json', key: 'xauusdt' }
};
const API = ['https://fapi.binance.com/fapi/v1/', 'https://www.binance.com/fapi/v1/'];   // hai cửa vào cùng một nguồn của Binance Futures
const SPOT = 'https://data-api.binance.vision/api/v3/';
const KHO = 'https://data.binance.vision/data/futures/um';
const OKX = 'https://www.okx.com/api/v5/market/';
const keyOf = sym => 'trading-app:nen:v1:' + SRC[sym].key;
const nowS = () => Date.now() / 1000;
const today = () => Math.floor(nowS() / DAY) * DAY;   // giờ mở của nến đang chạy (các hợp đồng)
const wait = ms => new Promise(r => setTimeout(r, ms));
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
// mã → { rows, closed, at, src, live, nghi, tu, goc }: closed = ngày của nến đã đóng gần nhất có số thật (nến sau đó đang chạy, hoặc là số tạm);
// at = lúc lấy được giá đang chạy; src = 'that' | 'tam' | ''; live = lần lấy vừa rồi có giá đang chạy; nghi = lúc đó thị trường đang nghỉ (vàng);
// tu = ngày đầu tiên khác tệp gốc, từ ngày này trở đi thì giữ trong máy; goc = tới ngày này thì số trong tệp gốc được giữ, không lấy số khác ghi đè
const CUR = {};

const okRow = r => Array.isArray(r) && r.length >= 6 && r.slice(0, 6).every(x => typeof x === 'number' && isFinite(x))
  && r[0] % DAY === 0 && r[3] > 0 && r[2] >= r[3] && r[1] >= r[3] && r[1] <= r[2] && r[4] >= r[3] && r[4] <= r[2] && r[5] >= 0;
const mai = t => t + DAY;
function check(rows, from, sau = mai) {   // nến lấy về phải bắt đầu đúng chỗ cần, không thiếu ngày nào, số hợp lệ; sau(t): ngày có nến kế tiếp
  if (!rows.length || !rows.every(okRow)) throw new Error('số liệu nhận về không hợp lệ');
  let t = from;
  for (const r of rows) { if (r[0] !== t) throw new Error('số liệu nhận về thiếu nến'); t = sau(t); }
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
async function getJs(url, ms, ten) {   // ten: tên nơi trả lời, để ghi vào lý do lỗi
  const r = await get(url, ms);
  if (!r.ok) throw new Error(ten + ' trả mã ' + r.status);
  return JSON.parse(new TextDecoder().decode(r.body));
}

/* ---------- lấy thẳng từ Binance Futures ---------- */
async function ask(url, pair, from) {   // nến ngày từ from tới nay; mỗi lần hỏi được tối đa 1.500 nến (giao ngay 1.000)
  const limit = Math.min(url === SPOT ? 1000 : 1500, Math.max(99, Math.round((today() - from) / DAY) + 3));
  const js = await getJs(`${url}klines?symbol=${pair}&interval=1d&startTime=${from * 1000}&limit=${limit}`, limit > 500 ? 15e3 : 8000, 'Binance');
  if (!Array.isArray(js)) throw new Error('Binance trả lời lạ');
  return check(js.map(k => [k[0] / 1000, +k[1], +k[2], +k[3], +k[4], +k[5]]), from);
}
let door = 0, doorAt = 0;         // cửa vừa trả lời: trong 5 phút tới hỏi cửa đó trước, sau đó lại bắt đầu từ cửa chính
async function haiCua(hoi) {      // hoi(cửa): cửa đầu hỏng, hoặc quá 2,5 giây chưa trả lời, thì hỏi thêm cửa kia; ai trả lời trước thì lấy
  const d0 = Date.now() - doorAt < 300e3 ? door : 0, run = [];
  let got = null;
  for (let i = 0; i < API.length && !got; i++) {
    const n = (d0 + i) % API.length;
    run.push(hoi(API[n]).then(rows => ({ n, rows })));
    got = await Promise.race([Promise.any(run).catch(() => null), wait(2500)]);
  }
  if (!got) got = await Promise.any(run).catch(e => { throw e.errors[0]; });
  if (got.n !== door) { door = got.n; doorAt = Date.now(); }
  return got.rows;
}
async function futThat(pair, from) {
  const rows = await haiCua(cua => ask(cua, pair, from));
  return { rows, closed: rows.length > 1 ? rows[rows.length - 2][0] : from };   // nến cuối Binance trả về là nến đang chạy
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
// Giá giao ngay lệch giá hợp đồng nhưng hai giá đi gần như song song, nên nhân với tỉ lệ ở nến thật gần nhất. Khối lượng giao ngay không so được
// với khối lượng hợp đồng nên ghi 0. BTC: giá giao ngay của Binance; đo trên 116 ngày (1/9 đến 25/12/2026), giá đóng cửa tính ra lệch trung bình 0,01%.
// LUNC cũng vậy (giao ngay tính một LUNC, hợp đồng tính một nghìn, tỉ lệ lo luôn chỗ đó); đo trên 120 ngày tới 29/12/2026: lệch trung bình 0,08%, nhiều nhất 0,45%.
// Vàng: Binance không có giá giao ngay, nên lấy chỉ số XAU-USD của OKX, cắt ngày lúc 0 giờ UTC, có cả thứ Bảy, Chủ nhật; đo trên 99 ngày tới
// 30/12/2026, giá đóng cửa tính ra lệch trung bình 0,03%, nhiều nhất 0,11%.
const nhan = (k, le = 2) => p => Math.round(p * k * 10 ** le) / 10 ** le;   // le: số chữ số lẻ của giá
const giaoNgay = { BTCUSDT: from => ask(SPOT, 'BTCUSDT', from), '1000LUNCUSDT': from => ask(SPOT, 'LUNCUSDT', from), XAUUSDT: okxNgay };
const SO_LE = { '1000LUNCUSDT': 5 };
async function okxNgay(from) {
  let R = [];
  for (let truoc = 0; !R.length || R[0][0] > from; truoc = R[0][0]) {   // mỗi trang tối đa 100 ngày
    const js = await getJs(`${OKX}history-index-candles?instId=XAU-USD&bar=1Dutc&limit=${clamp(Math.round((today() - from) / DAY) + 2, 2, 100)}${truoc ? '&after=' + truoc * 1000 : ''}`, 8000, 'OKX');
    if (!js || js.code !== '0' || !Array.isArray(js.data) || !js.data.length) throw new Error('OKX trả lời lạ');
    R = js.data.slice().reverse().map(k => [k[0] / 1000, +k[1], +k[2], +k[3], +k[4], 0]).concat(R);
  }
  return check(R.filter(r => r[0] >= from), from);
}
async function fromSpot(pair, real) {   // real: nến thật gần nhất; trả về các nến sau nó
  const rows = await giaoNgay[pair](real[0]), x = nhan(real[4] / rows[0][4], SO_LE[pair]);
  return rows.slice(1).map(r => [r[0], x(r[1]), x(r[2]), x(r[3]), x(r[4]), 0]);
}
const khoAt = {};                 // mã → lần xem kho gần nhất: kho mỗi ngày chỉ thêm một tệp nên 20 phút xem lại một lần
async function futTam(pair, s) {
  let real = s.rows.filter(r => r[0] === s.closed), more = null;
  if (s.closed < today() - DAY && Date.now() - (khoAt[pair] || 0) >= 20 * 60e3) {
    khoAt[pair] = Date.now();
    try { real = await fromKho(pair, s.closed); } catch (e) { /* kho không trả lời thì vẫn còn giá giao ngay */ }
  }
  const last = real[real.length - 1];
  try { more = await fromSpot(pair, last); }
  catch (e) { if (real.length < 2) throw e; }                              // chỉ thêm được nến đã đóng từ kho thì cũng nhận
  return { rows: real.concat(more || s.rows.filter(r => r[0] > last[0])), closed: last[0], live: !!more };
}

/* ---------- vàng giao ngay XAUUSD ---------- */
// Chia ngày theo giờ New York như XAUUSD trên TradingView: ngày d chạy từ 18 giờ hôm trước tới 17 giờ ngày d (giờ Việt Nam: 6 giờ sáng ngày d tới
// 5 giờ sáng hôm sau, mùa hè sớm hơn một giờ), nghỉ một giờ rồi qua ngày mới; tuần năm nến, thứ Bảy, Chủ nhật không có.
// Lịch nghỉ lễ, giờ đóng cửa sớm dưới đây khớp từng giờ với nến có giao dịch thật từ 2024 tới 2026; chỉ dùng cho những ngày sau tệp gốc.
const thu = t => (t / DAY + 4) % 7;   // 0 là Chủ nhật
const LE = {};                        // năm → { ngày: đóng cửa lúc mấy giờ New York, 0 là nghỉ cả ngày }
function leNam(y) {
  const at = (m, n) => Date.UTC(y, m - 1, n) / 1000;
  const nth = (m, w, n) => { const a = at(m, 1); return a + ((w - thu(a) + 7) % 7 + 7 * n - 7) * DAY; };       // thứ w lần thứ n trong tháng m
  const bu = (m, n) => { const a = at(m, n), w = thu(a); return w === 6 ? a - DAY : w === 0 ? a + DAY : a; };   // lễ rơi vào cuối tuần thì nghỉ bù
  const ta = nth(11, 4, 4), r = {};                                                                            // ta: lễ Tạ ơn
  for (const t of [nth(1, 1, 3), nth(2, 1, 3), nth(6, 1, 1) - 7 * DAY, bu(6, 19), bu(7, 4), nth(9, 1, 1), ta]) r[t] = thu(t) === 5 ? 13 : 15;
  r[ta + DAY] = 15; r[at(12, 24)] = 14;
  // lễ Phục Sinh (cách tính Meeus); thứ Sáu trước đó nghỉ cả ngày
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, f = Math.floor((b + 8) / 25), h = (19 * a + b - (b >> 2) - Math.floor((b - f + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * (c >> 2) - h - c % 4) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), q = h + l - 7 * m + 114;
  r[at(Math.floor(q / 31), q % 31 + 1) - 2 * DAY] = 0;
  r[bu(12, 25)] = 0; r[thu(at(1, 1)) ? at(1, 1) : at(1, 2)] = 0;
  return r;
}
function dong(d) {                // ngày d đóng cửa lúc mấy giờ New York; 0: không có nến
  const y = new Date(d * 1000).getUTCFullYear(), w = thu(d);
  return w === 0 || w === 6 ? 0 : (LE[y] || (LE[y] = leNam(y)))[d] ?? 17;
}
const NY = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', hourCycle: 'h23' }), LECH = {};
const lech = t => { const n = Math.floor(t / DAY); return LECH[n] || (LECH[n] = (12 - NY.format((n + .5) * DAY * 1000)) * GIO); };   // New York chậm hơn UTC mấy giây (đổi giờ mùa hè vào sáng Chủ nhật, lúc vàng nghỉ)
const moCua = d => d - 6 * GIO + lech(d);            // lúc ngày d bắt đầu
const vangSau = d => { do d += DAY; while (!dong(d)); return d; };
function ngayCua(t) {             // nến giờ mở lúc t là của ngày nào; null: lúc đó vàng đang nghỉ
  const q = t - lech(t), d = Math.floor((q + 7 * GIO) / DAY) * DAY, z = dong(d);
  return z && q >= d - 6 * GIO && q < d + z * GIO ? d : null;
}
function gop(G, from) {           // các nến giờ liền nhau → nến ngày, từ ngày from; nến giờ cuối cho biết ngày đang chạy hay đã đóng
  const R = [];
  for (const [t, o, h, l, c] of G) {
    const d = ngayCua(t), r = R[R.length - 1];
    if (d == null || d < from) continue;
    if (r && r[0] === d) { r[2] = Math.max(r[2], h); r[3] = Math.min(r[3], l); r[4] = c; } else R.push([d, o, h, l, c, 0]);
  }
  check(R, from, vangSau);
  const nghi = ngayCua(G[G.length - 1][0]) == null, n = R.length - (nghi ? 1 : 2);
  return { rows: R, closed: n < 0 ? from : R[n][0], nghi };
}
// nến giờ [giờ mở, mở, cao, thấp, đóng] phải liền nhau, số hợp lệ
const lienGio = G => { if (!G.length || !G.every((r, i) => okRow([0, ...r.slice(1), 0]) && r[0] % GIO === 0 && (!i || r[0] === G[i - 1][0] + GIO))) throw new Error('số liệu nhận về thiếu nến'); return G; };
// OKX: chỉ số XAU-USD là giá vàng giao ngay tính bằng đô la, chạy cả lúc thị trường nghỉ (các giờ đó bỏ). So với giá giao ngay của một ngân hàng
// Thụy Sĩ từ tháng 5 tới tháng 11/2026: giá đóng cửa mỗi ngày lệch trung bình 0,03%, giá mở cửa 0,1%.
const XONG = new Map();           // nến giờ đã đóng, đã lấy trong lần mở app này: không hỏi lại
async function trang(kho, limit, truoc) {   // một trang nến giờ, tối đa 100, cũ trước mới sau; truoc: chỉ lấy nến trước giờ này
  const js = await getJs(`${OKX}${kho}index-candles?instId=XAU-USD&bar=1H&limit=${limit}${truoc ? '&after=' + truoc * 1000 : ''}`, 8000, 'OKX');
  if (!js || js.code !== '0' || !Array.isArray(js.data)) throw new Error('OKX trả lời lạ');
  const A = js.data.slice().reverse(), G = lienGio(A.map(k => [k[0] / 1000, +k[1], +k[2], +k[3], +k[4]]));
  A.forEach((k, i) => { if (k[5] === '1') XONG.set(G[i][0], G[i]); });      // '1': OKX báo nến giờ đó đã đóng
  return G;
}
async function vangThat(from) {
  let t = moCua(from);
  const G = [];
  const noi = () => { for (; XONG.has(t); t += GIO) G.push(XONG.get(t)); };
  noi();
  const cuoi = await trang('', clamp(Math.ceil((nowS() - t) / GIO) + 1, 2, 100)), cu = [];
  for (let a = cuoi[0][0]; a > t; a -= 100 * GIO) cu.push(a);        // lâu chưa mở app: lấy thêm các trang cũ hơn, mỗi lượt bốn trang
  for (let i = 0; i < cu.length; i += 4) await Promise.all([wait(cu.length > 8 ? 1050 : 0), ...cu.slice(i, i + 4).map(a => trang('history-', 100, a))]);   // OKX cho hỏi 10 lần trong 2 giây
  noi();
  return gop(lienGio(G.concat(cuoi.filter(r => r[0] >= t))), from);
}
// Số tạm của vàng: chỉ số giá vàng của Binance, tính bằng USDT nên cao hơn chừng 0,1%; nhân với tỉ lệ ở giờ cuối của nến thật gần nhất
async function vangTam(s) {
  const d = s.closed, real = s.rows.find(r => r[0] === d);
  const G = await haiCua(async cua => {
    const out = [];
    for (let t = moCua(d), n = 1500; n === 1500; t += n * GIO) {
      const js = await getJs(`${cua}indexPriceKlines?pair=XAUUSDT&interval=1h&startTime=${t * 1000}&limit=1500`, 15e3, 'Binance');
      if (!Array.isArray(js)) throw new Error('Binance trả lời lạ');
      out.push(...js.map(k => [k[0] / 1000, +k[1], +k[2], +k[3], +k[4]]));
      n = js.length;
    }
    if (out.length && out[0][0] !== moCua(d)) throw new Error('số liệu nhận về thiếu nến');
    return lienGio(out);
  });
  const g = gop(G, d), x = nhan(real[4] / g.rows[0][4]);
  return { ...g, rows: [real].concat(g.rows.slice(1).map(r => [r[0], x(r[1]), x(r[2]), x(r[3]), x(r[4]), 0])), closed: d, live: true };
}

// từng mã: sau(ngày): ngày có nến kế tiếp; that(ngày): số thật từ ngày đó tới nay; tam: số tạm khi không vào được nơi có số thật;
// lui(ngày): bấm nút tải lại thì lấy lại hẳn từ ngày này; tinGoc: tệp gốc lấy từ nơi khác, đúng hơn nơi hỏi hằng ngày (giá mở cửa sáng thứ Hai)
const hopDong = pair => ({ sau: mai, that: from => futThat(pair, from), tam: s => futTam(pair, s), lui: t => t - 90 * DAY });
const LAY = {
  btc: hopDong('BTCUSDT'),
  lunc: hopDong('1000LUNCUSDT'),
  xau: { sau: vangSau, that: vangThat, tam: vangTam, tinGoc: true, lui: t => { XONG.clear(); for (t -= 14 * DAY; !dong(t);) t -= DAY; return t; } },
  xaup: hopDong('XAUUSDT')
};

/* ---------- dùng trong app ---------- */
function pack(sym) {              // dạng mảng mà biểu đồ dùng
  const { rows, closed, at, src, live, nghi } = CUR[sym], N = rows.length;
  const D = { N, start: 0, asOf: at, tam: src === 'tam', live, nghi: !!nghi, forming: rows[N - 1][0] > closed };
  ['t', 'o', 'h', 'l', 'c', 'v'].forEach((k, j) => { const a = D[k] = new Float64Array(N); for (let i = 0; i < N; i++) a[i] = rows[i][j]; });
  return D;
}
const tuDau = rows => rows.length ? rows[0][0] : Infinity;
async function load(sym) {        // tệp gốc + nến đã giữ trong máy, không cần mạng
  if (CUR[sym]) return pack(sym);
  const res = await fetch(SRC[sym].file);
  if (!res.ok) throw new Error('máy chủ trả mã ' + res.status);
  const js = await res.json();
  if (!js || !Array.isArray(js.rows) || !js.rows.length) throw new Error('tệp dữ liệu rỗng');
  const { sau, tinGoc } = LAY[sym], s = { rows: js.rows, closed: js.last_closed, at: 0, src: '', live: false, tu: Infinity, goc: tinGoc ? js.last_closed : 0 };
  try {
    const o = JSON.parse(localStorage.getItem(keyOf(sym)) || 'null');
    if (o && Array.isArray(o.rows) && o.rows.length && o.closed >= s.closed && o.rows[0][0] <= sau(s.closed)) {
      check(o.rows, o.rows[0][0], sau);
      const them = o.rows.filter(r => r[0] > s.goc);
      s.rows = merge(s.rows, them); s.closed = o.closed; s.at = o.at; s.tu = tuDau(them);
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
  catch (e) { /* máy hết chỗ hoặc cấm lưu: lần sau lấy lại */ }
}
const SEQ = {}, DONE = {};        // mã → số thứ tự lần hỏi, lần đã nhận gần nhất: câu trả lời cũ về trễ thì bỏ
const CUA = {}; for (const sym in SRC) CUA[sym] = { up: true, rest: 0 };   // up: lần thử gần nhất có vào được nơi có số thật không; không vào được thì tới lúc rest (ms) mới thử lại, trong khi đó dùng số tạm
// Hỏi từ nến đã đóng gần nhất trở đi, vì nến lúc trước còn đang chạy thì nay số đã khác. full: bấm nút tải lại.
async function update(sym, full) {
  const n = SEQ[sym] = (SEQ[sym] || 0) + 1, s = CUR[sym], { that, tam, lui } = LAY[sym], q = CUA[sym];
  let got = null, err = null;
  if (full || Date.now() >= q.rest) {
    const run = that(full ? lui(s.closed) : s.closed);
    run.then(() => { q.up = true; q.rest = 0; }, () => {});  // trả lời trễ cũng tính là vào được: lần hỏi kế tiếp lấy số thật
    const most = full ? 10e3 : q.up ? 5000 : 0;              // chờ tối đa bấy lâu rồi dùng số tạm; lần trước không vào được thì thử ở phía sau, khỏi chờ
    try {
      got = { ...await Promise.race([run, wait(most).then(() => { throw new Error('mạng chậm'); })]), src: 'that', live: true };
    } catch (e) { err = e; q.up = false; q.rest = Date.now() + 30e3; }
  }
  if (!got) try {
    if (!navigator.onLine) throw err = new Error('máy đang mất mạng');
    got = { ...await tam(s), src: 'tam' };
  } catch (e) { q.up = true; q.rest = 0; throw err || e; }    // không vào được cả hai nơi là tại mạng: lần sau lại hỏi số thật trước
  if (n < (DONE[sym] || 0)) return pack(sym);
  DONE[sym] = n;
  const c = CUR[sym], { closed, src, live, nghi } = got, them = got.rows.filter(r => r[0] > c.goc);
  CUR[sym] = { rows: merge(c.rows, them), closed, src, live, nghi, at: live ? Math.floor(nowS()) : c.at, tu: Math.min(c.tu, tuDau(them)), goc: c.goc };
  keep(sym);
  return pack(sym);
}
if (window.caches) caches.delete('nen-trading-v1').catch(() => {});   // nến nhỏ mà các bản 1.4 tới 2.2 giữ riêng, từ 2.3 không dùng nữa
try { localStorage.removeItem('trading-app:nen:v1:xau'); } catch (e) { /* cấm lưu thì cũng không có gì để bỏ */ }   // nến XAUUSDT.P mà các bản tới 2.3 giữ
window.Nen = {
  load, update, keep: () => { for (const sym in CUR) keep(sym, true); },
  // ngày d có nến không: các hợp đồng ngày nào cũng có; vàng giao ngay thì những ngày đã qua xem trong bộ nến đang có, ngày sau đó mới tính theo lịch
  coNen: (sym, d) => {
    if (sym !== 'xau') return true;
    const R = CUR.xau && CUR.xau.rows;
    if (!R || d > R[R.length - 1][0]) return !!dong(d);
    let a = 0, b = R.length - 1;
    while (a < b) { const m = (a + b) >> 1; if (R[m][0] < d) a = m + 1; else b = m; }
    return R[a][0] === d;
  },
  moLai: () => { let d = Math.floor(nowS() / DAY - 1) * DAY; while (!dong(d) || moCua(d) <= nowS()) d += DAY; return moCua(d); }   // lúc vàng mở cửa lại
};
})();
