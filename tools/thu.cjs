// Thử app trên Chrome thật, cỡ màn hình Samsung S24 (360 x 780, cảm ứng).
// Chạy: NODE_PATH=$(npm root -g) node tools/thu.cjs [thư mục ảnh] [chỉ các nhóm này, ví dụ 1,8]
// Binance Futures và OKX được đóng giả (route) vì máy thử có thể không vào được; kho data.binance.vision và giá giao ngay ở nhóm 5 thì gọi thật.
// Mỗi nhóm có trình duyệt riêng, chợ giả riêng, chạy song song.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const DOCS = path.join(__dirname, '..', 'docs'), ANH = process.argv[2] || null, CHI = (process.argv[3] || '').split(',').filter(Boolean), DAY = 86400;
const LOAI = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
// Hai máy chủ: mayThat y như app thật (nhóm 20); may cho BTCUSDT.P, XAUUSD chỉ hiện từ 1/1/2024, vì nhóm 1 tới 19 soát theo các con số của mốc đó
const tuNgay = (s, btc, xau) => { const a = s.replace(/(btc: \{[^}]*?\btu: )\d+/, '$1' + btc), b = a.replace(/(xau: \{[^}]*?\btu: )\d+/, '$1' + xau); if (a === s || b === a) throw new Error('không thấy chỗ ghi ngày bắt đầu trong app.js'); return b; };
const taoMay = sua => http.createServer((q, s) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (!p.startsWith('/trading/')) { s.writeHead(404).end(); return; }
  p = path.join(DOCS, p.slice(9) || 'index.html');
  if (!p.startsWith(DOCS) || !fs.existsSync(p)) { s.writeHead(404).end(); return; }
  s.writeHead(200, { 'content-type': LOAI[path.extname(p)] || 'application/octet-stream' }).end(sua && p === path.join(DOCS, 'app.js') ? sua(fs.readFileSync(p, 'utf8')) : fs.readFileSync(p));
});
const may = taoMay(s => tuNgay(s, 1704067200, 1704067200)), mayThat = taoMay();
let hong = 0;
const dung = (ten, ok, them) => { if (!ok) hong++; console.log((ok ? 'đạt   ' : 'HỎNG  ') + ten + (them !== undefined ? '  [' + them + ']' : '')); };
const cho = ms => new Promise(r => setTimeout(r, ms));
const vn = t => { const d = new Date(t * 1000); return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`; };
const ngay = t => Math.floor(t / DAY) * DAY;

/* ---------- chợ giả: nến đã đóng cố định theo ngày, nến đang chạy đổi giá theo C.buoc ---------- */
const goc = { BTCUSDT: JSON.parse(fs.readFileSync(DOCS + '/data/btcusdt-1d.json')), XAUUSD: JSON.parse(fs.readFileSync(DOCS + '/data/xauusd-1d.json')), XAUUSDT: JSON.parse(fs.readFileSync(DOCS + '/data/xauusdt-1d.json')), '1000LUNCUSDT': JSON.parse(fs.readFileSync(DOCS + '/data/1000luncusdt-1d.json')) };
// fapi, www: hai cửa Futures; spot: giá giao ngay của Binance; okx: chỉ số XAU-USD. ok: trả lời; chan: mã 451; dut: đứt mạng; treo: không trả lời; hong: trả về rác; that: gọi thật
const choGia = () => ({ now: Math.floor(Date.now() / 1000), buoc: 0, goi: [], fapi: 'ok', www: 'ok', spot: 'ok', okx: 'ok', tre: 0 });
function nen(C, sym, t) {
  if (sym === 'XAUUSD') return nenVang(C, t);
  if (C.thay && C.thay[t] && sym === (C.thayMa || 'BTCUSDT')) return C.thay[t];   // nhóm 15: nến BTC sửa riêng cho phép thử; nhóm 25: nến LUNC
  const g = goc[sym].rows, i = (t - g[0][0]) / DAY;
  if (i < g.length) return g[i];
  const c0 = g[g.length - 1][4], k = i - g.length, o = c0 * (1 + 0.004 * k), chay = t + DAY > C.now;
  const c = chay ? o * (1.003 + 0.001 * C.buoc) : o * 1.012;
  return [t, o, Math.max(o, c) * 1.004, Math.min(o, c) * 0.996, c, chay ? 111 + Math.abs(C.buoc) : 99999].map((x, j) => j ? +x.toFixed(sym === '1000LUNCUSDT' && j < 5 ? 5 : 2) : x);
}
/* vàng giả. Lịch nghỉ ghi tay ở đây, giờ New York cũng tính cách khác với nen.js, để hai bên soát lẫn nhau: các ngày nghỉ hẳn; ngày đóng sớm → mấy giờ New York */
const giay = s => Date.parse(s) / 1000, GIO = 3600, tapNgay = a => new Set(a.split(' ').map(x => giay(x + 'T00:00Z')));
const VNGHI = tapNgay('2024-01-01 2024-03-29 2024-12-25 2025-01-01 2025-04-18 2025-12-25 2026-01-01 2026-04-03 2026-12-25 2027-01-01 2027-03-26 2027-12-24 2028-04-14 2028-12-25');
const VSOM = new Map([[13, '2025-07-04 2026-06-19 2026-07-03 2027-06-18'], [14, '2024-12-24 2025-12-24 2026-12-24'], [15, '2024-01-15 2024-02-19 2024-05-27 2024-06-19 2024-07-04 2024-09-02 2024-11-28 2024-11-29 2025-01-20 2025-02-17 2025-05-26 2025-06-19 2025-09-01 2025-11-27 2025-11-28 2026-01-19 2026-02-16 2026-05-25 2026-09-07 2026-11-26 2026-11-27 2027-01-18 2027-02-15 2027-05-31 2027-07-05 2027-09-06 2027-11-25 2027-11-26']].flatMap(([h, a]) => [...tapNgay(a)].map(t => [t, h])));
const vCo = d => ![0, 6].includes(new Date(d * 1000).getUTCDay()) && !VNGHI.has(d), vSau = d => { do d += DAY; while (!vCo(d)); return d; }, vTruoc = d => { do d -= DAY; while (!vCo(d)); return d; };
const NYP = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric' });
const NY = t => { const o = {}; for (const x of NYP.formatToParts(t * 1000)) o[x.type] = +x.value; return Date.UTC(o.year, o.month - 1, o.day, o.hour) / 1000; };   // giờ ở New York (bỏ phút), ghi như giờ UTC
const vGio = t => { const q = NY(t), d = Math.floor((q + 7 * GIO) / DAY) * DAY, h = (q - d) / GIO + 6; return vCo(d) && h >= 0 && h < 6 + (VSOM.get(d) || 17) ? { d, h } : null; };   // nến giờ mở lúc t: của ngày nào, giờ thứ mấy của ngày đó; null: đang nghỉ
const vMo = d => { let t = d - 3 * GIO; while (NY(t) !== d - 6 * GIO) t += GIO; return t; };                                                                        // lúc ngày d mở cửa
const vCuoi = t => { for (t = Math.floor(t / GIO) * GIO; ; t -= GIO) { const x = vGio(t); if (x) return x.d; } };                                                   // ngày có nến gần nhất tính tới lúc t
function nenVang(C, d) {           // nến ngày của vàng: trong tệp gốc thì đúng như tệp, sau đó thì bịa, cố định khi đã đóng
  const g = goc.XAUUSD.rows, cuoi = g[g.length - 1];
  if (d <= cuoi[0]) return (goc.vt = goc.vt || new Map(g.map(r => [r[0], r]))).get(d);
  let k = 0; for (let x = cuoi[0]; x < d; x = vSau(x)) k++;
  const o = cuoi[4] * (1 + .004 * k), chay = (vGio(C.now) || {}).d === d, c = chay ? o * (1.003 + .001 * C.buoc) : o * 1.012;
  return [d, o, Math.max(o, c) * 1.004, Math.min(o, c) * .996, c, 0].map((x, j) => j ? +x.toFixed(2) : x);
}
function gioVang(C, t) {           // nến giờ gộp lại đúng thành nến ngày đó; giờ nghỉ thì giá vô lý, lọt vào nến ngày nào là thấy ngay
  const x = vGio(t); if (!x) return [t, 99999, 99999, 1, 5];
  const [, o, h, l, c] = nenVang(C, x.d), g = +((h + l) / 2).toFixed(2), het = x.h === 5 + (VSOM.get(x.d) || 17) || t === Math.floor(C.now / GIO) * GIO;
  return x.h ? het ? [t, g, Math.max(g, c), Math.min(g, c), c] : [t, g, g, g, g] : [t, o, h, l, het ? c : g];
}
const moGoc = vMo(vSau(goc.XAUUSD.last_closed));   // từ lúc này là sau tệp gốc
async function traOkx(C, route) {
  const u = new URL(route.request().url()), q = u.searchParams, kieu = C.okx, sau = q.has('after') ? +q.get('after') / 1000 : Infinity, lim = Math.min(100, +q.get('limit') || 100), nay = Math.floor(C.now / GIO) * GIO;
  C.goi.push({ cua: 'okx', sym: q.get('instId'), from: sau, lim, loai: q.get('bar'), cu: /history-/.test(u.pathname), luc: Date.now() });
  if (kieu === 'that') return route.continue();
  if (kieu === 'chan') return route.fulfill({ status: 451, headers: { 'access-control-allow-origin': '*' }, body: '{}' });
  if (kieu === 'dut') return route.abort('connectionfailed');
  if (kieu === 'treo') return;
  if (q.get('bar') === '1Dutc') { const N = []; for (let t = Math.min(ngay(C.now), sau - DAY); N.length < lim && t >= goc.XAUUSDT.rows[0][0]; t -= DAY) N.push([...nen(C, 'XAUUSDT', t).slice(0, 5).map((x, i) => String(i ? x * .97 : x * 1000)), t === ngay(C.now) ? '0' : '1']); return route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: JSON.stringify({ code: '0', msg: '', data: N }) }); }
  const out = []; for (let t = Math.min(nay, sau - GIO); out.length < lim; t -= GIO) if (t !== C.lo) out.push([...gioVang(C, t).map((x, i) => String(i ? x + (C.lechGoc && t < moGoc ? 7 : 0) : x * 1000)), t === nay ? '0' : '1']);   // C.lo: một giờ bị thiếu; C.lechGoc: OKX cao hơn 7 đô la ở những ngày đã có trong tệp gốc
  const tre = C.treV; C.treV = 0; if (tre) await cho(tre);
  return route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: kieu === 'hong' ? '{"code":"50011","data":[]}' : JSON.stringify({ code: '0', msg: '', data: out }) }).catch(() => {});
}
async function traLoi(C, cua, route) {
  const u = new URL(route.request().url()), sym = u.searchParams.get('symbol') || u.searchParams.get('pair'), from = +u.searchParams.get('startTime') / 1000, lim = +u.searchParams.get('limit'), kieu = C[cua];
  const loai = u.searchParams.get('interval'), chiSo = /indexPriceKlines$/.test(u.pathname);
  C.goi.push({ cua, sym, from, lim, loai, chiSo, luc: Date.now() });
  const LG = cua === 'spot' && sym === 'LUNCUSDT', ma = LG ? '1000LUNCUSDT' : sym;   // giá giao ngay của LUNC tính một đồng, hợp đồng tính một nghìn đồng
  if (kieu === 'that') return route.continue();
  if (kieu === 'chan') return route.fulfill({ status: 451, headers: { 'access-control-allow-origin': '*' }, body: '{}' });
  if (kieu === 'dut') return route.abort('connectionfailed');
  if (kieu === 'treo') return;
  const out = [], he = LG ? 0.00099 : cua === 'spot' ? 0.99 : chiSo ? 1.01 : 1;      // giá giao ngay giả thấp hơn đúng 1%; chỉ số vàng của Binance cao hơn đúng 1%
  if (chiSo) for (let t = from; t <= C.now && out.length < lim; t += GIO) out.push([t * 1000, ...gioVang(C, t).slice(1).map(x => String(x * he)), '0', (t + GIO) * 1000 - 1]);
  else for (let t = from; t <= C.now && out.length < lim; t += DAY) { const r = nen(C, ma, t); out.push([t * 1000, ...r.slice(1).map(x => String(x * he)), (t + DAY) * 1000 - 1]); }
  const tre = C.tre; C.tre = 0;                        // tre: lần hỏi kế tiếp trả lời chậm bấy nhiêu ms
  if (tre) await cho(tre);
  return route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: kieu === 'hong' ? '[[1,"x"]]' : JSON.stringify(out) }).catch(() => {});
}

(async () => {
  for (const m of [may, mayThat]) await new Promise(r => m.listen(0, '127.0.0.1', r));
  const URL0 = `http://localhost:${may.address().port}/trading/`, URL1 = `http://localhost:${mayThat.address().port}/trading/`;
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined });
  const moi = async (C, o = {}) => {
    const c = await b.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'vi-VN', timezoneId: 'Asia/Ho_Chi_Minh', userAgent: 'Mozilla/5.0 (Linux; Android 16; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Mobile Safari/537.36', ...o });
    await c.route('https://fapi.binance.com/**', r => traLoi(C, 'fapi', r));
    await c.route('https://www.binance.com/**', r => traLoi(C, 'www', r));
    await c.route('https://data-api.binance.vision/**', r => traLoi(C, 'spot', r));
    await c.route('https://www.okx.com/**', r => traOkx(C, r));
    const p = await c.newPage(); p.loi = [];
    p.on('pageerror', e => p.loi.push(String(e)));
    // từ bản 3.2 công cụ vẽ nằm ở thanh dưới; điện thoại đứng thì phải bấm nút cây bút cho hàng công cụ hiện ra rồi mới chạm được
    const cham0 = p.tap.bind(p); p.tap = async (s, ...a) => { if (/^(\[data-tool|#nets|#bUndo|#bMag|#bClear)/.test(s) && !(await p.locator(s).first().isVisible()) && await p.locator('#bVe').isVisible()) { await cham0('#bVe'); await cho(150); } return cham0(s, ...a); };
    return [c, p];
  };
  const chup = async (p, ten) => { if (ANH) await p.screenshot({ path: path.join(ANH, ten + '.png') }); };
  // chữ Update ở góc trên (từ bản 3.0), cả phần màn hẹp cất đi; kèm giờ lấy giá trong lời giải thích của nó, trừ khi đang có lời báo
  const tx = p => p.locator('#upd').evaluate(e => e.textContent + (e.querySelector('.late,.nghi') ? '' : ' ; ' + (e.title.match(/giá lúc (\d\d:\d\d:\d\d)/) || [0, 'chưa có giờ'])[1]));
  const up = t => 'Update ' + vn(t).replace(/20(?=\d\d$)/, '');   // ngày như ghi ở góc trên: Update 30/12/26
  const coGia = () => !document.querySelector('#upd.warn, #upd .late, #upd .nghi') && /giá lúc \d\d:\d\d:\d\d/.test(document.querySelector('#upd').title);   // chạy trong trang: đang có giá thật, không phải lời báo
  const luu = (p, s) => p.evaluate(k => JSON.parse(localStorage.getItem('trading-app:nen:v1:' + k)), s === 'xau' ? 'xauusd' : s);
  const cho1 = (p, f, arg, ms = 9000) => p.waitForFunction(f, arg, { timeout: ms }).then(() => true, () => false);
  const xong = p => cho1(p, () => document.querySelector('#load').hidden && !document.querySelector('#upd').classList.contains('busy') && (!!document.querySelector('#upd .late, #upd .nghi') || /giá lúc \d\d:\d\d:\d\d/.test(document.querySelector('#upd').title)), null, 20000);
  const giaDong = p => p.evaluate(() => [...document.querySelectorAll('.lg')][0].querySelector('.lr .cg').previousElementSibling.textContent);   // giá đóng cửa ở chú thích
  const so = x => new Intl.NumberFormat('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(x);
  const danh = p => p.evaluate(() => { document.querySelector('#chart canvas').__cu = true; });                       // đánh dấu để biết biểu đồ có bị dựng lại không
  const conCu = p => p.evaluate(() => !!document.querySelector('#chart canvas').__cu);
  const an = (p, h) => p.evaluate(h => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); document.dispatchEvent(new Event('visibilitychange')); }, h);
  const keoVoi = async (c, p) => {
    const cdp = await c.newCDPSession(p);
    return async (x0, y0, x1, y1) => {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] });
      for (let i = 1; i <= 8; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * i / 8, y: y0 + (y1 - y0) * i / 8 }] }); await cho(16); }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await cho(200);
    };
  };
  const dangBat = p => p.evaluate(() => [...document.querySelectorAll('#pSet [data-c]')].filter(c => c.checked).map(c => c.dataset.c).sort().join(' '));   // các chỉ báo đang bật
  const chuThich = p => p.evaluate(() => [...document.querySelectorAll('.lg .lr')].map(r => r.firstChild.textContent).join(' | '));                        // tên các dòng chú thích
  const cham1 = async (p, s) => { const o = typeof s === 'string' ? p.locator(s) : s; return await p.evaluate(() => navigator.maxTouchPoints > 0) ? typeof s === 'string' ? p.tap(s) : o.tap() : o.click(); };   // máy cảm ứng thì chạm, kẻo con chuột ảo nằm lại trên biểu đồ
  const chiBao = async (p, k) => { await cham1(p, '#bSet'); await cho(100); const o = p.locator(`#pSet [data-c=${k}]`); if (!(await o.isVisible())) { await cham1(p, k === 'ml' ? '#pSet [data-g=m] .gs' : '#pSet [data-g=tat] > summary'); await cho(350); } await cham1(p, o); await cho(200); await p.keyboard.press('Escape'); await cho(100); };   // bật, tắt trong bảng Chỉ báo (thứ đang tắt nằm trong nhóm Đang tắt)
  // thùng rác (từ bản 2.9): hai mục, mục nào cũng hỏi lại rồi mới xóa. kieu: 0 xóa hình mới vẽ, 1 xóa tất cả hình vẽ
  const xoaHinh = async (p, kieu = 1) => { await cham1(p, '#bClear'); await cho(120); await cham1(p, p.locator('#pXoa .xd').nth(kieu)); await cho(520); await cham1(p, '#pXoa .do'); await cho(200); };
  const soRSI = p => p.evaluate(() => { const r = [...document.querySelectorAll('.lg .lr')].find(r => r.firstChild.textContent === 'RSI'); return r ? r.querySelector('.pv').textContent : ''; });   // độ dài RSI đang dùng, ghi ở chú thích
  const MAC = 'ad atr dots e13 fi imp m pk rsi tp von', MACV = MAC.replace(' von', ' vol von');                                                                                                            // mặc định của BTCUSDT.P: A/D, kênh ATR, chấm SL, EMA 13, Force Index, Impulse, MACD, lệnh phân kỳ, RSI, bảng ATR, bảng nhập vốn (từ bản 3.4); MACV: bật thêm khối lượng
  const MAV = 'atr dots e13 imp m pk rsi tp von';                                                                                                                  // mặc định của hai mã vàng: không có Force Index, A/D
  // bảng ATR (từ bản 2.2): chữ của từng dòng, dòng đã mờ thì thêm chữ mờ; kenhDo: EMA 26 và ATR 13 của từng nến, tính riêng để đối chiếu
  const bangATR = p => p.evaluate(() => [...document.querySelectorAll('.bt tr')].map(r => [...r.children].filter(x => !x.hidden).map(x => x.textContent).join(' ').trim() + (r.classList.contains('roi') ? ' mờ' : '')).join(' | '));
  const kenhDo = R => { let e = 0, a = 0; return R.map((r, i) => { const tr = i ? Math.max(r[2], R[i - 1][4]) - Math.min(r[3], R[i - 1][4]) : r[2] - r[3]; e = i < 26 ? (e * i + r[4]) / (i + 1) : e + (r[4] - e) * 2 / 27; a = i < 13 ? (a * i + tr) / (i + 1) : a + (tr - a) / 13; return i < 25 ? null : [e, a]; }); };
  const phan = (so, nhom) => Promise.all(Object.keys(nhom).filter(k => !process.env.PHAN || process.env.PHAN.split(',').includes(k)).map(k => nhom[k]().catch(e => dung('nhóm ' + so + ', ' + k + ' chạy hết', false, e.message.split('\n')[0]))));   // PHAN=a,b: chỉ chạy vài phần của nhóm
  const sach = (ten, p) => dung(ten + ': không lỗi mã', p.loi.length === 0, p.loi.length ? p.loi.join(' | ') : undefined);

  /* các lệnh phân kỳ MACD của BTCUSDT.P từ ngày có hợp đồng: ngày vào, 1 mua hay -1 bán, giá vào, SL, ngày xong lệnh, ba mốc TP [giá, ngày chạm], lời cả lệnh;
     tính bằng chương trình Python viết riêng (kiem-app-29.py) trên chính tệp nến của app */
  const LENH = [
    ['2019-10-25', 1, 8650, 7785, '2019-10-26', [[8716, '2019-10-26'], [9153, '2019-10-26'], [9589, '2019-10-26']], '6,3'],
    ['2019-12-18', 1, 7277, 6507, '2020-01-14', [[7749, '2020-01-06'], [8121, '2020-01-07'], [8494, '2020-01-14']], '12,1'],
    ['2020-02-17', -1, 9716, 10453, '2020-03-08', [[9167, '2020-02-26'], [8775, '2020-02-26'], [8384, '2020-03-08']], '10,1'],
    ['2021-04-16', -1, 61425, 67668, '2021-04-18', [[55851, '2021-04-18'], [52988, '2021-04-18'], [50124, '2021-04-18']], '14,2'],
    ['2021-06-23', 1, 33649, 26543, '2021-07-26', [[40356, '2021-07-26'], [43648, '2021-07-26'], [46940, '2021-07-26']], '30,7'],
    ['2021-07-18', 1, 31767, 26910, '2021-07-26', [[35498, '2021-07-26'], [37360, '2021-07-26'], [39222, '2021-07-26']], '18,2'],
    ['2021-09-07', -1, 46864, 52175, '2021-10-01', [[44859, '2021-09-08'], [42018, '2021-09-21'], [39176]], '6,0'],
    ['2021-11-12', -1, 64156, 70218, '2021-12-03', [[58752, '2021-11-16'], [55646, '2021-11-19'], [52540, '2021-12-03']], '13,7'],
    ['2022-08-09', -1, 23140, 25550, '2022-08-28', [[21699, '2022-08-19'], [20658, '2022-08-26'], [19617, '2022-08-28']], '11,2'],
    ['2022-08-14', -1, 24294, 26639, '2022-08-26', [[22181, '2022-08-19'], [21151, '2022-08-19'], [20122, '2022-08-26']], '13,4'],
    ['2023-02-21', -1, 24443, 26154, '2023-03-09', [[22044, '2023-03-03'], [21059, '2023-03-09'], [20074, '2023-03-09']], '14,3'],
    ['2023-04-17', -1, 29420, 31444, '2023-06-05', [[27546, '2023-04-21'], [26598, '2023-05-12'], [25651, '2023-06-05']], '9,9'],
    ['2024-01-12', -1, 42789, 46841, '2024-01-28', [[41323, '2024-01-18'], [38846, '2024-01-23'], [36369]], '5,3'],
    ['2024-09-09', 1, 57010, 51655, '2024-09-27', [[61015, '2024-09-17'], [63626, '2024-09-19'], [66236, '2024-09-27']], '12,1'],
    ['2024-12-18', -1, 100181, 107887, '2025-01-15', [[93838, '2024-12-20'], [89624, '2025-01-13'], [85410]], '6,5'],
    ['2025-04-09', 1, 82588, 74449, '2025-05-01', [[87618, '2025-04-21'], [91856, '2025-04-22'], [96094, '2025-05-01']], '11,7'],
    ['2025-06-12', -1, 105610, 111611, '2025-06-23', [[102556, '2025-06-20'], [99615, '2025-06-22'], [96674]], '3,4'],
    ['2025-08-14', -1, 118242, 124315, '2025-08-30', [[113756, '2025-08-19'], [110526, '2025-08-24'], [107296, '2025-08-30']], '6,8'],
    ['2025-09-03', 1, 111660, 105652, '2025-10-03', [[115916, '2025-09-12'], [118925, '2025-10-02'], [121934, '2025-10-03']], '6,8'],
    ['2025-12-19', 1, 88100, 80476, '2026-01-20', [[94054, '2026-01-05'], [97856, '2026-01-14'], [101658]], '6,9'],
    ['2026-05-17', -1, 77430, 82023, '2026-06-01', [[76286, '2026-05-18'], [74132, '2026-05-28'], [71979, '2026-06-01']], '4,5'],
    ['2026-07-04', 1, 63115, 58600, '2026-08-19', [[65236, '2026-07-15'], [67451, '2026-08-19'], [69666, '2026-08-19']], '7,2'],
    ['2026-09-28', -1, 83461, 87963, '2026-11-08', [[78330, '2026-10-29'], [76043, '2026-11-04'], [73755, '2026-11-08']], '9,2']];

  /* nhãn B, S trên biểu đồ (nhóm 15, 20) */
  const gan = (a, b, d) => Math.abs(a - b) <= d, nm = (d, nam) => { const [a, b, g] = d.split('-').map(Number); return `${g}/${b}` + (nam ? '/' + a : ''); }, sg = so => new Intl.NumberFormat('vi-VN').format(so);
  const ke = ([d, ch, E, S, x, tp, loi]) => `${ch > 0 ? 'Mua' : 'Bán'} ${nm(d, 1)} ở ${sg(E)}, SL ${sg(S)}. ${tp.filter(m => m[1]).map((m, i) => `TP${i + 1} ${nm(m[1])} ở ${sg(m[0])}`).join(', ')}.${tp[2][1] ? '' : ` Phần còn lại về giá vào ${nm(x)}.`} Cả lệnh lời ${loi}%.`;   // câu app kể khi bấm vào nhãn
  // chạy trước mã của app (nhóm 15, 20): đặt sẵn dữ liệu k trong máy, giữ biểu đồ ở __bd, ghi lại mọi chữ và nét đứt đã vẽ
  const GHI = k => {
    localStorage.setItem('trading-app:an-dong-cai', '1'); for (const x in k) if (localStorage.getItem(x) === null) localStorage.setItem(x, k[x]);
    let L; Object.defineProperty(window, 'LightweightCharts', { configurable: true, get: () => L, set: v => { L = { ...v, createChart: (...a) => (window.__bd = v.createChart(...a)) }; } });
    const P = CanvasRenderingContext2D.prototype, f = P.fillText, s = P.stroke, xoa = P.clearRect; window.__chu = new Set(); window.__dut = new Set(); window.__ve = new Map();   // mọi chữ đã viết lên biểu đồ, màu của các nét đứt 5-3 (đường phân kỳ), các nhãn B, S của lần vẽ sau cùng (giữa nhãn, bề ngang)
    P.clearRect = function (...a) { __ve.delete(this.canvas); return xoa.apply(this, a); };
    P.fillText = function (t, x, y, ...a) { __chu.add(String(t)); if (/^[BS]\??$/.test(t)) { const w = this.measureText(t).width + 12; if (!__ve.has(this.canvas)) __ve.set(this.canvas, []); __ve.get(this.canvas).push({ t, x: x - 6 + w / 2, y: y - .5, w }); } return f.call(this, t, x, y, ...a); }; P.stroke = function (...a) { if (this.getLineDash().join() === '5,3') __dut.add(this.strokeStyle); return s.apply(this, a); };
  };
  // các nhãn B, S đang vẽ: chỗ đã viết chữ (__ve), và phải thấy đúng màu nhãn dọc hai mép trên ảnh chụp (26 điểm), tức là không bị thứ gì che; nhat: nhãn nhạt của nến chưa đóng, đường kênh phía sau còn thấy qua nên chỉ cần hơn nửa. Trả về giữa nhãn, tính từ góc ô giá
  const docNhan = async (p, nhat) => { const V = await p.evaluate(() => [...__ve.values()].flat()), anh = (await p.locator('#chart').screenshot()).toString('base64'); return p.evaluate(async ([anh, nhat, V]) => {
    const im = await createImageBitmap(await (await fetch('data:image/png;base64,' + anh)).blob()), cv = new OffscreenCanvas(im.width, im.height), g = cv.getContext('2d'); g.drawImage(im, 0, 0);
    const k = im.width / document.querySelector('#chart').getBoundingClientRect().width, toi = matchMedia('(prefers-color-scheme: dark)').matches, nen = toi ? [19, 23, 34] : [255, 255, 255], goc = { B: toi ? [34, 171, 148] : [8, 153, 129], S: toi ? [247, 82, 95] : [242, 54, 69] };
    const thay = q => { const m = goc[q.t[0]].map((v, i) => nhat ? v * .6 + nen[i] * .4 : v), d = q.w / 2 - 3.5; let n = 0; for (let b = -6; b <= 6; b++) for (const a of [-d, d]) { const c = g.getImageData(Math.round((q.x + a) * k), Math.round((q.y + b) * k), 1, 1).data; if (m.every((v, i) => Math.abs(c[i] - v) < (nhat ? 16 : 9))) n++; } return n >= (nhat ? 14 : 25); };
    return V.filter(q => q.t.endsWith('?') === !!nhat && thay(q)).map(q => ({ ten: q.t[0], x: q.x, y: q.y, w: q.w })).sort((a, b) => a.x - b.x);
  }, [anh, nhat, V]); };
  // so các nhãn thấy trên ảnh với danh sách lệnh (chi: ngày → số thứ tự nến trên biểu đồ, hang: ngày → nến): đúng nến, đúng phía, không thừa, không thiếu; ds: các lệnh phải thấy. Nhãn cách nến 18,5 điểm; đè lên nhãn cùng phía của lệnh trước thì phải nằm xa nến thêm từng nấc 20 điểm
  const soNhanVe = async (p, ds, nhat, chi, hang) => {
    const N = await docNhan(p, nhat), W = await p.evaluate(() => __bd.timeScale().width()), kieu = await p.evaluate(() => __bd.panes()[0].getSeries().some(s => s.seriesType() === 'Candlestick')), r = (N[0] || { w: 19.5 }).w;
    const mong = await p.evaluate(ds => { const s = __bd.panes()[0].getSeries().find(s => s.seriesType() === 'Candlestick') || __bd.panes()[0].getSeries().at(-1); return ds.map(([i, g]) => [__bd.timeScale().logicalToCoordinate(i), s.priceToCoordinate(g)]); }, ds.map(e => { const r = hang(e[0]); return [chi(e[0]), kieu ? e[1] > 0 ? r[3] : r[2] : r[4]]; }));
    const M = []; ds.forEach((e, i) => { const x0 = mong[i][0], d = e[1]; if (x0 <= -20 || x0 >= W + 20) return; const m = { ten: d > 0 ? 'B' : 'S', d, x0, x: Math.min(Math.max(x0, r / 2 + 1), W - r / 2 - 1), y: mong[i][1] + d * 18.5 }; for (let q; (q = M.find(q => q.d === d && Math.abs(q.x - m.x) < r && Math.abs(q.y - m.y) < 19));) m.y = q.y + d * 20; M.push(m); });
    const dung1 = (m, n) => m.ten === n.ten && gan(n.x, m.x, 2.5) && gan(n.y, m.y, 3), trong = M.filter(m => m.x0 >= 0 && m.x0 <= W), sai = trong.filter(m => !N.some(n => dung1(m, n))), thua = N.filter(n => !M.some(m => dung1(m, n)));
    const de = N.filter((a, i) => N.some((b, k) => k > i && Math.abs(a.x - b.x) < (a.w + b.w) / 2 - .5 && Math.abs(a.y - b.y) < 18.5));   // hai nhãn đè nhau
    return { ok: !sai.length && !thua.length && !de.length && N.length >= trong.length, thay: N.length, phai: trong.length, sai: [...sai.map(m => 'thiếu ' + m.ten + ' ' + m.x.toFixed(0) + ',' + m.y.toFixed(0)), ...thua.map(m => 'thừa ' + m.ten + ' ' + m.x.toFixed(0) + ',' + m.y.toFixed(0)), ...de.map(m => 'đè nhau ' + m.ten + ' ' + m.x.toFixed(0) + ',' + m.y.toFixed(0))].join(' '), get M() { return M; } }; };

  /* 1. mở app, đổi mã, đổi khung, các bảng, vẽ bằng cảm ứng, phát lại */
  const nhom1 = async () => {
    const C = choGia(), [c, p] = await moi(C), hom = ngay(C.now);
    await p.goto(URL0); await xong(p); await cho(1500);
    dung('mở lần đầu: có nến hôm nay', (await tx(p)).startsWith(up(C.now)), await tx(p));
    const s = await luu(p, 'btc');
    dung('giữ trong máy, hôm qua là nến đóng gần nhất', s.closed === hom - DAY && s.src === 'that');
    dung('hỏi Binance từ đúng nến đã đóng gần nhất', C.goi[0].cua === 'fapi' && C.goi[0].from === goc.BTCUSDT.last_closed);
    dung('lấy cả XAUUSD, XAUUSDT.P', !!(await luu(p, 'xau')) && !!(await luu(p, 'xauusdt')));
    dung('mặc định chỉ hiện RSI, MACD, kênh ATR, bảng ATR, chấm SL, EMA 13, Impulse, lệnh phân kỳ', (await dangBat(p)) === MAC, await dangBat(p));
    dung('không tràn ngang', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const nut = await p.locator('#upd').boundingBox(), dong = await p.locator('#upd').evaluate(e => [e.scrollWidth <= e.clientWidth, e.innerText, e.querySelectorAll('svg').length].join());
    dung('góc trên ghi đủ "Update ngày/tháng/năm", đủ to để chạm, không bị cắt, không còn nút tròn', dong === `true,${up(C.now)},0` && nut.height >= 30 && nut.width >= 90 && nut.x + nut.width <= p.viewportSize().width, `${dong} ; ${Math.round(nut.width)} x ${nut.height}`);
    await chup(p, '1-btc');
    await p.tap('[data-sym=xau]'); await cho(900); await chup(p, '2-vang');
    dung('đổi sang vàng', (await p.locator('.lg .tt').first().textContent()) === 'XAUUSD · 1D · OKX', await p.locator('.lg .tt').first().textContent());
    for (const tf of ['1w', '1M', '1d']) { await p.tap(`[data-tf="${tf}"]`); await cho(500); if (tf === '1w') await chup(p, '3-vang-tuan'); }
    await p.tap('[data-sym=btc]'); await cho(700);

    await p.tap('#bSet'); await cho(200);
    dung('mở bảng Chỉ báo; không còn nút fx', await p.locator('#pSet').isVisible() && !(await p.locator('#bInd, #pInd').count()));
    await p.keyboard.press('Escape'); await cho(200);
    dung('đóng bảng bằng nút Quay lại (Esc)', !(await p.locator('#pSet').isVisible()));
    await p.tap('#bSet'); await cho(250); await chup(p, '5-thong-so');
    dung('bảng Chỉ báo vừa màn hình', await p.evaluate(() => { const r = document.querySelector('#pSet').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; }));
    await p.tap('#pClose'); await p.tap('#bHelp'); await cho(250); await chup(p, '6-huong-dan'); await p.tap('#hClose');

    const keo = await keoVoi(c, p), hinh = () => p.evaluate(() => JSON.parse(localStorage.getItem('btcusdt-binance-chart:v1:draw') || '{"items":[]}').items);
    await p.tap('[data-tool=hline]'); await p.touchscreen.tap(180, 240); await cho(200);
    let h = await hinh();
    dung('kẻ đường ngang', h.length === 1 && h[0].type === 'hline');
    const g0 = h[0].a.p;
    await p.tap('[data-tool=cursor]'); await p.touchscreen.tap(120, 340); await cho(200);   // từ 3.2 vẽ xong vẫn cầm bút: về con trỏ, rồi chạm chỗ trống để bỏ chọn
    await keo(200, 240, 200, 300);
    dung('kéo khi chưa chọn: hình đứng yên', (await hinh())[0].a.p === g0);
    await p.touchscreen.tap(200, 240); await cho(250);
    dung('chạm thì chọn hình', await p.locator('#selbar').isVisible());
    await keo(200, 240, 200, 290);
    dung('đã chọn thì kéo được', (await hinh())[0].a.p < g0);
    await p.tap('#bUndo'); await cho(150);
    dung('hoàn tác', (await hinh())[0].a.p === g0);
    await p.tap('[data-tool=line]'); await p.touchscreen.tap(140, 250); await cho(200); await p.touchscreen.tap(220, 310); await cho(300);
    h = await hinh();
    dung('kẻ đường thẳng bằng hai lần chạm', h.length === 2 && h[1].type === 'line' && h[1].b.t > h[1].a.t);
    await chup(p, '7-duong-thang');
    await p.tap('#bClear'); await cho(150); const muc = await p.locator('#pXoa .xd b').allInnerTexts(); await p.locator('#pXoa .xd').nth(1).tap(); await cho(520); const hoi = await p.locator('#pXoa p').innerText(); await p.locator('#pXoa .tb', { hasText: 'Thôi' }).tap(); await cho(150);
    dung('thùng rác có hai mục; chọn rồi còn hỏi lại, bấm Thôi thì chưa xóa gì', muc.join(' | ') === 'Xóa hình mới vẽ | Xóa tất cả hình vẽ' && hoi === 'Xóa tất cả 2 hình vẽ của BTCUSDT.P, từ trước tới nay?' && (await hinh()).length === 2 && !(await p.locator('#pXoa').isVisible()), hoi);
    await xoaHinh(p); dung('đồng ý thì xóa hết', (await hinh()).length === 0);
    await p.tap('#bReplay'); await cho(200); await p.tap('#rGo'); await cho(300); await p.tap('#rFwd'); await cho(200); await chup(p, '8-phat-lai');
    dung('phát lại', (await p.locator('#rInfo').innerText()).includes('Đóng'));
    const dangPhat = await giaDong(p); C.buoc = 5; await cho(3800);
    dung('đang phát lại thì giá mới không chen vào', (await giaDong(p)) === dangPhat);
    await p.tap('#rExit'); await cho(300);
    dung('thoát phát lại thì thấy giá mới', (await giaDong(p)) === so(nen(C, 'BTCUSDT', hom)[4]), await giaDong(p));
    sach('nhóm 1', p); await c.close();
  };

  /* 2. giá chạy liên tục, bấm chữ Update để tải lại, qua ngày mới */
  const nhom2 = async () => {
    const C = choGia(), [c, p] = await moi(C), hom = ngay(C.now), keo = await keoVoi(c, p);
    await p.goto(URL0); await xong(p); await cho(1200);
    const g1 = await giaDong(p), t1 = await tx(p); await danh(p);
    const a1 = await p.locator('#wrap').screenshot(); C.buoc = 30;
    dung('để yên: giá tự chạy trong vài giây', await cho1(p, g => [...document.querySelectorAll('.lg')][0].querySelector('.lr .cg').previousElementSibling.textContent !== g, g1, 4500), g1 + ' → ' + await giaDong(p));
    dung('đúng giá Binance vừa trả', (await giaDong(p)) === so(nen(C, 'BTCUSDT', hom)[4]));
    dung('giờ lấy giá chạy theo', (await tx(p)) !== t1, t1 + ' → ' + await tx(p));
    await cho(300);
    dung('nến trên biểu đồ được vẽ lại, không dựng lại cả biểu đồ', !a1.equals(await p.locator('#wrap').screenshot()) && await conCu(p));
    await chup(p, '9-gia-chay');
    for (const tf of ['1w', '1M']) { await p.tap(`[data-tf="${tf}"]`); await cho(400); await danh(p); C.buoc += 3; await cho(3600); dung(`khung ${tf}: nến đang chạy cũng cập nhật`, (await giaDong(p)) === so(nen(C, 'BTCUSDT', hom)[4]) && await conCu(p)); }
    await p.tap('[data-tf="1d"]'); await cho(400);

    await keo(150, 330, 290, 332); await danh(p);
    dung('kéo biểu đồ: chữ auto tắt', (await p.getAttribute('#bAuto', 'aria-pressed')) === 'false');
    C.buoc++; await cho(3600);
    dung('đang xem đoạn cũ: giá chạy mà khung không nhảy', (await p.getAttribute('#bAuto', 'aria-pressed')) === 'false' && await conCu(p) && (await giaDong(p)) === so(nen(C, 'BTCUSDT', hom)[4]));

    C.goi = []; await p.tap('#upd');
    dung('bấm chữ Update: chữ nhấp nháy ngay', await p.locator('#upd').evaluate(e => e.classList.contains('busy') && getComputedStyle(e).animationName === 'nhay'));
    await cho(500);
    dung('bấm chữ Update: lấy lại 90 nến', C.goi[0].from === hom - 91 * DAY && C.goi[0].lim >= 93, vn(C.goi[0].from));
    dung('bấm chữ Update: dựng lại cả biểu đồ, giữ đoạn đang xem', !(await conCu(p)) && (await p.getAttribute('#bAuto', 'aria-pressed')) === 'false');
    dung('bấm chữ Update: có báo', /Đã tải lại từ Binance lúc \d\d:\d\d:\d\d/.test(await p.locator('#hint').innerText()), await p.locator('#hint').innerText());
    await chup(p, '10-tai-lai'); await cho(700);
    dung('tải xong thì hết nhấp nháy', await p.locator('#upd').evaluate(e => !e.classList.contains('busy') && getComputedStyle(e).animationName === 'none'));
    for (let i = 0; i < 6; i++) p.tap('#upd').catch(() => {}); await cho(1800);
    dung('bấm liên tiếp: không kẹt', !(await p.evaluate(() => document.querySelector('#upd').classList.contains('busy'))));
    await p.tap('#bAuto'); await cho(300);

    // câu trả lời cũ về trễ thì không được đè số mới
    C.tre = 1200; C.buoc = 40; const cham = p.evaluate(() => Nen.update('btc').then(D => D.c[D.N - 1])); await cho(150);
    C.buoc = 50; const nhanh = await p.evaluate(() => Nen.update('btc').then(D => D.c[D.N - 1]));
    dung('câu trả lời cũ về trễ không đè số mới', (await cham) === nhanh && nhanh === nen(C, 'BTCUSDT', hom)[4]);

    // app bị che thì thôi hỏi, giữ số mới nhất; hiện lại thì hỏi ngay
    await an(p, true); await cho(200); const giu = await luu(p, 'btc'); C.goi = []; await cho(4000);
    dung('app bị che: thôi hỏi Binance, số mới nhất đã giữ trong máy', C.goi.length === 0 && giu.rows[giu.rows.length - 1][4] === nen(C, 'BTCUSDT', hom)[4]);
    C.buoc = 60; await an(p, false); await cho(700);
    dung('app hiện lại: lấy giá ngay', (await giaDong(p)) === so(nen(C, 'BTCUSDT', hom)[4]));

    // 7 giờ sáng: nến hôm trước đóng, nến mới mở
    await danh(p); C.now += DAY; C.buoc = 0;
    dung('qua ngày: tự có nến mới', await cho1(p, d => document.querySelector('#upd').textContent.startsWith(d), up(C.now), 5000), await tx(p));
    await cho(300); await an(p, true); const s = await luu(p, 'btc'); await an(p, false);
    dung('qua ngày: nến hôm trước là số lúc đóng cửa', s.closed === hom && s.rows.find(r => r[0] === hom)[5] === 99999 && s.rows[s.rows.length - 1][0] === hom + DAY);
    dung('qua ngày: vẫn ở khung mặc định', (await p.getAttribute('#bAuto', 'aria-pressed')) === 'true');
    await chup(p, '11-qua-ngay');
    sach('nhóm 2', p); await c.close();
  };

  /* 3. mất mạng rồi có lại; ba ngày sau mở lại */
  const nhom3 = async () => {
    const C = choGia(); let [c, p] = await moi(C);
    await p.goto(URL0); await xong(p); await cho(1500);
    await p.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 15000 });
    C.fapi = C.www = C.spot = 'dut'; await c.setOffline(true); await p.reload(); await xong(p); await cho(500);
    dung('mất mạng vẫn mở được, có cảnh báo', (await tx(p)).includes('chưa có giá mới') && await p.locator('#upd.warn').count() === 1, await tx(p));
    dung('mất mạng vẫn còn nến lần trước', (await tx(p)).startsWith(up(C.now)));
    await chup(p, '12-mat-mang');
    C.fapi = C.www = C.spot = 'ok'; await c.setOffline(false);
    dung('có mạng lại thì tự lấy ngay', await cho1(p, coGia, null, 3000), await tx(p));
    // sóng rớt vài giây mà máy vẫn tưởng còn mạng
    C.fapi = C.www = C.spot = 'dut'; await cho(5000);
    dung('sóng rớt vài giây: chưa báo vội', await p.locator('#upd.warn').count() === 0, await tx(p));
    C.fapi = C.www = C.spot = 'ok'; C.goi = []; await cho1(p, () => 0, null, 1); await cho(9000);
    dung('sóng có lại: hỏi thẳng Futures, không dùng số tạm', C.goi.length > 0 && C.goi.every(g => g.cua === 'fapi') && !/tạm tính/.test(await tx(p)), C.goi.map(g => g.cua).join(' '));

    const cu = await luu(p, 'btc'), t0 = ngay(C.now); C.now += 3 * DAY;
    await p.clock.install({ time: C.now * 1000 }); await p.reload(); await xong(p); await cho(800);
    const s = await luu(p, 'btc'), dong = s.rows.find(r => r[0] === t0), chay = cu.rows.find(r => r[0] === t0);
    dung('ba ngày sau: đủ ngày, liền nhau', s.rows.every((r, i, a) => !i || r[0] - a[i - 1][0] === DAY) && s.closed === t0 + 2 * DAY, await tx(p));
    dung('nến lúc trước còn đang chạy nay là số lúc đóng', dong[5] === 99999 && chay[5] < 999);
    sach('nhóm 3', p); await c.close();

    // số liệu hỏng thì không nhận
    const X = choGia(); X.fapi = X.www = X.spot = 'hong'; [c, p] = await moi(X); await c.route('https://data.binance.vision/**', r => r.abort());
    await p.goto(URL0); await xong(p); await cho(300);
    dung('số liệu hỏng: không nhận, vẫn mở được', (await luu(p, 'btc')) === null && (await tx(p)).includes('chưa có giá mới'), await tx(p));
    await c.close();
  };

  /* 4. cửa chính bị chặn hoặc treo thì qua cửa thứ hai */
  const nhom4 = async () => {
    const C = choGia(); C.fapi = 'chan'; let [c, p] = await moi(C);
    await p.goto(URL0); await xong(p); await cho(3500);
    dung('fapi bị chặn: lấy số thật qua www.binance.com', (await luu(p, 'btc')).src === 'that' && C.goi.some(g => g.cua === 'www') && !C.goi.some(g => g.cua === 'spot') && await p.locator('#upd.warn').count() === 0, await tx(p));
    await c.close();
    const T = choGia(); T.fapi = 'treo'; [c, p] = await moi(T); const t0 = Date.now();
    await p.goto(URL0); await xong(p);
    dung('fapi treo: chừng 3 giây là có giá qua cửa kia', Date.now() - t0 < 5000 && (await tx(p)).startsWith(up(T.now)) && !/tạm|chưa/.test(await tx(p)), (Date.now() - t0) + ' ms');
    T.goi = []; await cho(3600);
    dung('các lần sau hỏi thẳng cửa đang chạy', T.goi.length > 0 && T.goi.filter(g => g.sym === 'BTCUSDT').every(g => g.cua === 'www'), T.goi.map(g => g.cua).join(' '));
    await c.close();
  };

  /* 5. không vào được Futures: kho và giá giao ngay gọi thật; vào lại được thì về số thật */
  const nhom5 = async () => {
    const C = choGia(); C.fapi = C.www = 'chan'; C.spot = 'that'; const [c, p] = await moi(C);
    const cu = goc.BTCUSDT.rows.slice(0, -5), dongCu = cu.at(-1)[0]; await c.route('**/data/btcusdt-1d.json', r => r.fulfill({ json: { ...goc.BTCUSDT, last_closed: dongCu, rows: cu } }));   // tệp gốc bớt 5 ngày cuối, để nến đã đóng phải lấy ở kho thật
    await p.goto(URL0); await xong(p); await cho(2500);
    const s = await luu(p, 'btc'), x = await luu(p, 'xau'), hom = ngay(C.now), cuoi = s.rows[s.rows.length - 1];
    dung('Futures bị chặn: vẫn có nến hôm nay, ghi rõ giá tạm tính', (await tx(p)).startsWith(up(C.now)) && (await tx(p)).includes('tạm tính') && await p.locator('#upd.warn').count() === 1, await tx(p));
    dung('nến đã đóng lấy từ kho thật', s.src === 'tam' && s.closed > dongCu && s.closed < hom && s.rows.find(r => r[0] === s.closed)[5] > 0, 'kho tới ' + vn(s.closed));
    dung('đủ ngày tới hôm nay, cả vàng', cuoi[0] === hom && x.rows[x.rows.length - 1][0] === vCuoi(C.now) && x.rows.every((r, i, a) => !i || r[0] === vSau(a[i - 1][0])) && s.rows.every((r, i, a) => !i || r[0] - a[i - 1][0] === DAY), `BTC ${cuoi[4]}, vàng ${x.rows[x.rows.length - 1][4]}`);
    await chup(p, '13-gia-tam');
    // chợ giả có giá giao ngay thấp hơn đúng 1%: nhân tỉ lệ xong phải ra đúng giá hợp đồng
    C.spot = 'ok'; const g = await p.evaluate(async () => { const D = await Nen.update('btc'); return [D.c[D.N - 1], D.t[D.N - 1], D.tam]; });
    const k = s.rows.find(r => r[0] === s.closed)[4] / nen(C, 'BTCUSDT', s.closed)[4], mong = nen(C, 'BTCUSDT', hom)[4] * k;
    dung('nhân tỉ lệ đúng', g[1] === hom && g[2] && Math.abs(g[0] / mong - 1) < 1e-5, g[0] + ' so với ' + mong.toFixed(2));
    C.fapi = C.www = 'ok';
    dung('vào lại được Futures: tự về số thật', await cho1(p, coGia, null, 40000), await tx(p));
    dung('số thật đè lên số tạm', (await giaDong(p)) === so(nen(C, 'BTCUSDT', hom)[4]));
    sach('nhóm 5', p); await c.close();
  };

  /* 7. mặc định chỉ hiện RSI, MACD, kênh ATR, chấm SL, EMA 13, Impulse; máy đang bật thứ khác từ bản cũ thì được đưa về mặc định một lần */
  const nhom7 = async () => {
    const [c, p] = await moi(choGia()), cu = () => ({ tf: '1d', type: 'candle', show: { f: true, m: true, s: false, rsi: true, sma: true, vol: true, atr: true, dots: true, en: true }, p: { rsi: 10 }, o: {}, log: false });
    await c.addInitScript(o => { if (!localStorage.getItem('btcusdt-binance-chart:v2')) localStorage.setItem('btcusdt-binance-chart:v2', o); }, JSON.stringify({ v: 2, sym: 'btc', magnet: false, color: 'red', per: { btc: cu(), xau: cu() } }));
    await p.goto(URL0); await xong(p); await cho(300);
    dung('máy dùng bản cũ: về đúng các thứ mặc định', (await dangBat(p)) === MAC, await dangBat(p));
    dung('chú thích không có khối lượng', (await chuThich(p)) === 'BTCUSDT.P · 1D · Binance | Lệnh | Impulse | Kênh ATR | EMA 13 | Chấm SL | MACD | Force Index | A/D | RSI', await chuThich(p));
    dung('thông số cũ giữ nguyên', (await soRSI(p)) === '10');
    await chiBao(p, 'vol');
    dung('bật khối lượng trong menu thì hiện', /Khối lượng/.test(await chuThich(p)));
    await p.tap('[data-sym=xau]'); await cho(900); dung('vàng cũng về mặc định', (await dangBat(p)) === MAV, await dangBat(p)); await p.tap('[data-sym=btc]'); await cho(500);
    await p.reload(); await xong(p); await cho(300);
    dung('mở lại: khối lượng tự bật vẫn còn, không bị đưa về lần nữa', (await dangBat(p)) === MACV, await dangBat(p));
    const mat = () => p.evaluate(() => [...document.querySelectorAll('.lg')].map(l => [...l.querySelectorAll('.lr+.lr .lb')].filter(b => b.offsetWidth).length)[0]), m0 = await mat(); await chiBao(p, 'tp'); const m1 = await mat();
    dung('điện thoại: có bảng ATR thì chú thích bỏ con mắt cho gọn, tắt bảng thì con mắt về lại', m0 === 0 && m1 === 5, m0 + ' rồi ' + m1);
    await p.locator('.lg .lr:has-text("Khối lượng") .lb').first().tap(); await cho(300);
    dung('bấm con mắt của khối lượng: mất hẳn dòng', !/Khối lượng/.test(await chuThich(p)));
    await p.locator('.lg .lr:has-text("Chấm SL") .lb').first().tap(); await cho(300);
    dung('bấm con mắt của chấm SL: còn dòng mờ để bật lại', /Chấm SL/.test(await chuThich(p)) && (await dangBat(p)) === 'ad atr e13 fi imp m pk rsi von');
    sach('nhóm 7', p); await c.close();
  };

  /* 8. vẽ, kéo mũi tên: độ to nhỏ của nét, đường dóng nét đứt dọc qua mọi ô */
  const nhom8 = async () => {
    const [c, p] = await moi(choGia(), { viewport: { width: 384, height: 780 } }), cdp = await c.newCDPSession(p);     // cỡ S24 Plus
    const cham = (type, ...pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
    const di = async (x0, y0, x1, y1) => { for (let i = 1; i <= 8; i++) { await cham('touchMove', [x0 + (x1 - x0) * i / 8, y0 + (y1 - y0) * i / 8]); await cho(16); } await cho(120); };
    const nhac = async () => { await cham('touchEnd'); await cho(200); };
    const hinh = () => p.evaluate(() => JSON.parse(localStorage.getItem('btcusdt-binance-chart:v1:draw') || '{"items":[]}').items);
    const cuoi = async () => (await hinh()).pop(), so1 = h => Math.round((h.b.t - h.a.t) / DAY), nets = p.locator('#nets'), bam = w => p.tap(`#nets [data-w="${w}"]`);
    const chon = () => p.evaluate(() => [...document.querySelectorAll('#nets [aria-pressed=true]')].map(b => b.dataset.w).join(' '));
    // đo trên ảnh chụp, ở cột quanh x (lệch tối đa 3 điểm), từng ô từ trên xuống: tỉ lệ nét đứt màu cam so với một đường dóng đủ; số cuối: phần trục thời gian là nền đen (nhãn ngày)
    const dut = async x => {
      const anh = (await p.screenshot()).toString('base64');
      return p.evaluate(async ([anh, x]) => {
        const im = await createImageBitmap(await (await fetch('data:image/png;base64,' + anh)).blob()), cv = new OffscreenCanvas(im.width, im.height), g = cv.getContext('2d'); g.drawImage(im, 0, 0);
        const k = im.width / innerWidth, o = [...document.querySelectorAll('#chart tr')].map(r => r.getBoundingClientRect()).filter(r => r.height > 20);
        return o.map((r, i) => {
          let nhat = 0;
          for (let q = Math.round((x - 3) * k); q <= (x + 3) * k; q++) {
            const d = g.getImageData(q, Math.round(r.top * k), 1, Math.round(r.height * k)).data; let n = 0, dai = 0, den = 0;
            for (let j = 0; j <= d.length; j += 4) {
              if (j < d.length && d[j] > 200 && d[j] - d[j + 1] > 25 && d[j + 1] - d[j + 2] > 25) dai++; else { if (dai >= 6 && dai <= 14) n++; dai = 0; }
              if (j < d.length && d[j] < 40 && d[j + 1] < 45 && d[j + 2] < 60) den++;
            }
            nhat = Math.max(nhat, i === o.length - 1 ? den / (d.length / 4) : n / (r.height / 9));
          }
          return +nhat.toFixed(2);
        });
      }, [anh, x]);
    };
    // chú thích, nến, cột MACD và chính mũi tên che bớt nên không đòi đủ 100%
    const du = a => a.length === 4 && a.slice(0, 3).every(v => v >= 0.4), het = a => a.slice(0, 3).every(v => v < 0.2) && a[3] < 0.4;
    const rsi = () => p.locator('.lg .c-rsi').innerText(), auto = () => p.getAttribute('#bAuto', 'aria-pressed');
    await c.addInitScript(() => { const k = 'btcusdt-binance-chart:v2'; localStorage.setItem('trading-app:an-dong-cai', '1'); if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify({ v: 2, def: 2, sym: 'btc', per: { btc: { show: { fi: false, ad: false } } } })); });   // dòng mời cài hiện ra giữa chừng thì xê biểu đồ; ở đây đo trên ba ô giá, MACD, RSI, còn đủ năm ô thì nhóm 24 lo
    await p.goto(URL0); await xong(p); await cho(600);
    dung('chưa cầm bút: không có nút nét', !(await nets.isVisible()));
    await p.tap('[data-tool=arrow]'); await cho(150);
    const o4 = await p.locator('#nets [data-w]').evaluateAll(b => b.map(e => { const r = e.getBoundingClientRect(); return r.width >= 30 && r.height >= 30 && r.left >= 0 && r.bottom <= innerHeight; }));
    dung('cầm bút mũi tên: 4 nút nét, đủ to để chạm, mặc định nét mảnh nhất', o4.length === 4 && o4.every(Boolean) && (await chon()) === '1', await chon());
    await chup(p, '17-cam-but');
    await bam(3.5); dung('chọn nét trước khi vẽ', (await chon()) === '3.5');

    const r0 = await rsi(); let a;
    await cham('touchStart', [100, 520]); await cho(120);
    dung('vừa đặt tay: có đường dóng ở mọi ô', du(a = await dut(100)), a);
    await di(100, 520, 190, 500);
    dung('đang kéo: nét đứt dọc qua ô giá, MACD, RSI, có nhãn ngày ở trục', du(a = await dut(190)) && a[3] > 0.5, a);
    dung('đang kéo: đầu đứng yên có đường dóng mờ, không nhãn ngày', du(a = await dut(100)) && a[3] < 0.4, a);
    dung('đang kéo: không có gì che nến, chú thích ghi số của nến đang dóng', !(await p.locator('#hint').isVisible()) && !(await p.locator('#selbar').isVisible()) && (await rsi()) !== r0, r0 + ' → ' + await rsi());
    await chup(p, '18-dang-keo'); await nhac();
    let h = await cuoi(); const n1 = so1(h);                                                                            // kéo ngang 90 điểm được n1 nến
    dung('nhấc tay: mũi tên màu cam, đúng nét đã chọn, đường dóng mất, chú thích về nến cuối', h.type === 'arrow' && h.pane === 'm' && h.w === 3.5 && h.color === 'amber' && het(a = await dut(190)) && (await rsi()) === r0, a);
    await chup(p, '19-ve-xong');

    dung('vẽ xong: nút nét vẫn hiện để đổi', await nets.isVisible() && (await chon()) === '3.5');
    await bam(5.5); dung('đổi nét của mũi tên đang chọn', (await cuoi()).w === 5.5); await chup(p, '20-net-rat-to');
    await p.tap('#bUndo'); await cho(100); dung('hoàn tác đổi nét', (await cuoi()).w === 3.5);
    await p.tap('[data-tool=cursor]'); await p.touchscreen.tap(145, 510); await cho(200);
    dung('chạm mũi tên cũ: thanh màu và nút nét đúng cỡ', await p.locator('#selbar').isVisible() && (await chon()) === '3.5');

    const c0 = await cuoi();
    await cham('touchStart', [190, 500]); await cho(700);                                                                // giữ lâu rồi mới kéo
    dung('giữ tay ở đầu mũi tên: đường dóng hiện ngay', du(a = await dut(190)), a);
    await di(190, 500, 230, 480);
    dung('kéo đầu mũi tên: đường dóng đi theo, thanh màu cất đi', du(a = await dut(230)) && a[3] > 0.5 && !(await p.locator('#selbar').isVisible()), a);
    await chup(p, '21-keo-dau');
    await cham('touchStart', [230, 480], [80, 300]); await cho(60); await cham('touchMove', [230, 480], [110, 330]); await cho(60); await cham('touchMove', [230, 480], [140, 350]); await cho(60);   // ngón thứ hai chạm nhầm
    await nhac(); h = await cuoi();
    dung('ngón tay khác chạm vào: mũi tên không nhảy', h.a.t === c0.a.t && Math.abs((h.b.t - c0.b.t) / DAY - n1 * 40 / 90) <= 1.5, (h.b.t - c0.b.t) / DAY + ' nến');
    dung('giữ lâu: không để lại dấu thập', het(a = await dut(230)) && (await rsi()) === r0 && await p.locator('#selbar').isVisible(), a);

    await cham('touchStart', [165, 490]); await di(165, 490, 185, 490); await chup(p, '22-doi-ca-mui-ten');
    a = await dut(120); const a2 = await dut(250); await nhac(); const h2 = await cuoi();
    dung('dời cả mũi tên: hai đầu cùng dóng, số nến giữ nguyên', du(a) && du(a2) && so1(h2) === so1(h) && h2.a.t > h.a.t, a + ' | ' + a2);

    // dấu thập còn lại từ lần giữ tay trước: bắt đầu vẽ thì cất, vẽ xong về con trỏ là kéo được biểu đồ ngay
    await p.touchscreen.tap(60, 420); await cho(700); await cham('touchStart', [220, 300]); await cho(700); await nhac();
    dung('giữ tay trên nến: dấu thập vẫn như cũ', (a = await dut(220))[3] > 0.5 && (await rsi()) !== r0, a);
    await p.tap('[data-tool=arrow]'); await p.touchscreen.tap(110, 250); await cho(150);
    dung('bấm điểm đầu: dấu thập cũ mất, có gợi ý bấm tiếp', (a = await dut(220))[3] < 0.4 && /đầu mũi tên/.test(await p.locator('#hint').innerText()), a);
    await cham('touchStart', [180, 330]); await di(180, 330, 200, 300); dung('giữ tay ở điểm cuối: có đường dóng', du(a = await dut(200)) && a[3] > 0.5, a); await nhac();
    h = await cuoi(); dung('nhấc tay mới chốt điểm cuối', (await hinh()).length === 2 && h.pane === 'price' && Math.abs(so1(h) - n1) <= 1, so1(h) + ' nến');
    dung('mũi tên sau lại là nét mảnh nhất, màu cam, dù lần trước đã chọn nét rất to', h.w === 1 && h.color === 'amber', h.w + ' ' + h.color);
    await p.tap('[data-tool=cursor]'); await cham('touchStart', [250, 420]); await di(250, 420, 150, 422); await nhac();
    dung('vẽ xong bấm con trỏ rồi vuốt biểu đồ: kéo được ngay, không còn dấu thập', (await auto()) === 'false' && (a = await dut(150))[3] < 0.4, a); await p.tap('#bAuto'); await cho(300);

    // chọn hình rồi đổi màu, đổi nét thì chỉ hình đó đổi; đường thẳng, đường ngang cũng bắt đầu bằng nét mảnh, màu cam; hình vẽ từ bản cũ (không có nét) giữ cỡ 2
    await p.tap('[data-tool=line]'); await cham('touchStart', [100, 640]); await di(100, 640, 200, 660); dung('đường thẳng cũng có đường dóng', du(a = await dut(200)), a); await nhac();
    await p.reload(); await xong(p); await cho(400);
    await p.tap('[data-tool=arrow]'); dung('mở lại app: bút vẫn bắt đầu bằng nét mảnh nhất', (await chon()) === '1'); await p.tap('[data-tool=arrow]');
    await p.evaluate(() => { const k = 'btcusdt-binance-chart:v1:draw', o = JSON.parse(localStorage.getItem(k)); delete o.items[0].w; localStorage.setItem(k, JSON.stringify(o)); });
    await p.reload(); await xong(p); await cho(400); await p.tap('[data-tool=hline]'); await p.touchscreen.tap(200, 200); await cho(150);
    h = await hinh(); dung('hình từ bản cũ giữ nét 2; đường thẳng, đường ngang vẽ bằng nét mảnh, màu cam', h.map(d => d.type + d.w).join(' ') === 'arrow2 arrow1 line1 hline1' && h.slice(1).every(d => d.color === 'amber'), h.map(d => d.type + d.w).join(' '));

    await p.tap('[data-tool=cursor]'); await p.touchscreen.tap(120, 600); await cho(200);   // bỏ chọn hình rồi mới xoay ngang
    await p.setViewportSize({ width: 780, height: 360 }); await cho(500); await p.tap('[data-tool=arrow]'); await cho(150); await chup(p, '23-ngang-cam-but');
    dung('màn hình nằm ngang: thấy đủ nút nét và nút mũi tên', await p.evaluate(() => { const r = document.querySelector('.bot').getBoundingClientRect(); return [...document.querySelectorAll('#nets [data-w], [data-tool=arrow]')].every(b => { const q = b.getBoundingClientRect(); return q.width > 20 && q.top >= r.top - 1 && q.bottom <= r.bottom + 1 && q.left >= 0 && q.right <= innerWidth; }); }));
    sach('nhóm 8', p); await c.close();
  };

  /* 6. chế độ tối, xoay ngang, màn hình laptop */
  const nhom6 = async () => {
    let [c, p] = await moi(choGia(), { colorScheme: 'dark' });
    await p.goto(URL0); await xong(p); await cho(600); await chup(p, '14-toi');
    await p.setViewportSize({ width: 780, height: 360 }); await cho(600); await chup(p, '15-ngang');
    sach('nhóm 6', p); await c.close();
    [c, p] = await moi(choGia(), { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false, userAgent: undefined });
    await p.goto(URL0); await xong(p); await cho(600); await chup(p, '16-laptop');
    dung('laptop: có chữ Update để tải lại, không tràn', (await p.locator('#upd').innerText()).startsWith('Update ') && await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    sach('nhóm 6, laptop', p); await c.close();
  };

  /* 9. từ bản 2.3: bỏ những thứ thầy không dùng (khung 5p, 25p, 1H, SMA, MACD nhanh, MACD chậm, Entry, công cụ Lệnh); giữ RSI, khối lượng, khung tháng; hướng dẫn còn ba mục */
  const nhom9 = async () => {
    const C = choGia(), [c, p] = await moi(C, { viewport: { width: 384, height: 832 } }), KD = 'btcusdt-binance-chart:v1:draw', K2 = 'btcusdt-binance-chart:v2', g = goc.BTCUSDT.rows, t = i => g[g.length - i][0];
    const khung = () => p.locator('.lg .tt').first().textContent(), ds = (s, k) => p.evaluate(([s, k]) => [...document.querySelectorAll(s)].map(e => e.dataset[k]).join(' '), [s, k]);
    // máy đang dùng bản 2.2: BTC đang ở khung 1H, vàng ở 5p, bật đủ thứ, sửa thông số; hình cũ có lệnh Entry, có mũi tên nằm ở ô MACD nhanh, MACD chậm
    const cu = tf => ({ tf, type: 'candle', show: { f: true, m: true, s: true, ml: false, rsi: true, sma: true, vol: true, atr: true, dots: true, en: true, e13: true, imp: true, pk: true, tp: true }, p: { f: [5, 34, 1], m: [12, 26, 9], s: [19, 39, 9], rsi: 9, ob: 70, os: 30, sma: [50, 200], atr: [26, 13], sl: [2, 26], en: [3, 2], risk: 25, rr: 3 }, o: { side: 'both', nen: true }, log: false });
    const mt = (id, pane, i, a, b, them) => ({ id, type: 'arrow', pane, a: { t: t(i), p: a }, b: { t: t(i - 20), p: b }, color: 'amber', w: 1, ...them });
    const hinh = [mt('gia', 'price', 60, 60000, 52000), mt('lenh', 'price', 30, 50000, 47000, { type: 'order', color: 'blue' }), mt('nhanh', 'f', 50, 300, 100), mt('tb', 'm', 55, 900, 300), mt('cham', 's', 45, 500, -200), mt('rsi', 'rsi', 40, 60, 40)];
    await c.addInitScript(([a, b, x, y]) => { localStorage.setItem('trading-app:an-dong-cai', '1'); if (!localStorage.getItem(a)) { localStorage.setItem(a, b); localStorage.setItem(x, y); } }, [K2, JSON.stringify({ v: 2, def: 2, sym: 'btc', magnet: false, per: { btc: cu('1h'), xau: cu('5m') } }), KD, JSON.stringify({ items: hinh })]);
    await p.goto(URL0); await xong(p); await cho(900); await chup(p, '24-len-tu-ban-2.2');
    dung('đang ở khung 1H của bản cũ: mở ra là khung 1D, không lỗi', (await khung()).includes('1D') && (await p.getAttribute('[data-tf="1d"]', 'aria-pressed')) === 'true' && !p.loi.length, await khung());
    dung('thứ đã bỏ thì hết; khối lượng, RSI và thông số đã chỉnh giữ nguyên', (await dangBat(p)) === MACV && (await soRSI(p)) === '9', await dangBat(p));
    await p.tap('#bSet'); await cho(250); dung('bảng Chỉ báo mở được, số đã chỉnh còn nguyên', (await p.inputValue('#p_r0')) === '9' && (await p.inputValue('#p_side')) === 'both' && (await p.inputValue('#p_m1')) === '26'); await p.tap('#pClose'); await cho(150);
    dung('chú thích gọn: không còn SMA, Entry, MACD nhanh, chậm', (await chuThich(p)) === 'BTCUSDT.P · 1D · Binance | Lệnh | Impulse | Kênh ATR | EMA 13 | Chấm SL | Khối lượng | MACD | Force Index | A/D | RSI', await chuThich(p));
    // những gì còn lại trên các thanh và bảng
    const con = { khung: await ds('[data-tf]', 'tf'), but: await ds('[data-tool]', 'tool'), chiBao: await ds('#pSet [data-c]', 'c'), muc: (await ds('#mucBat > .psec', 'g')) + ' | ' + (await ds('#mucTat > .psec', 'g')) + ' | ' + (await ds('#pSet > details', 'g')), khoang: await ds('[data-range]', 'range') };
    dung('còn đúng ba khung 1D, 1W, 1M', con.khung === '1d 1w 1M', con.khung); dung('công cụ vẽ: con trỏ, đường thẳng, mũi tên, đường ngang, ô chữ nhật', con.but === 'cursor line arrow hline rect', con.but);
    dung('Chỉ báo: đủ thứ đang dùng, có RSI, khối lượng, Force Index, A/D', con.chiBao.split(' ').sort().join(' ') === 'ad atr dots e13 fi imp m ml pk rsi tp vol von', con.chiBao); dung('Chỉ báo: mỗi chỉ báo một dòng, rồi tới nhóm đang tắt', con.muc === 'pk m fi ad rsi atr tp von dots e13 imp vol year |  | tat', con.muc); dung('Cài đặt: chỉ có mã giao dịch, đường lưới và đồng bộ hai máy', (await ds('#pCai [data-g]', 'g')) === 'ma luoi db', await ds('#pCai [data-g]', 'g')); dung('khoảng thời gian: 3 tháng tới tất cả', con.khoang === '3m 6m ytd 1y 2y all', con.khoang);
    const chu = await p.evaluate(() => { const b = document.body.cloneNode(true); b.querySelectorAll('script,select,.von,#pSet [data-g=von]').forEach(e => e.remove()); for (const l of b.querySelectorAll('#pHelp li')) if (/^Bảng nhập vốn/.test(l.textContent.trim())) l.remove(); return (b.textContent.match(/Entry|SMA|MACD (?:nhanh|chậm|trung bình)|nến (?:giờ|5 phút)|25 phút|\b1H\b|\b5p\b|rủi ro|công cụ Lệnh/gi) || []).join(', '); }); dung('không còn chữ nào nhắc tới thứ đã bỏ', chu === '', chu);
    dung('360 tới 412 điểm: thanh trên đủ nút, không phải cuộn', await (async () => { for (const w of [340, 360, 384, 412]) { await p.setViewportSize({ width: w, height: 832 }); await cho(150); if (!(await p.evaluate(() => { const t = document.querySelector('.top'), b = [...t.querySelectorAll('button')].filter(x => x.offsetWidth); return b.length === 7 && t.scrollWidth <= t.clientWidth && b.every(x => { const r = x.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth - 30 && r.width >= 26; }); }))) return false; } return true; })()); await p.setViewportSize({ width: 384, height: 832 }); await cho(300);
    // hướng dẫn: ba mục, nút dấu chấm hỏi
    await p.tap('#bHelp'); await cho(200); const de = await p.evaluate(() => [...document.querySelectorAll('#pHelp h4')].map(h => h.textContent).join(' | ')); dung('Hướng dẫn còn ba mục', de === 'Phương pháp giao dịch cho BTC | Các mục trong Chỉ báo, Cài đặt | Chú ý', de);
    const dau = await p.evaluate(() => { const chuan = s => s.replace(/\s+/g, ' ').trim().toLowerCase(), H = document.querySelectorAll('#pHelp .gm')[1], h = chuan(H.textContent), thieu = [], ten = [...document.querySelectorAll('#pSet .psec, #pCai [data-g]')].filter(d => d.dataset.g !== 'tat').map(d => d.querySelector('h4,.h4').textContent), de = [...H.querySelectorAll('li > b:first-child')].filter(b => !b.parentNode.textContent.includes('(trong bảng nhập vốn)')).map(b => b.textContent);   /* hai mục con của Bảng nhập vốn thì nhóm 26 soát */ if (ten.join() !== de.join()) thieu.push('tên, thứ tự: ' + de.join()); for (const l of document.querySelectorAll('#pSet .pgrid label, #pSet .pchk label, #pSet .prow > label')) { const x = chuan(l.textContent); if (x && !h.includes(x) && !/^(tô nền|tô màu khi|kẻ đường|đường trung bình|độ dày)/.test(x)) thieu.push(x); } return thieu.join(', '); }); dung('mục 2 giải thích đủ các ô trong bảng Chỉ báo, Cài đặt', dau === '', dau);
    dung('hướng dẫn không nói tới các nút: chọn ngày, phát lại, về hiện tại, ẩn toàn bộ, vẽ', !(await p.evaluate(() => /lịch|chọn ngày|phát lại|hiện tại|ẩn toàn bộ|mũi tên|chữ nhật|phím/i.test(document.querySelector('#pHelp').textContent.replace('"Hiện tại không có lệnh giao dịch"', ''))))); await p.tap('#hClose');
    // hình cũ của các ô đã bỏ: không vẽ, không chọn được, không mất; hình của ô còn lại vẫn như cũ
    const giu = () => p.evaluate(k => JSON.parse(localStorage.getItem(k)).items.map(d => d.id), KD), goc0 = await p.evaluate(k => JSON.parse(localStorage.getItem(k)).items, KD);
    dung('mở lên không đụng gì tới các hình đã vẽ', JSON.stringify(goc0) === JSON.stringify(hinh));
    await p.tap('[data-tool=hline]'); await p.touchscreen.tap(200, 420); await cho(200); const g1 = await giu(); dung('vẽ thêm: hình cũ đã ẩn vẫn được giữ nguyên', g1.length === 7 && ['lenh', 'nhanh', 'cham', 'gia', 'tb', 'rsi'].every(x => g1.includes(x)), g1.join(' '));
    const nguyen = await p.evaluate(([k, h]) => { const o = JSON.parse(localStorage.getItem(k)).items; return h.every(d => JSON.stringify(o.find(x => x.id === d.id)) === JSON.stringify(d)); }, [KD, hinh]); dung('từng hình cũ còn y nguyên số liệu', nguyen);
    await p.tap('#bUndo'); await cho(150); dung('hoàn tác: chỉ mất hình vừa vẽ', (await giu()).length === 6); await xoaHinh(p); const g2 = await giu(); dung('Xóa tất cả: chỉ xóa hình đang thấy, hình ẩn của bản cũ còn trong máy', g2.sort().join(' ') === 'cham lenh nhanh', g2.join(' ')); await p.tap('#bUndo'); await cho(150); dung('hoàn tác xóa: hình về đủ', (await giu()).length === 6);
    await p.tap('[data-sym=xau]'); await cho(1000); dung('vàng đang ở 5p của bản cũ: mở ra cũng là 1D', (await khung()).includes('XAUUSD · 1D'), await khung()); await p.tap('[data-tf="1M"]'); await cho(500); dung('khung tháng vẫn có; vàng giao ngay thì không có khối lượng, dù bản cũ đang bật', (await khung()).includes('1M') && !/Khối lượng/.test(await chuThich(p)), await chuThich(p)); await chup(p, '25-vang-khung-thang');
    // hộp nến nhỏ của bản cũ được dọn; chỉ còn hỏi nến ngày
    await p.evaluate(async () => { const h = await caches.open('nen-trading-v1'); await h.put('nen/btc-1h', new Response('{}')); }); C.goi = []; await p.reload(); await xong(p); await cho(900); const hop = await p.evaluate(() => caches.keys()); dung('hộp nến nhỏ của bản cũ đã dọn', !hop.includes('nen-trading-v1'), hop.join(' '));
    dung('các hợp đồng chỉ hỏi Binance nến ngày, XAUUSD chỉ hỏi OKX nến giờ', C.goi.length > 0 && C.goi.every(x => x.cua === 'okx' ? x.sym === 'XAU-USD' && x.loai === '1H' : /^(BTC|XAU|1000LUNC)USDT$/.test(x.sym) && x.loai === '1d'), [...new Set(C.goi.map(x => x.cua + ' ' + x.loai))].join(' ')); dung('mở lại: vàng vẫn ở khung tháng đã chọn', (await khung()).includes('XAUUSD · 1M'), await khung());
    const luuLai = await p.evaluate(k => { const o = JSON.parse(localStorage.getItem(k)); return Object.values(o.per).map(q => Object.keys(q.show).sort().join(' ') + ' / ' + Object.keys(q.p).sort().join(' ')).join(' | '); }, K2); dung('phần đã lưu không còn thông số của thứ đã bỏ', !/\b(f|s|sma|en|risk|rr)\b/.test(luuLai), luuLai);
    // bấm nhanh qua lại các khung, các mã: không kẹt dòng chờ
    for (const q of ['[data-sym=btc]', '[data-tf="1w"]', '[data-sym=xau]', '[data-tf="1M"]', '[data-sym=btc]', '[data-tf="1d"]']) { await p.tap(q); await cho(30); } await cho(900); dung('bấm thật nhanh qua lại: đứng đúng chỗ bấm sau cùng, không kẹt', (await khung()).includes('BTCUSDT.P · 1D') && !(await p.locator('#load').isVisible()), await khung());
    sach('nhóm 9', p); await c.close();
  };

  /* 10. thanh trên của laptop ở mọi bề rộng; cửa sổ để mở lâu cũng tự lên bản mới, đổi lúc app đang ẩn */
  const nhom10 = async () => {
    let [c, p] = await moi(choGia(), { viewport: { width: 1440, height: 800 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false, userAgent: undefined }); await p.goto(URL0); await xong(p); await cho(500);
    const hep = []; for (const w of [1440, 1280, 1100, 1024, 900, 760, 700, 641]) { await p.setViewportSize({ width: w, height: 800 }); await cho(250); const o = await p.evaluate(() => { const t = document.querySelector('.top'); return [t.scrollWidth <= t.clientWidth, document.documentElement.scrollWidth <= innerWidth]; }); if (!o.every(Boolean)) hep.push(w); if (w === 1440 || w === 1024) await chup(p, '31-laptop-' + w); }
    dung('laptop, máy tính bảng: thanh trên không bị cắt', !hep.length, hep.join(' ')); sach('nhóm 10, laptop', p); await c.close();

    let moi2 = '', lanSw = 0; const rieng = http.createServer((q, s) => {   // máy chủ riêng: đổi được số bản của sw.js mà không đụng các nhóm khác
      const f = path.join(DOCS, decodeURIComponent(new URL(q.url, 'http://x').pathname).slice(9) || 'index.html'); if (!f.startsWith(DOCS) || !fs.existsSync(f)) { s.writeHead(404).end(); return; }
      let b = fs.readFileSync(f); if (f.endsWith('sw.js')) lanSw++; if (moi2 && f.endsWith('sw.js')) b = String(b).replace(/BAN = 'trading-[\d.]+'/, `BAN = 'trading-${moi2}'`); s.writeHead(200, { 'content-type': LOAI[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' }).end(b);
    }); await new Promise(r => rieng.listen(0, '127.0.0.1', r));
    [c, p] = await moi(choGia(), { viewport: { width: 1200, height: 760 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false, userAgent: undefined }); await p.clock.install({ time: Date.now() });
    const U2 = `http://localhost:${rieng.address().port}/trading/`, hop = () => p.evaluate(() => caches.keys().then(k => k.filter(x => x.startsWith('trading-')).join(' '))), danhDau = () => p.evaluate(() => { window.__cu = 1; }), con = () => p.evaluate(() => window.__cu === 1).catch(() => false);
    await p.goto(U2); await xong(p); await p.evaluate(() => navigator.serviceWorker.ready); await cho(1200); const yen = async () => { for (let i = 0, n = -1; i < 20 && n !== lanSw; i++) { n = lanSw; await cho(1500); } }; await p.reload(); await xong(p); await yen(); await p.mouse.click(500, 300); await danhDau(); const b0 = await hop();
    await p.clock.fastForward(9 * 60e3); await cho(800); const n1 = lanSw; moi2 = '9.1'; await p.clock.fastForward(2 * 60e3); let b2 = ''; for (let i = 0; i < 100 && b2 !== 'trading-9.1'; i++) { await cho(150); b2 = await hop(); }
    dung('cửa sổ để mở hơn 10 phút: tự lấy bản mới về, đang xem thì chưa đổi', lanSw > n1 && b2 === 'trading-9.1' && await con(), [b0, b2, 'hỏi thêm ' + (lanSw - n1) + ' lần'].join(' → '));
    await an(p, true).catch(() => {}); await cho(1200); dung('app bị che thì đổi qua bản mới', !(await con())); await xong(p); await yen(); await p.mouse.click(500, 300); await danhDau();
    moi2 = '9.2'; await p.clock.fastForward(8 * 60e3); await cho(300); await p.evaluate(() => { const that = Date.now; Date.now = () => that() + 5 * 60e3; }); await an(p, true); let doi = false; for (let i = 0; i < 100 && !doi; i++) { await cho(150); doi = !(await con()); } dung('app đang bị che mà có bản mới: đổi luôn', doi && (await hop()) === 'trading-9.2', await hop());
    sach('nhóm 10, lên bản mới', p); await c.close(); rieng.close(); rieng.closeAllConnections();
  };

  /* 11. EMA 13 và Impulse: tính lại bằng đoạn mã riêng rồi so từng nến với app ở các khung; màu nến, dải khung lớn; bật, tắt; lên từ bản 1.4 */
  const nhom11 = async () => {
    const TEN = { 1: 'xanh lá', 0: 'xanh dương', '-1': 'đỏ' }, RGB = { 1: [23, 163, 74], 0: [41, 98, 255], '-1': [200, 16, 48] };
    const tb = (a, n) => { const r = []; let q = null; a.forEach((x, i) => { if (i === n - 1) q = a.slice(0, n).reduce((u, v) => u + v) / n; else if (i >= n) q += (x - q) * 2 / (n + 1); r.push(q); }); return r; };   // EMA, mở đầu bằng trung bình n nến
    const mau = c => {                                                                                                   // màu Impulse của từng nến, null khi chưa đủ số liệu (cột MACD có từ nến thứ 34)
      const e = tb(c, 13), a = tb(c, 12), b = tb(c, 26), m = c.map((_, i) => i < 25 ? null : a[i] - b[i]).slice(25), s = tb(m, 9), h = c.map((_, i) => i < 33 ? null : m[i - 25] - s[i - 25]);
      return { e, x: c.map((_, i) => { if (i < 34) return null; const u = e[i] > e[i - 1], v = h[i] > h[i - 1], u1 = e[i] < e[i - 1], v1 = h[i] < h[i - 1]; return u && v ? 1 : u1 && v1 ? -1 : 0; }) };
    };
    const KY = { '1d': ngay, '1w': t => Math.floor((t / DAY + 3) / 7), '1M': t => new Date(t * 1000).toISOString().slice(0, 7) };
    const gop = (R, tf) => { const o = []; let k = null; for (const [t, m, h, l, c] of R) { const q = KY[tf](t); if (q !== k) { k = q; o.push([t, m, h, l, c]); } else { const z = o[o.length - 1]; z[2] = Math.max(z[2], h); z[3] = Math.min(z[3], l); z[4] = c; } } return o; };
    const LON = { '1d': '1w', '1w': '1M' };
    const lay = (p, sym) => p.evaluate(async s => { const D = await Nen.update(s); return Array.from(D.t, (t, i) => [t, D.o[i], D.h[i], D.l[i], D.c[i]]); }, sym);
    const mongDoi = async (p, sym, tf) => {                                                                             // từng nến của khung: số mở, cao, thấp, đóng, màu khung này, màu khung lớn (nến khung lớn đã đóng gần nhất), EMA 13
      const R = await lay(p, sym), D = gop(R, tf), M = mau(D.map(r => r[4])), up = LON[tf];
      let lon = () => null;
      if (up) { const H = gop(R, up), hm = mau(H.map(r => r[4])).x, vt = new Map(H.map((r, i) => [KY[up](r[0]), i])); lon = t => { const i = vt.get(KY[up](t)); return i > 0 ? hm[i - 1] : null; }; }
      const K = kenhDo(D);
      return D.map((r, i) => ({ gia: r.slice(1).map(so).join(' '), m: M.x[i], lon: lon(r[0]), e: M.e[i], k: K[i] }));
    };
    const doc = p => p.evaluate(() => { const L = document.querySelector('.lg'), d = [...L.querySelectorAll('.lr')], im = d.find(r => /^Impulse/.test(r.textContent)), e = L.querySelector('.c-e13'); return [[...d[0].querySelectorAll('em')].slice(0, 4).map(x => x.textContent).join(' '), im ? [...im.querySelectorAll('.imc')].map(x => x.lastChild.textContent) : [], im ? im.querySelector('b').textContent : '', e ? e.textContent : '']; });
    const CAM = a => a.includes(-1) && a.includes(1) ? 'đứng ngoài' : a.includes(-1) ? 'cấm mua' : a.includes(1) ? 'cấm bán khống' : 'không cấm';
    const diem = async (p, ds) => p.evaluate(async ([a, ds]) => {                                                       // màu của các điểm trên ảnh chụp trang
      const im = new Image(); im.src = 'data:image/png;base64,' + a; await im.decode();
      const c = document.createElement('canvas'), k = im.width / innerWidth; c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0);
      return ds.map(([x, y0, y1]) => { const d = g.getImageData(Math.round(x * k), Math.round(y0 * k), 1, Math.max(1, Math.round((y1 - y0) * k))).data, o = []; for (let i = 0; i < d.length; i += 4) o.push([d[i], d[i + 1], d[i + 2]]); return o; });
    }, [(await p.screenshot()).toString('base64'), ds]);
    const giong = (a, b) => a.every((x, i) => Math.abs(x - b[i]) <= 8), oGia = p => p.evaluate(() => { const r = document.querySelector('#chart table tr td:nth-child(2) canvas').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });

    // laptop: rê chuột qua từng nến, so chú thích với số tự tính
    const laptop = async khung => {
    const C = choGia(), [c, p] = await moi(C, { viewport: { width: 1440, height: 800 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false, userAgent: undefined });
    await p.goto(URL0); await xong(p); await cho(1200);
    for (const [sym, ma, tf] of khung) {
      await p.click(`[data-sym=${sym}]`); await p.click(`[data-tf="${tf}"]`); await cho1(p, t => document.querySelector(`[data-tf="${t}"]`).getAttribute('aria-pressed') === 'true' && document.querySelector('#load').hidden, tf, 12000); await cho(700);
      if (tf === '1w') { await p.click('[data-range="all"]'); await cho(400); }                                           // nhiều tuần hơn để gặp đủ ba màu
      const M = await mongDoi(p, sym, tf), theo = new Map(M.map((r, i) => [r.gia, i])), o = await oGia(p), thay = new Map(), sai = [], saiB = [], sB = sym === 'btc' ? .51 : .051; let demB = 0, giuB = 0;
      for (let x = o.x + 2; x < o.x + o.w - 2; x += 5) {
        await p.mouse.move(x, o.y + o.h * .6);
        const [gia, ten, cam, e] = await doc(p), j = theo.get(gia); if (j === undefined) { sai.push('không thấy nến ' + gia); continue; }
        const r = M[j], cap = LON[tf] ? [r.lon, r.m] : [r.m]; if (cap.includes(null)) continue;
        if (ten.join() !== cap.map(v => TEN[v]).join() || cam !== CAM(cap) || Math.abs(+e.replace(/\./g, '').replace(',', '.') - r.e) > .51) sai.push([gia, ten, cam, e, cap, r.e].join(' | '));
        if (!thay.has(j)) thay.set(j, [x, cap]);
        const B = await bangATR(p); if (/^ATR TP [BS] \d/.test(B)) { giuB++; continue; }   // nến đang giữ lệnh phân kỳ: ba giá của lệnh, nhóm 15 soát
        const dB = B.split(' | ').slice(1).map(d => d.split(' ')), [ek, ak] = r.k; demB++;
        if (!B.startsWith('ATR TP B TP S | ') || dB.length !== 3 || dB.some((d, i) => d[0] !== '±' + (i + 1) || [1, -1].some((ch, c) => { const v = ek + ch * (i + 1) * ak, t = d[c + 1]; return v > 0 ? !(Math.abs(+t.replace(/\./g, '').replace(',', '.') - v) <= sB) : t !== '–'; }))) saiB.push(gia + ': ' + B);
      }
      dung(`${ma} ${tf}: bảng ATR ghi đúng giá ở ±1, ±2, ±3 ATR của nến đang chỉ`, !saiB.length && demB > 100 && (giuB > 0) === (sym === 'btc' && tf === '1d'), `${demB} chỗ` + (giuB ? `, ${giuB} chỗ đang giữ lệnh` : '') + (saiB.length ? `, sai ${saiB.length}: ${saiB[0]}` : ''));
      const dem = [...thay.values()].map(v => v[1]), co = i => [...new Set(dem.map(v => v[i]))].length;
      dung(`${ma} ${tf}: màu Impulse, điều cấm, EMA 13 đúng ở mọi nến đang hiện`, !sai.length && thay.size >= (tf === '1M' ? 20 : 90), `${thay.size} nến, ${co(LON[tf] ? 1 : 0)} màu` + (LON[tf] ? `, khung lớn ${co(0)} màu` : '') + (sai.length ? ', sai ' + sai.length + ': ' + sai[0] : ''));
      await p.mouse.move(5, 5); await cho(200);
      // dải ở đáy ô giá, và chính cây nến, có đúng màu đó
      const ds = [...thay.entries()], px = await diem(p, ds.flatMap(([, [x]]) => [[x, o.y + o.h - 5, o.y + o.h - 2], [x + 2, o.y + o.h - 5, o.y + o.h - 2]])), day = ds.filter(([, [x, cap]], i) => x > o.x + 24 && LON[tf] && ![...px[2 * i], ...px[2 * i + 1]].some(q => giong(q, RGB[cap[0]])));   // hai điểm sát nhau: chỗ giáp hai màu có một điểm pha
      dung(LON[tf] ? `${ma} ${tf}: dải khung lớn đúng màu từng nến` : `${ma} ${tf}: khung lớn, không có dải`, LON[tf] ? !day.length : px.every(a => !a.some(q => Object.values(RGB).some(m => giong(q, m)))), LON[tf] ? ds.length + ' nến' : undefined);
      if (tf === '1d') {
        const giua = new Map(); for (let x = o.x + o.w - 430; x < o.x + o.w - 60; x++) { await p.mouse.move(x, o.y + o.h * .6); const j = theo.get((await doc(p))[0]); if (j !== undefined) giua.set(j, [...(giua.get(j) || []), x]); }
        await p.mouse.move(5, 5); await cho(200);
        const cay = [...giua.entries()].slice(1, -1).map(([j, xs]) => [j, xs[(xs.length - 1) >> 1]]), cot = await diem(p, cay.map(([, x]) => [x, o.y + 90, o.y + o.h - 14])), lech = cay.filter(([j], i) => !cot[i].some(q => giong(q, RGB[M[j].m])));
        dung(`${ma} ${tf}: cây nến tô đúng màu Impulse`, cay.length > 40 && !lech.length, cay.length + ' nến' + (lech.length ? ', sai ' + lech.length : ''));
        await chup(p, '32-impulse-' + sym);
      }
    }
    sach('nhóm 11, laptop ' + khung.map(k => k[1] + ' ' + k[2]).join(', '), p); await c.close();
    };

    // điện thoại đang dùng bản 1.4: hai thứ mới tự hiện, những gì đã chỉnh giữ nguyên
    const dienThoai = async () => {
    const C = choGia(), [c, p] = await moi(C, { viewport: { width: 384, height: 750 } });
    const cu = { tf: '1d', type: 'candle', show: { f: false, m: true, s: false, rsi: true, sma: true, vol: false, atr: true, dots: false, en: false }, p: { rsi: 9 }, o: { lg: '' }, log: false };
    await c.addInitScript(o => { localStorage.setItem('trading-app:an-dong-cai', '1'); if (!localStorage.getItem('btcusdt-binance-chart:v2')) localStorage.setItem('btcusdt-binance-chart:v2', o); }, JSON.stringify({ v: 2, def: 2, sym: 'btc', magnet: false, color: 'red', w: 2, per: { btc: cu } }));
    await p.goto(URL0); await xong(p); await cho(500);
    dung('từ bản 1.4 lên: thêm EMA 13, Impulse, bảng ATR, Force Index, A/D, còn lại giữ như đã chỉnh', (await dangBat(p)) === 'ad atr e13 fi imp m pk rsi tp von' && (await soRSI(p)) === '9', await dangBat(p));
    await chiBao(p, 'dots'); await cho(300);
    const cao = () => p.locator('.lg').first().evaluate(e => e.getBoundingClientRect().height);
    dung('chú thích ô giá gọn trong 5 dòng, không lấn trục giá', (await cao()) <= 5 * 16 + 2 && await p.evaluate(() => { const w = document.querySelector('#chart table tr td:nth-child(2)').getBoundingClientRect().right; return [...document.querySelectorAll('.lg .lr')].every(r => r.getBoundingClientRect().right <= w); }), await cao());
    await chup(p, '33-impulse-dien-thoai');
    const o = await oGia(p), day = async i => { const d = await diem(p, [[o.x + o.w - 40, o.y + o.h - 5 - i * 12, o.y + o.h - 2 - i * 12], [o.x + 60, o.y + o.h - 5 - i * 12, o.y + o.h - 2 - i * 12]]); return d.some(a => a.some(q => Object.values(RGB).some(m => giong(q, m)))); };
    const den = async () => { const d = await diem(p, Array.from({ length: 120 }, (_, i) => [o.x + o.w - 170 + i, o.y + 100, o.y + o.h - 30])); return d.reduce((n, a) => n + a.filter(q => q.every(v => v < 12)).length, 0); };   // số điểm đen: nến không tô màu
    dung('mặc định: nến có màu, một dải khung lớn', (await den()) < 5 && await day(0) && !(await day(1)), await den());
    await p.tap('#bSet'); await cho(200); await p.tap('#pSet [data-g=imp] .gs'); await cho(200); await p.tap('[data-o=nen]'); await p.tap('#pClose'); await cho(500); await chup(p, '34-nen-den-trang');
    dung('bỏ Tô màu nến: nến đen trắng, hai dải', (await den()) > 300 && await day(0) && await day(1), await den());
    await p.reload(); await xong(p); await cho(500); dung('mở lại vẫn nhớ', (await den()) > 300 && await day(1));
    await p.tap('#bSet'); await cho(200); await p.tap('#pSet [data-g=imp] .gs'); await cho(200); await p.tap('[data-o=nen]'); await p.tap('#pClose'); await cho(500);
    await p.locator('[data-type=line]').tap(); await cho(400); dung('kiểu đường: có đủ hai dải', await day(0) && await day(1)); await p.locator('[data-type=candle]').tap(); await cho(400);
    await chiBao(p, 'tp'); dung('tắt bảng ATR: chú thích vẫn gọn trong 6 dòng, kể cả dòng Phân kỳ', (await cao()) <= 6 * 16 + 2, await cao());   // từ đây xem như lúc chưa có bảng: con mắt ở từng dòng
    await p.locator('.lg .lr:has-text("Impulse") .lb').first().tap(); await cho(400);
    dung('bấm con mắt của Impulse: nến đen trắng, hết dải, còn dòng mờ', (await den()) > 300 && !(await day(0)) && /Impulse/.test(await chuThich(p)), [await den(), await day(0), await chuThich(p)].join(' ; '));
    await p.locator('.lg .lr:has-text("Impulse") .lb').first().tap(); await cho(400); dung('bấm lần nữa thì hiện lại', (await den()) < 5 && await day(0));
    await p.locator('.lg .lr:has-text("EMA 13") .lb').first().tap(); await cho(300); dung('ẩn riêng EMA 13', (await dangBat(p)) === 'ad atr dots fi imp m pk rsi von', await dangBat(p)); await p.locator('.lg .lr:has-text("EMA 13") .lb').first().tap(); await cho(300);
    await p.locator('.lg .dau .lb').first().tap(); await cho(300);
    dung('thu gọn chú thích: còn dòng giá, lệnh gần nhất và Impulse', await p.evaluate(() => [...document.querySelector('.lg').querySelectorAll('.lr')].filter(r => r.offsetHeight).map(r => r.firstChild.textContent).join(' | ')) === 'BTCUSDT.P · 1D · Binance | Lệnh | Impulse'); await p.locator('.lg .dau .lb').first().tap();
    for (const tf of ['1M', '1d']) { await p.tap(`[data-tf="${tf}"]`); await cho(500); if (tf === '1M') dung('1M: chú thích chỉ một màu, không có dải', (await p.locator('.lg .imc').count()) === 1 && !(await day(0))); }
    // phát lại: nến cuối đang phát có đúng màu tính tới lúc đó, không lộ nến sau
    const M = await mongDoi(p, 'btc', '1d'); await p.tap('#bReplay'); await cho(200); await p.evaluate(() => { document.querySelector('#rDate').value = '2026-09-07'; }); await p.tap('#rGo'); await cho(400);
    const lech = []; for (let i = 0; i < 12; i++) { const [gia] = await doc(p), dongImp = await p.evaluate(() => { const r = [...document.querySelectorAll('.lg .lr')].find(x => /^Impulse/.test(x.textContent)); return [[...r.querySelectorAll('.imc i')].map(e => getComputedStyle(e).backgroundColor), r.querySelector('b').textContent]; }), r = M.find(m => m.gia === gia); if (!r || dongImp[0].join() !== [r.lon, r.m].map(v => `rgb(${RGB[v].join(', ')})`).join() || dongImp[1] !== CAM([r.lon, r.m])) lech.push(gia); await p.tap('#rFwd'); await cho(60); }
    dung('phát lại: màu của nến đang phát đúng', !lech.length, lech.join(' ; ')); await p.tap('#rExit'); await cho(300);
    // nến đang chạy đổi giá thì màu và chú thích đổi theo, không dựng lại
    const gia0 = await giaDong(p); await danh(p); C.buoc = -200; await cho1(p, g => document.querySelector('.lg .lr .cg').previousElementSibling.textContent !== g, gia0); const giam = await p.evaluate(() => getComputedStyle([...document.querySelectorAll('.lg .imc i')].pop()).backgroundColor);
    const gia1 = await giaDong(p); C.buoc = 90; await cho1(p, g => document.querySelector('.lg .lr .cg').previousElementSibling.textContent !== g, gia1); const tang = await p.evaluate(() => getComputedStyle([...document.querySelectorAll('.lg .imc i')].pop()).backgroundColor);
    dung('giá chạy thì màu nến cuối đổi theo, không dựng lại biểu đồ', giam === `rgb(${RGB[-1].join(', ')})` && tang === `rgb(${RGB[1].join(', ')})` && await conCu(p), [gia0, gia1, await giaDong(p)].join(' → ') + ': ' + giam + ' → ' + tang);
    sach('nhóm 11, điện thoại', p); await c.close();
    };
    await phan(11, { ngayThang: () => laptop([['btc', 'BTC', '1d'], ['btc', 'BTC', '1M']]), tuan: () => laptop([['btc', 'BTC', '1w'], ['xau', 'vàng', '1w']]), vang: () => laptop([['xau', 'vàng', '1d'], ['xau', 'vàng', '1M']]), dienThoai });
  };

  /* 12. từ bản 1.6: mục thu gọn trong Chỉ báo, Hướng dẫn; ẩn toàn bộ; nút Hiện tại; bút luôn mảnh nhất, màu cam */
  const nhom12 = async () => {
    const mo = async (o = {}, luu) => {
      const C = choGia(), [c, p] = await moi(C, { viewport: { width: 384, height: 832 }, ...o });
      await c.addInitScript(l => { localStorage.setItem('trading-app:an-dong-cai', '1'); for (const k in l || {}) if (localStorage.getItem(k) === null) localStorage.setItem(k, l[k]); }, luu);
      await p.goto(URL0); await xong(p); await cho(700); return [C, c, p];
    };
    const thay = (p, s) => p.locator(s).first().isVisible(), toan = p => p.evaluate(() => !!document.fullscreenElement), an12 = p => p.evaluate(() => document.querySelector('.app').classList.contains('an'));
    const anh = async p => (await p.locator('#chart').screenshot()).toString('base64');
    const cham = async (c, p) => { const cdp = await c.newCDPSession(p); return (type, ...pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) }); };

    const bang = async () => {
      const [, c, p] = await mo(), mos = () => p.evaluate(() => [...document.querySelectorAll('#pSet details[open]')].map(d => d.dataset.g).join(' ')), ghi = k => p.locator(`#pSet [data-g=${k}] .gs`).first().innerText();
      const hang = b => p.evaluate(b => [...document.querySelectorAll(b + ' > .psec')].filter(e => !e.hidden).map(e => e.dataset.g + (e.querySelector('.bat').checked ? '' : '-')).join(' '), b), ten = k => p.locator(`#pSet [data-g=${k}] .ten`).tap().then(() => cho(300)), so = async k => { const o = p.locator(`#pSet [data-g=${k}] > summary`), r = await o.boundingBox(); await o.tap({ position: { x: r.width * .75, y: r.height / 2 } }); await cho(400); };   // ten: bấm vào tên; so: bấm phần còn lại của dòng
      const lai = async () => { await p.tap('#pClose'); await cho(80); await p.tap('#bSet'); await cho(200); };
      const vua = () => p.evaluate(() => { const r = document.querySelector('.pop:not([hidden])').getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; });
      const TREN = 'pk m fi ad rsi atr tp von dots e13 imp year', ngan = () => p.evaluate(() => { const e = document.querySelector('#pSet'); return [e.offsetHeight, e.scrollHeight <= e.clientHeight, e.querySelector('.gaph').textContent].join(' '); });
      await p.tap('#bSet'); await cho(250); await chup(p, '35-thong-so-moi'); const n0 = await ngan();
      dung('Chỉ báo: mỗi chỉ báo đang bật một dòng, mọi dòng thu gọn, khỏi cuộn; thứ đang tắt nằm trong nhóm Đang tắt', (await hang('#mucBat')) === TREN && (await hang('#mucTat')) === 'vol-' && (await mos()) === '' && (await ghi('tat')) === 'Khối lượng' && / true Mở hết$/.test(n0) && parseInt(n0) < 530 && await vua(), [await hang('#mucBat'), await hang('#mucTat'), n0].join(' | '));
      dung('dòng thu gọn ghi các số đang đặt', (await ghi('m')) === '12 26 9' && (await ghi('fi')) === 'EMA 2' && (await ghi('ad')) === '' && (await ghi('rsi')) === '14, ngưỡng 70 và 30' && (await ghi('atr')) === 'EMA 26, ATR 13' && (await ghi('dots')) === '2 ATR 26, lệnh bán' && (await ghi('imp')) === 'tô màu nến', await ghi('dots'));
      dung('dòng nào cũng đủ cao để chạm', await p.evaluate(() => [...document.querySelectorAll('#mucBat .phang, #pSet summary')].filter(e => e.offsetHeight).every(e => e.offsetHeight >= 32))); dung('chữ trong bảng nhỏ bằng chữ ở thanh trên', await p.evaluate(() => { const c = s => getComputedStyle(document.querySelector(s)).fontSize; return ['#pSet [data-g=m] h4', '#pSet [data-g=pk] .h4', '#pCai .h4', '#pCai h4'].every(s => c(s) === c('.hdr [data-tf]')); }));
      await ten('rsi'); dung('bấm tên RSI: tắt ngay, dòng đứng yên chỗ cũ để bấm lại được, số của nó cất đi', (await dangBat(p)) === MAC.replace('rsi ', '') && (await hang('#mucBat')) === TREN.replace('rsi', 'rsi-') && (await ghi('rsi')) === '' && (await mos()) === '' && (await chuThich(p)).indexOf('RSI') < 0, await hang('#mucBat'));
      await so('rsi'); dung('chỗ nào trên dòng đang tắt cũng bật lại được', (await dangBat(p)) === MAC && (await mos()) === ''); await ten('rsi'); await lai();
      dung('mở lại bảng: thứ đã tắt xuống nhóm Đang tắt', (await hang('#mucBat')) === TREN.replace('rsi ', '') && (await hang('#mucTat')) === 'rsi- vol-' && (await ghi('tat')) === 'RSI, Khối lượng', await ghi('tat'));
      await p.tap('#pSet [data-g=tat] > summary'); await cho(400); await chup(p, '36-thong-so-dang-tat'); await ten('rsi'); dung('bật lại trong nhóm: dòng đứng yên, ô RSI hiện lại', (await hang('#mucTat')) === 'rsi vol-' && (await dangBat(p)) === MAC && /RSI/.test(await chuThich(p))); await lai(); dung('mở lại bảng: về đúng thứ tự cũ', (await hang('#mucBat')) === TREN, await hang('#mucBat'));
      await p.locator('#pSet [data-g=tp] .gs').tap(); await cho(250); const e0 = await dangBat(p); await p.locator('#pSet [data-g=tp] .bat').tap(); await cho(250); dung('dòng chỉ có bật tắt: bấm đâu trên dòng, hay đúng ô tích, đều ăn một lần', e0 === MAC.replace(' tp', '') && (await dangBat(p)) === MAC, e0);
      await p.locator('#pSet [data-g=dots] .bat').tap(); await cho(250); const d0 = await dangBat(p), m0 = await mos(); await p.locator('#pSet [data-g=dots] .bat').tap(); await cho(250); dung('bấm đúng ô tích của dòng có số: chỉ bật tắt, không mở ra', d0 === MAC.replace('dots ', '') && m0 === '' && (await mos()) === '' && (await dangBat(p)) === MAC, d0 + ' | ' + m0);
      await so('rsi'); dung('bấm phần còn lại của dòng: mở ra chỉnh số, không tắt', (await mos()) === 'rsi' && await thay(p, '#p_r0') && (await p.inputValue('#p_r1')) === '70' && (await ghi('rsi')) === '' && (await dangBat(p)) === MAC, await mos());
      await ten('rsi'); dung('đang mở mà tắt: các ô số cất luôn', (await mos()) === '' && !(await thay(p, '#p_r0'))); await ten('rsi'); await lai(); dung('mở lại bảng: mọi dòng thu gọn', (await mos()) === '');
      await p.tap('#pSet .gaph'); await cho(200); dung('Mở hết: mọi dòng có số mở ra; bảng vẫn nằm trong màn hình', (await mos()) === 'm fi rsi atr dots imp tat' && await vua() && (await p.locator('#pSet .gaph').innerText()) === 'Thu gọn hết', await mos()); await p.tap('#pSet .gaph'); await cho(150); dung('Thu gọn hết', (await mos()) === '' && (await ngan()) === n0, await ngan());
      // số gõ sai rồi thu gọn: trả lại số đang dùng; gõ đúng rồi thu gọn ngay: vẫn áp dụng
      await so('rsi'); await p.fill('#p_r0', '0'); await cho(500); const loi = await p.locator('#pErr').innerText(); await so('rsi'); await so('rsi');
      dung('gõ sai rồi thu gọn: trả lại số cũ, hết báo lỗi', /RSI/.test(loi) && (await p.inputValue('#p_r0')) === '14' && (await p.locator('#pErr').innerText()) === '');
      await p.fill('#p_r0', '10'); await so('rsi'); dung('gõ xong thu gọn ngay: số vẫn áp dụng', (await ghi('rsi')).startsWith('10,') && (await soRSI(p)) === '10', await ghi('rsi'));
      await p.tap('#pReset'); await cho(300); dung('Khôi phục mặc định', (await soRSI(p)) === '14' && (await dangBat(p)) === MAC); await p.tap('#pClose');
      await p.locator('.lg .lr:has-text("RSI") .gr').tap(); await cho(300); const b0 = await mos(), b1 = await thay(p, '#p_r0'); await p.keyboard.press('Escape'); await cho(100); await p.locator('.lg .lr:has-text("MACD") .gr').tap(); await cho(300); dung('nút Chỉ báo ở chú thích RSI, MACD: mở bảng ngay chỗ số của nó', b0 === 'rsi' && b1 && (await mos()) === 'm' && await thay(p, '#p_m0') && await vua(), b0 + ' ' + await mos()); await p.keyboard.press('Escape'); await cho(100);
      await p.tap('[data-sym=xau]'); await cho(900); await p.tap('#bSet'); await cho(200); dung('bảng của vàng: không có lệnh phân kỳ, khối lượng, nhóm Đang tắt', await vua() && (await hang('#mucBat')) === 'm rsi atr tp von dots e13 imp year' && !(await thay(p, '#pSet [data-g=tat]')) && /^Chỉ báo của XAUUSD$/i.test(await p.locator('#setHd').innerText()), await hang('#mucBat')); await p.tap('#pClose'); await p.tap('[data-sym=btc]'); await cho(500);

      await p.tap('#bHelp'); await cho(200); const hd = () => p.evaluate(() => [document.querySelectorAll('#pHelp details').length, document.querySelectorAll('#pHelp details[open]').length, document.querySelector('#pHelp .gaph').textContent].join(' ')); await chup(p, '37-huong-dan-moi');
      dung('Hướng dẫn: lúc đầu chỉ có các đề mục', (await hd()) === '3 0 Mở hết', await hd()); const ve = p.locator('#pHelp details:has(h4:text-is("Các mục trong Chỉ báo, Cài đặt"))'); await ve.locator('summary').scrollIntoViewIfNeeded(); await ve.locator('summary').tap(); await cho(900); await chup(p, '38-huong-dan-muc-3');
      dung('bấm một đề mục ở cuối: chỉ mục đó mở, tự cuộn cho thấy', (await hd()).startsWith('3 1') && await ve.evaluate(d => { const r = d.querySelector('.gb').getBoundingClientRect(), s = d.querySelector('summary').getBoundingClientRect(), q = d.closest('.pop').getBoundingClientRect(), h = d.closest('.pop').querySelector('.hhead').getBoundingClientRect(); return r.top >= q.top && s.top >= h.bottom - 1 && Math.min(r.bottom, q.bottom) - r.top > Math.min(200, r.height - 2); }));
      dung('Hướng dẫn: mục nào cũng có số thứ tự, đếm từ 1', await p.evaluate(() => { const h = document.querySelector('#pHelp'), g = [...h.querySelectorAll('details.gm')]; return getComputedStyle(h).counterReset === 'muc 0' && g.length === 3 && g.every(d => d.parentNode === h && getComputedStyle(d).counterIncrement === 'muc 1' && getComputedStyle(d.querySelector('h4'), '::before').content === 'counter(muc) "."'); }));
      await p.tap('#pHelp .gaph'); await cho(150); const g0 = await hd(); await p.tap('#pHelp .gaph'); await cho(150); const g1 = await hd(); await p.tap('#pHelp .gaph'); await cho(100); dung('Hướng dẫn: Thu gọn hết, Mở hết', g0 === '3 0 Mở hết' && g1 === '3 3 Thu gọn hết' && (await hd()) === '3 0 Mở hết', g0 + ' | ' + g1); await p.tap('#hClose');
      dung('Hướng dẫn ghi đúng số phiên bản với bản trong máy', await p.evaluate(async () => { const sw = await (await fetch('sw.js')).text(); return document.querySelector('#chuY').textContent.includes('Phiên bản ' + sw.match(/BAN = 'trading-([\d.]+)'/)[1] + '.'); }));
      // dòng mời cài đang hiện thì thanh công cụ nằm ở số lẻ
      await p.addStyleTag({ content: '.hdr{margin-top:42.4px}' }); await cho(200); const cho2 = []; for (const [n, b] of [['#bSet', '#pSet'], ['#bCai', '#pCai'], ['#bHelp', '#pHelp']]) { await p.tap(n); await cho(200); cho2.push(await p.evaluate(([n, b]) => { const r = document.querySelector(n).getBoundingClientRect(), q = document.querySelector(b).getBoundingClientRect(); return q.top >= r.bottom && q.bottom <= innerHeight; }, [n, b])); await p.keyboard.press('Escape'); await cho(100); }
      dung('đang hiện dòng mời cài: các bảng vẫn mở dưới thanh công cụ', cho2.every(Boolean), cho2.join(' '));
      sach('nhóm 12, các bảng', p); await c.close();
    };

    const man = async () => {
      const [, c, p] = await mo(), T = await cham(c, p), auto = () => p.getAttribute('#bAuto', 'aria-pressed');
      const goc = () => p.evaluate(() => { const r = document.querySelector('#bAn').getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round); });
      const n0 = await goc(); dung('nút Ẩn toàn bộ ở góc dưới bên phải, đủ to để chạm; không còn nút Xoay ngang', n0[0] + n0[2] <= 384 && n0[1] + n0[3] <= 832 && n0[2] >= 34 && n0[3] >= 24 && (await p.locator('.goc button').count()) === 1, JSON.stringify(n0));
      // ẩn toàn bộ, đứng
      await p.tap('#bAn'); await cho(400); await chup(p, '39-an-toan-bo');
      const chi = await p.evaluate(() => { const v = s => [...document.querySelectorAll(s)].some(e => e.offsetWidth && e.offsetHeight); return ['.hdr', '.ve', '#bVe', '#bNgay', '.kh', '#bLog', '#bAuto', '#rbar', '.lg', '#selbar', '.inst'].filter(v).join(' '); }), kho = await p.evaluate(() => { const r = document.querySelector('#chart').getBoundingClientRect(); return [r.left, r.top, r.width, r.height].join(' '); });
      dung('Ẩn toàn bộ: cất hết thanh nút và chú thích, biểu đồ chiếm trọn màn hình', chi === '' && kho === '0 0 384 832' && await toan(p), chi + ' | ' + kho); dung('lần đầu có nhắc chỗ hiện lại', /góc dưới bên phải/.test(await p.locator('#hint').innerText()));
      const truc = await p.evaluate(() => { const c = document.querySelector('#chart table tr td:nth-child(2) canvas').getBoundingClientRect(), r = [...document.querySelectorAll('#chart tr')].pop().getBoundingClientRect(); return [c.right, r.top]; }), n1 = await goc();
      dung('nút mờ nằm trong góc trống giữa hai trục, không che nến', n1[0] >= truc[0] - 1 && n1[1] >= truc[1] - 1 && n1[0] + n1[2] <= 384 && n1[1] + n1[3] <= 832 && +(await p.locator('#bAn').evaluate(e => getComputedStyle(e).opacity)) < .6, JSON.stringify(n1) + ' trục ' + truc.map(Math.round));
      await T('touchStart', [150, 300]); await cho(750); const giu = await p.evaluate(() => [...document.querySelectorAll('.lg')].map(l => [...l.querySelectorAll('.lr')].filter(r => r.offsetHeight).length + ':' + [...l.querySelectorAll('button')].filter(b => b.offsetWidth).length).join(' ')); await chup(p, '40-an-toan-bo-giu-nen'); await T('touchEnd'); await p.touchscreen.tap(150, 350); await cho(250);
      dung('chạm giữ một nến: hiện số của nến đó, mỗi ô một dòng, không có nút; bỏ ra thì mất', giu === '1:0 1:0 1:0 1:0 1:0' && !(await thay(p, '.lg')), giu);
      await p.tap('#bAn'); await cho(400); dung('bấm lại đúng góc đó thì hiện đủ', !(await an12(p)) && !(await toan(p)) && await thay(p, '.hdr') && await thay(p, '#bVe') && await thay(p, '.lg') && JSON.stringify(await goc()) === JSON.stringify(n0));
      await p.tap('#bAn'); await cho(300); await p.evaluate(() => document.exitFullscreen()); await cho(400); dung('nút Quay lại của điện thoại (thoát toàn màn hình): cũng hiện đủ', !(await an12(p)) && await thay(p, '.hdr'));

      // hình vẽ khi đang ẩn: chạm vào không chọn, không kéo; cất cả bút đang cầm và bảng đang mở
      await p.tap('[data-tool=hline]'); await p.touchscreen.tap(180, 330); await cho(200); await p.tap('[data-tool=arrow]'); await cho(100); await p.tap('#bAn'); await cho(400);
      const h0 = await p.evaluate(() => localStorage.getItem('btcusdt-binance-chart:v1:draw')); for (let q = 200; q <= 420; q += 12) await p.touchscreen.tap(100, q); await cho(200);
      dung('đang ẩn: bút đã cất, chạm vào hình vẽ không chọn, không vẽ thêm', !(await thay(p, '#selbar')) && (await p.evaluate(() => localStorage.getItem('btcusdt-binance-chart:v1:draw'))) === h0 && (await p.getAttribute('[data-tool=arrow]', 'aria-pressed')) === 'false'); await p.tap('#bAn'); await cho(400); dung('từ lần thứ ba không nhắc nữa', !(await thay(p, '#hint')));

      await p.tap('#bLog'); await p.tap('#bLog'); await p.evaluate(() => { const b = document.querySelector('#bAn'); b.click(); b.click(); }); await cho(700); dung('ẩn rồi hiện lại thật nhanh: không kẹt ở toàn màn hình', !(await an12(p)) && !(await toan(p)) && await thay(p, '.hdr'));

      // điện thoại nằm ngang (máy tự xoay)
      await p.setViewportSize({ width: 832, height: 384 }); await cho(700); await chup(p, '41-nam-ngang'); dung('nằm ngang: biểu đồ ở dạng mặc định vừa bề rộng', (await auto()) === 'true' && !(await thay(p, '.rst')));
      const caoN = await p.locator('.lg').first().evaluate(e => [Math.max(...[...e.querySelectorAll('.lr')].map(r => r.getBoundingClientRect().bottom)) - e.getBoundingClientRect().top, e.offsetHeight]); dung('nằm ngang: chú thích ô giá gọn trong 4 dòng, kể cả bảng ATR và bảng nhập vốn thì cao chưa tới 66', caoN[0] <= 66 && caoN[1] < 66, caoN.join(' '));
      await p.tap('#bAn'); await cho(400); await chup(p, '42-nam-ngang-an-toan-bo'); dung('nằm ngang rồi ẩn toàn bộ: biểu đồ trọn màn hình', (await p.evaluate(() => { const r = document.querySelector('#chart').getBoundingClientRect(); return [r.left, r.top, r.width, r.height].join(' '); })) === '0 0 832 384' && (n => n[0] + n[2] <= 832)(await goc()));
      await p.tap('#bAn'); await cho(300); await p.setViewportSize({ width: 384, height: 832 }); await cho(500); dung('về dọc: đủ các nút, biểu đồ vẫn ở dạng mặc định', !(await toan(p)) && await thay(p, '.hdr') && (await auto()) === 'true');
      // nhiều nến đang hiện (Tất cả, 1 năm) mà xoay thì khoảng đó vẫn vừa màn hình
      const trong = async () => p.evaluate(async a => { const im = new Image(); im.src = 'data:image/png;base64,' + a; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); const k = im.width / document.querySelector('#chart').clientWidth, d = g.getImageData(0, Math.round(70 * k), Math.round(60 * k), Math.round(60 * k)).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 225 || d[i + 1] < 225 || d[i + 2] < 225) n++; return n; }, await anh(p));   // số điểm có nét vẽ ở mép trái ô giá
      await p.tap('[data-range=all]'); await cho(400); await p.tap('#bAn'); await p.setViewportSize({ width: 832, height: 384 }); await cho(800); await chup(p, '43-tat-ca-nam-ngang'); dung('đang xem Tất cả mà xoay: nến vẫn trải hết bề ngang', await trong() > 40, await trong()); await p.setViewportSize({ width: 384, height: 832 }); await cho(500); await p.tap('#bAn'); await cho(400);
      sach('nhóm 12, màn hình', p); await c.close();
    };

    const hienTai = async () => {
      const [, c, p] = await mo(), T = await cham(c, p), keo = await keoVoi(c, p), nut = p.locator('.rst.now'), auto = () => p.getAttribute('#bAuto', 'aria-pressed');
      const nam = async () => { await T('touchStart', [200, 330]); await cho(700); await T('touchEnd'); const t = await p.evaluate(() => document.querySelector('.lg .lr .cg').previousElementSibling.textContent); await p.touchscreen.tap(120, 360); await cho(200); return t; };
      await p.tap('#bAuto'); await cho(400); const a0 = await anh(p); dung('lúc mở app: không có nút Hiện tại', (await nut.count()) === 0);
      await keo(120, 330, 200, 331); dung('kéo một chút là nút » hiện ngay, trong màn hình; chưa phóng to thì không có nút auto nhỏ', await nut.isVisible() && (await nut.innerText()) === '' && /^Về hiện tại/.test(await nut.getAttribute('aria-label')) && await nut.evaluate(e => { const r = e.getBoundingClientRect(); return r.right <= innerWidth && r.height >= 26 && r.width < 34; }) && (await p.locator('.rst').count()) === 1);
      await p.tap('.rst.now'); await cho(450); dung('bấm Hiện tại: y như lúc mở app', (await anh(p)) === a0 && (await auto()) === 'true' && (await nut.count()) === 0);
      await p.tap('[data-range="2y"]'); await cho(300); await keo(60, 330, 190, 331); await cho(600); await chup(p, '44-keo-ve-2024');
      const xa = await nam(); await p.tap('.rst.now'); await cho(1200); const gan = await giaDong(p); dung('bấm 2 năm rồi kéo về năm 2024, bấm Hiện tại một cái: y như lúc mở app', xa !== gan && (await auto()) === 'true' && (await anh(p)) === a0, xa + ' → ' + gan); await chup(p, '45-ve-hien-tai');
      // chụm hai ngón phóng to; kéo giãn trục giá; vuốt mạnh cho biểu đồ trôi rồi bấm ngay
      await p.tap('[data-range="1y"]'); await cho(400); const a2 = await anh(p); await keo(80, 330, 260, 331); await p.tap('#bAuto'); await cho(450); const a3 = await anh(p), lech = await p.evaluate(async ab => { const [x, y] = await Promise.all(ab.map(async a => { const im = new Image(); im.src = 'data:image/png;base64,' + a; await im.decode(); const g = new OffscreenCanvas(im.width, im.height).getContext('2d'); g.drawImage(im, 0, 0); return g.getImageData(0, 0, im.width, im.height).data; })); let m = x.length === y.length ? 0 : 999; for (let i = 0; i < x.length && m < 999; i++) m = Math.max(m, Math.abs(x[i] - y[i])); return m; }, [a2, a3]); dung('nút auto thì giữ khoảng vừa bấm (1 năm)', lech <= 3 && a2 !== a0, 'màu lệch nhiều nhất ' + lech + '/255');   // Chrome vẽ lại có khi lệch 1, 2 mức màu ở vài chục điểm, mắt không thấy
      await p.tap('[data-tf="1w"]'); await cho(400); await p.tap('[data-tf="1d"]'); await cho(500);
      await T('touchStart', [150, 330], [200, 330]); for (let i = 1; i <= 8; i++) { await T('touchMove', [150 - i * 6, 330], [200 + i * 6, 330]); await cho(16); } await T('touchEnd'); await cho(300); dung('phóng to cũng có nút Hiện tại', await nut.isVisible()); await p.tap('.rst.now'); await cho(450); dung('bấm thì hết phóng to', (await auto()) === 'true');
      await T('touchStart', [100, 330]); for (let i = 1; i <= 5; i++) { await T('touchMove', [100 + i * 40, 330]); await cho(8); } await T('touchEnd'); await cho(60); await p.tap('.rst.now'); await cho(1500); dung('vuốt mạnh, biểu đồ đang trôi mà bấm: đứng lại ở hiện tại', (await auto()) === 'true' && (await nut.count()) === 0);
      // đang ẩn toàn bộ cũng có nút này; dấu thập còn lại thì cất
      await p.tap('#bAn'); await cho(3600); const a1 = await anh(p); await keo(80, 330, 260, 331); await T('touchStart', [150, 300]); await cho(700); await T('touchEnd'); await cho(100); await p.tap('.rst.now'); await cho(1200); dung('đang ẩn toàn bộ: nút Hiện tại vẫn có, bấm là về, hết dấu thập', (await anh(p)) === a1 && !(await thay(p, '.lg'))); await p.tap('#bAn'); await cho(400);
      // khung tuần, vàng
      await p.tap('[data-tf="1w"]'); await cho(600); await keo(80, 330, 260, 331); const co1 = await nut.isVisible(); await p.tap('.rst.now'); await cho(450); dung('khung tuần cũng vậy', co1 && (await auto()) === 'true'); await p.tap('[data-sym=xau]'); await cho(1000); await keo(80, 330, 260, 331); const co2 = await nut.evaluate(e => e.getBoundingClientRect().right <= innerWidth); await p.tap('.rst.now'); await cho(450); dung('vàng cũng vậy', co2 && (await auto()) === 'true'); await p.tap('[data-sym=btc]'); await cho(600); await p.tap('[data-tf="1d"]'); await cho(500);
      // phát lại thì Hiện tại là nến đang phát
      await p.tap('#bReplay'); await cho(200); await p.evaluate(() => { document.querySelector('#rDate').value = '2025-06-10'; }); await p.tap('#rGo'); await cho(400); for (let i = 0; i < 3; i++) await keo(80, 330, 300, 331); await p.tap('.rst.now'); await cho(450); dung('đang phát lại: Hiện tại là nến đang phát, không lộ nến sau', (await auto()) === 'true' && /10\/0?6\/2025/.test(await p.locator('#rInfo').innerText()), await p.locator('#rInfo').innerText()); await p.tap('#rExit'); await cho(300);
      sach('nhóm 12, Hiện tại', p); await c.close();
    };

    // bút: lên từ bản 1.5 đang nhớ nét rất to, màu đỏ; mũi tên cũ giữ nguyên
    const but = async () => {
      const cu = [{ id: 'cu1', type: 'arrow', pane: 'price', a: { t: 0, p: 60000 }, b: { t: 0, p: 70000 }, color: 'blue', w: 3.5 }, { id: 'cu2', type: 'line', pane: 'price', a: { t: 0, p: 61000 }, b: { t: 0, p: 71000 }, color: 'red' }], g = goc.BTCUSDT.rows; cu.forEach((d, i) => { d.a.t = g[g.length - 40 - i][0]; d.b.t = g[g.length - 20 - i][0]; });
      const [, c, p] = await mo({}, { 'btcusdt-binance-chart:v2': JSON.stringify({ v: 2, def: 2, sym: 'btc', magnet: false, color: 'red', w: 5.5, per: {} }), 'btcusdt-binance-chart:v1:draw': JSON.stringify({ items: cu }) });
      const keo = await keoVoi(c, p), hinh = () => p.evaluate(() => JSON.parse(localStorage.getItem('btcusdt-binance-chart:v1:draw')).items.map(d => d.type + ' ' + d.color + ' ' + d.w)), chon = () => p.evaluate(() => [...document.querySelectorAll('#nets [aria-pressed=true]')].map(b => b.dataset.w).join(' '));
      await p.tap('[data-tool=arrow]'); await cho(100); dung('bản cũ đang nhớ nét rất to: lên bản mới cầm bút là nét mảnh nhất', (await chon()) === '1'); await keo(100, 560, 200, 540);
      dung('mũi tên mới: mảnh nhất, màu cam; hình cũ giữ nguyên', (await hinh()).join(' | ') === 'arrow blue 3.5 | line red 2 | arrow amber 1', (await hinh()).join(' | ')); await chup(p, '46-mui-ten-cam');
      await p.tap('#nets [data-w="5.5"]'); await p.tap('#selbar [data-color=teal]'); await cho(100); dung('tự chỉnh dày hơn, đổi màu: chỉ hình đang chọn đổi', (await hinh()).pop() === 'arrow teal 5.5', (await hinh()).pop());
      await keo(100, 600, 200, 590); dung('vẫn cầm mũi tên, vẽ tiếp được ngay: mũi tên kế tiếp lại mảnh nhất, màu cam', (await hinh()).pop() === 'arrow amber 1', (await hinh()).pop());
      await p.tap('[data-tool=arrow]'); await p.tap('[data-tool=arrow]'); await p.tap('#nets [data-w="3.5"]'); await keo(100, 520, 200, 510); dung('cất bút, cầm lại, chọn nét to trước khi vẽ: hình đó nét to', (await hinh()).pop() === 'arrow amber 3.5'); await p.tap('[data-tool=line]'); dung('cầm bút khác: lại mảnh nhất', (await chon()) === '1'); await keo(100, 700, 200, 710); await p.tap('[data-tool=hline]'); await p.touchscreen.tap(200, 300); await cho(200);
      dung('đường thẳng, đường ngang cũng vậy', (await hinh()).slice(-2).join(' | ') === 'line amber 1 | hline amber 1'); await p.reload(); await xong(p); await cho(400); await p.tap('[data-tool=arrow]'); dung('mở lại app: vẫn mảnh nhất, hình vẽ còn đủ', (await chon()) === '1' && (await hinh()).length === 7, (await hinh()).join(' | ')); await p.tap('[data-tool=arrow]');
      sach('nhóm 12, bút', p); await c.close();
    };

    // laptop: có Ẩn toàn bộ (không đổi cửa sổ), không có Xoay ngang
    const laptop = async () => {
      const [, c, p] = await mo({ viewport: { width: 1440, height: 860 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false, userAgent: undefined });
      dung('laptop: có nút Ẩn toàn bộ', await thay(p, '#bAn') && /Ẩn toàn bộ/.test(await p.locator('#bAn').innerText()));
      await p.click('#bAn'); await cho(300); await p.mouse.move(600, 300); await cho(200); dung('laptop: chỉ còn biểu đồ, rê chuột không hiện chú thích, cửa sổ giữ nguyên', !(await thay(p, '.hdr')) && !(await thay(p, '.lg')) && !(await toan(p)) && (await p.evaluate(() => { const r = document.querySelector('#chart').getBoundingClientRect(); return r.width + ' ' + r.height; })) === '1440 860'); await chup(p, '47-laptop-an-toan-bo');
      await p.keyboard.press('Escape'); await cho(300); dung('laptop: phím Esc hiện lại', !(await an12(p)) && await thay(p, '.hdr') && await thay(p, '.lg'));
      await p.mouse.move(700, 300); await p.mouse.down(); await p.mouse.move(1000, 300, { steps: 6 }); await p.mouse.up(); await cho(250); const co = await thay(p, '.rst.now'); await p.click('.rst.now'); await cho(450); dung('laptop: kéo thì có nút Hiện tại, bấm là về', co && (await p.getAttribute('#bAuto', 'aria-pressed')) === 'true');
      const nho = async () => (await p.locator('.rst').allInnerTexts()).join(), keoTruc = async (y0, y1) => { await p.mouse.move(1410, y0); await p.mouse.down(); await p.mouse.move(1410, y1, { steps: 6 }); await p.mouse.up(); await cho(300); };
      await keoTruc(200, 320); const t1 = await nho(); await keoTruc(560, 600); const t2 = await nho(); await p.mouse.move(700, 300); await p.mouse.down(); await p.mouse.move(1000, 300, { steps: 6 }); await p.mouse.up(); await cho(250); const t3 = await nho();
      dung('laptop: chỉ kéo giãn trục giá thì có nút auto nhỏ, từng ô; kéo cả thời gian thì thêm nút », hai nút auto vẫn còn', t1 === 'auto' && t2 === 'auto,auto' && t3.split(',').sort().join() === ',auto,auto' && await thay(p, '.rst.now'), [t1, t2, t3].join(' | '));
      await p.click('.rst.now'); await cho(500); dung('laptop: bấm Hiện tại thì mọi trục cũng về như cũ', (await nho()) === '' && (await p.getAttribute('#bAuto', 'aria-pressed')) === 'true'); await keoTruc(200, 320); await p.click('.rst'); await cho(400); dung('laptop: bấm auto nhỏ của ô giá', (await nho()) === '');
      await p.click('#bSet'); await cho(250); await chup(p, '48-laptop-thong-so'); dung('laptop: bảng Chỉ báo một cột, vừa màn hình, khỏi cuộn', await p.evaluate(() => { const e = document.querySelector('#pSet'), r = e.getBoundingClientRect(); return r.bottom <= innerHeight && r.width === 312 && r.height < 450 && e.scrollHeight <= e.clientHeight; })); dung('laptop: chữ trong bảng bằng chữ Nến, Đường', await p.evaluate(() => { const c = s => getComputedStyle(document.querySelector(s)).fontSize; return c('#pSet [data-g=m] h4') === c('[data-type=candle] .t') && c('#pCai h4') === c('[data-type=candle] .t'); })); await p.click('#pClose');
      sach('nhóm 12, laptop', p); await c.close();
    };
    await phan(12, { bang, man, hienTai, but, laptop });
  };

  /* 13. từ bản 1.8: nút » nằm trong khung nến, nút auto của ô giá lấy lại hình dạng mà vẫn ở đoạn đang xem, biểu tượng BTC */
  const nhom13 = async () => {
    const mo = async (o = {}) => {
      const C = choGia(), [c, p] = await moi(C, { viewport: { width: 384, height: 832 }, ...o });
      await c.addInitScript(() => {
        localStorage.setItem('trading-app:an-dong-cai', '1');
        let L; Object.defineProperty(window, 'LightweightCharts', { configurable: true, get: () => L, set: v => { L = { ...v, createChart: (...a) => (window.__bd = v.createChart(...a)) }; } });   // giữ lại biểu đồ để đọc khung đang xem
      });
      await p.goto(URL0); await xong(p); await cho(800);
      const k = await c.newCDPSession(p), T = (type, ...pts) => k.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
      const xem = () => p.evaluate(() => { const t = __bd.timeScale(), r = t.getVisibleLogicalRange(); return { rong: t.options().barSpacing, tu: r.from, den: r.to, giua: (r.from + r.to) / 2 }; });
      const chum = async (tay, x = 190, y = 330) => { const a = tay > 0 ? 20 : 95; await T('touchStart', [x - a, y], [x + a, y]); for (let i = 1; i <= 8; i++) { await T('touchMove', [x - a - tay * i, y], [x + a + tay * i, y]); await cho(16); } await T('touchEnd'); await cho(350); };
      const auto = p.locator('.rst:not(.now)'), ve = p.locator('.rst.now');
      // y như lúc mới mở: đúng từng ấy nến, đúng chỗ, mọi trục giá tự co giãn, không còn nút nào (không so từng điểm ảnh: trục giá của thư viện đo lệch 2px tùy lúc)
      const nhu = async v => { const x = await xem(); return Math.abs(x.tu - v.tu) < .02 && Math.abs(x.den - v.den) < .02 && Math.abs(x.rong / v.rong - 1) < .02 && (await p.locator('.rst').count()) === 0 && (await p.getAttribute('#bAuto', 'aria-pressed')) === 'true' && await p.evaluate(() => __bd.panes().every((q, i) => __bd.priceScale('right', i).options().autoScale)); };
      return { C, c, p, T, xem, chum, auto, ve, nhu, keo: await keoVoi(c, p) };
    };
    // hai nút không đè nhau; » nằm trọn trong khung nến (trái trục giá, trên dải Impulse), auto nằm trọn dưới trục giá của ô giá
    const cho2 = p => p.evaluate(() => {
      const o = e => e && e.getBoundingClientRect(), a = o(document.querySelector('.rst.now')), b = o(document.querySelector('.rst[data-pane="0"]')), g = __bd.panes()[0].getHTMLElement().getBoundingClientRect(), truc = document.querySelector('#chart').getBoundingClientRect().right - __bd.priceScale('right', 0).width();
      return { trong: !!a && a.left > g.left && a.right <= truc && a.top > g.top && a.bottom <= g.bottom - 14, goc: !!b && b.left >= truc - 2 && b.right <= innerWidth && b.bottom <= g.bottom + 1 && b.top > g.top, roi: !a || !b || a.right <= b.left };
    });
    const gan = (a, b, d) => Math.abs(a - b) <= d;

    const chinh = async () => {
      const { c, p, xem, chum, auto, ve, keo, nhu } = await mo(), v0 = await xem();
      dung('mới mở: không có nút nào trên biểu đồ', (await p.locator('.rst').count()) === 0);
      await chum(9); const v1 = await xem(), n1 = await cho2(p); await chup(p, '49-phong-to'); dung('phóng to: có cả » trong khung nến lẫn auto ở góc trục giá, không đè nhau', v1.rong > v0.rong * 1.5 && n1.trong && n1.goc && n1.roi && (await auto.innerText()) === 'auto', JSON.stringify(n1));
      await auto.tap(); await cho(500); dung('đang ở nến mới nhất, bấm auto: y như lúc mở app, hết nút', await nhu(v0));
      await chum(-9); await chum(-9); const v2 = await xem(); await chup(p, '50-thu-nho'); dung('thu nhỏ quá: cũng có hai nút', v2.rong < v0.rong / 2 && (await auto.count()) === 1 && (await ve.count()) === 1, v2.rong.toFixed(2)); await auto.tap(); await cho(500); dung('thu nhỏ quá, bấm auto: y như lúc mở app', await nhu(v0));
      // kéo về đoạn cũ rồi phóng to, thu nhỏ: auto lấy lại hình dạng, vẫn ở đoạn đó
      await p.tap('[data-range="2y"]'); await cho(300); await keo(120, 330, 200, 331); await cho(1200); const xa = await xem();
      await chum(9); await cho(200); const v3 = await xem(); await auto.tap(); await cho(500); const v4 = await xem();
      dung('đã bấm 2 năm, kéo về cũ, phóng to rồi auto: về đúng độ dày của 2 năm, giữa màn hình vẫn là chỗ đang xem', v3.rong > xa.rong * 1.5 && gan(v4.rong, xa.rong, xa.rong * .035) && gan(v4.giua, v3.giua, Math.max(1.5, 1.05 / xa.rong)) && (await auto.count()) === 0 && (await ve.count()) === 1, [xa.rong, v3.rong, v4.rong, v3.giua, v4.giua].map(x => x.toFixed(2)).join(' '));
      await ve.tap(); await cho(600); dung('bấm »: về nến mới nhất, y như lúc mở app', await nhu(v0));
      const v5 = await xem(); for (let i = 0; i < 6; i++) await keo(60, 330, 330, 331); await cho(1300); const k0 = await xem(), n0 = await cho2(p); dung('chỉ kéo đi, không phóng to: chỉ có », không có auto', (await auto.count()) === 0 && n0.trong && gan(k0.rong, v5.rong, 1e-6));
      await chum(9); await cho(200); const k1 = await xem(); await chup(p, '51-doan-cu-phong-to'); await auto.tap(); await cho(500); const k2 = await xem(); await chup(p, '52-doan-cu-bam-auto'); dung('đoạn cũ phóng to rồi auto: nến dày như lúc mở app, vẫn ở đoạn cũ', gan(k2.rong, v0.rong, v0.rong * .035) && gan(k2.giua, k1.giua, 1.5) && k2.den < v0.den - 100 && (await ve.count()) === 1 && (await auto.count()) === 0, [k1.giua, k2.giua, k2.den, v0.den].map(x => x.toFixed(1)).join(' '));
      await chum(-6); await cho(200); const k3 = await xem(); await auto.tap(); await cho(500); const k4 = await xem(); dung('đoạn cũ thu nhỏ rồi auto: cũng vậy', k3.rong < v0.rong * .8 && gan(k4.rong, v0.rong, v0.rong * .035) && gan(k4.giua, k3.giua, 1.5));
      // về tận nến đầu tiên rồi phóng to: không lòi khoảng trống bên trái
      for (let i = 0; i < 9; i++) await keo(40, 330, 350, 331); await cho(1300); await chum(9); await auto.tap(); await cho(500); const k5 = await xem(); dung('ở tận nến đầu tiên: auto không để trống bên trái', k5.tu >= -2.6 && gan(k5.rong, v0.rong, v0.rong * .035), k5.tu.toFixed(2));
      // đổi kiểu vẽ, đổi mã, đổi khung lúc đang phóng to: nút auto theo cho đúng
      await chum(9); await p.tap('.typ, [data-type=line]').catch(() => {}); await cho(300); const t1 = await auto.count(); await p.tap('[data-sym=xau]'); await cho(1200); const t2 = await p.locator('.rst').count(); await p.tap('[data-sym=btc]'); await cho(1200); const t3 = await auto.count(), m1 = await xem(); await auto.tap(); await cho(500); const m2 = await xem();
      dung('đang phóng to mà qua vàng rồi về lại: vàng không có nút, BTC vẫn còn nút auto, bấm là được', t1 === 1 && t2 === 0 && t3 === 1 && gan(m2.rong, v0.rong, v0.rong * .035) && gan(m2.giua, Math.max(m1.giua, k5.giua), 3), [t1, t2, t3, m1.giua.toFixed(1), m2.giua.toFixed(1)].join(' '));
      await ve.tap(); await cho(500); sach('nhóm 13, chính', p); await c.close();
    };

    const khung = async () => {
      const { c, p, xem, chum, auto, ve, keo, nhu } = await mo(), doi = async tf => { await p.tap(`[data-tf="${tf}"]`); await cho1(p, t => document.querySelector(`[data-tf="${t}"]`).getAttribute('aria-pressed') === 'true' && document.querySelector('#load').hidden, tf, 12000); await cho(600); };
      for (const tf of ['1w']) {
        await doi(tf); const v = await xem(); await chum(9); const n = await cho2(p), co = await auto.count(); await auto.tap(); await cho(500); const y1 = await nhu(v);
        await keo(80, 330, 320, 331); await cho(1000); await chum(-8); const x = await xem(); await auto.tap(); await cho(500); const z = await xem(); dung(`khung ${tf}: hai nút đúng chỗ, auto lấy lại hình dạng`, n.trong && n.goc && n.roi && co === 1 && y1 && gan(z.rong, v.rong, v.rong * .035) && (gan(z.giua, x.giua, 1.5) || (await ve.count()) === 0), [y1, z.rong.toFixed(2), v.rong.toFixed(2)].join(' ')); if (await ve.count()) { await ve.tap(); await cho(500); } dung(`khung ${tf}: » về như cũ`, await nhu(v));
      }
      // khung tháng xem được từ 2024, qua khung ngày mà giữ nguyên đoạn đó thì nến mảnh như sợi chỉ: có sẵn nút auto để lấy lại hình dạng
      await doi('1M'); await keo(80, 330, 140, 331); await cho(500); await doi('1d'); const r1 = await auto.count(), w = await xem(); if (r1) { await auto.tap(); await cho(500); } const w2 = await xem(); dung('kéo một chút ở khung tháng rồi qua khung ngày: nến quá mảnh thì có sẵn nút auto', r1 === 1 && w2.rong > w.rong * 1.5, w.rong.toFixed(2) + ' → ' + w2.rong.toFixed(2)); if (await ve.count()) { await ve.tap(); await cho(400); }
      // phát lại: auto, » đều không lộ nến sau
      await p.tap('#bReplay'); await cho(200); await p.evaluate(() => { document.querySelector('#rDate').value = '2025-06-10'; }); await p.tap('#rGo'); await cho(500); const q0 = await xem(); await keo(80, 330, 300, 331); await keo(80, 330, 300, 331); await cho(1000); await chum(9); const q1 = await xem(), nq = await cho2(p); await auto.tap(); await cho(500); const q2 = await xem(); await chup(p, '53-phat-lai');
      dung('đang phát lại: hai nút đúng chỗ, auto giữ đoạn đang xem', nq.trong && nq.goc && gan(q2.rong, q0.rong, q0.rong * .035) && gan(q2.giua, q1.giua, 1.5) && /10\/0?6\/2025/.test(await p.locator('#rInfo').innerText())); await ve.tap(); await cho(500); const q3 = await xem(); dung('đang phát lại: » về nến đang phát', gan(q3.den, (Date.UTC(2025, 5, 10) - Date.UTC(2024, 0, 1)) / 864e5 + 6, .1) && gan(q3.rong, q0.rong, q0.rong * .035), q3.den); await p.tap('#rExit'); await cho(400);
      // ẩn toàn bộ, nằm ngang
      await p.tap('#bAn'); await cho(3600); const h0 = await xem(); await chum(9); const nh = await cho2(p); await chup(p, '54-an-toan-bo-hai-nut'); await auto.tap(); await cho(600); dung('ẩn toàn bộ: hai nút đúng chỗ, auto bấm được', nh.trong && nh.goc && nh.roi && await nhu(h0) && await p.evaluate(() => document.querySelector('.app').classList.contains('an')), JSON.stringify(nh)); await p.tap('#bAn'); await cho(500);
      await p.setViewportSize({ width: 832, height: 384 }); await cho(800); await chum(9, 400, 150); const nn = await cho2(p); await chup(p, '55-nam-ngang-hai-nut'); dung('nằm ngang: hai nút đúng chỗ', nn.trong && nn.goc && nn.roi, JSON.stringify(nn)); await ve.tap(); await cho(400); await p.setViewportSize({ width: 384, height: 832 }); await cho(500);
      sach('nhóm 13, khung', p); await c.close();
    };

    const toi = async () => {
      const { c, p, T, xem, chum, ve, keo } = await mo({ colorScheme: 'dark' }); await chum(9); const n = await cho2(p), s = await ve.evaluate(e => { const x = getComputedStyle(e); return [x.backgroundColor, x.color].join(' '); }); await chup(p, '56-toi'); dung('giao diện tối: hai nút đúng chỗ, ký hiệu sáng trên nền tối', n.trong && n.goc && n.roi, s);
      // cầm bút, kéo hình vẽ thì » tạm ẩn, không che nến, không bấm nhầm; vẽ ngay chỗ đó được; xong thì hiện lại
      await p.tap('#bVe'); await cho(400);   // mở sẵn hàng công cụ vẽ rồi mới đo chỗ của nút
      const o = await ve.boundingBox(), x = o.x + 14, y = o.y + 14, so = () => p.evaluate(() => (JSON.parse(localStorage.getItem('btcusdt-binance-chart:v1:draw') || '{"items":[]}').items || []).length), an = async () => !(await ve.isVisible());
      await p.tap('[data-tool=arrow]'); await cho(100); const a1 = await an(), giua = await xem(); await keo(x, y, 120, 380); const n1 = await so(), a2 = await an(); await chup(p, '58-ve-ngay-cho-nut'); await p.tap('[data-tool=cursor]'); await cho(250); dung('cầm bút: » tạm ẩn, vẽ bắt đầu ngay chỗ đó được; vẽ xong bấm con trỏ thì nút hiện lại, biểu đồ đứng yên', a1 && n1 === 1 && a2 && !(await an()) && (await xem()).tu === giua.tu);
      await T('touchStart', [120, 380]); await T('touchMove', [124, 384]); await T('touchMove', [130, 390]); await cho(60); const a3 = await an(); await T('touchEnd'); await cho(200); dung('kéo đầu mũi tên: » cũng tạm ẩn, thả tay thì hiện lại', a3 && !(await an()) && (await so()) === 1);
      // đầu mũi tên nằm đúng chỗ nút: nút nhích lên, vẫn nắm kéo được đầu đó; bỏ chọn thì nút về chỗ cũ
      const cho0 = await ve.boundingBox(), dau = () => p.evaluate(() => JSON.parse(localStorage.getItem('btcusdt-binance-chart:v1:draw')).items[0].a); const d0 = await dau(); await keo(x, y, x - 60, y - 6); const d1 = await dau(); dung('đầu mũi tên nằm đúng chỗ nút: nút nhích lên, kéo được đầu mũi tên', cho0.y + 28 < y - 18 && d1.t < d0.t && !(await an()), [o.y, cho0.y].map(Math.round).join(' → ')); await cho(200); const cho3 = await ve.boundingBox();
      await p.touchscreen.tap(230, 250); await cho(300); const cho4 = await ve.boundingBox(); dung('đầu mũi tên đã dời đi, bỏ chọn: nút về chỗ cũ', Math.abs(cho3.y - o.y) < 1 && Math.abs(cho4.y - o.y) < 1, [cho3.y, cho4.y].map(Math.round).join(' '));
      await ve.tap(); await cho(500); dung('bấm »: về hiện tại, mũi tên còn nguyên', (await p.locator('.rst').count()) === 0 && (await so()) === 1);
      sach('nhóm 13, tối', p); await c.close();
    };

    const laptop = async () => {
      const { c, p, xem, auto, ve, nhu } = await mo({ viewport: { width: 1440, height: 860 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false, userAgent: undefined }), v0 = await xem();
      const lan = async (n, x = 700) => { await p.mouse.move(x, 300); for (let i = 0; i < Math.abs(n); i++) { await p.mouse.wheel(0, n > 0 ? -120 : 120); await cho(40); } await cho(350); }, keo = async (x0, y0, x1, y1) => { await p.mouse.move(x0, y0); await p.mouse.down(); await p.mouse.move(x1, y1, { steps: 6 }); await p.mouse.up(); await cho(350); };
      await lan(6); const n1 = await cho2(p), v1 = await xem(); await chup(p, '57-laptop-lan-chuot'); dung('laptop: lăn chuột phóng to thì có đủ hai nút', v1.rong > v0.rong * 1.2 && n1.trong && n1.goc && n1.roi, JSON.stringify(n1)); await auto.click(); await cho(500); dung('laptop: bấm auto là như lúc mở', await nhu(v0));
      for (let i = 0; i < 3; i++) await keo(400, 300, 1300, 300); await cho(900); const w0 = await xem(); await lan(-6); await keo(1410, 200, 1410, 300); const w1 = await xem(), b1 = await auto.count(); await auto.click(); await cho(500); const w2 = await xem(); dung('laptop: đoạn cũ, vừa thu nhỏ vừa kéo giãn trục giá, bấm auto một cái là cả hai về hình cũ, vẫn ở đoạn đó', b1 === 1 && w1.rong < w0.rong && gan(w2.rong, v0.rong, v0.rong * .035) && gan(w2.giua, w1.giua, 1.5) && (await auto.count()) === 0 && (await ve.count()) === 1 && await p.evaluate(() => __bd.priceScale('right', 0).options().autoScale), [w1.giua, w2.giua].map(x => x.toFixed(1)).join(' '));
      await keo(1410, 200, 1410, 300); await auto.click(); await cho(400); const w3 = await xem(); dung('laptop: chỉ kéo giãn trục giá ở đoạn cũ, bấm auto: khung thời gian đứng yên', gan(w3.tu, w2.tu, .6) && gan(w3.rong, w2.rong, 1e-6)); await ve.click(); await cho(500); dung('laptop: » về như lúc mở', await nhu(v0));
      sach('nhóm 13, laptop', p); await c.close();
    };

    // biểu tượng: đúng cỡ, màu cam Bitcoin, chữ B trắng ở giữa; hình tròn thì ngoài trong suốt, hình cho điện thoại thì kín nền
    const hinh = async () => {
      const { c, p } = await mo(), kq = await p.evaluate(async () => {
        const mf = await (await fetch('manifest.webmanifest')).json(), ds = [...mf.icons.map(i => [i.src, +i.sizes.split('x')[0], i.purpose]), ...[...document.querySelectorAll('link[rel=icon],link[rel=apple-touch-icon]')].map(l => [l.getAttribute('href'), +(l.sizes[0] || '180').split('x')[0], l.rel === 'icon' ? 'any' : 'apple'])], out = [];
        for (const [u, co, loai] of ds) {
          const r = await fetch(u); if (!r.ok) { out.push(u + ' không có'); continue; }
          const im = await createImageBitmap(await r.blob()), v = new OffscreenCanvas(im.width, im.height).getContext('2d'); v.drawImage(im, 0, 0);
          const d = v.getImageData(0, 0, im.width, im.height).data, o = (x, y) => [...d.slice((Math.floor(y * im.height) * im.width + Math.floor(x * im.width)) * 4, (Math.floor(y * im.height) * im.width + Math.floor(x * im.width)) * 4 + 4)].join();
          let trang = 0, cam = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { if (d[i] > 240 && d[i + 1] > 240 && d[i + 2] > 240) trang++; else if (Math.abs(d[i] - 247) < 6 && Math.abs(d[i + 1] - 147) < 8 && Math.abs(d[i + 2] - 26) < 12) cam++; }
          const n = im.width * im.height, goc = o(0, 0);
          if (im.width !== co || im.height !== co) out.push(u + ' sai cỡ ' + im.width); if (loai === 'any' ? !goc.endsWith(',0') : goc !== '247,147,26,255') out.push(u + ' góc ' + goc); if (o(.08, .5) !== '247,147,26,255') out.push(u + ' mép ' + o(.08, .5)); if (trang / n < .1 || trang / n > .3 || cam / n < .4) out.push(u + ` trắng ${(trang / n).toFixed(2)} cam ${(cam / n).toFixed(2)}`);
        }
        return { so: ds.length, out, ten: mf.icons.map(i => i.src).join(' ') };
      });
      dung('biểu tượng app là biểu tượng BTC: đủ cỡ, nền cam, chữ B trắng', kq.so === 7 && !kq.out.length && /btc-/.test(kq.ten) && !/icons\/icon-/.test(kq.ten), kq.out.join(' | ') || kq.so + ' hình');
      const cat = await p.evaluate(async () => { for (let i = 0; i < 40; i++) { const k = await caches.open((await caches.keys()).find(x => /^trading-\d/.test(x)) || 'x'), n = (await k.keys()).map(r => r.url.split('/').pop()); if (n.includes('btc-maskable-512.png') && n.includes('btc-32.png')) return n.filter(x => /png$/.test(x)).length; await new Promise(r => setTimeout(r, 200)); } return 0; }); dung('biểu tượng mới cất sẵn trong máy, mở lúc mất mạng vẫn có', cat === 6, cat);
      sach('nhóm 13, biểu tượng', p); await c.close();
    };
    await phan(13, { chinh, khung, toi, laptop, hinh });
  };

  /* 14. từ bản 1.9: chọn ngày trên lịch thì biểu đồ chạy tới nến của ngày đó; đường MACD vẽ thêm trên các cột */
  const nhom14 = async () => {
    const LAP = { viewport: { width: 1440, height: 860 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false, userAgent: undefined }, T0 = Date.UTC(2024, 0, 1) / 1000;
    const ng = (y, m, d) => Date.UTC(y, m - 1, d) / 1000, chi = d => (d - T0) / DAY, chiV = d => goc.XAUUSD.rows.filter(r => r[0] >= T0 && r[0] < d).length, gan = (a, b, d) => Math.abs(a - b) <= d, tuan = d => d - ((Math.floor(d / DAY) + 3) % 7) * DAY;
    const mo = async (o = {}, kho = {}, now) => {
      const C = choGia(); if (now) C.now = now;
      const [c, p] = await moi(C, { viewport: { width: 384, height: 832 }, ...o }), bam = s => o.hasTouch === false ? p.click(s) : p.tap(s);
      await c.addInitScript(k => {
        localStorage.setItem('trading-app:an-dong-cai', '1'); for (const x in k) if (localStorage.getItem(x) === null) localStorage.setItem(x, k[x]);
        let L; Object.defineProperty(window, 'LightweightCharts', { configurable: true, get: () => L, set: v => { L = { ...v, createChart: (...a) => (window.__bd = v.createChart(...a)) }; } });
      }, kho);
      if (now) await p.clock.install({ time: now * 1000 });
      await p.goto(URL0); await xong(p); await cho(700);
      const lich = async () => { await bam('#bNgay'); await cho(120); };
      const moThang = async (y, m) => { await p.selectOption('#nNam', String(y)); await p.selectOption('#nThang', String(m)); };
      const o1 = d => `#nO button[data-d="${d}"]`, chon = async (y, m, d) => { await lich(); await moThang(y, m); await bam(o1(ng(y, m, d))); await cho(650); };
      const xem = () => p.evaluate(() => { const t = __bd.timeScale(), r = t.getVisibleLogicalRange(); return { rong: t.options().barSpacing, tu: r.from, den: r.to, giua: (r.from + r.to) / 2 }; });
      const doi = async tf => { await bam(`[data-tf="${tf}"]`); await cho1(p, t => document.querySelector(`[data-tf="${t}"]`).getAttribute('aria-pressed') === 'true' && document.querySelector('#load').hidden, tf, 12000); await cho(650); };
      // vạch đứt dọc màu xanh của ngày đã chọn, đo trên ảnh chụp (trình duyệt giả lập vẽ biểu đồ ở độ nét 1x nên màu hơi nhòe): số ô có vạch ở cột của nến thứ i (null: tìm ở mọi cột), và nền đen của nhãn ngày ở trục thời gian
      const vach = async i => {
        const x = i == null ? null : await p.evaluate(i => __bd.timeScale().logicalToCoordinate(i), i), anh = (await p.locator('#chart').screenshot()).toString('base64');
        return p.evaluate(async ([anh, x]) => {
          const im = await createImageBitmap(await (await fetch('data:image/png;base64,' + anh)).blob()), cv = new OffscreenCanvas(im.width, im.height), g = cv.getContext('2d'); g.drawImage(im, 0, 0);
          const R = document.querySelector('#chart').getBoundingClientRect(), k = im.width / R.width, o = [...document.querySelectorAll('#chart tr')].map(r => r.getBoundingClientRect()).filter(r => r.height > 20), toi = matchMedia('(prefers-color-scheme: dark)').matches;
          let so = 0, nhan = 0; const W = __bd.timeScale().width();
          o.forEach((r, h) => {
            let nhat = 0;
            for (let q = Math.round((x == null ? 2 : x - 2) * k); q <= (x == null ? W - 2 : x + 2) * k; q++) {
              const d = g.getImageData(q, Math.round((r.top - R.top) * k), 1, Math.round(r.height * k)).data; let n = 0, dai = 0, den = 0;
              for (let j = 0; j <= d.length; j += 4) {
                if (j < d.length && d[j + 2] > 150 && d[j + 2] - d[j] > 60) dai++; else { if (dai >= 3 * k && dai <= 7 * k) n++; dai = 0; }
                if (j < d.length && (toi ? d[j] < 62 && d[j + 2] > 60 && d[j + 2] < 85 : d[j] < 40 && d[j + 1] < 45 && d[j + 2] < 60)) den++;
              }
              nhat = Math.max(nhat, h === o.length - 1 ? den / (d.length / 4) : n / (r.height / 9));
            }
            if (h === o.length - 1) nhan = nhat; else if (nhat > (r.height < 100 ? .5 : .35)) so++;   // ô thấp: chữ số xanh cộng đường Force Index ở cùng một cột đã ra ba khúc (.4), vạch thật thì từ .7
          });
          return so + (nhan > .5 ? ' nhãn' : '');
        }, [anh, x]);
      };
      const dong = async (d, s = 'BTCUSDT') => (await giaDong(p)) === so(nen(C, s, d)[4]), auto = async () => (await p.getAttribute('#bAuto', 'aria-pressed')) === 'true', ve = p.locator('.rst.now');
      return { C, c, p, bam, lich, moThang, chon, o1, xem, doi, vach, dong, auto, ve, keo: o.hasTouch === false ? null : await keoVoi(c, p) };
    };
    const kin = p => p.evaluate(() => { const r = document.querySelector('#pNgay').getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; });
    const homVN = C => ngay(C.now + 7 * 3600);

    // nút, bảng lịch
    const bang = async () => {
      const { C, c, p, lich, moThang, o1, doi } = await mo(), kq = [];
      for (const tf of ['1d', '1w', '1M']) {
        if (tf !== '1d') await doi(tf);
        for (const w of [340, 360, 384, 412]) { await p.setViewportSize({ width: w, height: 832 }); await cho(200); const x = await p.evaluate(() => { const b = [...document.querySelectorAll('.bot .tb')].filter(e => e.offsetParent && !e.closest('.kh')), kh = document.querySelector('.kh'), o = [kh, ...b].map(e => e.getBoundingClientRect()), n = document.querySelector('#bNgay').getBoundingClientRect(); return o.every((r, i) => !i || r.left >= o[i - 1].right - .5) && o[o.length - 1].right <= innerWidth && n.width >= 28 && n.height >= 24 && (innerWidth < 360 || kh.scrollWidth <= kh.clientWidth); }); if (!x) kq.push(tf + ' ' + w); }
      }
      dung('nút lịch: khung nào, máy nào cũng đủ chỗ ở thanh dưới, không đè nút khác, không phải cuộn', !kq.length, kq.join(', ') || undefined); await p.setViewportSize({ width: 384, height: 832 }); await cho(300); await doi('1d');
      await lich(); const nay = homVN(C), d = new Date(nay * 1000); await chup(p, '59-lich');
      const dau = await p.evaluate(() => ({ nam: nNam.value, thang: nThang.value, namCo: [...nNam.options].map(o => o.value).join(' '), nay: [...document.querySelectorAll('#nO [aria-current]')].map(b => b.dataset.d).join(), nut: [...document.querySelectorAll('#nO button')].filter(b => getComputedStyle(b).visibility !== 'hidden').map(b => { const r = b.getBoundingClientRect(); return Math.min(r.width, r.height); }).sort((a, b) => a - b)[0] }));
      dung('mở lịch: nằm gọn trong màn hình, đúng tháng này, có đánh dấu hôm nay, ô ngày đủ to để chạm', await kin(p) && dau.nam === String(d.getUTCFullYear()) && dau.thang === String(d.getUTCMonth() + 1) && dau.nay === String(nay) && dau.nut >= 36, JSON.stringify(dau));
      // đi lùi từng tháng tới 1/2024: mỗi tháng đủ ngày, đúng thứ, ngày sau hôm nay không bấm được
      const sai = await p.evaluate(({ nay, T0 }) => {
        const hong = []; let n = 0;
        for (;;) {
          const y = +nNam.value, m = +nThang.value, b = [...document.querySelectorAll('#nO button')], hien = b.filter(e => e.style.visibility !== 'hidden'); n++;
          if (b.length !== 42 || hien.length !== new Date(Date.UTC(y, m, 0)).getUTCDate()) hong.push(`${m}/${y}: ${hien.length} ngày`);
          b.forEach((e, i) => { const t = +e.dataset.d, q = new Date(t * 1000); if (e.style.visibility === 'hidden') return; if ((q.getUTCDay() + 6) % 7 !== i % 7 || q.getUTCMonth() + 1 !== m || +e.textContent !== q.getUTCDate() || e.disabled !== (t > nay || t < T0)) hong.push(q.toISOString().slice(0, 10)); });
          if (nTruoc.disabled) return { hong, n, cuoi: m + '/' + y }; if (n > 200) return { hong: ['không dừng'] }; nTruoc.click();
        }
      }, { nay, T0 });
      dung('lùi từng tháng tới 1/2024 thì dừng: tháng nào cũng đủ ngày, đúng cột thứ, ngày chưa tới thì mờ', !sai.hong.length && sai.cuoi === '1/2024' && sai.n === (d.getUTCFullYear() - 2024) * 12 + d.getUTCMonth() + 1, JSON.stringify(sai));
      const cao1 = await p.evaluate(() => pNgay.getBoundingClientRect().height); await p.tap('#nSau'); await moThang(2025, 12); await p.tap('#nSau'); const s = await p.evaluate(() => nThang.value + '/' + nNam.value + ' ' + pNgay.getBoundingClientRect().height); dung('nút tháng sau qua được năm mới, bảng không đổi chiều cao', s === '1/2026 ' + cao1, s);
      await p.selectOption('#nNam', String(d.getUTCFullYear())); await p.selectOption('#nThang', String(d.getUTCMonth() + 1)); dung('tháng này: nút tháng sau tắt', await p.locator('#nSau').isDisabled());
      await p.keyboard.press('Escape'); await cho(120); const dong1 = !(await p.locator('#pNgay').isVisible()); await lich(); await p.touchscreen.tap(200, 200); await cho(150); const dong2 = !(await p.locator('#pNgay').isVisible()); await lich(); await p.tap('#bNgay'); await cho(150); dung('đóng lịch: nút Quay lại, chạm ra ngoài, bấm lại nút', dong1 && dong2 && !(await p.locator('#pNgay').isVisible()));
      // nằm ngang
      await p.setViewportSize({ width: 832, height: 384 }); await cho(600); await lich(); await chup(p, '60-lich-nam-ngang'); dung('điện thoại nằm ngang: lịch vẫn trọn trong màn hình', await kin(p) && await p.locator('#nNay').isVisible()); await p.keyboard.press('Escape');
      sach('nhóm 14, bảng lịch', p); await c.close();
    };

    // chạy tới ngày, vạch đánh dấu
    const chay = async () => {
      const { C, c, p, bam, lich, moThang, chon, o1, xem, vach, dong, auto, ve, keo } = await mo(), v0 = await xem(), hom = ngay(C.now), A = ng(2025, 8, 14), a = chi(A);
      dung('mới mở app: không có vạch', (await vach()) === '0');
      await chon(2025, 8, 14); let v = await xem(); await chup(p, '61-toi-14-8-2025');
      dung('chọn 14/8/2025: lịch đóng, nến ngày đó vào giữa màn hình, nến dày như cũ', !(await p.locator('#pNgay').isVisible()) && gan(v.giua, a, .6) && gan(v.rong, v0.rong, v0.rong * .035), [v.giua, a, v.rong, v0.rong].join(' '));
      dung('vạch đứt dọc đúng nến đó, qua cả năm ô, có nhãn ngày; chú thích là số của ngày đó; có nút » để về', (await vach(a)) === '5 nhãn' && await dong(A) && !(await auto()) && (await ve.count()) === 1 && (await p.locator('.rst:not(.now)').count()) === 0, await vach(a));
      C.buoc += 7; await cho(3800); dung('giá vẫn chạy: khung đứng yên, vạch và số của ngày đó giữ nguyên', gan((await xem()).tu, v.tu, 1e-6) && await dong(A) && (await vach(a)) === '5 nhãn');
      await keo(200, 330, 120, 331); await cho(1200); dung('kéo qua một chút: vạch đi theo nến', !gan((await xem()).giua, a, 3) && (await vach(a)) === '5 nhãn' && await dong(A));
      for (let i = 0; i < 4; i++) await keo(285, 330, 50, 331); await cho(1300); const xa = await xem(); dung('kéo đi xa: chú thích về nến mới nhất', xa.tu > a && await dong(hom), xa.tu.toFixed(0)); for (let i = 0; i < 9 && (v = await xem()).tu > a - 8; i++) { await keo(70, 330, 200, 331); await cho(700); } await cho(500); v = await xem(); dung('kéo về lại: còn thấy vạch và số của ngày đó', v.tu < a && v.den > a && (await vach(a)) === '5 nhãn' && await dong(A), [v.tu, v.den].map(Math.round).join(' '));
      await lich(); const st = await p.evaluate(() => nThang.value + '/' + nNam.value + ' ' + [...document.querySelectorAll('#nO [aria-pressed=true]')].map(b => b.textContent).join()); await p.keyboard.press('Escape'); dung('mở lại lịch: đúng tháng đó, ngày đang đánh dấu được tô', st === '8/2025 14', st);
      await p.touchscreen.tap(200, 300); await cho(300); dung('chạm vào biểu đồ: vạch mất, chú thích về nến mới nhất, khung đứng yên', (await vach()) === '0' && await dong(hom) && gan((await xem()).den, v.den, 1e-6), [await vach(), (await xem()).den.toFixed(3), v.den.toFixed(3), (await xem()).tu.toFixed(2), v.tu.toFixed(2)].join(' '));   // so mép phải: chú thích đổi số hàng thì trục giá co giãn lại, chữ trên trục rộng hẹp khác nhau vài điểm nên mép trái xê dịch chừng một nến
      await lich(); const st2 = await p.evaluate(() => nThang.value + '/' + nNam.value); await p.keyboard.press('Escape'); const gi = new Date((T0 + Math.round((v.tu + v.den) / 2) * DAY) * 1000); dung('không có vạch: lịch mở ở tháng đang xem', st2 === (gi.getUTCMonth() + 1) + '/' + gi.getUTCFullYear(), st2);
      await ve.tap(); await cho(500); v = await xem(); dung('bấm »: về nến mới nhất', await auto() && gan(v.den, v0.den, .05));
      // ngày gần đây, hôm nay, ngày đầu tiên
      const g = hom - 8 * DAY, gd = new Date(g * 1000); await chon(gd.getUTCFullYear(), gd.getUTCMonth() + 1, gd.getUTCDate()); v = await xem(); dung('chọn ngày cách đây 8 hôm: vẫn ở khung mặc định, không lòi khoảng trống, có vạch', await auto() && gan(v.den, v0.den, .05) && gan(v.tu, v0.tu, .05) && (await vach(chi(g))) === '5 nhãn' && await dong(g), await vach(chi(g)));
      await bam('#bAuto'); await cho(400); dung('bấm auto: vạch mất', (await vach()) === '0' && await dong(hom));
      await chon(2024, 1, 1); v = await xem(); await chup(p, '62-ngay-dau-tien'); dung('chọn 1/1/2024: tới nến đầu tiên, không để trống quá mép trái', gan(v.tu, -2, .05) && gan(v.rong, v0.rong, v0.rong * .035) && (await vach(0)) === '5 nhãn' && await dong(T0), v.tu);
      await lich(); await bam('#nNay'); await cho(600); v = await xem(); dung('bấm Hôm nay: về nến mới nhất, không vạch', await auto() && gan(v.den, v0.den, .05) && (await vach()) === '0' && await dong(hom));
      // đang xem rộng quá: nến mảnh như sợi chỉ thì lấy lại độ dày lúc mở app; đang phóng to thì giữ
      for (const r of ['2y', 'all']) { await bam(`[data-range="${r}"]`); await cho(400); await chon(2024, 3, 14); v = await xem(); dung(`đang xem ${r === 'all' ? 'Tất cả' : '2 năm'}: chọn ngày thì nến dày lại như lúc mở app, đúng ngày ở giữa`, gan(v.giua, chi(ng(2024, 3, 14)), .6) && gan(v.rong, v0.rong, v0.rong * .035) && (await p.locator('.rst:not(.now)').count()) === 0, v.rong.toFixed(2)); }
      await p.tap('[data-range="3m"]'); await cho(400); const b3 = await xem(); await chon(2024, 3, 14); v = await xem(); dung('đang xem 3 tháng: giữ độ rộng 3 tháng', gan(v.rong, b3.rong, b3.rong * .035) && gan(v.giua, chi(ng(2024, 3, 14)), .6)); await ve.tap(); await cho(500);
      // vẽ ở chỗ vừa tìm tới
      await chon(2025, 4, 9); await bam('[data-tool=arrow]'); await cho(120); const co = await vach(chi(ng(2025, 4, 9))), x = await p.evaluate(i => document.querySelector('#chart').getBoundingClientRect().left + __bd.timeScale().logicalToCoordinate(i), chi(ng(2025, 4, 9))); await keo(x, 380, x + 60, 360); const h = await p.evaluate(() => JSON.parse(localStorage.getItem('btcusdt-binance-chart:v1:draw')).items[0]); dung('cầm bút: vạch còn đó để canh; đặt tay vẽ thì vạch mất, mũi tên bắt đầu đúng ngày', co === '5 nhãn' && (await vach()) === '0' && h.a.t === ng(2025, 4, 9), co); await bam('#bUndo');
      await chon(2025, 4, 9); await p.reload(); await xong(p); await cho(600); dung('mở lại app: ở nến mới nhất, không vạch', await auto() && (await vach()) === '0');
      sach('nhóm 14, chạy tới ngày', p); await c.close();
    };

    // các khung khác, hai mã, phát lại, ẩn toàn bộ, xoay ngang
    const khung = async () => {
      const { C, c, p, bam, lich, chon, xem, doi, vach, dong, auto, ve, keo } = await mo(), hom = ngay(C.now), nay = homVN(C);
      const nhan = i => p.evaluate(i => { const s = __bd.panes()[0].getSeries().find(s => s.seriesType() === 'Candlestick'); return s.data()[i].time; }, i), so1 = () => p.evaluate(() => __bd.panes()[0].getSeries().find(s => s.seriesType() === 'Candlestick').data().length);
      await doi('1w'); const w0 = await xem(); await chon(2025, 3, 14); let v = await xem(), i = (tuan(ng(2025, 3, 14)) - tuan(T0)) / 7 / DAY; dung('khung tuần: tới nến tuần chứa ngày đó', gan(v.giua, i, .6) && gan(v.rong, w0.rong, w0.rong * .035) && (await nhan(i)) === ng(2025, 3, 10) && (await vach(i)) === '5 nhãn', await vach(i)); await chup(p, '63-khung-tuan');
      await doi('1M'); v = await xem(); i = 12 + 2; dung('đổi qua khung tháng: vẫn đứng ở ngày đó', (await nhan(i)) === ng(2025, 3, 1) && v.tu < i && v.den > i && (await vach(i)) === '5 nhãn', [await vach(i), v.tu, v.den].join(' '));
      await lich(); const nam = await p.evaluate(() => [...nNam.options].map(o => o.value)[0]); await p.keyboard.press('Escape'); await chon(2024, 11, 10); i = 10; dung('khung tháng: cũng chỉ chọn được từ 2024, tới đúng nến tháng', nam === '2024' && (await nhan(0)) === T0 && (await nhan(i)) === ng(2024, 11, 1) && (await vach(i)) === '5 nhãn', nam);
      await doi('1d'); v = await xem(); dung('từ khung tháng qua khung ngày: đứng ở đúng ngày đã chọn', gan(v.giua, chi(ng(2024, 11, 10)), .6) && (await vach(chi(ng(2024, 11, 10)))) === '5 nhãn'); await bam('#bAuto'); await cho(400);
      const d0 = await xem(); await chon(2025, 8, 14); await doi('1w'); i = (tuan(ng(2025, 8, 14)) - tuan(T0)) / 7 / DAY; v = await xem(); const t1 = gan(v.giua, i, .6) && (await vach(i)) === '5 nhãn'; await doi('1d'); v = await xem(); dung('ngày qua tuần rồi về lại ngày: lúc nào cũng đứng ở ngày đó', t1 && gan(v.giua, chi(ng(2025, 8, 14)), .6) && gan(v.rong, d0.rong, d0.rong * .035) && (await vach(chi(ng(2025, 8, 14)))) === '5 nhãn');
      await chon(2026, 3, 5);
      // hai mã riêng nhau
      await p.tap('[data-sym=xau]'); await cho(1200); const x1 = await vach(), x2 = await auto(); await chon(2024, 10, 30); const x3 = await dong(ng(2024, 10, 30), 'XAUUSD') && (await vach(chiV(ng(2024, 10, 30)))) === '3 nhãn'; await p.tap('[data-sym=btc]'); await cho(900); v = await xem(); dung('vàng có ngày riêng, về lại BTC thì vẫn ở ngày của BTC', x1 === '0' && x2 && x3 && gan(v.giua, chi(ng(2026, 3, 5)), 1) && (await vach(chi(ng(2026, 3, 5)))) === '5 nhãn', [x1, x2, x3].join(' '));
      // ẩn toàn bộ, xoay ngang, xoay dọc lại
      await bam('#bAn'); await cho(3600); const n1 = await vach(chi(ng(2026, 3, 5))); await p.setViewportSize({ width: 832, height: 384 }); await cho(900); const n2 = await vach(chi(ng(2026, 3, 5))); await chup(p, '65-an-nam-ngang'); await p.setViewportSize({ width: 384, height: 832 }); await cho(900); v = await xem(); dung('ẩn toàn bộ, xoay ngang rồi xoay dọc: vẫn thấy ngày đó', n1 === '5 nhãn' && n2 === '5 nhãn' && v.tu < chi(ng(2026, 3, 5)) && v.den > chi(ng(2026, 3, 5)), [n1, n2, v.tu.toFixed(0), v.den.toFixed(0)].join(' ')); await p.touchscreen.tap(200, 300); await cho(250); dung('ẩn toàn bộ: chạm vào biểu đồ thì vạch cũng mất', (await vach()) === '0'); await bam('#bAn'); await cho(500);
      // phát lại
      await p.tap('#bReplay'); await cho(200); await chon(2025, 5, 20); dung('đang chọn điểm phát lại: lịch đưa biểu đồ tới ngày đó, vẫn đang chọn điểm', await p.locator('#rbPick').isVisible() && gan((await xem()).giua, chi(ng(2025, 5, 20)), .6)); await p.evaluate(() => { document.querySelector('#rDate').value = '2025-06-10'; }); await p.tap('#rGo'); await cho(500); const info = () => p.locator('#rInfo').innerText();
      await chon(2025, 3, 1); v = await xem(); const i1 = await info(); dung('đang phát lại, chọn ngày đã phát qua: biểu đồ tới ngày đó, chỗ đang phát giữ nguyên', /10\/06\/2025/.test(i1) && gan(v.giua, chi(ng(2025, 3, 1)), .6) && (await so1()) === chi(ng(2025, 6, 10)) + 1 && await dong(ng(2025, 3, 1)), i1); await p.tap('#rFwd'); await cho(250); dung('phát tới một nến: vạch mất, chú thích là nến đang phát', (await vach()) === '0' && await dong(ng(2025, 6, 11)));
      await chon(2025, 9, 1); const i2 = await info(); dung('đang phát lại, chọn ngày chưa phát tới: phát tới đúng ngày đó, không lộ nến sau', /01\/09\/2025/.test(i2) && (await so1()) === chi(ng(2025, 9, 1)) + 1, i2); await p.tap('#rExit'); await cho(500); dung('thoát phát lại: đủ nến', (await so1()) === chi(hom) + 1);
      sach('nhóm 14, khung', p); await c.close();
    };

    // từ nửa đêm tới 7 giờ sáng: hôm nay (giờ Việt Nam) chưa có nến ngày
    const dem = async () => {
      const t = ng(2027, 1, 1) - 4 * 3600, { C, c, p, lich, bam, xem, vach, dong, auto, o1 } = await mo({}, {}, t), v0 = await xem();      // 3 giờ sáng 1/1/2027 giờ Việt Nam, nến ngày đang chạy là 31/12/2026
      await lich(); const s = await p.evaluate(() => [nThang.value + '/' + nNam.value, [...nNam.options].map(o => o.value).pop(), nSau.disabled].join(' ')); await p.tap('#nSau'); const s2 = await p.evaluate(() => [nThang.value + '/' + nNam.value, document.querySelector('#nO [aria-current]').textContent, [...document.querySelectorAll('#nO button')].filter(b => !b.disabled && b.style.visibility !== 'hidden').length].join(' '));
      await bam(o1(ng(2027, 1, 1))); await cho(600); dung('3 giờ sáng 1/1/2027: lịch mở ở tháng của nến cuối, qua được tháng 1 có đúng một ngày; bấm hôm nay thì về nến mới nhất', s === '12/2026 2027 false' && s2 === '1/2027 1 1' && await auto() && gan((await xem()).den, v0.den, .05) && (await vach()) === '0' && await dong(ng(2026, 12, 31)), s + ' | ' + s2);
      sach('nhóm 14, nửa đêm', p); await c.close();
    };

    const laptop = async () => {
      const { C, c, p, lich, chon, xem, doi, vach, dong, auto, ve, o1, moThang } = await mo({ ...LAP, colorScheme: 'dark' }), v0 = await xem(), hom = ngay(C.now), a = chi(ng(2024, 8, 5));
      dung('laptop: nút lịch chỉ còn biểu tượng, rê chuột thì có tên', (await p.locator('#bNgay').innerText()).trim() === '' && (await p.getAttribute('#bNgay', 'aria-label')) === 'Chọn ngày' && /^Chọn ngày/.test(await p.getAttribute('#bNgay', 'title'))); await p.keyboard.press('Alt+KeyG'); await cho(150); const m1 = await p.locator('#pNgay').isVisible(); await p.keyboard.press('Alt+KeyG'); await cho(150); dung('laptop: Alt+G mở, đóng lịch', m1 && !(await p.locator('#pNgay').isVisible()));
      await chon(2024, 8, 5); await p.mouse.move(700, 15); await cho(200); let v = await xem(); await chup(p, '66-laptop-toi'); dung('laptop, nền tối: ngày đó ở giữa, có vạch, chú thích đúng ngày', gan(v.giua, a, .6) && gan(v.rong, v0.rong, v0.rong * .035) && (await vach(a)) === '5 nhãn' && await dong(ng(2024, 8, 5)), await vach(a));
      await lich(); await chup(p, '67-laptop-lich'); const ro = await p.evaluate(() => { const L = c => { const [r, g, b] = c.match(/[\d.]+/g).map(x => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; }, tp = (a, b) => (Math.max(a, b) + .05) / (Math.min(a, b) + .05), nen = L(getComputedStyle(pNgay).backgroundColor), s = document.querySelector('#nO [aria-pressed=true]'), o = [...document.querySelectorAll('#nO button')].find(b => !b.disabled && b !== s && b.style.visibility !== 'hidden'); return [tp(L(getComputedStyle(o).color), nen), tp(L(getComputedStyle(s).color), L(getComputedStyle(s).backgroundColor)), tp(L(getComputedStyle(nNay).color), nen)].map(x => +x.toFixed(1)); }); dung('laptop, nền tối: chữ trong lịch đủ rõ', ro.every(x => x >= 4.5) && await kin(p), ro.join(' ')); await p.keyboard.press('Escape');
      const x = await p.evaluate(i => document.querySelector('#chart').getBoundingClientRect().left + __bd.timeScale().logicalToCoordinate(i), a - 20); await p.mouse.move(x, 300); await cho(200); const r1 = await dong(ng(2024, 7, 16)); await p.mouse.move(700, 15); await cho(200); dung('laptop: rê chuột thì chú thích theo chuột, đưa chuột ra thì về số của ngày đã chọn', r1 && await dong(ng(2024, 8, 5)));
      await p.mouse.move(700, 300); await p.mouse.down(); await p.mouse.move(600, 300, { steps: 6 }); await p.mouse.up(); await p.mouse.move(700, 15); await cho(300); const k1 = await vach(a); await p.mouse.click(500, 300); await p.mouse.move(700, 15); await cho(250); dung('laptop: kéo thì vạch còn, bấm một cái thì mất', k1 === '5 nhãn' && (await vach()) === '0' && await dong(hom), k1);
      await chon(2024, 8, 5); await p.keyboard.press('Escape'); await cho(200); await p.mouse.move(700, 15); await cho(150); dung('laptop: phím Esc cũng bỏ vạch', (await vach()) === '0');
      await p.click('[data-range="all"]'); await cho(400); await chon(2024, 9, 11); v = await xem(); const al = v.rong; await doi('1w'); await p.click('[data-range="all"]'); await cho(400); const w = await xem(); await chon(2024, 8, 5); const w2 = await xem(); dung('laptop: khung ngày xem Tất cả thì nến dày lại; khung tuần xem Tất cả vốn đã rõ thì đứng yên, chỉ có vạch', gan(al, v0.rong, v0.rong * .035) && gan(w.tu, w2.tu, .05) && gan(w.den, w2.den, .05) && await auto() && (await vach((tuan(ng(2024, 8, 5)) - tuan(T0)) / 7 / DAY)) === '5 nhãn', [al, w.tu, w2.tu].map(x => x.toFixed(1)).join(' '));
      // trục giá đang bị kéo giãn (chỉ chuột mới kéo được, vuốt dọc bằng ngón thì không)
      await doi('1d'); await p.mouse.move(1410, 200); await p.mouse.down(); await p.mouse.move(1410, 420, { steps: 6 }); await p.mouse.up(); await cho(200); const gian = await p.evaluate(() => __bd.priceScale('right', 0).options().autoScale); await chon(2024, 6, 15);
      dung('trục giá đang bị kéo giãn: tự co giãn lại để thấy nến của ngày đó', gian === false && await p.evaluate(() => __bd.panes().every((q, i) => __bd.priceScale('right', i).options().autoScale)) && await p.evaluate(i => { const s = __bd.panes()[0].getSeries().find(s => s.seriesType() === 'Candlestick'), y = s.priceToCoordinate(s.data()[i].close); return y > 0 && y < __bd.paneSize(0).height; }, chi(ng(2024, 6, 15))) && (await p.locator('.rst:not(.now)').count()) === 0, 'trước: ' + gian);
      sach('nhóm 14, laptop', p); await c.close();
    };

    // đường MACD
    const duong = async () => {
      const so1 = x => new Intl.NumberFormat('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(Math.abs(x)), ema = (src, n) => { const o = Array(src.length).fill(NaN), k = 2 / (n + 1); let e = NaN, s = 0, d = 0; src.forEach((x, i) => { if (x !== x) return; if (e !== e) { s += x; if (++d === n) o[i] = e = s / n; } else o[i] = e = x * k + e * (1 - k); }); return o; };
      const { C, c, p, bam, chon, doi, dong } = await mo({}, { 'btcusdt-binance-chart:v2': JSON.stringify({ v: 2, def: 2, sym: 'btc', magnet: false, per: { btc: { tf: '1d', type: 'candle', show: { m: true, f: false, s: false, rsi: true, atr: true, dots: true, e13: true, imp: true, en: false, sma: false, vol: false } } } }) }), hom = ngay(C.now);
      const o = k => p.evaluate(k => { const q = __bd.panes()[k], L = q.getSeries().find(s => s.seriesType() === 'Line'), H = q.getSeries().find(s => s.seriesType() === 'Histogram'), r = q.priceScale('right').getVisibleRange(); return { co: !!L, d: L && L.data().slice(-400).map(x => x.value), h: H && H.data().slice(-400).map(x => x.value), cao: r && r.to - r.from, y: L && Math.abs(L.priceToCoordinate(0) - H.priceToCoordinate(0)) }; }, k), ct = i => p.evaluate(i => document.querySelectorAll('.lg')[i].innerText.replace(/\s+/g, ' ').trim(), i);
      const o0 = await o(1); dung('máy đang dùng bản 1.8 lên bản mới: đường MACD tắt sẵn, mọi thứ như cũ', !o0.co && (await dangBat(p)) === MAC && (await p.locator('.lg .c-ml').count()) === 0, await dangBat(p));
      await chiBao(p, 'ml'); await cho(300); const o1 = await o(1), gia = goc.BTCUSDT.rows.map(r => r[4]); for (let t = goc.BTCUSDT.last_closed + DAY; t <= hom; t += DAY) if (!goc.BTCUSDT.rows.some(r => r[0] === t)) gia.push(nen(C, 'BTCUSDT', t)[4]);
      const e1 = ema(gia, 12), e2 = ema(gia, 26), m = gia.map((_, i) => e1[i] - e2[i]).slice(-400); dung('bật Đường MACD: có đường, đúng bằng EMA 12 trừ EMA 26, vẽ nhỏ lại 3 lần, chung mức 0 với cột', o1.co && o1.y < .01 && o1.d.length === 400 && o1.d.every((x, i) => gan(x * 3, m[i], 1)), [o1.d[0] * 3, m[0]].map(x => x.toFixed(1)).join(' so với '));
      dung('các cột không bị ép dẹp', o1.cao < o0.cao * 1.6, (o1.cao / o0.cao).toFixed(2) + ' lần'); const l1 = await ct(1), hg = await p.evaluate(() => document.querySelectorAll('.lg')[1].offsetHeight); await chup(p, '68-duong-macd'); dung('chú thích ghi số thật của đường, vừa một dòng', l1.replace(/[−-]/g, '').endsWith(' ' + so1(m[399])) && hg < 20, l1 + ' cao ' + hg);
      await chon(2025, 8, 14); const k = 399 - (hom - ng(2025, 8, 14)) / DAY, l2 = k >= 0 ? null : await ct(1); await p.evaluate(() => 0); const l3 = await ct(1); dung('chọn ngày thì số của đường cũng theo ngày đó', l3 !== l1 && await dong(ng(2025, 8, 14)), l3); await p.locator('.rst.now').tap(); await cho(500);
      C.buoc += 400; await cho(3800); const o2 = await o(1); dung('giá chạy: đầu đường chạy theo', o2.d[399] !== o1.d[399] && gan(o2.d[398], o1.d[398], 1e-6), [o1.d[399], o2.d[399]].map(x => x.toFixed(2)).join(' → '));
      // nam châm bám vào đường
      await bam('#bMag'); await bam('[data-tool=arrow]'); const kq = await p.evaluate(() => { const L = __bd.panes()[1].getSeries().find(s => s.seriesType() === 'Line'), r = __bd.panes()[1].getHTMLElement().getBoundingClientRect(), d = L.data(), H = __bd.panes()[1].getSeries().find(s => s.seriesType() === 'Histogram').data(); let i = d.length - 8; while (Math.abs(L.priceToCoordinate(d[i].value) - L.priceToCoordinate(H[i].value)) < 14 || Math.abs(L.priceToCoordinate(d[i].value) - L.priceToCoordinate(0)) < 14) i--; return { x: r.left + __bd.timeScale().logicalToCoordinate(i), y: r.top + L.priceToCoordinate(d[i].value), v: d[i].value }; }), keo = await keoVoi(c, p); await keo(kq.x, kq.y + 3, kq.x - 50, kq.y + 20); const h = await p.evaluate(() => JSON.parse(localStorage.getItem('btcusdt-binance-chart:v1:draw')).items[0]); dung('nam châm bám vào đường MACD', h && h.pane === 'm' && gan(h.a.p, kq.v, 1e-6), h && [h.a.p, kq.v].join(' ')); await bam('#bUndo'); await bam('#bMag');
      // bảng Chỉ báo, bộ nhanh, vàng riêng, mở lại, khôi phục
      await bam('#bSet'); await cho(250); const tich = await p.isChecked('#pSet [data-c=ml]'); const gs = await p.locator('#pSet [data-g=m] .gs').innerText(); dung('bảng Chỉ báo: có ô tích, dòng tóm tắt ghi đủ', tich && gs === '12 26 9, có đường MACD', gs); await p.tap('#pClose');
      await p.tap('[data-sym=xau]'); await cho(1100); const vg = (await o(1)).co; await p.tap('[data-sym=btc]'); await cho(700); await p.reload(); await xong(p); await cho(500); dung('chỉ bật bên BTC, vàng không đổi; mở lại app vẫn nhớ', !vg && (await o(1)).co && (await dangBat(p)) === MAC.replace(' m ', ' m ml '), await dangBat(p));
      const hai = []; await p.setViewportSize({ width: 360, height: 780 }); await cho(400);
      for (const tf of ['1M', '1w', '1d']) { await doi(tf); if (!(await o(1)).co) dung('khung ' + tf + ': vẫn có đường', false); const h = await p.evaluate(() => document.querySelectorAll('.lg')[1].offsetHeight); if (h >= 20) hai.push(tf + ': ' + await ct(1) + ' cao ' + h); }
      dung('máy hẹp 360px: khung nào chú thích MACD cũng vừa một dòng', !hai.length, hai.join('; ') || undefined); await p.setViewportSize({ width: 384, height: 832 }); await cho(400); await doi('1d');
      await p.tap('#bReplay'); await cho(200); await p.evaluate(() => { document.querySelector('#rDate').value = '2025-06-10'; }); await p.tap('#rGo'); await cho(400); const n = () => p.evaluate(() => __bd.panes()[1].getSeries().map(s => s.data().length).join(' ')), n1 = await n(); await p.tap('#rFwd'); await cho(200); const n2 = await n(); await p.tap('#rBack'); await p.tap('#rBack'); await cho(200); const n3 = await n(); await p.tap('#rExit'); await cho(300); const N = chi(ng(2025, 6, 10)) + 1; dung('phát lại: đường cũng ẩn phần sau, tiến lùi theo nến', n1 === `${N} ${N}` && n2 === `${N + 1} ${N + 1}` && n3 === `${N - 1} ${N - 1}`, [n1, n2, n3].join(' | '));
      await bam('#bSet'); await cho(200); await p.tap('#pReset'); await cho(300); await p.tap('#pClose'); dung('Khôi phục mặc định: đường MACD tắt', !(await o(1)).co && (await dangBat(p)) === MAC); await chiBao(p, 'ml'); await chiBao(p, 'm'); await cho(200); const an = await p.evaluate(() => __bd.panes().length); await chiBao(p, 'm'); await cho(200); dung('ẩn MACD rồi hiện lại: đường MACD vẫn bật như trước', an === 4 && (await dangBat(p)) === MAC.replace(' m ', ' m ml ') && (await o(1)).co, an + ' ' + await dangBat(p));
      sach('nhóm 14, đường MACD', p); await c.close();
    };
    await phan(14, { bang, chay, khung, dem, laptop, duong });
  };

  /* 15. từ bản 2.0: lệnh phân kỳ MACD tự đánh dấu ở BTC khung ngày (luật thầy chốt 29/12/2026), so với các lệnh đã đo bằng bộ tính riêng (sổ tay 11) */
  const nhom15 = async () => {
    const LAP = { viewport: { width: 1440, height: 860 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false, userAgent: undefined }, T0 = Date.UTC(2024, 0, 1) / 1000;
    const chi = s => (giay(s) - T0) / DAY, rows = goc.BTCUSDT.rows, hang = s => rows.find(r => r[0] === giay(s));
    const DO = LENH.filter(e => e[0] > '2024'), SO = DO.length, CHU = { 11: 'mười một', 9: 'chín' }[SO];
    // bảng ATR lúc đang giữ lệnh e, tính tới ngày d; lúc không giữ lệnh
    const bangLenh = (e, d) => `ATR TP ${e[1] > 0 ? 'B' : 'S'} ${nm(e[0])} | ` + e[5].map((m, i) => `${e[1] > 0 ? '+' : '−'}${i + 1} ${sg(m[0])} ` + (m[1] && m[1] <= d ? '✓ mờ' : [20, 50, 30][i] + '%')).join(' | ');
    const slDo = (R, ch) => { let a = 0; R.forEach((r, i) => { const tr = i ? Math.max(r[2], R[i - 1][4]) - Math.min(r[3], R[i - 1][4]) : r[2] - r[3]; a = i < 26 ? (a * i + tr) / (i + 1) : a + (tr - a) / 26; }); return sg(Math.round(R.at(-1)[4] - ch * 2 * a)); };   // SL của lệnh vào ở nến cuối: 2 ATR 26
    const KENH = kenhDo(rows), bangKenh = d => { const [e, a] = KENH[rows.findIndex(r => r[0] === giay(d))]; return 'ATR TP B TP S | ' + [1, 2, 3].map(k => `±${k} ${sg(Math.round(e + k * a))} ${sg(Math.round(e - k * a))}`).join(' | '); };
    const mo = async (o = {}, { kho = {}, now = 0, thay = {}, tu = '' } = {}) => {   // tu: cho app hiện từ ngày khác 1/1/2024
      const C = choGia(); C.thay = Object.fromEntries(Object.entries(thay).map(([d, r]) => [giay(d), [giay(d), ...r]])); if (now) C.now = now;
      const [c, p] = await moi(C, { viewport: { width: 384, height: 832 }, serviceWorkers: 'block', ...o }), chuot = o.hasTouch === false, bam = s => chuot ? p.click(s) : p.tap(s);
      await c.addInitScript(GHI, kho);
      if (tu) await c.route('**/app.js', r => { const s = fs.readFileSync(path.join(DOCS, 'app.js'), 'utf8'), m = tuNgay(s, giay(tu), giay(tu)); return r.fulfill({ contentType: 'text/javascript', body: m }); });
      if (now) {                                                                                                            // như mở app vào đúng lúc đó: tệp gốc chỉ có các nến đã đóng
        const dong = ngay(now) - DAY; await p.clock.install({ time: now * 1000 });
        await c.route('**/data/btcusdt-1d.json', r => r.fulfill({ json: { ...goc.BTCUSDT, last_closed: dong, rows: rows.filter(x => x[0] <= dong).map(x => C.thay[x[0]] || x) } }));
      }
      await p.goto(URL0); await xong(p); await cho(700);
      const doi = async tf => { await bam(`[data-tf="${tf}"]`); await cho1(p, t => document.querySelector(`[data-tf="${t}"]`).getAttribute('aria-pressed') === 'true' && document.querySelector('#load').hidden, tf, 12000); await cho(600); };
      const dong = () => p.evaluate(() => { const r = [...document.querySelectorAll('.lg .lr')].find(x => x.firstChild.textContent === 'Lệnh'); return r && r.offsetHeight ? [...r.children].slice(2).filter(x => x.getClientRects().length).map(x => x.innerText.replace(/\s+/g, ' ').trim()).filter(Boolean).join(' | ').replace('· | ', '· ') || 'mờ' : ''; });   // chữ đang thấy ở dòng Lệnh
      const nhan = nhat => docNhan(p, nhat);
      const soNhan = (ds, nhat) => soNhanVe(p, ds, nhat, chi, d => C.thay[giay(d)] || hang(d));
      // từ bản 2.2: không còn số 1, 2, 3, chữ hòa vốn trên hình; đường phân kỳ chỉ có một màu. Trả về các chữ còn sót và các màu đã vẽ
      const veGi = () => p.evaluate(() => [['1', '2', '3', 'hòa vốn'].filter(t => __chu.has(t)).join(' '), [...__dut].join(' ')].join(';'));
      // phần màu cam thấy trên ảnh, dọc đường nối hai điểm [ngày, giá] ở ô thứ k (0: giá, 1: MACD); nét đứt 5-3 thì chừng 0,6
      const vetCam = async (k, a, b) => { const q = await p.evaluate(([k, i0, g0, i1, g1]) => { const P = __bd.panes()[k], s = P.getSeries().find(s => s.seriesType() === (k ? 'Histogram' : 'Candlestick')), t = __bd.timeScale(), y = P.getHTMLElement().getBoundingClientRect().top - document.querySelector('#chart').getBoundingClientRect().top; return [t.logicalToCoordinate(i0), y + s.priceToCoordinate(g0), t.logicalToCoordinate(i1), y + s.priceToCoordinate(g1)]; }, [k, chi(a[0]), a[1], chi(b[0]), b[1]]), x = [], y = [], n = 80;
        for (let i = 0; i < n; i++) for (const d of [-1, 0, 1]) { x.push(q[0] + (q[2] - q[0]) * (i + .5) / n); y.push(q[1] + (q[3] - q[1]) * (i + .5) / n + d); } const m = await mau(x, y); let c = 0; for (let i = 0; i < n; i++) if (m.slice(i * 3, i * 3 + 3).some(m => m[0] > 215 && m[1] > 95 && m[1] < 205 && m[2] < 130)) c++; return c / n; };
      const phat = async d => { if (await p.locator('#rbPlay').isVisible()) await bam('#rRepick'); else await bam('#bReplay'); await cho(120); await p.evaluate(d => { document.querySelector('#rDate').value = d; }, d); await bam('#rGo'); await cho(260); };   // phát lại tới đúng ngày d
      const mau = async (x, y) => { const anh = (await p.locator('#chart').screenshot()).toString('base64'); return p.evaluate(async ([anh, x, y]) => { const im = await createImageBitmap(await (await fetch('data:image/png;base64,' + anh)).blob()), cv = new OffscreenCanvas(im.width, im.height), g = cv.getContext('2d'); g.drawImage(im, 0, 0); const k = im.width / document.querySelector('#chart').getBoundingClientRect().width; return x.map((q, i) => [...g.getImageData(Math.round(q * k), Math.round(y[i] * k), 1, 1).data].slice(0, 3)); }, [anh, x, y]); };
      const toa = (s, g) => p.evaluate(([i, g]) => [__bd.timeScale().logicalToCoordinate(i), __bd.panes()[0].getSeries().find(s => s.seriesType() === 'Candlestick').priceToCoordinate(g)], [chi(s), g]);
      return { C, c, p, bam, doi, dong, nhan, soNhan, phat, mau, toa, veGi, vetCam };
    };

    // laptop, sáng rồi tối: các lệnh đúng chỗ, chấm TP, dòng Lệnh, bấm nhãn, khung khác, vàng
    const laptop = async () => {
      const { c, p, bam, doi, dong, soNhan, nhan, veGi, vetCam } = await mo(LAP); let q = await soNhan(DO); dung('laptop lúc mở app: nhãn đúng nến, đúng phía', q.ok && q.phai >= 1, JSON.stringify(q));
      dung('laptop: dòng Lệnh ghi chưa có chỗ, và lệnh gần nhất', (await dong()) === 'chưa có chỗ đủ luật · gần nhất: S 28/9/2026, lời 9,2%', await dong());
      await bam('[data-range="all"]'); await cho(500); q = await soNhan(DO); await chup(p, '70-laptop-tat-ca'); dung('Tất cả: đủ ' + CHU + ' nhãn từ 2024, khớp các lệnh đã đo, không thừa cái nào', q.ok && q.thay === SO, JSON.stringify(q));
      const vg = await veGi(); await bam('[data-range="6m"]'); await cho(500); const vt = [await vetCam(0, ['2026-08-27', hang('2026-08-27')[4]], ['2026-09-21', hang('2026-09-21')[4]]), await vetCam(1, ['2026-08-24', 1671], ['2026-09-22', 602])]; await chup(p, '70-laptop-duong-cam'); await bam('[data-range="all"]'); await cho(400);
      dung('trên hình không còn số 1, 2, 3, không còn chữ hòa vốn; đường phân kỳ của lệnh mua lẫn bán chỉ một màu cam', vg === ';#f57c00', vg); dung('đường màu cam nối đúng hai đỉnh ở ô giá và ô MACD', vt.every(v => v > .4 && v < .95), vt.map(v => v.toFixed(2)).join(' '));
      await bam('#bLog'); await cho(400); q = await soNhan(DO); dung('thang log: vẫn đủ ' + CHU + ' nhãn', q.ok && q.thay === SO, JSON.stringify(q)); await bam('#bLog'); await bam('[data-type=line]'); await cho(400); q = await soNhan(DO); dung('biểu đồ đường: nhãn bám giá đóng cửa', q.ok && q.thay === SO, JSON.stringify(q)); await bam('[data-type=candle]'); await cho(400);
      const R = await p.evaluate(() => { const r = document.querySelector('#chart').getBoundingClientRect(); return [r.left, r.top]; }), ds = await nhan(), loi = [];
      for (const [i, n] of ds.entries()) { await p.mouse.move(R[0] + n.x, R[1] + n.y); await cho(600); /* bấm sát nhau thì thư viện coi là bấm đúp */ const tay = await p.evaluate(() => getComputedStyle(document.querySelector('#chart table')).cursor); await p.mouse.click(R[0] + n.x, R[1] + n.y); await cho(80); const t = await p.locator('#hint').innerText(); if (tay !== 'pointer' || t !== ke(DO[i])) loi.push(tay + ' ' + t); }
      dung('bấm vào từng nhãn: kể đúng ngày vào, giá vào, SL, ngày chạm từng TP, lời bao nhiêu như bộ đo', !loi.length && ds.length === SO, loi.join(' ; ') || undefined); await p.mouse.click(R[0] + 1290, R[1] + 60); await cho(100);
      const khac = []; for (const tf of ['1w', '1M']) { await doi(tf); if ((await nhan()).length || (await dong())) khac.push(tf); } await doi('1d'); await bam('[data-sym=xau]'); await cho(1100); const v = (await nhan()).length || await dong(); await bam('#bSet'); await cho(120); const mv = await p.locator('#pSet [data-c=pk]').isVisible(); await p.keyboard.press('Escape'); dung('khung khác và vàng: không có dấu; bảng Chỉ báo của vàng không có mục này', !khac.length && !v && !mv, [khac, v, mv].join(' '));
      await bam('#bHelp'); await cho(150); const vangHd = await p.locator('#pHelp .gm').first().isVisible(); await bam('#hClose'); await bam('[data-sym=btc]'); await cho(1100); await bam('#bHelp'); await cho(150); dung('Hướng dẫn: xem vàng thì không có phương pháp giao dịch, về BTC thì có', !vangHd && await p.locator('#pHelp .gm').first().isVisible());
      const hd = await p.locator('#helpPk').textContent(), buoc = await p.locator('#pHelp ol li').allTextContents(), elder = await p.evaluate(() => [...document.querySelectorAll('#pHelp ol li')].map(l => [l.firstChild.nodeName, l.firstChild.textContent, l.querySelector('.cb').textContent.replace(/\u00a0/g, ' ')])), chuHd = await p.locator('#pHelp').textContent(); await bam('#hClose');
      const TEN = [[/^Phân kỳ MACD-Histogram$/, 'MACD 12, 26, 9'], [/^Máy quét phân kỳ/, 'MACD 12, 26, 9'], [/^Force Index, A\/D .*nến trùm ngoài/, 'đường MACD, Force Index 2 ngày, A/D'], [/^Vào khi cột MACD quay đầu$/, 'MACD 12, 26, 9'], [/^Impulse System.*Triple Screen/, 'EMA 13 và MACD 12, 26, 9, khung ngày và khung tuần'], [/^Bốn mùa của chỉ báo/, 'MACD 12, 26, 9, khung tuần'], [/^Vùng giá trị/, 'EMA 13, EMA 26, ATR 13'], [/^Đo bề cao kênh/, 'kênh ATR: EMA 26, ATR 13'], [/^SL theo ATR/, 'ATR 26'], [/^Chốt lời từng phần theo kênh ATR/, 'kênh ATR: EMA 26, ATR 13']];
      dung('Hướng dẫn: bước nào cũng ghi tên phương pháp rồi tới chỉ báo đang dùng', elder.length === 10 && elder.every((e, i) => e[0] === 'B' && TEN[i][0].test(e[1]) && e[2] === TEN[i][1]), JSON.stringify(elder));
      dung('Hướng dẫn: không còn tên sách, mục Histogram là gì, dòng nhỏ ở cuối', !/New Trading for a Living|Two Roads|Trading Room|Step by Step|Study Guide|Lovvorn|sách|Histogram là gì/i.test(chuHd) && !(await p.locator('#pHelp .src').count()));
      dung('Hướng dẫn: mười bước, có hai đỉnh ngang nhau, bốn dấu hiệu và nến trùm ngoài, Impulse ngày, cột MACD tuần, vùng EMA 13 và 26, kênh rộng từ 15%, ghi đúng ba mốc TP, ghi kết quả của BTC', buoc.length === 10 && /ở giữa cột có qua mức 0, cột sau ngắn hơn mà giá đóng cửa lại lập đỉnh \(đáy\) mới\. Giá chỉ ngang đỉnh \(đáy\) cũ, kém không quá nửa ATR, cũng tính, miễn là đường MACD cũng phân kỳ/.test(buoc[0]) && /Cột sau không quá ba phần tư cột trước/.test(buoc[1]) && /hai trong bốn dấu hiệu: cột sau không quá nửa cột trước; đường MACD cũng phân kỳ; Force Index cũng phân kỳ; A\/D cũng phân kỳ\. Hoặc chỉ cần có nến trùm ngoài ở đỉnh \(đáy\) sau: râu trên cao hơn và râu dưới thấp hơn nến trước/.test(buoc[2]) && /nến ngày đó và nến tuần này.*đỏ thì chưa mua, đang xanh lá thì chưa bán.*tối đa 10 nến/.test(buoc[4]) && /cột MACD của nến tuần này.*mua thì cột phải còn dưới mức 0, bán thì cột phải còn trên mức 0/.test(buoc[5]) && /vùng giữa đường EMA 13 \(cam\) và đường EMA 26 \(tím\): cách vùng đó không quá 1 ATR/.test(buoc[6]) && /từ đường −3 ATR tới đường \+3 ATR ít nhất bằng 15% giá.*Hẹp hơn thì bỏ lệnh đó/.test(buoc[7]) && /TP2 thì dời SL về giá vào/.test(buoc[8]) && /20% ở TP1, 50% ở TP2, 30% ở TP3, là đường 1, 2, 3 ATR/.test(buoc[9]) && /^Kết quả giao dịch tính từ 1\/1\/2024 tới .*: \d+ lệnh đã xong trên khung 1D \(nến ngày\), \d+ lời, \d+ lỗ.*giá cũ/.test(hd), hd); await bam('[data-sym=btc]'); await cho(900);
      await bam('[data-range="all"]'); await cho(300); const mat = p.locator('.lg .lr:has-text("Lệnh") .lb').first(); await mat.click(); await cho(300); const n0 = (await nhan()).length, d0 = await dong(); await p.reload(); await xong(p); await cho(500); const n1 = (await nhan()).length; await p.locator('.lg .lr:has-text("Lệnh") .lb').first().click(); await cho(300); dung('bấm con mắt: ẩn hết dấu, còn dòng mờ; mở lại app vẫn nhớ; bấm nữa thì hiện', n0 === 0 && d0 === 'mờ' && n1 === 0 && (await nhan()).length >= 1, [n0, d0, n1].join(' '));
      await p.emulateMedia({ colorScheme: 'dark' }); await cho(700); await bam('[data-range="all"]'); await cho(500); q = await soNhan(DO); await chup(p, '71-laptop-toi'); dung('nền tối: đủ ' + CHU + ' nhãn', q.ok && q.thay === SO, JSON.stringify(q)); dung('nền tối: đường phân kỳ cũng màu cam', (await veGi()) === ';#f57c00 #ffa726', await veGi()); sach('nhóm 15, laptop', p); await c.close();
    };

    // điện thoại: chú thích không che nhãn, bấm bằng ngón tay, ẩn toàn bộ, nằm ngang, bật tắt trong menu; máy đang dùng bản 1.9
    const dienThoai = async () => {
      const item = (id, type, a, b) => ({ id, type, pane: 'price', color: 'amber', w: 2, a: { t: giay(a[0]), p: a[1] }, b: { t: giay(b[0]), p: b[1] } }), cu = [item('a1', 'arrow', ['2023-03-14', 24700], ['2023-04-14', 30500]), item('a2', 'arrow', ['2024-08-05', 54000], ['2024-09-06', 53950]), item('a3', 'hline', ['2023-07-01', 45000], ['2023-07-01', 45000])];
      const { c, p, bam, dong, soNhan, nhan } = await mo({}, { kho: { 'btcusdt-binance-chart:v2': JSON.stringify({ v: 2, def: 2, sym: 'btc', magnet: false, per: { btc: { tf: '1d', type: 'candle', show: { m: true, f: false, s: false, rsi: true, atr: true, dots: true, e13: true, imp: true, en: false, sma: false, vol: false, ml: false } } } }), 'btcusdt-binance-chart:v1:draw': JSON.stringify({ items: cu }) } });
      const luuVe = () => p.evaluate(() => JSON.parse(localStorage.getItem('btcusdt-binance-chart:v1:draw')).items.map(d => d.id).join()), cao = () => p.locator('.lg').first().evaluate(e => e.getBoundingClientRect().height), hinh = (tu, den) => p.evaluate(([a, b]) => __bd.timeScale().setVisibleLogicalRange({ from: a, to: b }), [tu, den]).then(() => cho(300));
      dung('máy đang dùng bản 1.9 lên: có dấu ngay, các thứ khác như cũ', (await dangBat(p)) === MAC, await dangBat(p)); dung('chưa có lệnh nào đang chờ: màn hẹp chỉ ghi ngắn lệnh gần nhất, chú thích vẫn trong 5 dòng', (await dong()) === 'Phân kỳ: S 28/9/2026' && (await cao()) <= 82, await dong() + ' ' + await cao());
      const kq = []; for (const r of ['3m', '6m', '1y', '2y', 'all']) { await bam(`[data-range="${r}"]`); await cho(450); const q = await soNhan(DO); if (!q.ok) kq.push(r + ' ' + q.sai); if (r === 'all') { await chup(p, '72-dien-thoai-tat-ca'); if (q.thay !== SO) kq.push('Tất cả chỉ thấy ' + q.thay); } } dung('điện thoại, 3 tháng tới Tất cả: nhãn nào cũng thấy trọn, không khuất dưới chú thích', !kq.length, kq.join(' ; ') || undefined);
      await chiBao(p, 'vol'); await bam('[data-range="all"]'); await cho(400); let q = await soNhan(DO); await chiBao(p, 'vol'); await cho(300); dung('bật khối lượng, Tất cả: đủ nhãn, không nhãn nào lạc chỗ', q.ok && q.thay === SO, JSON.stringify(q));
      await bam('#bLog'); await cho(400); q = await soNhan(DO); const lg = q.ok && q.thay === SO; await bam('#bLog'); await p.locator('[data-type=line]').tap(); await cho(400); q = await soNhan(DO); await p.locator('[data-type=candle]').tap(); await cho(400); dung('thang log, biểu đồ đường: cũng vậy', lg && q.ok && q.thay === SO, JSON.stringify(q));
      await bam('[data-range="6m"]'); await cho(400); const n = (await nhan()).find(x => x.ten === 'S'), R = await p.evaluate(() => { const r = document.querySelector('#chart').getBoundingClientRect(); return [r.left, r.top]; }); await p.touchscreen.tap(R[0] + n.x + 8, R[1] + n.y + 6); await cho(200); const t = await p.locator('#hint').innerText(), gon = await p.evaluate(() => { const r = document.querySelector('#hint').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }); await chup(p, '73-bam-nhan'); dung('chạm vào nhãn: kể lại lệnh, chữ nằm gọn trong màn hình', t === ke(DO.at(-1)) && t === 'Bán 28/9/2026 ở 83.461, SL 87.963. TP1 29/10 ở 78.330, TP2 4/11 ở 76.043, TP3 8/11 ở 73.755. Cả lệnh lời 9,2%.' && gon, t);
      await cho(7300); const het = await p.locator('#hint').isVisible(); await p.touchscreen.tap(R[0] + 150, R[1] + 330); await cho(150); dung('7 giây sau thì chữ tự mất; chạm chỗ khác thì không hiện gì', !het && !(await p.locator('#hint').isVisible()));
      // hình vẽ nằm trọn trong 2023: không vẽ ra nữa nhưng vẫn còn trong máy; hình của 2024 và đường ngang thì vẫn vẽ
      const cam = (x0, x1) => p.locator('#chart').screenshot().then(b => p.evaluate(async ([anh, x0, x1]) => { const im = await createImageBitmap(await (await fetch('data:image/png;base64,' + anh)).blob()), cv = new OffscreenCanvas(im.width, im.height), g = cv.getContext('2d'); g.drawImage(im, 0, 0); const k = im.width / document.querySelector('#chart').getBoundingClientRect().width, H = Math.round(__bd.paneSize(0).height * k), hang = new Set(), X0 = Math.round(x0 * k), d = g.getImageData(X0, 0, Math.round((x1 - x0) * k), H); for (let i = 0; i < d.data.length; i += 4) if (d.data[i] > 225 && d.data[i + 1] > 90 && d.data[i + 1] < 170 && d.data[i + 2] < 60) hang.add(Math.floor(i / 4 / d.width / k)); return hang.size; }, [b.toString('base64'), x0, x1]));
      await bam('#bAn'); await cho(400); await hinh(-330, 20); const m23 = await cam(5, 200); await hinh(200, 270); const m24 = await cam(5, 250); await bam('#bAn'); await cho(400); dung('mũi tên vẽ ở 2023 không còn vẽ ra (chỉ thấy đường ngang), mũi tên 2024 vẫn thấy', m23 <= 4 && m24 >= 6, m23 + ' ' + m24);
      await chiBao(p, 'pk'); await bam('[data-range="all"]'); await cho(400); const t0 = (await nhan()).length, h0 = await cao(); await chiBao(p, 'pk'); await cho(300); dung('tắt, bật trong bảng Chỉ báo; lúc tắt màn hẹp không giữ dòng mờ', t0 === 0 && h0 <= 98 && (await nhan()).length === SO, [t0, h0].join(' ')); dung('hình vẽ cũ còn đủ trong máy, kể cả hình của 2023', (await luuVe()) === 'a1,a2,a3', await luuVe());
      const N9 = (await nhan()).filter(x => x.ten === 'B')[0]; await p.evaluate(g => { const s = __bd.panes()[0].getSeries().find(s => s.seriesType() === 'Candlestick'), o = JSON.parse(localStorage.getItem('btcusdt-binance-chart:v1:draw')); o.items.push({ ...o.items[1], id: 'a4', a: { t: g[0], p: s.coordinateToPrice(g[2]) }, b: { t: g[1], p: s.coordinateToPrice(g[2]) } }); localStorage.setItem('btcusdt-binance-chart:v1:draw', JSON.stringify(o)); }, [giay('2024-07-01'), giay('2025-01-01'), N9.y]);
      await p.reload(); await xong(p); await cho(600); await bam('[data-range="all"]'); await cho(500); q = await soNhan(DO); const N10 = (await nhan()).filter(x => x.ten === 'B')[0]; await p.touchscreen.tap(R[0] + N10.x, R[1] + N10.y); await cho(250); dung('mũi tên vẽ ngang qua nhãn: nhãn nằm trên, bấm vào thì kể lệnh chứ không chọn mũi tên', q.ok && q.thay === SO && (await p.locator('#hint').innerText()).startsWith('Mua 9/9/2024 ở 57.010') && !(await p.locator('.selbar').isVisible()), JSON.stringify(q));
      await bam('#bAn'); await cho(500); q = await soNhan(DO); await chup(p, '74-an-toan-bo'); dung('ẩn toàn bộ: vẫn thấy đủ nhãn', q.ok && q.thay === SO, JSON.stringify(q)); await bam('#bAn'); await cho(300);
      await p.setViewportSize({ width: 832, height: 384 }); await cho(900); await bam('[data-range="1y"]'); await cho(500); q = await soNhan(DO); await chup(p, '75-nam-ngang'); dung('điện thoại nằm ngang: nhãn vẫn đúng chỗ', q.ok && q.thay >= 3, JSON.stringify(q)); sach('nhóm 15, điện thoại', p); await c.close();
    };

    // phát lại: dòng Lệnh, bảng ATR và nhãn ở từng ngày, không lộ nến sau
    const phatLai = async () => {
      const { c, p, bam, dong, soNhan, nhan, phat, veGi } = await mo(), sai = [], keLai = [], saiB = [], MONG = {
        '2024-01-10': '', '2024-01-11': '▼ Chờ S | tuần còn xanh lá, chờ thêm 10 nến', '2024-01-12': '▼ S 42.789 | SL 46.841', '2024-01-13': '▼ Giữ S 42.789 | SL 46.841',
        '2024-01-18': '▼ Chạm TP1, chốt 20% | SL 46.841', '2024-01-22': '▼ Giữ S 42.789 | SL 46.841', '2024-01-23': '▼ Chạm TP2, chốt 50% | dời SL về 42.789', '2024-01-24': '▼ Giữ S 42.789 | SL 42.789', '2024-01-28': '▼ S về giá vào 42.789 | lời 5,3%', '2024-01-29': 'Phân kỳ: S 12/1/2024',
        '2024-09-08': '▲ Chờ B | tuần còn đỏ, chờ thêm 10 nến', '2024-09-09': '▲ B 57.010 | SL 51.655', '2024-09-27': '▲ Chạm TP3, xong lệnh B | lời 12,1%', '2025-01-13': '▼ Chạm TP2, chốt 50% | dời SL về 100.181', '2025-05-20': '▼ Chờ S | tuần còn xanh lá, chờ thêm 9 nến', '2025-05-29': '▼ Thôi chờ S | tuần còn xanh lá, đã đủ 10 nến', '2025-05-30': 'Phân kỳ: B 9/4/2025',
        '2025-06-12': '▼ S 105.610 | SL 111.611', '2025-06-22': '▼ Chạm TP2, chốt 50% | dời SL về 105.610', '2025-06-23': '▼ S về giá vào 105.610 | lời 3,4%', '2025-12-19': '▲ B 88.100 | SL 80.476', '2026-01-20': '▲ B về giá vào 88.100 | lời 6,9%',
        '2026-07-03': '▲ Chờ B | tuần còn đỏ, chờ thêm 6 nến', '2026-07-04': '▲ B 63.115 | SL 58.600', '2026-08-19': '▲ Chạm TP3, xong lệnh B | lời 7,2%', '2026-09-27': '▼ Chờ S | tuần còn xanh lá, chờ thêm 6 nến', '2026-09-28': '▼ S 83.461 | SL 87.963', '2026-10-29': '▼ Chạm TP1, chốt 20% | SL 87.963', '2026-11-08': '▼ Chạm TP3, xong lệnh S | lời 9,2%' };
      for (const d in MONG) { await phat(d); const t = await dong(), h = await p.evaluate(() => document.querySelector('.lg').offsetHeight), q = await soNhan(DO.filter(e => e[0] <= d)); if (t !== MONG[d] || !q.ok || h > 114) sai.push([d, t, h, q.sai].join(' ')); if (d === '2024-09-09') await chup(p, '76-phat-lai');
        const e = DO.find(e => e[0] <= d && d <= e[4]), b = await bangATR(p), mb = e ? bangLenh(e, d) : bangKenh(d); if (b !== mb) saiB.push(`${d}: ${b} (đúng ra ${mb})`);
        if (d === '2024-01-22' || d === '2024-01-24') { const n = (await nhan())[0], R = await p.evaluate(() => { const r = document.querySelector('#chart').getBoundingClientRect(); return [r.left, r.top]; }); await p.touchscreen.tap(R[0] + n.x, R[1] + n.y); await cho(150); keLai.push(await p.locator('#hint').innerText()); } }
      dung('đang giữ lệnh mà bấm nhãn: chỉ kể tới ngày đó, chạm TP2 rồi thì nói SL đã về giá vào', keLai.join('|') === 'Bán 12/1/2024 ở 42.789, SL 46.841. TP1 18/1 ở 41.323. Đang giữ.|Bán 12/1/2024 ở 42.789, SL 46.841. TP1 18/1 ở 41.323, TP2 23/1 ở 38.846. Đang giữ, SL đã về giá vào.', keLai.join(' | '));
      dung('phát lại 29 ngày: chờ, vào, giữ, chạm từng TP, dời SL, về giá vào, thôi chờ đều đúng, chú thích không quá bảy hàng; nhãn chỉ có khi tới ngày đó', !sai.length, sai.join(' ; ') || undefined);
      dung('bảng ATR ở 29 ngày đó: đang giữ lệnh thì ghi đúng ba giá TP đã lấy ở nến vào lệnh, mốc chạm rồi có ✓ và mờ; không giữ lệnh thì ghi ±1, ±2, ±3 ATR của nến đang phát', !saiB.length && Object.keys(MONG).length === 29, saiB.join(' ; ') || undefined);
      dung('phát lại: trên hình không có số 1, 2, 3, không có chữ hòa vốn', (await veGi()) === ';#f57c00', await veGi());
      // tắt bảng ATR: các mốc TP còn chờ về lại ở dòng Lệnh
      await chiBao(p, 'tp'); const cu = []; for (const [d, t] of [['2024-01-12', '▼ S 42.789 | SL 46.841 | TP1 41.323 TP2 38.846 TP3 36.369'], ['2024-01-18', '▼ Chạm TP1, chốt 20% | SL 46.841 | TP2 38.846 TP3 36.369'], ['2024-01-23', '▼ Chạm TP2, chốt 50% | dời SL về 42.789 | TP3 36.369'], ['2024-01-28', '▼ S về giá vào 42.789 | lời 5,3%']]) { await phat(d); const x = await dong(); if (x !== t || await bangATR(p)) cu.push(d + ' ' + x); }
      dung('tắt bảng ATR: các mốc TP còn chờ ghi lại ở dòng Lệnh', !cu.length, cu.join(' ; ') || undefined); await bam('#rExit'); await cho(300); sach('nhóm 15, phát lại', p); await c.close();
    };

    // nến hôm nay còn đang chạy: nhãn nhạt có dấu hỏi, đổi theo giá; đóng nến thì chắc; chạm SL; đang chờ
    const chay = async () => {
      const r9 = hang('2025-04-09').slice(1), LA = { ...LAP }, L9 = [['2025-04-09', 1]];
      { const { C, c, p, dong, soNhan, nhan } = await mo(LA, { now: giay('2025-04-09T12:00:00Z') }); let q = await soNhan(DO.slice(0, 3)), n = await nhan(true), t = await dong(); await chup(p, '77-nen-dang-chay'); const X = await p.evaluate(i => __bd.timeScale().logicalToCoordinate(i), chi('2025-04-09'));
        dung('nến hôm nay đủ luật mà chưa đóng: nhãn nhạt B?, dòng Lệnh ghi còn chờ đóng nến', q.ok && n.length === 1 && n[0].ten === 'B' && gan(n[0].x, X, 3) && t === '▲ B nếu đóng nến như lúc này | SL 74.449', JSON.stringify([q, n, t]));
        C.thay[giay('2025-04-09')] = [giay('2025-04-09'), r9[0], r9[1], r9[2], 75000, 1]; await cho(4200); n = await nhan(true); t = await dong(); dung('giá rớt lại, cột dài ra: nhãn mất ngay', !n.length && /^chưa có chỗ đủ luật/.test(t), t);
        C.thay[giay('2025-04-09')] = [giay('2025-04-09'), ...r9]; await cho(4200); dung('giá lên lại: nhãn hiện lại', (await nhan(true)).length === 1); sach('nhóm 15, nến đang chạy', p); await c.close(); }
      { const { c, p, dong, soNhan } = await mo(LA, { now: giay('2025-04-10T00:05:00Z'), thay: { '2025-04-10': [82588, 82700, 82400, 82500, 5] } }), q = await soNhan(DO.slice(0, 4)), t = await dong(); dung('7 giờ 5 sáng, nến vừa đóng: nhãn đậm, đang giữ lệnh, có SL và ba mốc TP', q.ok && t === '▲ Giữ B 82.588 | SL 74.449' && (await bangATR(p)) === 'ATR TP B 9/4 | +1 87.618 20% | +2 91.856 50% | +3 96.094 30%', JSON.stringify([q, t, await bangATR(p)])); await p.close(); await c.close(); }
      const xau = async (ten, nen, mongT) => { const { c, p, dong, soNhan, mau, toa } = await mo(LA, { now: giay('2025-04-11T06:00:00Z'), thay: { '2025-04-10': nen, '2025-04-11': [nen[3], nen[3] + 300, nen[3] - 300, nen[3], 5] } }), q = await soNhan(DO.slice(0, 4)); await p.mouse.move(900, 300); const [x] = await toa('2025-04-10', nen[2]), y = (await toa('2025-04-09', r9[2]))[1] + 18.5 + 9.5, R = await p.evaluate(() => { const r = document.querySelector('#chart').getBoundingClientRect(); return [r.left, r.top]; }); const [m] = await mau([x], [y + 7]); await p.mouse.move(R[0] + x, R[1] + 300); await cho(150); const t = await dong(); await p.mouse.move(700, 15); await cho(150); const t2 = await dong(); await chup(p, '78-cham-sl'); dung(ten, q.ok && t === mongT && [242, 54, 69].every((v, i) => Math.abs(v - m[i]) < 14) && t2.includes('gần nhất: B 9/4/2025, lỗ'), [t, t2, m.join(), q.sai].join(' ; ')); await c.close(); };
      await Promise.all([xau('hôm sau giá quét SL: chấm SL đỏ, ghi lỗ', [82588, 83000, 74000, 75000, 1000], '▲ B chạm SL 74.449 | lỗ 9,9%'), xau('mở cửa đã thủng SL: tính ra ở giá mở cửa', [73000, 73500, 71000, 72000, 1000], '▲ B chạm SL 73.000 | lỗ 11,6%')]);
      // giá chạm TP rồi mới quay đầu (nến đặt ra): e là lệnh thật ở DO, n1 n2 là hai nến sau ngày vào, tp là ngày chạm từng mốc, xong là lệnh xong ở nến thứ mấy; chữ ở dòng Lệnh của hai nến đó
      const quay = async (ten, i, n1, n2, tp, xong2, t1, t2) => {
        const e = DO[i], sau = k => new Date((giay(e[0]) + k * DAY) * 1000).toISOString().slice(0, 10), sai = [], { c, p, dong, soNhan, toa, veGi } = await mo(LA, { now: giay(e[0]) + 3.25 * DAY, thay: { [sau(1)]: n1, [sau(2)]: n2, [sau(3)]: [n2[3], n2[3] + 300, n2[3] - 300, n2[3], 5] } }), E = [...e.slice(0, 5), e[5].map((m, k) => [m[0], tp[k] && sau(tp[k])])];
        const q = await soNhan(DO.slice(0, i + 1)), R = await p.evaluate(() => { const r = document.querySelector('#chart').getBoundingClientRect(); return [r.left, r.top]; }); if (!q.ok) sai.push(q.sai); await chup(p, '80-quay-dau-' + ten.length);
        for (const [k, t] of [[1, t1], [2, t2]]) { const [x] = await toa(sau(k), e[2]); await p.mouse.move(R[0] + x, R[1] + 300); await cho(150); const d = await dong(), b = await bangATR(p); if (d !== t) sai.push(d); if (k <= xong2 ? b !== bangLenh(E, sau(k)) : !b.startsWith('ATR TP B TP S | ±1 ')) sai.push(b); }
        if ((await veGi()) !== ';#f57c00') sai.push(await veGi()); dung(ten, !sai.length, sai.join(' ; ') || undefined); sach('nhóm 15, quay đầu', p); await c.close(); };
      await Promise.all([
        quay('chạm TP1 rồi chạm SL: trừ phần đã chốt ra, bảng có một dấu ✓', 3, [82588, 88000, 82000, 87000, 1000], [87000, 87500, 74000, 75000, 1000], [1], 2, '▲ Chạm TP1, chốt 20% | SL 74.449', '▲ B chạm SL 74.449 | lỗ 6,7%'),
        quay('một nến chạm luôn TP1, TP2 rồi về giá vào: bảng có hai dấu ✓, chốt 70%, phần còn lại hòa vốn', 3, [82588, 92000, 82000, 91000, 1000], [91000, 91200, 82000, 83000, 1000], [1, 1], 2, '▲ Chạm TP2, chốt 70% | dời SL về 82.588', '▲ B về giá vào 82.588 | lời 6,8%'),
        quay('một nến vừa chạm TP vừa chạm SL: tính là SL', 3, [82588, 88000, 74000, 80000, 1000], [80000, 80300, 79700, 80000, 1000], [], 1, '▲ B chạm SL 74.449 | lỗ 9,9%', 'chưa có chỗ đủ luật · gần nhất: B 9/4/2025, lỗ 9,9%'),
        quay('lệnh bán về giá vào sát ngày vào lệnh', SO - 1, [83461, 83600, 75900, 76500, 1000], [76500, 84000, 76000, 83000, 1000], [1, 1], 2, '▼ Chạm TP2, chốt 70% | dời SL về 83.461', '▼ S về giá vào 83.461 | lời 5,7%')]);
      { const { c, p, dong, nhan } = await mo(LA, { now: giay('2026-05-07T12:00:00Z') }), t = await dong(), n = (await nhan(true)).length; await c.close(); const b = await mo(LA, { now: giay('2026-05-08T12:00:00Z') }), t2 = await b.dong(); await chup(b.p, '79-dang-cho'); dung('đủ luật mà nến tuần còn cấm: ghi đang chờ, chưa gắn nhãn', t === '▼ Chờ S | nếu đóng nến như lúc này; nến tuần còn xanh lá' && !n && t2 === '▼ Chờ S | nến tuần còn xanh lá, chờ thêm 10 nến', t + ' ; ' + t2); await b.c.close(); }
    };
    // từ bản 2.5: đủ mọi bước mà cột MACD của nến tuần đang chạy đã sang phía kia mức 0 thì bỏ, không có nhãn. Từ 2024 chưa có chỗ nào như vậy nên cho app hiện từ 1/9/2022 để xem lệnh mua 22/9/2022 (sau lệnh bán 14/8/2022)
    const nguoc = async () => {
      const xoaDut = p => p.evaluate(() => __dut.clear()), dut = p => p.evaluate(() => [...__dut].join(' '));
      { const { c, p, bam, dong, nhan, phat } = await mo(LAP, { tu: '2022-09-01' }), sai = [];
        await phat('2022-09-20');   // rời khỏi hình lúc mở app, lúc đó thấy đường cam của các lệnh sau này
        for (const [d, t] of [['2022-09-21', 'chưa có chỗ đủ luật'], ['2022-09-22', '▲ Bỏ B | cột MACD tuần đã trên 0'], ['2022-09-23', 'chưa có chỗ đủ luật'], ['2022-11-08', 'chưa có chỗ đủ luật'], ['2023-02-21', '▼ S 24.443 | SL 26.154']]) {
          await cho(200); await xoaDut(p); await phat(d); await cho(200); const x = await dong(), n = (await nhan()).length, v = await dut(p); if (d === '2022-09-22') await chup(p, '83-bo-lenh-2022');
          if (x !== t || n !== (d > '2023' ? 1 : 0) || (v !== '') !== (d > '2023')) sai.push([d, x, n, v].join(' ')); }
        dung('mua 22/9/2022: dòng Lệnh nói bỏ và vì sao, đúng một nến; không có nhãn, không có đường cam; lệnh bán 21/2/2023 sau đó vẫn báo', !sai.length, sai.join(' ; ') || undefined);
        await bam('#rExit'); await cho(300); await bam('[data-range="all"]'); await cho(600); const ds = (await nhan()).map(x => x.ten).join(''); await chup(p, '84-tu-2022'); dung('hiện từ 1/9/2022 tới nay: đủ mười ba nhãn từ 2023, trước đó không có nhãn nào', ds === 'SSSBSBSSBBSBS', ds); sach('nhóm 15, bỏ lệnh 2022', p); await c.close(); }
      { const { c, p, phat, dong } = await mo({}, { tu: '2022-01-01' }); await phat('2022-09-22'); await cho(200); const t = await dong(), r = await p.evaluate(() => { const r = [...document.querySelectorAll('.lg .lr')].find(x => x.firstChild.textContent === 'Lệnh'); return [r.offsetHeight, r.getBoundingClientRect().right <= innerWidth]; }); await chup(p, '85-bo-lenh-dien-thoai'); dung('trên điện thoại: chữ gọn trong một dòng', t === '▲ Bỏ B | cột tuần trên 0' && r[0] <= 20 && r[1], [t, r].join(' ')); sach('nhóm 15, bỏ lệnh, điện thoại', p); await c.close(); }
      // (đang giữ lệnh bán 9/8/2022 nên lúc nào cũng có một nhãn S đậm.) Nến đang chạy ngày 11/8/2022: giá rớt còn 21.700 thì cột tuần xuống dưới 0, bỏ; giá lên lại 22.700 thì nhãn hiện ra. Nhãn nhạt có đường kênh ATR chạy phía sau nên không dò trên ảnh, soát chữ đã viết ra
      { const S11 = giay('2022-08-11'), r11 = hang('2022-08-11').slice(1), nen = g => [r11[0], r11[1], Math.min(r11[2], g - 50), g, 9], rot = nen(21700), len = nen(22700), { C, c, p, dong, nhan } = await mo(LAP, { tu: '2022-01-01', now: giay('2022-08-11T12:00:00Z'), thay: { '2022-08-11': rot } }), kq = [], xem = async () => { const t = await dong(), n = (await nhan()).map(x => x.ten).join(''); kq.push([t, await p.evaluate(() => ['S?', 'B?'].filter(t => __chu.has(t)).join()), n === 'S' || n].join(' ; ')); }, gia = async r => { await p.evaluate(() => __chu.clear()); C.thay[S11] = [S11, ...r]; await cho(4200); };
        await xem(); await gia(len); await xem(); await chup(p, '86-nhan-hien-lai'); await gia(rot); await gia(rot); await xem(); const bo = '▼ Bỏ S? | cột MACD tuần đã dưới 0, nếu đóng nến như lúc này ;  ; true', sl = slDo(rows.filter(r => r[0] < S11).concat([[S11, ...len]]), -1);
        dung('nến đang chạy, chiều bán: cột tuần dưới 0 thì ghi bỏ S, lên lại trên 0 thì hiện nhãn S?, rớt nữa thì mất', kq[0] === bo && kq[1] === `▼ S nếu đóng nến như lúc này | SL ${sl} ; S? ; true` && kq[2] === bo, kq.join(' / ')); sach('nhóm 15, bỏ lệnh lúc nến đang chạy', p); await c.close(); }
    };
    // từ bản 2.6: giá đóng cửa cách vùng giữa EMA 13 và EMA 26 quá 1 ATR 13, hay Impulse của chính nến ngày còn cấm, thì chờ. Tính riêng ở đây rồi so với chữ trong app.
    // Từ 2024 lệnh nào cũng đạt sẵn, nên đặt lại hai nến 9 và 10/4/2025 cho giá chạy xa rồi rớt lại
    const vung = async () => {
      const r9 = hang('2025-04-09').slice(1), xa9 = [r9[0], 91000, r9[2], 90000, 1000], n10 = c => [90000, Math.max(90000, c) + 200, Math.min(90000, c) - 200, c, 1000], S9 = giay('2025-04-09'), S10 = giay('2025-04-10');
      // số tính riêng: cách vùng mấy ATR 13, Impulse của nến ngày
      const e = (a, n) => { let v = 0; return a.map((x, i) => v = i < n ? (v * i + x) / (i + 1) : v + (x - v) * 2 / (n + 1)); };
      const tinh = thay => { const R = rows.filter(r => r[0] < S9).concat(thay.map((x, i) => [S9 + i * DAY, ...x])), c = R.map(r => r[4]), a = e(c, 13), b = e(c, 26), f = e(c, 12), m = f.map((x, i) => x - b[i]), s = e(m.slice(25), 9), h = i => m[i] - s[i - 25], n = R.length - 1, k = kenhDo(R)[n][1]; return { sl: slDo(R, 1), xa: Math.max(Math.min(a[n], b[n]) - c[n], c[n] - Math.max(a[n], b[n]), 0) / k, im: a[n] > a[n - 1] && h(n) > h(n - 1) ? 1 : a[n] < a[n - 1] && h(n) < h(n - 1) ? -1 : 0 }; };
      const xaDo = DO.map(d => { const n = rows.findIndex(r => r[0] === giay(d[0])), R = rows.slice(0, n + 1), c = R.map(r => r[4]), a = e(c, 13)[n], b = e(c, 26)[n]; return Math.max(Math.min(a, b) - c[n], c[n] - Math.max(a, b), 0) / kenhDo(R)[n][1]; });
      dung(CHU + ' lệnh từ 2024 đều vào lúc giá cách vùng EMA 13 và 26 không quá 1 ATR (tính riêng)', xaDo.length === SO && xaDo.every(x => x <= 1), xaDo.map(x => x.toFixed(2)).join(' '));
      const chuS = p => p.evaluate(() => ['S?', 'B?'].filter(t => __chu.has(t)).join());
      // nến 9/4/2025 đang chạy: giá vọt lên 90.000 thì xa vùng, chưa có nhãn; rớt về giá thật thì hiện nhãn B?
      const dangChay = async () => { const { C, c, p, dong } = await mo(LAP, { now: giay('2025-04-09T12:00:00Z'), thay: { '2025-04-09': xa9 } }), kq = [], q = [tinh([xa9]), tinh([r9])]; await cho(200); kq.push([await dong(), await chuS(p)].join(' ; ')); await chup(p, '87-gia-con-xa'); await p.evaluate(() => __chu.clear()); C.thay[S9] = [S9, ...r9]; await cho(4200); kq.push([await dong(), await chuS(p)].join(' ; '));
        dung('giá chạy xa hơn 1 ATR: dòng Lệnh ghi còn chờ vì giá còn xa, chưa gắn nhãn; giá về gần thì nhãn hiện', q[0].xa > 1 && q[1].xa <= 1 && kq[0] === '▲ Chờ B | nếu đóng nến như lúc này; giá còn xa vùng EMA 13 và 26 ; ' && kq[1] === '▲ B nếu đóng nến như lúc này | SL 74.449 ; B?', JSON.stringify([q.map(x => x.xa.toFixed(2)), kq])); sach('nhóm 15, giá còn xa', p); await c.close(); };
      // hôm sau, nến 10/4 đang chạy: ghi đúng lý do chờ theo từng mức giá, hết lý do thì vào
      const homSau = async (ten, o, MONG) => { const { C, c, p, dong } = await mo(o, { now: giay('2025-04-10T12:00:00Z'), thay: { '2025-04-09': xa9, '2025-04-10': n10(MONG[0][0]) } }), sai = [];
        for (const [i, [g, t, nh, ktra]] of MONG.entries()) { if (i) { C.thay[S10] = [S10, ...n10(g)]; await cho(4200); await p.evaluate(() => __chu.clear()); C.thay[S10] = [S10, ...n10(g + 1)]; await cho(4200); } const d = await dong(), n = await chuS(p), q = tinh([xa9, n10(i ? g + 1 : g)]), cao = await p.evaluate(() => { const r = [...document.querySelectorAll('.lg .lr')].find(x => x.firstChild.textContent === 'Lệnh'); return [document.querySelector('.lg').offsetHeight, r.offsetHeight, r.getBoundingClientRect().right <= innerWidth]; });
          if (d !== t.replace('{SL}', q.sl) || n !== nh || !ktra(q) || !cao[2] || cao[0] > (o === LAP ? 140 : 114)) sai.push([g, d, n, q.xa.toFixed(2), q.im, cao].join(' ')); await chup(p, `88-ly-do-cho-${o === LAP ? 'laptop' : 'dien-thoai'}-${i}`); }
        dung(ten, !sai.length, sai.join(' ; ') || undefined); sach('nhóm 15, ' + ten.split(':')[0], p); await c.close(); };
      await Promise.all([dangChay(),
        homSau('laptop, lý do chờ: giá còn xa, nến ngày cấm, nến tuần cấm; hết cả ba thì nhãn B?', LAP, [[90000, '▲ Chờ B | giá còn xa vùng EMA 13 và 26, chờ thêm 10 nến', '', q => q.xa > 1 && q.im !== -1], [81000, '▲ Chờ B | nến ngày còn đỏ, chờ thêm 10 nến', '', q => q.im === -1 && q.xa <= 1], [78000, '▲ Chờ B | nến tuần còn đỏ, chờ thêm 10 nến', '', q => q.xa <= 1], [86000, '▲ B nếu đóng nến như lúc này | SL {SL}', 'B?', q => q.im !== -1 && q.xa <= 1]]),
        homSau('điện thoại, lý do chờ: chữ ngắn lại, chú thích không cao hơn mức vẫn dùng', {}, [[90000, '▲ Chờ B | giá còn xa EMA, chờ thêm 10 nến', '', q => q.xa > 1], [81000, '▲ Chờ B | ngày còn đỏ, chờ thêm 10 nến', '', q => q.im === -1]])]);
    };
    // sửa vài nến rồi xem Tất cả còn những nhãn nào, theo thứ tự ngày
    const doiNen = async (ten, tu, now, thay, mong) => { const { c, p, bam, nhan } = await mo(LAP, { tu, now: giay(now + 'T06:00:00Z'), thay }); await bam('[data-range="all"]'); await cho(600); const ds = (await nhan()).map(x => x.ten).join(''); await chup(p, '93-bon-dau-' + ten.length); dung(ten, ds === mong, ds); sach('nhóm 15, ' + ten.split(':')[0], p); await c.close(); };
    // từ bản 2.9: hai đỉnh (hai đáy) ngang nhau cũng tính, đỉnh sau kém không quá nửa ATR 13 (thầy chọn 30/12/2026). Lệnh bán 12/6/2025: đỉnh 10/6 kém đỉnh 22/5 chừng 0,48 ATR.
    // Kết quả đúng của từng lần sửa nến tính bằng chương trình Python viết riêng (kiem-ngang.py)
    const ngang = async () => {
      const cam = async () => { const { c, p, phat, vetCam, dong } = await mo(LAP), kq = []; for (const [d, a, b, hA, hC, t] of [['2025-06-12', '2025-05-22', '2025-06-10', ['2025-05-22', 349], ['2025-06-11', 69], '▼ S 105.610 | SL 111.611'], ['2025-12-19', '2025-11-22', '2025-12-18', ['2025-11-22', -1267], ['2025-12-18', -167], '▲ B 88.100 | SL 80.476']]) { await phat(d); await cho(300); const v = [await vetCam(0, [a, hang(a)[4]], [b, hang(b)[4]]), await vetCam(1, hA, hC)], x = await dong(); await chup(p, '94-ngang-' + d); if (!v.every(x => x > .4 && x < .95) || x !== t) kq.push([d, ...v.map(x => x.toFixed(2)), x].join(' ')); }
        dung('hai đỉnh, hai đáy ngang nhau: đường cam nối đúng hai đầu ở ô giá và ô MACD, dòng Lệnh đúng', !kq.length, kq.join(' ; ') || undefined); sach('nhóm 15, ngang nhau', p); await c.close(); };
      const n9 = hang('2025-06-09').slice(1), n10 = hang('2025-06-10').slice(1), ha = g => ({ '2025-06-09': [...n9.slice(0, 3), g, n9[4]], '2025-06-10': [...n10.slice(0, 3), g, n10[4]] });
      await Promise.all([cam(), doiNen('đỉnh sau hạ còn 110.150, kém chưa tới nửa ATR: lệnh bán 12/6/2025 vẫn còn', '2025-01-01', '2025-12-02', ha(110150), 'BSSB'), doiNen('đỉnh sau hạ còn 110.050, kém quá nửa ATR: lệnh bán 12/6/2025 mất, ba lệnh kia y nguyên', '2025-01-01', '2025-12-02', ha(110050), 'BSB')]);
    };
    // từ bản 2.9: trong bốn dấu hiệu (cột sau ≤ nửa cột trước, đường MACD, Force Index 2 ngày, A/D) có hai là đủ, hoặc có nến trùm ngoài ở đầu sau thì khỏi cần dấu hiệu nào. Cho app hiện từ 2021,
    // coi như đang ở 1/12/2022, rồi sửa vài nến; kết quả đúng của từng lần sửa tính bằng chương trình Python viết riêng (kiem-app-29.py). Mua 18/7/2021 thiếu nửa cột, bán 14/8/2022 thiếu đường MACD
    const luc = async () => {
      const CU = LENH.filter(e => e[0] > '2021' && e[0] < '2023');
      const NAY = giay('2022-12-01T06:00:00Z'), v = hang('2021-07-16').slice(1);
      const du = async () => { const { c, p, bam, dong, nhan, phat } = await mo(LAP, { tu: '2021-01-01', now: NAY }); await bam('[data-range="all"]'); await cho(600); const ds = await nhan(), R = await p.evaluate(() => { const r = document.querySelector('#chart').getBoundingClientRect(); return [r.left, r.top]; }), loi = []; await chup(p, '89-ba-dau-hieu');
        for (const [i, n] of ds.entries()) { await p.mouse.move(R[0] + n.x, R[1] + n.y); await cho(600); await p.mouse.click(R[0] + n.x, R[1] + n.y); await cho(80); const t = await p.locator('#hint').innerText(); if (!CU[i] || t !== ke(CU[i])) loi.push(t); }
        dung('từ 2021 tới 2022: đủ bảy lệnh, hai nhãn S tháng 8/2022 sát nhau vẫn bấm được từng cái; bấm nhãn kể đúng giá vào, SL, TP, lời', ds.map(x => x.ten).join('') === 'SBBSSSS' && !loi.length, [ds.map(x => x.ten).join(''), ...loi].join(' ; '));
        const sai = []; for (const [d, t] of [['2021-03-15', 'chưa có chỗ đủ luật'], ['2021-07-18', '▲ B 31.767 | SL 26.910'], ['2022-08-14', '▼ S 24.294 | SL 26.639']]) { await phat(d); await cho(200); const x = await dong(); if (x !== t) sai.push(d + ' ' + x); }
        dung('phát lại: 15/3/2021 chỉ có đường MACD thì không báo; 18/7/2021 và 14/8/2022 có thêm Force Index thì báo đúng ngày', !sai.length, sai.join(' ; ') || undefined); sach('nhóm 15, ba dấu hiệu', p); await c.close(); };
      // khối lượng nến đáy 16/7/2021 gấp 20 lần thì Force Index và A/D hết phân kỳ, lệnh mua 18/7/2021 chỉ còn đường MACD; nâng râu dưới nến 18/7/2021 thì nến đó thôi trùm nến trước
      const hom18 = hang('2021-07-18').slice(1), nang = { '2021-07-16': [...v.slice(0, 4), v[4] * 20] }, khongTrum = { '2021-07-18': [hom18[0], hom18[1], 31160, ...hom18.slice(3)] };
      const n1 = hang('2025-09-01').slice(1), n15 = hang('2018-10-15').slice(1);
      const doi = [
        () => doiNen('khối lượng đáy sau gấp 20: chỉ còn một dấu hiệu nhưng có nến trùm ngoài nên lệnh mua 18/7/2021 vẫn còn', '2021-01-01', '2022-12-01', nang, 'SBBSSSS'),
        () => doiNen('khối lượng gấp 20, lại không còn nến trùm ngoài: lệnh mua 18/7/2021 mất', '2021-01-01', '2022-12-01', { ...nang, ...khongTrum }, 'SBSSSS'),
        () => doiNen('chỉ mất nến trùm ngoài: còn ba dấu hiệu nên lệnh mua 18/7/2021 vẫn còn', '2021-01-01', '2022-12-01', khongTrum, 'SBBSSSS'),
        () => doiNen('lệnh mua 3/9/2025 chỉ nhờ nến trùm ngoài 1/9: râu dưới ngắn lại thì hết', '2025-01-01', '2025-12-02', { '2025-09-01': [n1[0], n1[1], 108030, ...n1.slice(3)] }, 'BSS'),
        () => doiNen('năm 2025 để nguyên: đủ bốn lệnh', '2025-01-01', '2025-12-02', {}, 'BSSB'),
        () => doiNen('từ 20/9/2018: lệnh bán 18/10 có nhờ A/D là dấu hiệu thứ hai', '2018-09-20', '2018-12-02', {}, 'S'),
        () => doiNen('từ 20/9/2018, khối lượng 15/10 gấp 5: A/D hết phân kỳ, lệnh bán 18/10 mất', '2018-09-20', '2018-12-02', { '2018-10-15': [...n15.slice(0, 4), n15[4] * 5] }, '')];
      await Promise.all([du(), (async () => { while (doi.length) await Promise.all(doi.splice(0, 2).map(f => f())); })()]);
    };
    // từ bản 2.7: đủ mọi bước mà lúc vào kênh hẹp dưới 15% giá thì bỏ. Từ 2024 chưa có chỗ nào như vậy (lệnh hẹp nhất 16,4%), nên cắt râu 36 nến tới ngày 14/8/2025 (giá mở cửa, đóng cửa giữ nguyên) cho ATR nhỏ lại
    const hep = async () => {
      const catRau = (d, n, giu) => { const S = giay(d), o = {}; for (const r of rows) if (r[0] <= S && r[0] > S - n * DAY) { const a = Math.max(r[1], r[4]), b = Math.min(r[1], r[4]); o[new Date(r[0] * 1000).toISOString().slice(0, 10)] = [r[1], a + (r[2] - a) * giu, b - (b - r[3]) * giu, r[4], r[5]]; } return o; };
      // bề cao kênh so với giá đóng cửa của nến ngày d, tính riêng; thay: các nến đã sửa
      const rong = (d, thay = {}) => { const R = rows.filter(r => r[0] <= giay(d)).map(r => { const x = thay[new Date(r[0] * 1000).toISOString().slice(0, 10)]; return x ? [r[0], ...x] : r; }); return 6 * kenhDo(R).at(-1)[1] / R.at(-1)[4]; }, pt = x => (x * 100).toFixed(1).replace('.', ',');
      const that = DO.map(d => rong(d[0])); dung(CHU + ' lệnh từ 2024 đều vào lúc kênh rộng từ 15% giá (tính riêng)', that.length === SO && that.every(x => x >= .15) && Math.min(...that) < .165, that.map(pt).join(' '));
      const nen = catRau('2025-08-14', 36, 0), h = rong('2025-08-14', nen), S14 = giay('2025-08-14'), con = DO.filter(e => e[0] !== '2025-08-14');
      const cu = async () => { const { c, p, bam, dong, soNhan, nhan, phat } = await mo(LAP, { thay: nen, now: giay('2025-08-20T06:00:00Z') }), sai = []; await bam('[data-range="all"]'); await cho(500); const q = await soNhan(DO.slice(0, 5)); if (!q.ok || q.thay !== 5) sai.push(JSON.stringify(q));
        for (const [d, t] of [['2025-08-13', 'chưa có chỗ đủ luật'], ['2025-08-14', `▼ Bỏ S | kênh ±3 ATR hẹp, ${pt(h)}% giá, cần từ 15%`], ['2025-08-15', 'chưa có chỗ đủ luật']]) { await phat(d); await cho(200); const x = await dong(), n = (await nhan()).length; if (!x.startsWith(t) || (d === '2025-08-14' && x !== t)) sai.push([d, x, n].join(' ')); if (d === '2025-08-14') { await chup(p, '90-kenh-hep'); const m = await soNhan(DO.slice(0, 5)); if (!m.ok) sai.push(m.sai); } }
        dung('kênh hẹp dưới 15% giá: dòng Lệnh nói bỏ và hẹp bao nhiêu, đúng một nến; không có nhãn, năm lệnh trước vẫn đủ', h < .15 && !sai.length, pt(h) + ' ' + sai.join(' ; ')); sach('nhóm 15, kênh hẹp', p); await c.close(); };
      const dt = async () => { const { c, p, phat, dong } = await mo({}, { thay: nen, now: giay('2025-08-20T06:00:00Z') }); await phat('2025-08-14'); await cho(200); const t = await dong(), r = await p.evaluate(() => { const r = [...document.querySelectorAll('.lg .lr')].find(x => x.firstChild.textContent === 'Lệnh'); return [r.offsetHeight, r.getBoundingClientRect().right <= innerWidth, document.querySelector('.lg').offsetHeight]; }); await chup(p, '91-kenh-hep-dien-thoai'); dung('kênh hẹp, trên điện thoại: chữ gọn trong một dòng', t === '▼ Bỏ S | kênh hẹp' && r[0] <= 20 && r[1] && r[2] <= 114, [t, r].join(' ')); sach('nhóm 15, kênh hẹp, điện thoại', p); await c.close(); };
      // nến 14/8/2025 đang chạy, giá đóng cửa giữ nguyên: râu ngắn thì kênh còn hẹp, bỏ; râu dài ra đủ thì kênh rộng từ 15%, nhãn hiện
      const chayHep = async () => { const r14 = hang('2025-08-14').slice(1), nua = catRau('2025-08-14', 36, .8), dai = [r14[0], r14[1], r14[2], r14[3], r14[4]], ngan = [r14[0], Math.max(r14[0], r14[3]), Math.min(r14[0], r14[3]), r14[3], r14[4]], ra = x => rong('2025-08-14', { ...nua, '2025-08-14': x });
        let xa = dai, them = 0; while (ra(xa) < .15 && them < 40) xa = [dai[0], dai[1] + 500 * ++them, dai[2], dai[3], dai[4]];
        const { C, c, p, dong } = await mo(LAP, { now: giay('2025-08-14T12:00:00Z'), thay: { ...nua, '2025-08-14': ngan } }), chuS = () => p.evaluate(() => ['S?', 'B?'].filter(t => __chu.has(t)).join()), kq = []; await cho(200); kq.push([await dong(), await chuS()].join(' ; ')); await chup(p, '92-kenh-hep-dang-chay'); await p.evaluate(() => __chu.clear()); C.thay[S14] = [S14, ...xa]; await cho(4200); kq.push([await dong(), await chuS()].join(' ; '));
        const sl = slDo(rows.filter(r => r[0] < S14).map(r => { const x = nua[new Date(r[0] * 1000).toISOString().slice(0, 10)]; return x ? [r[0], ...x] : r; }).concat([[S14, ...xa]]), -1);
        dung('nến đang chạy: kênh còn hẹp thì ghi bỏ S?, râu dài ra cho kênh đủ 15% thì hiện nhãn S?', ra(ngan) < .15 && ra(xa) >= .15 && kq[0] === `▼ Bỏ S? | kênh ±3 ATR hẹp, ${pt(ra(ngan))}% giá, cần từ 15%, nếu đóng nến như lúc này ; ` && kq[1] === `▼ S nếu đóng nến như lúc này | SL ${sl} ; S?`, JSON.stringify([pt(ra(ngan)), pt(ra(xa)), them, sl, kq])); sach('nhóm 15, kênh hẹp lúc nến đang chạy', p); await c.close(); };
      await Promise.all([cu(), dt(), chayHep()]);
    };
    await phan(15, { laptop, dienThoai, phatLai, chay, nguoc, vung, luc, ngang, hep });
  };

  /* 16. từ bản 2.2: bảng ATR ở góc trên bên phải ô giá (thầy nhờ 29/12/2026). Số trong bảng đã soát ở nhóm 11, 15; ở đây soát chỗ nằm, bật tắt, nhớ theo mã, thông số, nến đang chạy */
  const nhom16 = async () => {
    const LAP = { deviceScaleFactor: 1, isMobile: false, hasTouch: false, userAgent: undefined };
    const mo = async (o = {}, luu = {}) => {
      const C = choGia(), [c, p] = await moi(C, { viewport: { width: 384, height: 832 }, serviceWorkers: 'block', ...o }), bam = s => o.hasTouch === false ? p.click(s) : p.tap(s);
      await c.addInitScript(k => {
        localStorage.setItem('trading-app:an-dong-cai', '1'); for (const x in k) if (localStorage.getItem(x) === null) localStorage.setItem(x, k[x]);
        let L; Object.defineProperty(window, 'LightweightCharts', { configurable: true, get: () => L, set: v => { L = { ...v, createChart: (...a) => (window.__bd = v.createChart(...a)) }; } });
      }, luu);
      await p.goto(URL0); await xong(p); await cho(700);
      const doi = async (sym, tf) => { await bam(`[data-sym=${sym}]`); await bam(`[data-tf="${tf}"]`); await cho1(p, t => document.querySelector(`[data-tf="${t}"]`).getAttribute('aria-pressed') === 'true' && document.querySelector('#load').hidden, tf, 12000); await cho(900); };
      const phat = async d => { if (await p.locator('#rbPlay').isVisible()) await bam('#rRepick'); else await bam('#bReplay'); await cho(120); await p.evaluate(d => { document.querySelector('#rDate').value = d; }, d); await bam('#rGo'); await cho(400); };
      return { C, c, p, bam, doi, phat };
    };
    // chỗ nằm: sát góc trên bên phải ô giá, chữ của chú thích không đè lên, tên mã không bị cắt, nến nằm sau bảng không khuất. Trả về các lỗi, và cỡ bảng, bề cao chú thích
    const xem = p => p.evaluate(() => {
      const t = document.querySelector('.bt'); if (!t || !t.offsetWidth) return { sai: ['không thấy bảng'] };
      const b = t.getBoundingClientRect(), o = document.querySelector('#chart table tr td:nth-child(2)').getBoundingClientRect(), L = document.querySelector('.lg'), sai = [], T = __bd.timeScale(), s = __bd.panes()[0].getSeries().find(s => ['Candlestick'].includes(s.seriesType())) || __bd.panes()[0].getSeries().at(-1);
      if (b.right > o.right || o.right - b.right > 12 || b.top < o.top || b.top - o.top > 12) sai.push('không ở góc: ' + [b.left - o.left, b.top - o.top, o.right - b.right].map(Math.round));
      if (b.width > 140 || b.height > 62) sai.push('to quá: ' + Math.round(b.width) + 'x' + Math.round(b.height));
      for (const r of L.querySelectorAll('.lr')) for (const x of [...r.children].filter(x => x.offsetWidth)) for (const q of x.getClientRects()) {
        if (q.right > b.left + .5 && q.left < b.right - .5 && q.bottom > b.top + 1 && q.top < b.bottom - 1) sai.push('chữ đè bảng: ' + x.textContent); if (q.right > o.right + .5) sai.push('chữ lấn trục giá: ' + x.textContent);
      }
      const tt = L.querySelector('.tt'), ten = tt.firstChild.getBoundingClientRect(); if (ten.width && ten.right > tt.getBoundingClientRect().right + .5) sai.push('tên mã bị cắt');
      const w = T.logicalToCoordinate(1) - T.logicalToCoordinate(0), D = s.data(); let n = 0, khuat = 0;
      D.forEach((q, i) => { const x = T.logicalToCoordinate(i); if (x < b.left - o.left - w / 2 || x > T.width()) return; n++; if (s.priceToCoordinate(q.high ?? q.value) < b.bottom - o.top - 1.5) khuat++; }); if (khuat) sai.push(khuat + ' nến khuất sau bảng');
      return { sai, n, co: Math.round(b.width) + 'x' + Math.round(b.height), cao: L.offsetHeight };
    });

    // đủ cỡ màn hình, đủ khung, vàng, lúc đang giữ lệnh, lúc đang chờ. cao: chú thích ô giá cao tối đa [lúc thường, lúc có lệnh]
    const viTri = async ds => { for (const [ten, o, cao] of ds) {
      const { c, p, bam, doi, phat } = await mo(o), sai = [], co = new Set(), soat = async (luc, h) => { const x = await xem(p); if (x.sai.length || x.cao > h) sai.push(luc + ': ' + x.sai.join(', ') + ' cao ' + x.cao); co.add(x.co); return x; };
      const a = await soat('mở app', cao[0]); await chup(p, '81-bang-' + ten.replace(/ .*/, '')); if (!a.n) sai.push('không có nến nào sau bảng để soát');
      await bam('#bLog'); await cho(400); await soat('thang log', cao[0]); await bam('#bLog'); await bam('[data-type=line]'); await cho(400); await soat('kiểu đường', cao[0]); await bam('[data-type=candle]'); await cho(300);
      for (const [sym, tf] of [['btc', '1w'], ['btc', '1M'], ['xau', '1w'], ['xau', '1d'], ['btc', '1d']]) { await doi(sym, tf); await soat(sym + ' ' + tf, cao[0]); }
      for (const r of ['1y', 'all', '3m']) if (await p.locator(`[data-range="${r}"]`).isVisible()) { await bam(`[data-range="${r}"]`); await cho(500); await soat('khoảng ' + r, cao[0]); }
      for (const d of ['2026-10-31', '2025-08-20', '2024-09-15', '2025-05-29', '2026-07-03']) { await phat(d); await soat('phát lại ' + d, cao[1]); if (d === '2025-08-20') await chup(p, '82-bang-giu-lenh-' + ten.replace(/ .*/, '')); }
      dung(`bảng ATR trên màn ${ten}: nằm góc trên bên phải, không đè chữ, không che nến, chú thích không cao quá`, !sai.length, sai.join(' ; ') || [...co].join(' ')); sach('nhóm 16, ' + ten, p); await c.close();
    } };

    // bật tắt, nhớ, thông số, giá chạy
    const batTat = async () => {
      const cu = JSON.stringify({ v: 2, def: 2, sym: 'btc', magnet: false, per: { btc: { tf: '1d', type: 'candle', show: { m: true, f: false, s: false, ml: false, rsi: true, atr: true, dots: true, e13: true, imp: true, en: false, sma: false, vol: false, pk: true } } } });
      const { C, c, p, doi } = await mo({}, { 'btcusdt-binance-chart:v2': cu }), kenh = () => p.evaluate(() => { const r = [...document.querySelectorAll('.lg .lr')].find(r => r.firstChild.textContent === 'Kênh ATR'); return r && r.offsetHeight ? r.innerText.replace(/\s+/g, ' ').trim() : ''; });
      dung('máy đang dùng bản 2.1 lên: có bảng ngay, thứ khác như cũ', (await dangBat(p)) === MAC && /^ATR TP B TP S \| ±1 /.test(await bangATR(p)), await dangBat(p)); dung('điện thoại đứng: số của kênh ghi ở bảng nên không còn dòng Kênh', (await kenh()) === '', await kenh());
      const b0 = await bangATR(p), so3 = b0.match(/±3 (\S+) (\S+)/); await chiBao(p, 'tp'); const k0 = await kenh(); dung('tắt trong bảng Chỉ báo: hết bảng, dòng Kênh về lại, cùng những số đó', (await bangATR(p)) === '' && k0.includes('+3 ' + so3[1]) && k0.includes('−3 ' + so3[2]), k0); await chup(p, '83-tat-bang');
      await p.reload(); await xong(p); await cho(500); const r1 = await bangATR(p); await doi('xau', '1d'); const r2 = await bangATR(p); await doi('btc', '1d'); dung('mở lại app vẫn tắt; bên vàng vẫn có bảng riêng', r1 === '' && /^ATR TP B TP S \| ±1 [\d.]+,\d /.test(r2) && (await bangATR(p)) === '', r2); await chiBao(p, 'tp'); dung('bật lại thì bảng về đúng chỗ', (await bangATR(p)) === b0 && !(await xem(p)).sai.length, await bangATR(p));
      // ẩn kênh ATR, chỉ còn bảng: số của kênh vẫn chỉnh được, bảng chạy theo
      await chiBao(p, 'atr'); const b1 = await bangATR(p); await p.tap('#bSet'); await cho(250); await p.tap('#pSet [data-g=tat] > summary'); await cho(350); await p.tap('#pSet [data-g=atr] .gs'); await cho(400); await p.locator('#p_c0').scrollIntoViewIfNeeded(); await chup(p, '86-thong-so-bang'); const chinh = await p.locator('#p_c1').isVisible() && await p.isChecked('#pSet [data-c=tp]') && !(await p.isChecked('#pSet [data-c=atr]')), gs = await p.locator('#pSet [data-g=atr] .gs').textContent(); await p.fill('#p_c1', '26'); await p.locator('#p_c1').blur(); await cho(700); const b2 = await bangATR(p); await p.tap('#pSet [data-c=tp]'); await cho(300); const tatO = await bangATR(p); await p.tap('#pReset'); await cho(400); await p.tap('#pClose'); await cho(200);
      dung('ẩn kênh ATR thì bảng vẫn còn, ô số của kênh vẫn chỉnh được và bảng đổi theo; bỏ tích trong Chỉ báo thì mất bảng; Khôi phục mặc định thì về như cũ', b1 === b0 && chinh && tatO === '' && b2 !== b0 && /^ATR TP B TP S \| ±1 /.test(b2) && (await bangATR(p)) === b0 && (await dangBat(p)) === MAC, [chinh, gs, b2].join(' ; '));
      // chú thích thu gọn; giá đang chạy
      await p.locator('.lg .lr .lb').first().tap(); await cho(300); const g = await xem(p), dg = await p.evaluate(() => [...document.querySelector('.lg').querySelectorAll('.lr')].filter(r => r.offsetHeight).map(r => r.firstChild.textContent).join(' | ')); dung('thu gọn chú thích: còn dòng giá, lệnh gần nhất, Impulse và bảng', !g.sai.length && dg === 'BTCUSDT.P · 1D · Binance | Lệnh | Impulse', dg + ' ; ' + g.sai); await chup(p, '84-thu-gon-co-bang'); await p.locator('.lg .lr .lb').first().tap(); await cho(300);
      await danh(p); C.buoc = 900; await cho1(p, b => [...document.querySelectorAll('.bt td')].map(x => x.textContent).join() !== b, await p.evaluate(() => [...document.querySelectorAll('.bt td')].map(x => x.textContent).join()), 8000); const b3 = await bangATR(p); dung('giá chạy thì số trong bảng chạy theo, biểu đồ không dựng lại', b3 !== b0 && await conCu(p), b0 + ' → ' + b3);
      // ẩn toàn bộ: không có bảng, cả lúc chạm giữ một nến
      const cdp = await c.newCDPSession(p), T = (type, ...pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) }), thay = () => p.locator('.bt').isVisible(); await p.tap('#bAn'); await cho(500); const a0 = await thay(); await T('touchStart', [150, 300]); await cho(750); const a1 = await thay(), d1 = await p.evaluate(() => { const r = document.querySelector('.lg .lr'); return r.offsetHeight + ' ' + r.innerText.replace(/\s+/g, ' '); }); await chup(p, '85-an-toan-bo'); await T('touchEnd'); await p.tap('#bAn'); await cho(400);
      dung('ẩn toàn bộ: không có bảng, chạm giữ một nến cũng chỉ có một dòng; hiện lại thì bảng về', !a0 && !a1 && parseInt(d1) < 20 && await thay(), [a0, a1, d1].join(' ')); sach('nhóm 16, bật tắt', p); await c.close();
    };
    const nhom = {
      dung: () => viTri([['384x832 điện thoại đứng', {}, [82, 114]], ['344x800 điện thoại nhỏ', { viewport: { width: 344, height: 800 } }, [114, 146]]]),
      nam: () => viTri([['360x780 điện thoại đứng', { viewport: { width: 360, height: 780 } }, [98, 130]], ['832x384 điện thoại nằm', { viewport: { width: 832, height: 384 } }, [66, 82]]]),
      lap: () => viTri([['1440x860 laptop', { ...LAP, viewport: { width: 1440, height: 860 } }, [140, 140]], ['760x640 cửa sổ hẹp', { ...LAP, viewport: { width: 760, height: 640 } }, [140, 156]]]),
      batTat
    };
    await phan(16, nhom);
  };

  /* 17. từ bản 2.4: vàng là giá giao ngay XAUUSD (OKX), nến ngày chia theo giờ New York như trên TradingView, tuần năm nến */
  const nhom17 = async () => {
    const LAP = { viewport: { width: 1440, height: 860 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false, userAgent: undefined }, T0 = Date.UTC(2024, 0, 1) / 1000, ng = s => giay(s + 'T00:00Z');
    const K2 = 'btcusdt-binance-chart:v2', KD = 'btcusdt-binance-chart:v1:draw:xau', dmy = t => { const d = new Date(t * 1000); return `${d.getUTCDate()}/${d.getUTCMonth() + 1}/${d.getUTCFullYear()}`; };
    const mo = async (now, o = {}, kho = {}, sua) => {   // mở app ở vàng, đồng hồ của máy và của chợ giả cùng đứng ở lúc now
      const C = choGia(); if (now) C.now = now; if (sua) sua(C);
      const [c, p] = await moi(C, { viewport: { width: 384, height: 832 }, ...o }), bam = s => o.hasTouch === false ? p.click(s) : p.tap(s);
      await c.addInitScript(k => {
        localStorage.setItem('trading-app:an-dong-cai', '1'); for (const x in k) if (localStorage.getItem(x) === null) localStorage.setItem(x, k[x]);
        let L; Object.defineProperty(window, 'LightweightCharts', { configurable: true, get: () => L, set: v => { L = { ...v, createChart: (...a) => (window.__bd = v.createChart(...a)) }; } });
      }, { [K2]: JSON.stringify({ v: 2, def: 2, sym: 'xau', magnet: false, per: {} }), ...kho });
      if (now) await p.clock.install({ time: now * 1000 });
      await p.goto(URL0); await xong(p); await cho(600);
      const xemGia = () => p.evaluate(async () => { const D = await Nen.update('xau'); return { t: Array.from(D.t), r: Array.from(D.t, (t, i) => [t, D.o[i], D.h[i], D.l[i], D.c[i], D.v[i]]), nghi: D.nghi, chay: D.forming, tam: D.tam }; });
      const toa = (i, gia) => p.evaluate(([i, g]) => { const r = document.querySelector('#chart').getBoundingClientRect(), s = __bd.panes()[0].getSeries().find(s => s.seriesType() === 'Candlestick'), t = __bd.timeScale(), a = t.logicalToCoordinate(0), b = t.logicalToCoordinate(1); return [r.left + a + i * (b - a), r.top + (g == null ? 0 : s.priceToCoordinate(g))]; }, [i, gia]);
      const doi = async tf => { await bam(`[data-tf="${tf}"]`); await cho(700); }, ngayTrenHinh = () => p.evaluate(() => __bd.panes()[0].getSeries().find(s => s.seriesType() === 'Candlestick').data().map(x => x.time));
      return { C, c, p, bam, xemGia, toa, doi, ngayTrenHinh };
    };
    const dungNen = (C, r) => r.every(x => { const m = nenVang(C, x[0]); return m && x.every((v, i) => Math.abs(v - m[i]) < .006); });   // đúng từng số với chợ giả (tệp gốc, phần gộp từ nến giờ)

    // lịch nghỉ, tệp gốc
    const lich = async () => {
      const g = goc.XAUUSD, co = new Set(g.rows.map(r => r[0])), { c, p, bam } = await mo(giay('2027-01-05T09:00Z'));
      const app = await p.evaluate(([a, z]) => { const o = []; for (let t = a; t <= z; t += 86400) if (Nen.coNen('xau', t)) o.push(t); return o; }, [T0, ng('2028-12-31')]), tay = []; for (let t = T0; t <= ng('2028-12-31'); t += DAY) if (vCo(t)) tay.push(t);
      dung('lịch nghỉ của app khớp lịch ghi tay, 2024 tới 2028', app.join() === tay.join(), app.length + ' ngày'); const goc24 = g.rows.map(r => r[0]).filter(t => t >= T0); dung('tệp gốc: đúng những ngày thị trường mở từ 1/1/2024, không thiếu, không thừa', goc24.join() === app.filter(t => t <= g.last_closed).join(), goc24.length + ' nến');
      dung('tệp gốc: số hợp lệ, xếp theo ngày, không có thứ Bảy, Chủ nhật, từ 5/5/2003', g.symbol === 'XAUUSD' && g.last_closed === g.rows[g.rows.length - 1][0] && g.rows[0][0] === ng('2003-05-05') && g.rows.every((r, i, a) => r.length === 6 && r[5] === 0 && r[2] >= Math.max(r[1], r[4]) && r[3] <= Math.min(r[1], r[4]) && r[3] > 300 && r[2] < 9000 && (!i || r[0] > a[i - 1][0] && r[0] - a[i - 1][0] <= 5 * DAY && Math.abs(r[1] / a[i - 1][4] - 1) < .04) && ![0, 6].includes(new Date(r[0] * 1000).getUTCDay())), g.rows.length + ' nến');
      // bảng lịch ở thanh dưới: ngày nghỉ thì mờ, không bấm được
      const mo1 = async (y, m) => { await p.selectOption('#nNam', String(y)); await p.selectOption('#nThang', String(m)); return p.evaluate(() => [...document.querySelectorAll('#nO button')].filter(b => b.style.visibility !== 'hidden' && !b.disabled).map(b => +b.dataset.d)); };
      await bam('#bNgay'); await cho(150); const sai = []; for (const [y, m] of [[2024, 1], [2024, 3], [2025, 12], [2026, 4], [2026, 7], [2026, 12]]) { const a = await mo1(y, m), z = []; for (let t = Date.UTC(y, m - 1, 1) / 1000; t < Date.UTC(y, m, 1) / 1000; t += DAY) if (vCo(t)) z.push(t); if (a.join() !== z.join()) sai.push(m + '/' + y); }
      dung('bảng chọn ngày của vàng: thứ Bảy, Chủ nhật, ngày lễ không bấm được', !sai.length, sai.join(' ')); await mo1(2025, 12); await chup(p, '90-lich-vang'); await p.keyboard.press('Escape'); sach('nhóm 17, lịch', p); await c.close();
    };

    // đúng giờ nào thì đóng nến, mở nến; lúc nghỉ thì ghi rõ. [lúc, ngày của nến cuối, mở lại lúc mấy giờ Việt Nam (đang nghỉ)]
    const gio = async () => {
      const CA = [
        ['2027-01-05T09:00Z', '2027-01-05'], ['2027-01-05T21:58Z', '2027-01-05'], ['2027-01-05T22:10Z', '2027-01-05', '06:00 T4 6/1/2027'], ['2027-01-05T23:04Z', '2027-01-06'],
        ['2027-01-09T05:00Z', '2027-01-08', '06:00 T2 11/1/2027'], ['2027-01-10T23:30Z', '2027-01-11'],
        ['2027-01-01T08:00Z', '2026-12-31', '06:00 T2 4/1/2027'],                       // Tết dương lịch rơi vào thứ Sáu
        ['2027-03-26T12:00Z', '2027-03-25', '05:00 T2 29/3/2027'],                      // thứ Sáu trước lễ Phục Sinh, đã qua giờ mùa hè
        ['2027-03-14T21:30Z', '2027-03-12', '05:00 T2 15/3/2027'], ['2027-03-14T22:10Z', '2027-03-15'],   // Chủ nhật vừa đổi giờ mùa hè
        ['2027-07-05T18:30Z', '2027-07-05'], ['2027-07-05T19:30Z', '2027-07-05', '05:00 T3 6/7/2027'],    // Quốc khánh Mỹ nghỉ bù thứ Hai, đóng lúc 15 giờ New York
        ['2027-11-07T22:30Z', '2027-11-05', '06:00 T2 8/11/2027'], ['2027-11-07T23:30Z', '2027-11-08'],   // Chủ nhật vừa về giờ mùa đông
        ['2027-12-24T12:00Z', '2027-12-23', '06:00 T2 27/12/2027'], ['2027-12-23T21:30Z', '2027-12-23']   // Giáng sinh thứ Bảy, nghỉ bù thứ Sáu 24
      ];
      const thu = async ([luc, cuoi, lai]) => {
        const now = giay(luc), san = [], tu = choGia(); tu.now = now; for (let d = vSau(goc.XAUUSD.last_closed); d < vTruoc(ng(cuoi)); d = vSau(d)) san.push(nenVang(tu, d));   // mấy hôm trước vẫn mở app: nến tới gần đó có sẵn trong máy
        const { C, c, p, xemGia } = await mo(now, {}, san.length ? { 'trading-app:nen:v1:xauusd': JSON.stringify({ closed: san[san.length - 1][0], at: 1, src: 'that', rows: san }) } : {}), t = await tx(p), nhan = await p.getAttribute('#upd', 'title'), D = await xemGia(), z = D.t[D.t.length - 1], ds = []; for (let d = goc.XAUUSD.last_closed; d < z;) ds.push(d = vSau(d));
        const luuV = await p.evaluate(() => { Nen.keep(); return JSON.parse(localStorage.getItem('trading-app:nen:v1:xauusd')); }), dongCuoi = lai ? z : vTruoc(z);
        dung(`${luc.slice(0, 16)} UTC: nến cuối là ${cuoi}, ${lai ? 'đang nghỉ, mở lại ' + lai : 'đang chạy'}`, z === ng(cuoi) && D.nghi === !!lai && D.chay === !lai && t.startsWith(up(ng(cuoi))) && (lai ? /đang nghỉ/.test(t) && nhan.includes('Thị trường vàng đang nghỉ, mở cửa lại lúc ' + lai + '.') : /\d\d:\d\d:\d\d/.test(t) && !/nghỉ/.test(nhan)) && await p.locator('#upd.warn').count() === 0 && luuV.closed === dongCuoi, [t, luuV.closed === dongCuoi, nhan].join(' ; '));
        const moi = D.r.filter(r => r[0] >= goc.XAUUSD.last_closed); dung(`${luc.slice(0, 16)} UTC: đủ từng ngày mở cửa, giá lúc nghỉ không lọt vào nến nào`, D.t.slice(-ds.length).join() === ds.join() && dungNen(C, moi), moi.length + ' nến'); if (luc === '2027-01-09T05:00Z') await chup(p, '91-cuoi-tuan'); sach('nhóm 17, giờ ' + luc, p); await c.close();
      };
      for (let i = 0; i < CA.length; i += 4) await Promise.all(CA.slice(i, i + 4).map(thu));
    };

    // hỏi gì, khi nào; giá chạy; OKX hỏng, thiếu nến; lâu không mở app
    const nguon = async () => {
      const g0 = goc.XAUUSD, GIU = JSON.stringify({ closed: g0.last_closed, at: 1, src: 'that', rows: g0.rows.slice(-3).map(r => [r[0], ...r.slice(1, 5).map(x => x + 9), 0]) });   // nến giữ trong máy từ bản có tệp gốc cũ hơn
      const now = giay('2027-01-05T09:00Z'), { C, c, p, xemGia } = await mo(now, {}, { 'trading-app:nen:v1:xauusd': GIU, 'trading-app:nen:v1:xau': JSON.stringify({ closed: ng('2026-12-28'), at: 1, src: 'binance', rows: [[ng('2026-12-28'), 1, 2, 1, 2, 5]] }) }, C => { C.lechGoc = true; }), D0 = await xemGia(), hom = ng('2027-01-05');
      const laGoc = R => { const g = goc.XAUUSD.rows, m = new Map(R.map(r => [r[0], r])); return g.filter(r => r[0] >= T0).every(r => m.has(r[0]) && String(m.get(r[0])) === String(r)); }; dung('những ngày có trong tệp gốc thì giữ số của tệp gốc, dù OKX hay nến giữ trong máy ghi khác', laGoc(D0.r) && dungNen(C, D0.r.filter(r => r[0] >= T0)));
      dung('nến XAUUSDT.P mà bản cũ giữ trong máy: bỏ, không lẫn vào', (await p.evaluate(() => localStorage.getItem('trading-app:nen:v1:xau'))) === null && dungNen(C, D0.r.filter(r => r[0] >= T0)) && D0.r.every(r => r[5] === 0), D0.r.length + ' nến');
      dung('giá XAUUSD chỉ hỏi OKX, không hỏi Binance', !C.goi.some(x => x.chiSo) && C.goi.some(x => x.cua === 'okx' && x.loai === '1H') && C.goi.filter(x => x.cua !== 'okx').every(x => x.loai === '1d'));
      C.goi = []; await cho(7000); const g1 = C.goi.filter(x => x.cua === 'okx'); dung('các lượt sau: chừng 3 giây một lần, chỉ hỏi hai nến giờ cuối', g1.length >= 2 && g1.length <= 3 && g1.every(x => x.lim === 2 && x.from === Infinity), g1.map(x => x.lim).join(' '));
      const a = await giaDong(p); await danh(p); C.buoc = 7; dung('giá vàng tự chạy, không dựng lại biểu đồ', await cho1(p, g => document.querySelector('.lg .lr .cg').previousElementSibling.textContent !== g, a, 5000) && (await giaDong(p)) === so(nenVang(C, hom)[4]) && await conCu(p), a + ' → ' + await giaDong(p));
      // qua ngày: 6 giờ sáng Việt Nam. Đồng hồ máy đứng yên ở giờ cũ thì vẫn lấy đủ
      C.now = giay('2027-01-05T23:10Z'); C.buoc = 0; dung('qua ngày giao dịch mới thì tự có nến mới, kể cả lúc đồng hồ máy chạy sai', await cho1(p, d => document.querySelector('#upd').textContent.startsWith(d), 'Update 06/01/27', 6000), await tx(p));
      const D1 = await xemGia(); dung('nến hôm trước là số lúc đóng cửa', dungNen(C, D1.r.slice(-3)) && D1.t.slice(-2).join() === [hom, ng('2027-01-06')].join());
      // bấm chữ Update để tải lại
      C.goi = []; await p.tap('#upd'); await cho(900); const g2 = C.goi.filter(x => x.cua === 'okx'), h = await p.locator('#hint').innerText(); dung('bấm chữ Update: lấy lại hẳn hai tuần gần nhất, có báo', /^Đã tải lại từ OKX lúc \d\d:\d\d:\d\d\.$/.test(h.trim()) && g2.length >= 4 && g2.some(x => x.cu && x.from < ng('2026-12-27')) && !(await conCu(p)), g2.length + ' lần hỏi; ' + h); dung('tải lại xong tệp gốc vẫn được giữ', laGoc((await xemGia()).r));
      // OKX bị chặn: dùng chỉ số vàng của Binance (chợ giả để cao hơn đúng 1%), nhân tỉ lệ xong phải ra đúng giá
      C.okx = 'chan'; C.goi = []; dung('OKX bị chặn: dùng số tạm, ghi rõ', await cho1(p, () => /giá tạm tính/.test(document.querySelector('#upd').textContent), null, 9000) && await p.locator('#upd.warn').count() === 1 && /Chưa vào được OKX/.test(await p.getAttribute('#upd', 'title')), await tx(p));
      C.buoc = 3; const D2 = await xemGia(), m2 = nenVang(C, ng('2027-01-06')), z2 = D2.r[D2.r.length - 1]; dung('số tạm nhân tỉ lệ thì ra đúng giá', D2.tam && z2.slice(1, 5).every((x, i) => Math.abs(x / m2[i + 1] - 1) < 1e-5) && dungNen(C, D2.r.slice(-6, -1)), z2.join(' ') + ' so với ' + m2.join(' ')); await chup(p, '92-vang-so-tam');
      const l2 = await p.evaluate(() => { Nen.keep(); return JSON.parse(localStorage.getItem('trading-app:nen:v1:xauusd')); }); dung('số tạm không được tính là nến đã đóng', l2.src === 'tam' && l2.closed === hom);
      C.fapi = C.www = 'chan'; dung('cả hai nơi đều hỏng: báo chưa có giá mới, biểu đồ còn nguyên', await cho1(p, () => /chưa có giá mới/.test(document.querySelector('#upd').textContent), null, 40000) && (await ngayCuoi(p)) === '06/01/27', await tx(p));
      C.okx = C.fapi = C.www = 'ok'; C.buoc = 4; await p.tap('#upd'); dung('OKX vào lại được: về số thật', await cho1(p, coGia, null, 9000) && dungNen(C, (await xemGia()).r.slice(-8)), await tx(p));
      sach('nhóm 17, nguồn', p); await c.close();
      // OKX trả thiếu một giờ: không nhận, không vẽ nến sai
      { const { C, c, p, xemGia } = await mo(now, {}, {}, C => { C.lo = giay('2026-12-31T04:00Z'); }), t = await tx(p); C.lo = 0; await p.tap('#upd'); await cho(900); const D = await xemGia(); dung('OKX trả thiếu một nến giờ: không nhận, dùng số tạm; lần sau đủ thì về số thật', /tạm tính/.test(t) && !D.tam && dungNen(C, D.r.slice(-12)), t); await c.close(); }
      // ba tháng không mở app; sáu ngày cuối nằm trong máy, tệp gốc thì cũ
      { const xa = giay('2027-04-06T13:00Z'), t1 = Date.now(), { C, c, p, xemGia } = await mo(xa), t = await tx(p), xg = await cho1(p, coGia, null, 15000), lau = Date.now() - t1, D = await xemGia(), ds = []; for (let d = goc.XAUUSD.last_closed; d < ng('2027-04-06');) ds.push(d = vSau(d)); const o = C.goi.filter(x => x.cua === 'okx'), nhip = o.filter(x => x.cu).map(x => x.luc), dong = Math.max(...nhip.map(x => nhip.filter(y => y >= x && y < x + 2000).length));
        dung('ba tháng không mở app: tự lấy đủ, mỗi 2 giây không quá 10 lần hỏi', D.t.slice(-ds.length).join() === ds.join() && dungNen(C, D.r.slice(-ds.length)) && xg && !D.tam && dong <= 10, `${ds.length} nến, ${o.length} lần hỏi, dày nhất ${dong}, ${lau} ms, lúc đầu: ${t}`);
        await p.evaluate(() => Nen.keep()); C.goi = []; await p.reload(); await xong(p); await cho(400); const o2 = C.goi.filter(x => x.cua === 'okx'); dung('mở lại sau đó: nến đã đóng nằm sẵn trong máy, chỉ hỏi vài chục giờ cuối', o2[0].lim <= 60 && !o2.some(x => x.cu), o2.map(x => x.lim).join(' ')); await c.close(); }
    };
    const ngayCuoi = async p => (await tx(p)).match(/^Update (\d\d\/\d\d\/\d\d)\b/)[1];

    // hình thầy đã vẽ trên vàng ở bản cũ (vàng cũ có nến cả thứ Bảy, Chủ nhật), hình vẽ sang bên phải nến cuối
    const hinh = async () => {
      const now = giay('2027-01-05T09:00Z'), g = goc.XAUUSD.rows, gia = s => g.find(r => r[0] === ng(s))[4], cu = [
        { id: 'a', type: 'arrow', pane: 'price', a: { t: ng('2026-11-21'), p: gia('2026-11-20') * .98 }, b: { t: ng('2026-12-06'), p: gia('2026-12-04') * 1.02 }, color: 'amber', w: 1 },   // thứ Bảy tới Chủ nhật
        { id: 'b', type: 'line', pane: 'm', a: { t: ng('2026-11-10'), p: 20 }, b: { t: ng('2026-12-13'), p: -10 }, color: 'red', w: 2 }, { id: 'c', type: 'hline', pane: 'price', a: { t: ng('2026-12-25'), p: 3700 }, b: { t: ng('2026-12-25'), p: 3700 }, color: 'blue', w: 1 }];
      const per = { tf: '1d', type: 'candle', show: { m: true, ml: false, rsi: true, vol: true, atr: false, dots: true, e13: false, imp: false, pk: true, tp: true }, p: { m: [12, 26, 9], rsi: 9, ob: 70, os: 30, atr: [26, 13], sl: [2, 26] }, o: { nen: true, side: 'both' }, log: true };
      const { C, c, p, bam, toa, xemGia, doi } = await mo(now, {}, { [K2]: JSON.stringify({ v: 2, def: 2, sym: 'xau', magnet: false, per: { btc: per, xau: per } }), [KD]: JSON.stringify({ items: cu }) });
      const doc = () => p.evaluate(k => JSON.parse(localStorage.getItem(k)).items, KD), hien = s => g.filter(r => r[0] >= T0 && r[0] < ng(s)).length;
      dung('lên bản mới: từng hình vẽ trên vàng còn nguyên', JSON.stringify(await doc()) === JSON.stringify(cu)); dung('khung, thông số, thang log đã chỉnh cho vàng giữ nguyên; khối lượng thì không còn', (await dangBat(p)) === 'dots m pk rsi tp von' && (await soRSI(p)) === '9' && (await p.getAttribute('#bLog', 'aria-pressed')) === 'true', await dangBat(p));
      const k = await p.evaluate(k => JSON.parse(localStorage.getItem(k)).per.btc.show.vol, K2); dung('bên BTC khối lượng đang bật vẫn bật', k === true);
      // đầu mũi tên ở thứ Bảy, Chủ nhật: nằm giữa nến thứ Sáu và nến thứ Hai, chạm giữa hình thì chọn được
      const i0 = hien('2026-11-20') + 1 / 3, i1 = hien('2026-12-04') + 2 / 3, [x0, y0] = await toa(i0, cu[0].a.p), [x1, y1] = await toa(i1, cu[0].b.p); await chup(p, '93-hinh-cu-tren-vang'); await p.touchscreen.tap((x0 + x1) / 2, (y0 + y1) / 2); await cho(300); dung('mũi tên cũ nằm đúng chỗ, chạm vào thì chọn được', await p.locator('#selbar').isVisible(), [x0, y0, x1, y1].map(Math.round).join(' ')); await chup(p, '94-chon-hinh-cu'); await p.touchscreen.tap(60, 760); await cho(200);
      await doi('1w'); await doi('1M'); await doi('1d'); dung('qua lại các khung: hình không đổi', JSON.stringify(await doc()) === JSON.stringify(cu));
      // vẽ từ nến cuối sang phải bốn nến: đúng bốn ngày làm việc, có nến mới cũng không xê dịch
      const n = (await xemGia()).r.filter(r => r[0] >= T0).length - 1; await bam('[data-tool=line]'); const [xa, ya] = await toa(n - 6, 3650), [xb] = await toa(n + 4), keo = await keoVoi(c, p); await keo(xa, ya, xb, ya - 40); await cho(200); const d = (await doc()).pop(), dich = [1, 2, 3, 4].reduce(vSau, ng('2027-01-05'));
      dung('vẽ quá nến cuối bốn nến: bỏ qua thứ Bảy, Chủ nhật', d.type === 'line' && d.b.t === dich, dmy(d.b.t)); const o0 = (await toa(n + 4))[0] - (await toa(n - 6))[0]; C.now = giay('2027-01-08T15:00Z'); await p.clock.setSystemTime(C.now * 1000); await cho1(p, d => document.querySelector('#upd').textContent.startsWith(d), 'Update 08/01/27', 8000); await p.reload(); await xong(p); await cho(500);
      const ds = await p.evaluate(() => __bd.panes()[0].getSeries().find(s => s.seriesType() === 'Candlestick').data().map(x => x.time)); dung('ba ngày sau: đầu hình vẫn cách đuôi mười nến', ds.indexOf(ng('2027-01-08')) - ds.indexOf(d.a.t) === 9 && vSau(ng('2027-01-08')) === d.b.t && JSON.stringify((await doc()).slice(0, 3)) === JSON.stringify(cu), [dmy(d.a.t), dmy(d.b.t), Math.round(o0)].join(' '));
      await xoaHinh(p); await bam('#bUndo'); await cho(200); dung('Xóa tất cả rồi hoàn tác: đủ bốn hình', (await doc()).length === 4); sach('nhóm 17, hình', p); await c.close();
    };

    // những gì thấy trên màn hình
    const man = async () => {
      for (const [ten, o] of [['điện thoại S24 Plus', {}], ['điện thoại nhỏ', { viewport: { width: 344, height: 800 } }], ['laptop', LAP]]) {
        const { C, c, p, bam, doi, ngayTrenHinh, toa } = await mo(giay('2027-01-05T09:00Z'), o), hd = await p.locator('.lg .tt').first().textContent(), nut = await p.locator('[data-sym=xau]').textContent();
        dung(ten + ': ghi XAUUSD, nguồn OKX', hd === 'XAUUSD · 1D · OKX' && nut === 'AuXAUUSD', hd + ' ; ' + nut);
        dung(ten + ': chữ Update, thanh trên vừa màn hình', await p.evaluate(() => { const e = document.querySelector('#upd'); return e.scrollWidth <= e.clientWidth && document.documentElement.scrollWidth <= innerWidth; }));
        await bam('#bSet'); await cho(200); const cb = await p.evaluate(() => [...document.querySelectorAll('#pSet [data-c]')].filter(b => !b.closest('[data-g]').hidden).map(b => b.dataset.c).sort().join(' ')), ts = !(await p.evaluate(() => document.querySelector('#pSet [data-g=vol]').hidden)), gm = await p.locator('#pSet [data-o=year]').isVisible(); await chup(p, '95-thong-so-vang-' + ten.replace(/ /g, '-')); await bam('#pClose'); await cho(150);
        await bam('[data-sym=btc]'); await cho(1200); await bam('#bSet'); await cho(200); const ts2 = !(await p.evaluate(() => document.querySelector('#pSet [data-g=vol]').hidden)); await bam('#pClose'); await bam('[data-sym=xau]'); await cho(900); dung(ten + ': bên vàng không có mục khối lượng, bên BTC vẫn có', cb === 'atr dots e13 imp m ml rsi tp von' && !ts && gm && ts2, [cb, ts, gm, ts2].join(' ; '));
        // dải đầu năm: nến đầu tiên của năm mới, vì ngày 1/1 nghỉ
        const mau = async i => { const [x] = await toa(i); const anh = (await p.screenshot()).toString('base64'); return p.evaluate(async ([a, x]) => { const im = await createImageBitmap(await (await fetch('data:image/png;base64,' + a)).blob()), cv = new OffscreenCanvas(im.width, im.height), g = cv.getContext('2d'); g.drawImage(im, 0, 0); const k = im.width / innerWidth, r = document.querySelectorAll('#chart tr')[2].getBoundingClientRect(), d = g.getImageData(Math.round(x * k), Math.round((r.top + 3) * k), 1, Math.round((r.height - 6) * k)).data; let n = 0; for (let j = 0; j < d.length; j += 4) if (d[j] > 240 && d[j + 2] < 235 && d[j + 1] > 225) n++; return n / (d.length / 4); }, [anh, x]); };
        const ds = await ngayTrenHinh(), i = ds.indexOf(ng('2027-01-04')), v = [await mau(i - 1), await mau(i), await mau(i + 1)]; dung(ten + ': dải đầu năm nằm ở nến đầu tiên của năm 2027 (4/1)', v[1] > .5 && v[0] < .1 && v[2] < .1, v.map(x => x.toFixed(2)).join(' ')); await chup(p, '96-vang-' + ten.replace(/ /g, '-'));
        await doi('1w'); const tu = await ngayTrenHinh(); await doi('1M'); const th = await ngayTrenHinh(); await doi('1d'); dung(ten + ': nến tuần mở thứ Hai, nến tháng mở ngày 1, liền nhau', tu.every((t, i) => new Date(t * 1000).getUTCDay() === 1 && (!i || t - tu[i - 1] === 7 * DAY)) && th.length === 37 && th.every(t => new Date(t * 1000).getUTCDate() === 1), tu.length + ' tuần, ' + th.length + ' tháng'); sach('nhóm 17, ' + ten, p); await c.close();
      }
      // số của nến tuần, nến tháng; phát lại tới thứ Sáu rồi qua khung tuần: tuần đó đã trọn
      const { C, c, p, bam, doi, ngayTrenHinh } = await mo(giay('2027-01-05T09:00Z'), LAP), nenT = () => p.evaluate(() => __bd.panes()[0].getSeries().find(s => s.seriesType() === 'Candlestick').data().map(x => [x.time, x.open, x.high, x.low, x.close])), sai = [];
      for (const [tf, dau, het] of [['1w', t => t, t => t + 7 * DAY], ['1M', t => t, t => { const d = new Date(t * 1000); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1) / 1000; }]]) { await doi(tf); for (const [t, o, h, l, x] of await nenT()) { const R = []; for (let d = t; d < het(t) && d <= ng('2027-01-05'); d += DAY) if (vCo(d)) R.push(nenVang(C, d)); if (Math.abs(o - R[0][1]) > .006 || Math.abs(x - R[R.length - 1][4]) > .006 || Math.abs(h - Math.max(...R.map(r => r[2]))) > .006 || Math.abs(l - Math.min(...R.map(r => r[3]))) > .006) sai.push(tf + ' ' + dmy(t)); } }
      dung('nến tuần, nến tháng gộp đúng từ nến ngày', !sai.length, sai.slice(0, 4).join(' ')); await doi('1d'); await bam('#bReplay'); await cho(200); await p.evaluate(() => { document.querySelector('#rDate').value = '2026-10-16'; }); await bam('#rGo'); await cho(500); const a = (await ngayTrenHinh()).pop(); await doi('1w'); const b = (await ngayTrenHinh()).pop(); dung('phát lại tới thứ Sáu 16/10/2026: qua khung tuần thì tuần đó đã trọn', a === ng('2026-10-16') && b === ng('2026-10-12'), dmy(a) + ' ' + dmy(b)); await bam('#rExit'); sach('nhóm 17, khung', p); await c.close();
    };
    await phan(17, { lich, gio, nguon, hinh, man });
  };

  /* 18. từ bản 2.8: bút vẽ ô hình chữ nhật, màu của TP B, TP S */
  const nhom18 = async () => {
    const LAP = { viewport: { width: 1440, height: 860 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false, userAgent: undefined }, KD = 'btcusdt-binance-chart:v1:draw';
    const mo = async (o = {}, kho = {}) => {
      const C = choGia(), [c, p] = await moi(C, { viewport: { width: 384, height: 832 }, ...o });
      await c.addInitScript(l => { localStorage.setItem('trading-app:an-dong-cai', '1'); for (const k in l) if (localStorage.getItem(k) === null) localStorage.setItem(k, l[k]); }, kho);
      await p.goto(URL0); await xong(p); await cho(900);
      const hinh = () => p.evaluate(k => (JSON.parse(localStorage.getItem(k)) || { items: [] }).items, KD);
      // khung của ô trên màn hình, đo theo điểm ảnh khác đi so với lúc chưa vẽ
      const anhO = async () => (await p.locator('#chart').screenshot()).toString('base64');
      const khac = (a, b) => p.evaluate(async ([a, b]) => { const doc = async s => { const i = await createImageBitmap(await (await fetch('data:image/png;base64,' + s)).blob()), v = new OffscreenCanvas(i.width, i.height), g = v.getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 0, i.width, i.height); }, A = await doc(a), B = await doc(b), k = A.width / document.querySelector('#chart').getBoundingClientRect().width; let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, dam = 0, nhat = 0; for (let i = 0; i < A.data.length; i += 4) { const d = Math.abs(A.data[i] - B.data[i]) + Math.abs(A.data[i + 1] - B.data[i + 1]) + Math.abs(A.data[i + 2] - B.data[i + 2]); if (d < 6) continue; const x = (i / 4) % A.width, y = Math.floor(i / 4 / A.width); if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (d > 150) dam++; else nhat++; } return { x: x0 / k, y: y0 / k, w: (x1 - x0) / k, h: (y1 - y0) / k, dam, nhat }; }, [a, b]);
      const R = await p.evaluate(() => { const r = document.querySelector('#chart').getBoundingClientRect(); return [r.left, r.top]; });
      return { C, c, p, hinh, anhO, khac, R };
    };
    const chu = d => `${d.type} ${d.color} ${d.w}`, gan = (a, b, e = 2.5) => Math.abs(a - b) <= e;

    const dienThoai = async () => {
      const { c, p, hinh, anhO, khac, R } = await mo(), keo = await keoVoi(c, p), chon = () => p.locator('#selbar').isVisible(), bo = async () => { if ((await p.getAttribute('[data-tool=cursor]', 'aria-pressed')) !== 'true') await p.tap('[data-tool=cursor]'); await p.touchscreen.tap(100, 528); await cho(250); };   // bo: về con trỏ, chạm chỗ trống ở ô MACD để thôi chọn
      await p.tap('#bVe'); await cho(400); const nut = await p.locator('[data-tool=rect]').boundingBox(), tren = await p.locator('[data-tool=hline]').boundingBox(); dung('có nút Ô chữ nhật ngay cạnh nút đường ngang, đủ to để chạm', nut.width >= 30 && nut.height >= 30 && nut.y === tren.y && nut.x > tren.x && nut.x - tren.x < 40, `${nut.width} x ${nut.height}`);
      dung('hàng công cụ vẽ vừa bề ngang, không phải cuộn', await p.evaluate(() => { const r = document.querySelector('.ve'); return r.scrollWidth <= r.clientWidth; }));
      // hai lần chạm
      await p.tap('[data-tool=rect]'); const h1 = await p.locator('#hint').innerText(); await p.touchscreen.tap(140, 350); await cho(200); const h2 = await p.locator('#hint').innerText(); await p.touchscreen.tap(260, 430); await cho(300);
      let h = await hinh(); dung('chạm hai góc là có ô; mảnh nhất, màu cam; vẽ xong vẫn cầm bút đó, ô đang được chọn', h.length === 1 && chu(h[0]) === 'rect amber 1' && await chon() && (await p.getAttribute('[data-tool=rect]', 'aria-pressed')) === 'true' && /một góc rồi góc đối diện/.test(h1) && /góc đối diện/.test(h2), h1 + ' | ' + h2); await chup(p, '110-o-chu-nhat');
      await bo(); const thoi = !(await chon()), a1 = await anhO(); await p.touchscreen.tap(200, 350); await cho(250); await p.tap('#bDel'); await cho(200); const a0 = await anhO(), k1 = await khac(a0, a1); await p.tap('#bUndo'); await cho(200); dung('ô vẽ đúng chỗ hai góc vừa chạm, viền rõ, lòng ô tô rất nhạt', thoi && gan(k1.x + R[0], 140, 5) && gan(k1.x + k1.w + R[0], 260, 5) && gan(k1.y + R[1], 350) && gan(k1.y + k1.h + R[1], 430) && k1.nhat > k1.dam * 5, JSON.stringify(k1));
      // chọn: chạm viền thì chọn, chạm giữa lòng ô thì không (còn để kéo biểu đồ)
      await p.touchscreen.tap(200, 390); await cho(250); const c1 = await chon(); await p.touchscreen.tap(200, 350); await cho(250); const c2 = await chon(); dung('chạm giữa lòng ô: không chọn; chạm viền: chọn', !c1 && c2, c1 + ' ' + c2);
      await bo(); const t0 = await p.evaluate(() => document.querySelector('#bAuto').getAttribute('aria-pressed')); await keo(200, 390, 240, 390); await cho(200); dung('chưa chọn mà kéo trong lòng ô: biểu đồ chạy, ô không đổi', JSON.stringify(await hinh()) === JSON.stringify(h) && t0 === 'true' && (await p.getAttribute('#bAuto', 'aria-pressed')) === 'false'); await p.tap('#bAuto'); await cho(400);
      // đổi màu, nét khi đang chọn
      await p.touchscreen.tap(200, 350); await cho(250); await p.tap('#nets [data-w="3.5"]'); await p.tap('#selbar [data-color=teal]'); await cho(150); h = await hinh(); dung('đang chọn thì đổi được màu và độ dày nét', chu(h[0]) === 'rect teal 3.5', chu(h[0])); await chup(p, '111-o-chu-nhat-mau');
      // kéo từng góc, mỗi góc chỉ đổi đúng hai cạnh của nó
      const sai = [], goc = [['a', 140, 350], ['b', 260, 430], ['ab', 140, 430], ['ba', 260, 350]];
      for (const [ten, x, y] of goc) { const o = (await hinh())[0]; await keo(x, y, x + (x < 200 ? -30 : 30), y + (y < 390 ? -24 : 24)); const m = (await hinh())[0], T = ten === 'a' || ten === 'ab' ? 'a' : 'b', P = ten === 'a' || ten === 'ba' ? 'a' : 'b', kT = T === 'a' ? 'b' : 'a', kP = P === 'a' ? 'b' : 'a', trai = o.a.t < o.b.t ? 'a' : 'b';
        if (!(m[kT].t === o[kT].t && m[kP].p === o[kP].p && m[T].t !== o[T].t && m[P].p !== o[P].p && (m[T].t < o[T].t) === (T === trai) && Math.abs(m.a.p - m.b.p) > Math.abs(o.a.p - o.b.p))) sai.push(ten + ' ' + JSON.stringify([o.a, o.b, m.a, m.b])); await p.tap('#bUndo'); await cho(200); await p.touchscreen.tap(200, 350); await cho(250); }
      dung('kéo từng góc trong bốn góc: đúng hai cạnh của góc đó chạy theo, hai cạnh kia đứng yên', !sai.length, sai.join(' ; ') || undefined);
      const o = (await hinh())[0]; await keo(200, 390, 200, 420); const m = (await hinh())[0]; dung('đang chọn thì kéo lòng ô là dời cả ô', m.a.t === o.a.t && m.a.p < o.a.p && Math.abs((o.a.p - o.b.p) - (m.a.p - m.b.p)) < 1e-6 * o.a.p, [o.a.p, m.a.p].join(' → ')); await p.tap('#bUndo'); await cho(200); dung('hoàn tác', JSON.stringify((await hinh())[0]) === JSON.stringify(o));
      // kéo một phát; quá mỏng thì bỏ; ô kế tiếp lại mảnh nhất, màu cam; vẽ được ở ô MACD
      await bo(); await p.tap('[data-tool=rect]'); await keo(120, 360, 220, 361); await cho(200); const n1 = (await hinh()).length; await keo(120, 330, 220, 370); h = await hinh(); dung('kéo ra ô dẹp lép thì bỏ, vẫn cầm bút; kéo lại một phát là được, ô mới lại mảnh nhất, màu cam', n1 === 1 && h.length === 2 && chu(h[1]) === 'rect amber 1', n1 + ' ' + h.map(chu).join(' | '));
      await bo(); const q = await p.evaluate(() => { const r = [...document.querySelectorAll('#chart tr')].filter(r => r.offsetHeight > 50)[1].getBoundingClientRect(); return [r.top, r.height]; }); await p.tap('[data-tool=rect]'); await keo(120, q[0] + q[1] * .35, 220, q[0] + q[1] * .8); h = await hinh(); dung('vẽ được ở ô MACD', h.length === 3 && h[2].pane === 'm', h[2] && h[2].pane);
      await p.tap('#bDel'); await cho(200); dung('xóa hình đang chọn', (await hinh()).length === 2); const truoc = JSON.stringify(await hinh()); await p.reload(); await xong(p); await cho(700); dung('mở lại app: ô còn nguyên màu, nét, chỗ', JSON.stringify(await hinh()) === truoc && chu((await hinh())[0]) === 'rect teal 3.5'); await p.tap('[data-tf="1w"]'); await cho(500); await chup(p, '112-o-chu-nhat-tuan'); sach('nhóm 18, điện thoại', p); await c.close();
    };
    const laptop = async () => {
      const { c, p, hinh, anhO, khac, R } = await mo(LAP), keo = async (x0, y0, x1, y1) => { await p.mouse.move(x0, y0); await p.mouse.down(); await p.mouse.move((x0 + x1) / 2, (y0 + y1) / 2, { steps: 4 }); await p.mouse.move(x1, y1, { steps: 4 }); await p.mouse.up(); await cho(150); };
      await p.click('[data-tool=rect]'); await keo(500, 200, 700, 300); let h = await hinh(); dung('laptop: vẽ xong vẫn cầm bút; Esc một lần thì thôi cầm bút', (await p.getAttribute('[data-tool=rect]', 'aria-pressed')) === 'true' && await (async () => { await p.keyboard.press('Escape'); return (await p.getAttribute('[data-tool=cursor]', 'aria-pressed')) === 'true' && await p.locator('#selbar').isVisible(); })()); dung('laptop: kéo chuột là có ô', h.length === 1 && chu(h[0]) === 'rect amber 1' && h[0].a.t < h[0].b.t && h[0].a.p > h[0].b.p); await chup(p, '113-laptop-o-chu-nhat');
      await p.keyboard.press('Escape'); await p.mouse.move(1430, 850); await cho(200); const a1 = await anhO(); await p.click('#bUndo'); await p.mouse.move(1430, 850); await cho(200); const a0 = await anhO(), k = await khac(a0, a1); await p.click('[data-tool=rect]'); await keo(500, 200, 700, 300); await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); h = await hinh(); dung('laptop: ô nằm đúng chỗ kéo (nhích theo nến gần nhất)', gan(k.x + R[0], 500, 6) && gan(k.x + k.w + R[0], 700, 6) && gan(k.y + R[1], 200, 2) && gan(k.y + k.h + R[1], 300, 2), JSON.stringify(k));
      const tay = async (x, y) => { await p.mouse.move(x, y); await cho(80); return p.evaluate(() => document.querySelector('#wrap').style.cursor || getComputedStyle(document.querySelector('#wrap')).cursor); }; const t = [await tay(600, 250), await tay(600, 200), await tay(500, 250)]; await p.mouse.click(600, 200); await cho(150); const chon = await p.locator('#selbar').isVisible(); dung('laptop: bấm cạnh ô để chọn', chon, t.join(' ')); await keo(600, 250, 640, 280); const m = (await hinh())[0]; dung('laptop: đang chọn, kéo trong lòng để dời', m.a.t > h[0].a.t && m.a.p < h[0].a.p); await p.keyboard.press('Delete'); await cho(100); dung('laptop: phím Delete xóa', (await hinh()).length === 0); await p.keyboard.press('Control+z'); await cho(100); dung('laptop: Ctrl+Z lấy lại', (await hinh()).length === 1);
      await p.click('[data-sym=xau]'); await cho(900); dung('ô của BTC không hiện bên vàng', (await p.evaluate(() => localStorage.getItem('btcusdt-binance-chart:v1:draw:xau'))) === null); sach('nhóm 18, laptop', p); await c.close();
    };
    const mauTP = async () => {
      for (const [ten, o, sang] of [['điện thoại', {}, true], ['laptop nền tối', { ...LAP, colorScheme: 'dark' }, false]]) {
        const { c, p } = await mo(o), m = await p.evaluate(() => { const r = getComputedStyle(document.documentElement), t = [...document.querySelectorAll('.bt tr:first-child th')], doi = x => { const d = document.createElement('i'); d.style.color = x; document.body.append(d); const c = getComputedStyle(d).color; d.remove(); return c; }; return { chu: t.map(x => x.textContent), mau: t.map(x => getComputedStyle(x).color), xanh: doi(r.getPropertyValue('--chu')), do: doi(r.getPropertyValue('--chd')) }; });
        dung(ten + ': TP B màu xanh, TP S màu đỏ', m.chu.join() === 'ATR,TP B,TP S' && m.mau[1] === m.xanh && m.mau[2] === m.do && m.xanh !== m.do && m.mau[0] !== m.xanh, JSON.stringify(m)); await p.locator('.bt').screenshot(ANH ? { path: path.join(ANH, '114-mau-tp-' + (sang ? 'sang' : 'toi') + '.png') } : {}); sach('nhóm 18, màu TP ' + ten, p); await c.close();
      }
    };
    await phan(18, { dienThoai, laptop, mauTP });
  };

  /* 19. từ bản 2.8: đồng bộ hai máy qua máy chủ trung chuyển. Máy chủ ở đây là giả: mỗi địa chỉ một kho trong bộ nhớ, soát chữ ký, giữ gói mới nhất của mỗi ngăn,
     có gói mới thì báo ngay cho mọi máy đang nối, đúng như máy chủ nostr thật */
  const nhom19 = async () => {
    const LAP = { viewport: { width: 1440, height: 860 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false, userAgent: undefined }, KD = 'btcusdt-binance-chart:v1:draw', K2 = 'btcusdt-binance-chart:v2', KB = 'trading-app:dong-bo';
    const { schnorr } = await import(path.join(DOCS, 'lib/noble-secp256k1-3.3.0.js')), bam256 = s => require('crypto').createHash('sha256').update(s).digest(), hexB = s => Uint8Array.from(Buffer.from(s, 'hex'));
    // T.tat: mọi máy chủ ngừng; T.hong: các máy chủ ngừng riêng; T.rac: máy chủ gởi kèm tin rác; T.goi: các gói đã nhận; T.xau: gói sai luật
    const tram = o => ({ kho: {}, noi: new Set(), tat: false, hong: [], rac: false, goi: [], xau: [], ...o });
    const khop = (f, e) => (!f.kinds || f.kinds.includes(e.kind)) && (!f.authors || f.authors.includes(e.pubkey)) && (!f.since || e.created_at >= f.since);
    const noiTram = (T, c) => c.routeWebSocket(/^wss:/, w => {
      const r = new URL(w.url()).host;
      if (T.tat || T.hong.includes(r)) { w.close(); return; }
      const kho = T.kho[r] = T.kho[r] || new Map(), q = { w, r, sub: new Map() }, gui = (q, x) => { try { q.w.send(typeof x === 'string' ? x : JSON.stringify(x)); } catch (e) { /* máy kia vừa đóng */ } };
      T.noi.add(q); w.onClose(() => T.noi.delete(q));
      w.onMessage(async m => {
        const a = JSON.parse(m);
        if (a[0] === 'REQ') {
          q.sub.set(a[1], a[2]);
          if (T.rac && a[1] === 'b') for (const x of ['khong phai json', '{"a":1}', ['NOTICE', 'chào'], ['EVENT', 'b', null], ['EVENT', 'b', { kind: 30078, pubkey: 'x', content: 'x', tags: [] }], ['EVENT', 'b', { id: 'r' + Math.random(), kind: 30078, pubkey: a[2].authors[0], content: 'AAAA' + Buffer.from(String(Math.random())).toString('base64'), tags: [['d', 'racrac']], created_at: 9e9 }], ['OK', 'khongco', false, 'x'], ['LẠ']]) gui(q, x);
          for (const e of [...kho.values()].filter(e => khop(a[2], e)).slice(0, a[2].limit || 99)) gui(q, ['EVENT', a[1], e]);
          gui(q, ['EOSE', a[1]]);
        } else if (a[0] === 'EVENT') {
          const e = a[1], id = bam256(JSON.stringify([0, e.pubkey, e.created_at, e.kind, e.tags, e.content])).toString('hex');
          if (id !== e.id || !(await schnorr.verifyAsync(hexB(e.sig), hexB(e.id), hexB(e.pubkey)))) { T.xau.push('chữ ký'); gui(q, ['OK', e.id, false, 'invalid: bad signature']); return; }
          if (!/^[A-Za-z0-9+/]+=*$/.test(e.content) || e.content.length > 60000 || e.tags.length !== 1 || !/^[0-9a-f]{16}$/.test(e.tags[0][1]) || Math.abs(e.created_at - Date.now() / 1000 - (T.lech || 0)) > 60) T.xau.push('gói lạ ' + JSON.stringify(e).slice(0, 200));
          if (/btc|xau|show|trading|điện thoại/i.test(Buffer.from(e.content, 'base64').toString('latin1'))) T.xau.push('lộ chữ');
          T.goi.push({ r, d: e.tags[0][1], dai: e.content.length, id: e.id, luc: Date.now() });
          const k = e.pubkey + e.tags[0][1], cu = kho.get(k);
          if (cu && (cu.created_at > e.created_at || (cu.created_at === e.created_at && cu.id <= e.id))) { gui(q, ['OK', e.id, cu.id === e.id, cu.id === e.id ? 'duplicate:' : 'replaced: have newer event']); return; }
          kho.set(k, e); gui(q, ['OK', e.id, true, '']);
          for (const x of T.noi) if (x.r === r) for (const [s, f] of x.sub) if (khop(f, e)) gui(x, ['EVENT', s, e]);
        }
      });
    });
    const cat = T => { T.tat = true; for (const q of [...T.noi]) q.w.close(); T.noi.clear(); }, noiLai = async (T, ...ps) => { T.tat = false; for (const p of ps) await p.evaluate(() => dispatchEvent(new Event('online'))); };
    // mở một máy. kho: bản lưu có sẵn từ trước khi lên 2.8
    // now: đồng hồ của máy và chợ giả đều đứng ở lúc đó rồi chạy tiếp, để LUNC đúng lúc có lệnh vào được (nhãn B ngày 29/12/2026)
    const may1 = async (T, o = {}, kho = {}, url = '', truoc, goc1 = URL0, now = 0) => {
      const C = choGia(), [c, p] = await moi(C, { viewport: { width: 384, height: 832 }, ...o }); await noiTram(T, c); if (truoc) await c.addInitScript(truoc);
      if (now) { T.lech ??= now - Date.now() / 1000; const nay = () => Math.floor(Date.now() / 1000 + T.lech); Object.defineProperty(C, 'now', { configurable: true, get: nay }); C.thayMa = MAF; C.thay = { [giay('2026-12-30')]: [giay('2026-12-30'), ...N30] }; await p.clock.install({ time: nay() * 1000 }); await tepToi(c, now); }
      await c.addInitScript(l => { if (location.protocol === 'about:') return; localStorage.setItem('trading-app:an-dong-cai', '1'); for (const k in l) if (localStorage.getItem(k) === null) localStorage.setItem(k, l[k]); }, kho);
      await p.goto(goc1 + url); await xong(p); await cho(700); return { C, c, p, T };
    };
    const rieng = (them = {}, p = {}) => JSON.stringify({ v: 2, def: 2, sym: 'btc', magnet: false, per: { btc: { tf: '1d', type: 'candle', show: { m: true, ml: false, rsi: true, vol: false, atr: true, dots: true, e13: true, imp: true, pk: true, tp: true, ...them }, p } } });
    const net = (id, a, b, them) => ({ id, type: 'line', pane: 'price', a: { t: giay(a[0]), p: a[1] }, b: { t: giay(b[0]), p: b[1] }, color: 'amber', w: 1, ...them });
    const hinh = (p, s = '') => p.evaluate(k => (JSON.parse(localStorage.getItem(k)) || { items: [] }).items, KD + s), ten = async (p, s) => (await hinh(p, s)).map(d => d.id).sort().join(' '), roi = (f, ms = 9000) => { const t = Date.now(); const thu = async () => { for (;;) { if (await f()) return true; if (Date.now() - t > ms) return false; await cho(120); } }; return thu(); };
    const chu = p => p.locator('#dbO').innerText().then(s => s.replace(/\s+/g, ' ')), nut = (p, s) => cham1(p, p.locator('#dbO button', { hasText: s }).first()), dong = async p => { await p.keyboard.press('Escape'); await cho(120); };
    const moDB = async p => { if (!(await p.locator('#pCai').isVisible())) { await p.keyboard.press('Escape'); await cham1(p, '#bCai'); } await cho(150); if (!(await p.locator('#dbO').isVisible())) await cham1(p, '#pCai [data-g=db] > summary'); await cho(400); };
    const tao = async p => { await moDB(p); await nut(p, 'Tạo mã ghép'); await p.locator('.dbm').waitFor({ timeout: 8000 }); await cho(300); return (await p.locator('.dbm').innerText()).trim(); };
    const nhap = async (p, ma) => { await moDB(p); await nut(p, 'Nhập mã'); await p.fill('.dbf input', ma); await nut(p, 'Ghép'); };
    const ghepXong = p => roi(async () => /Đã ghép với/.test(await chu(p)), 12000);
    const giong = async (a, b) => { const l = async p => { const o = await p.evaluate(([k, d]) => [JSON.parse(localStorage.getItem(k)), ...['', ':lunc', ':xau', ':xaup'].map(s => (JSON.parse(localStorage.getItem(d + s)) || { items: [] }).items)], [K2, KD]); for (const s in o[0].per) { delete o[0].per[s].tf; delete o[0].per[s].o.lg; } return JSON.stringify([o[0].per, o[0].magnet, o[0].luoi, o[0].an, ...o.slice(1).map(x => x.map(d => JSON.stringify(d)).sort())]); }; return (await l(a)) === (await l(b)); };
    // laptop A tạo mã, điện thoại B nhập mã, xong thì đóng bảng ở cả hai máy
    const cap = async (T, khoA, khoB, now) => { const [A, B] = await Promise.all([may1(T, LAP, khoA, '', undefined, URL0, now), may1(T, {}, khoB, '', undefined, URL0, now)]), ma = await tao(A.p); await nhap(B.p, ma); const x = await ghepXong(B.p), y = await ghepXong(A.p); if (!x || !y) dung('ghép được hai máy', false, await chu(A.p) + ' | ' + await chu(B.p)); await dong(A.p); await dong(B.p); return [A, B, ma]; };
    const keoChuot = async (p, x0, y0, x1, y1) => { await p.mouse.move(x0, y0); await p.mouse.down(); await p.mouse.move((x0 + x1) / 2, (y0 + y1) / 2, { steps: 3 }); await p.mouse.move(x1, y1, { steps: 3 }); await p.mouse.up(); await cho(120); };
    const het = async (ten, T, ...M) => { dung(ten + ': máy chủ chỉ thấy gói đã khóa mã, đúng chữ ký, đúng khuôn', !T.xau.length, T.xau.slice(0, 3).join(' ; ') || undefined); for (const m of M) { sach(ten, m.p); await m.c.close(); } };

    // ghép bằng cách gõ mã; hai bên đều có sẵn hình, thông số khác nhau
    const ghep = async () => {
      const T = tram(), [A, B] = await Promise.all([
        may1(T, LAP, { [K2]: rieng({ vol: true }, { rsi: 21 }), [KD]: JSON.stringify({ items: [net('a1', ['2026-10-01', 80000], ['2026-11-01', 90000])] }) }),
        may1(T, {}, { [K2]: rieng({ rsi: false, dots: false }, { rsi: 9 }), [KD]: JSON.stringify({ items: [net('b1', ['2026-10-10', 70000], ['2026-11-10', 60000], { type: 'arrow', color: 'red', w: 3.5 }), { ...net('cu', ['2026-09-01', 1], ['2026-09-09', 2]), pane: 'f' }] }), [KD + ':xau']: JSON.stringify({ items: [net('v1', ['2026-10-01', 4000], ['2026-11-01', 4100])] }) })]);
      await moDB(A.p); dung('chưa bật: không nối máy chủ nào, dòng Đồng bộ ghi chưa bật', !T.noi.size && !T.goi.length && /tự đổi theo/.test(await chu(A.p))); await cham1(A.p, '#pCai [data-g=db] > summary'); await cho(200); dung('thu gọn lại: ghi chưa bật', (await A.p.locator('#pCai [data-g=db] .gs').innerText()) === 'chưa bật');
      const ma = await tao(A.p); await chup(A.p, '120-dong-bo-laptop-ma'); dung('tạo mã: 12 ký tự chia ba cụm, có mã QR, chữ không lẫn (không I, L, O, U)', /^[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/.test(ma) && await A.p.locator('.dbqr svg').isVisible() && await A.p.evaluate(() => { const r = document.querySelector('.dbqr svg').getBoundingClientRect(), q = document.querySelector('#pCai').getBoundingClientRect(); return r.width >= 180 && q.bottom <= innerHeight; }), ma);
      await moDB(B.p); await chup(B.p, '121-dong-bo-dien-thoai'); await nut(B.p, 'Nhập mã'); const sai = ma.slice(0, -1) + (ma.endsWith('7') ? '8' : '7'); await B.p.fill('.dbf input', sai); await nut(B.p, 'Ghép'); await cho(300); dung('gõ sai một ký tự: báo ngay, chữ đã gõ còn đó để sửa', /Mã chưa đúng/.test(await chu(B.p)) && (await B.p.inputValue('.dbf input')) === sai, await chu(B.p)); await chup(B.p, '122-ma-sai');
      await B.p.fill('.dbf input', ma.toLowerCase().replace(/-/g, ' ')); await nut(B.p, 'Ghép'); const x = await ghepXong(B.p), y = await ghepXong(A.p); await chup(B.p, '123-da-ghep'); await chup(A.p, '124-laptop-da-ghep'); dung('gõ mã chữ thường, cách rời cũng được; hai máy đều báo đã ghép, đúng tên máy kia', x && y && /Đã ghép với máy tính/.test(await chu(B.p)) && /Đã ghép với điện thoại/.test(await chu(A.p)), await chu(A.p) + ' | ' + await chu(B.p));
      await roi(async () => (await ten(A.p)) === 'a1 b1' && (await ten(A.p, ':xau')) === 'v1'); dung('hình vẽ hai bên gộp lại, cả BTC lẫn vàng; hình cũ đã ẩn vẫn nằm yên ở máy của nó', (await ten(A.p)) === 'a1 b1' && (await ten(B.p)) === 'a1 b1 cu' && (await ten(A.p, ':xau')) === 'v1' && (await ten(B.p, ':xau')) === 'v1', await ten(A.p) + ' | ' + await ten(B.p));
      dung('chỉ báo, thông số lấy theo máy tạo mã, thấy ngay trên biểu đồ', (await dangBat(B.p)) === MACV && (await dangBat(A.p)) === (await dangBat(B.p)) && (await soRSI(B.p)) === '21' && (await soRSI(A.p)) === '21', await dangBat(B.p) + ' ' + await soRSI(B.p));
      // bảng Chỉ báo đang mở ở điện thoại mà laptop đổi: dòng nào bật thì lên trên, dòng nào tắt thì xuống nhóm Đang tắt, ô số đổi theo
      await dong(B.p); await B.p.tap('#bSet'); await cho(250); const hang = () => B.p.evaluate(() => ['#mucBat', '#mucTat'].map(b => [...document.querySelectorAll(b + ' > .psec')].filter(e => !e.hidden).map(e => e.dataset.g).join(' ')).join(' | ') + ' ' + document.querySelector('#p_r0').value), h0 = await hang(); await dong(A.p); await chiBao(A.p, 'dots'); const h1 = await roi(async () => (await hang()) === 'pk m fi ad rsi atr tp von e13 imp vol year | dots 21') ? '' : await hang(); await chiBao(A.p, 'dots');
      dung('bảng Chỉ báo đang mở mà máy kia đổi: dòng nào bật lên trên, dòng nào tắt xuống nhóm', h0 === 'pk m fi ad rsi atr tp von dots e13 imp vol year |  21' && !h1 && await roi(async () => (await hang()) === h0) && !(await B.p.locator('#pSet [data-g=tat]').isVisible()), h0 + ' ; ' + h1); await dong(B.p); await moDB(A.p); await moDB(B.p);
      await roi(async () => /Lần đồng bộ gần nhất: \d\d:\d\d/.test(await chu(B.p))); dung('có ghi giờ đồng bộ gần nhất; dòng thu gọn cũng ghi', /gần nhất: \d\d:\d\d\./.test(await chu(B.p)) && await (async () => { await cham1(B.p, '#pCai [data-g=db] > summary'); await cho(250); return /^đã ghép, \d\d:\d\d$/.test(await B.p.locator('#pCai [data-g=db] .gs').innerText()); })());
      await moDB(A.p); await nut(A.p, 'Hiện mã ghép'); await cho(400); dung('xem lại được mã để ghép thêm máy khác', (await A.p.locator('.dbm').innerText()).trim() === ma); const n = T.goi.length; await A.p.reload(); await B.p.reload(); await xong(A.p); await xong(B.p); await cho(7000); await moDB(A.p); dung('mở lại app: vẫn ghép; không sửa gì thì không gởi gì', /Đã ghép với điện thoại/.test(await chu(A.p)) && T.goi.length === n && await (async () => { await roi(async () => /gần nhất/.test(await chu(A.p))); return /gần nhất/.test(await chu(A.p)); })(), T.goi.length - n + ' gói ; ' + await chu(A.p));
      await het('nhóm 19, ghép', T, A, B);
    };

    // chỉnh bên này, bên kia đổi theo
    const chinh = async () => {
      const T = tram(), [A, B] = await cap(T), a = A.p, b = B.p, keo = await keoVoi(B.c, b), lau = []; const cung = async (viec, f) => { const t = Date.now(), ok = await roi(f); lau.push(Date.now() - t); dung(viec, ok); };
      await chiBao(b, 'rsi'); await cung('điện thoại tắt RSI: laptop mất ô RSI', async () => !/RSI/.test(await chuThich(a)) && (await dangBat(a)) === MAC.replace('rsi ', ''));
      await chiBao(a, 'rsi'); await chiBao(a, 'vol'); await cung('laptop bật RSI, khối lượng: điện thoại hiện theo', async () => (await dangBat(b)) === MACV && /RSI/.test(await chuThich(b)) && /Khối lượng/.test(await chuThich(b))); await chiBao(a, 'vol');
      await a.click('#bSet'); await a.click('#pSet [data-g=rsi] .gs'); await cho(200); await a.fill('#p_r0', '10'); await a.fill('#p_r1', '80'); await cho(500); await a.click('#pClose'); await cung('laptop đổi số RSI: điện thoại đổi theo', async () => (await soRSI(b)) === '10' && await b.evaluate(k => JSON.parse(localStorage.getItem(k)).per.btc.p.ob === 80, K2));
      await chiBao(b, 'ad'); await cung('điện thoại tắt A/D: laptop mất ô A/D', async () => !/A\/D/.test(await chuThich(a)) && (await dangBat(a)) === MAC.replace('ad ', '')); await a.click('#bSet'); await a.click('#pSet [data-g=fi] .gs'); await cho(200); await a.fill('#p_f0', '13'); await cho(500); await a.click('#pClose'); await cung('laptop đổi độ dài Force Index: điện thoại đổi theo', async () => /Force Index\s*13/.test(await b.locator('.lg .lr:has(.c-fi)').innerText()));
      await a.click('[data-tool=rect]'); await keoChuot(a, 600, 200, 760, 300); const o = (await hinh(a))[0]; await cung('laptop vẽ ô chữ nhật: điện thoại có đúng ô đó', async () => JSON.stringify(await hinh(b)) === JSON.stringify([o])); await a.click('#selbar [data-color=red]'); await a.click('#nets [data-w="3.5"]'); await cung('laptop đổi màu, đổi nét: điện thoại đổi theo', async () => { const h = (await hinh(b))[0]; return h.color === 'red' && h.w === 3.5; }); await chup(b, '125-o-tu-laptop'); await a.keyboard.press('Escape');
      await b.tap('[data-tool=hline]'); await b.touchscreen.tap(200, 300); await cho(200); await b.tap('[data-tool=cursor]'); const n = (await hinh(b)).find(d => d.type === 'hline'); await cung('điện thoại kẻ đường ngang: laptop có', async () => (await hinh(a)).some(d => d.id === n.id)); await keo(200, 300, 200, 360); const n2 = (await hinh(b)).find(d => d.id === n.id); await cung('điện thoại dời đường ngang: laptop dời theo', async () => n2.a.p < n.a.p && JSON.stringify((await hinh(a)).find(d => d.id === n.id)) === JSON.stringify(n2));
      // hoàn tác ở máy này chỉ lùi việc của máy này
      await a.click('#bUndo'); await cho(200); const u = await hinh(a); dung('laptop hoàn tác: lùi việc đổi nét của laptop, đường ngang của điện thoại còn nguyên', u.length === 2 && u.find(d => d.id === o.id).w === 1 && JSON.stringify(u.find(d => d.id === n.id)) === JSON.stringify(n2), JSON.stringify(u.map(d => d.type + ' ' + d.color + ' ' + d.w))); await cung('điện thoại cũng về nét cũ', async () => (await hinh(b)).find(d => d.id === o.id).w === 1);
      await b.tap('#bDel'); await cho(150); await cung('điện thoại xóa đường ngang: laptop mất theo', async () => (await ten(a)) === o.id); await a.click('#bUndo'); await a.click('#bUndo'); await cho(200); dung('laptop hoàn tác tiếp: không làm sống lại hình máy kia đã xóa', !(await hinh(a)).some(d => d.id === n.id), await ten(a)); await cung('hai máy vẫn y như nhau', () => giong(a, b));
      await a.click('[data-tool=line]'); await keoChuot(a, 500, 250, 650, 300); await a.click('[data-tool=arrow]'); await keoChuot(a, 520, 350, 680, 320); await a.keyboard.press('Escape'); await cung('vẽ liền hai hình: điện thoại đủ cả', async () => (await hinh(b)).length === (await hinh(a)).length && (await hinh(b)).length >= 2);
      await xoaHinh(b); await cung('điện thoại xóa tất cả: laptop trống', async () => !(await hinh(a)).length); await b.tap('#bUndo'); await cung('điện thoại hoàn tác: laptop có lại', async () => (await hinh(a)).length >= 2 && await giong(a, b));
      await a.click('[data-type=line]'); await a.click('#bLog'); await a.click('#bMag'); await cung('kiểu biểu đồ đường, thang log, nam châm: đổi theo', async () => (await b.getAttribute('[data-type=line]', 'aria-pressed')) === 'true' && (await b.getAttribute('#bLog', 'aria-pressed')) === 'true' && (await b.getAttribute('#bMag', 'aria-pressed')) === 'true');
      // bản 2.9: đường lưới là chung, màu đường giá thì riêng từng mã
      const luu2 = p => p.evaluate(k => { const o = JSON.parse(localStorage.getItem(k)); return [o.luoi, ...['btc', 'xaup', 'xau'].map(s => o.per[s].o.mau)].join(' '); }, K2); await a.click('#bCai'); await cho(150); await a.focus('#cLuoi'); for (let i = 0; i < 7; i++) await a.keyboard.press('ArrowRight'); await dong(a); await cung('laptop kéo đường lưới đậm lên: điện thoại đổi theo', async () => (await luu2(b)) === '60 ink ink ink');
      const D0 = await b.evaluate(() => { const r = document.querySelector('#chart').getBoundingClientRect(); return [r.left + r.width * .5, document.querySelector('.von').getBoundingClientRect().bottom + 4, r.top + r.height * .5]; });   /* dò từ dưới bảng nhập vốn, kẻo chạm trúng nút của bảng */
      for (let y = D0[1]; y < D0[2] && !(await b.locator('#selbar').isVisible()); y += 8) { await b.touchscreen.tap(D0[0], y); await cho(60); } await b.tap('#selbar [data-color=red]'); await cung('điện thoại đổi màu đường giá của BTC: laptop đổi theo, vàng thì không', async () => (await luu2(a)) === '60 red ink ink' && (await luu2(b)) === '60 red ink ink');
      await a.click('[data-sym=xaup]'); await cho(1300); await a.click('[data-tool=line]'); await keoChuot(a, 500, 250, 650, 300); await a.keyboard.press('Escape'); await cung('laptop vẽ trên XAUUSDT.P: điện thoại cất vào phần của XAUUSDT.P', async () => (await hinh(b, ':xaup')).length === 1 && !(await hinh(b, ':xau')).length); await a.click('[data-sym=btc]'); await cho(1000);
      // mỗi máy một kiểu: khung thời gian, mã đang xem
      await a.click('[data-tf="1w"]'); await cho(300); await a.click('[data-sym=xau]'); await cho(1200); await a.click('[data-tool=rect]'); await keoChuot(a, 600, 200, 760, 300); await a.keyboard.press('Escape'); await cung('laptop đang xem vàng, vẽ một ô: điện thoại cất vào phần của vàng', async () => (await hinh(b, ':xau')).length === 1); dung('điện thoại vẫn ở BTC, khung 1D; hình của BTC không lẫn sang vàng', (await b.locator('.lg .tt').first().textContent()).startsWith('BTCUSDT.P · 1D') && (await hinh(b)).every(d => d.type !== 'rect' || d.id === o.id) && (await hinh(a, ':xau')).length === 1, await b.locator('.lg .tt').first().textContent());
      await b.tap('[data-tool=hline]'); await b.touchscreen.tap(200, 330); await cho(200); const m = (await hinh(b)).pop(); await cung('điện thoại vẽ lên BTC lúc laptop đang xem vàng: laptop cất đúng chỗ', async () => (await hinh(a)).some(d => d.id === m.id) && (await hinh(a, ':xau')).length === 1); await a.click('[data-sym=btc]'); await cho(1000); await cung('laptop quay lại BTC: hai máy y như nhau', () => giong(a, b));
      await b.tap('#bSet'); await cho(150); await b.tap('#pReset'); await cho(200); await b.tap('#pClose'); await cung('Khôi phục mặc định ở điện thoại: laptop cũng về', async () => (await dangBat(a)) === MAC && (await soRSI(a)) === '14'); dung('đổi theo trong vài giây', Math.max(...lau) < 5000, lau.map(x => (x / 1000).toFixed(1)).join(' '));
      dung('bấm liền tay thì gộp lại, không gởi ào ào', new Set(T.goi.map(g => g.id)).size < 45, new Set(T.goi.map(g => g.id)).size + ' gói'); await het('nhóm 19, chỉnh qua lại', T, A, B);
    };

    // mất mạng, máy chủ mất dữ liệu, đóng mở app
    const mang = async () => {
      const T = tram({ hong: ['nostr.mom'] }), [A, B] = await cap(T), a = A.p, b = B.p; dung('một máy chủ hỏng: vẫn ghép được', true);
      cat(T); await cho(300); const soSo = async (p, x) => { await cham1(p, '#bSet'); await cho(120); await cham1(p, '#pSet [data-g=rsi] .gs'); await cho(350); await p.fill('#p_r0', x); await cho(450); await dong(p); };
      await a.click('[data-tool=line]'); await keoChuot(a, 500, 250, 650, 300); await a.keyboard.press('Escape'); await soSo(a, '10'); await chiBao(b, 'vol'); await b.tap('[data-tool=hline]'); await b.touchscreen.tap(200, 300); await cho(200); await soSo(b, '8'); await moDB(b); dung('mất mạng: vẫn chỉnh được, app ghi rõ chưa nối được', /Chưa nối được máy chủ/.test(await chu(b)) && (await hinh(a)).length === 1 && (await hinh(b)).length === 1, await chu(b)); await chup(b, '126-mat-mang'); await dong(b);
      await noiLai(T, a, b); dung('có mạng lại: gộp đủ hai bên; cùng một số mà hai máy đều sửa thì lấy bên sửa sau', await roi(async () => (await hinh(a)).length === 2 && (await hinh(b)).length === 2 && (await soRSI(a)) === '8' && (await soRSI(b)) === '8' && (await dangBat(a)).includes('vol') && await giong(a, b)), await soRSI(a) + ' ' + await soRSI(b));
      // laptop không báo có mạng lại (không có sự kiện online): tự nối lại sau vài giây
      cat(T); await cho(200); T.tat = false; dung('đứt giữa chừng thì tự nối lại', await roi(async () => new Set([...T.noi].map(q => q.r)).size >= 5 && T.noi.size >= 10, 9000), T.noi.size);
      // mọi máy chủ mất sạch dữ liệu
      cat(T); T.kho = {}; T.tat = false; await noiLai(T, a, b); dung('máy chủ mất sạch dữ liệu: hai máy tự gởi lại', await roi(async () => Object.values(T.kho).filter(k => k.size === 2).length >= 5, 14000), Object.values(T.kho).map(k => k.size).join(' '));
      // điện thoại đóng app, laptop sửa; điện thoại mở lại là thấy. Rồi ngược lại
      await b.goto('about:blank'); await a.click('[data-tool=rect]'); await keoChuot(a, 600, 200, 760, 300); await a.keyboard.press('Escape'); await chiBao(a, 'dots'); await cho(1500); await b.goto(URL0); await xong(b); dung('điện thoại mở lại app: nhận đủ những gì laptop sửa lúc điện thoại đóng', await roi(async () => (await hinh(b)).length === 3 && !(await dangBat(b)).includes('dots') && await giong(a, b)));
      await a.goto('about:blank'); await xoaHinh(b); await an(b, true); await cho(2500); dung('vừa sửa xong cất điện thoại ngay: vẫn kịp gởi, rồi thôi nối', T.noi.size === 0 && Object.values(T.kho).some(k => k.size === 2), T.noi.size); await a.goto(URL0); await xong(a); dung('laptop mở lại: hình đã xóa ở điện thoại không sống lại', await roi(async () => !(await hinh(a)).length)); await an(b, false); dung('mở điện thoại lên: nối lại ngay', await roi(async () => T.noi.size >= 8, 5000), T.noi.size);
      await het('nhóm 19, mất mạng', T, A, B);
    };

    // các đường ghép khác: đường dẫn trong mã QR, máy ảnh; mã không có ai; tắt đồng bộ
    const duong = async () => {
      const T = tram(), A = await may1(T, LAP), ma = await tao(A.p), B = await may1(T, {}, {}, '#ghep=' + ma); await cho(300);
      dung('mở app từ đường dẫn trong mã QR: hỏi lại, chưa ghép ngay; đường dẫn hết phần mã', /Ghép máy này với máy đang hiện mã/.test(await chu(B.p)) && (await chu(B.p)).includes(ma) && !(await B.p.evaluate(() => location.hash)) && !(await B.p.evaluate(k => localStorage.getItem(k), KB) || '').includes(ma.replace(/-/g, '')), await chu(B.p)); await chup(B.p, '127-hoi-ghep'); dung('mở đúng bảng Cài đặt, ngay phần đồng bộ', await B.p.locator('#pCai').isVisible() && !(await B.p.locator('#pSet').isVisible()) && await B.p.locator('#dbO').isVisible()); await nut(B.p, 'Ghép'); dung('đồng ý thì ghép', await ghepXong(B.p) && await ghepXong(A.p)); await dong(B.p); await dong(A.p);
      // máy ảnh: đóng giả máy đọc mã của Android
      const anhGia = `window.__qr = ''; window.BarcodeDetector = class { async detect() { return window.__qr ? [{ rawValue: window.__qr }] : []; } }; navigator.mediaDevices.getUserMedia = async () => { if (window.__cam) throw new Error('không cho'); const c = document.createElement('canvas'); c.width = c.height = 64; c.getContext('2d').fillRect(0, 0, 9, 9); window.__st = c.captureStream(5); setInterval(() => c.getContext('2d').fillRect(0, 0, 9, 9), 100); return window.__st; };`;
      const D = await may1(T, {}, {}, '', anhGia); await moDB(D.p); await chup(D.p, '129-dien-thoai-co-quet'); dung('điện thoại: nút Quét mã đứng đầu', (await D.p.locator('#dbO button').allInnerTexts()).join() === 'Quét mã,Nhập mã,Tạo mã ghép'); await nut(D.p, 'Quét mã'); await cho(500); const v = await D.p.locator('.dbv').isVisible(); await D.p.evaluate(() => { window.__qr = 'https://vi.wikipedia.org/'; }); await cho(400); const con = await D.p.locator('.dbv').isVisible(); await D.p.evaluate(m => { window.__qr = 'https://vtthinh28.github.io/trading/#ghep=' + m; }, ma); dung('quét mã bằng máy ảnh: gặp mã khác thì bỏ qua, gặp đúng mã thì ghép, máy ảnh tắt', v && con && await ghepXong(D.p) && await D.p.evaluate(() => window.__st.getTracks().every(t => t.readyState === 'ended')), v + ' ' + con);
      dung('ba máy cũng được', await roi(async () => { await moDB(A.p); return /Đã ghép với 2 máy khác/.test(await chu(A.p)); }), await chu(A.p)); await dong(A.p); await dong(D.p); await D.p.tap('[data-tool=hline]'); await D.p.touchscreen.tap(200, 300); dung('vẽ ở một máy, hai máy kia cùng có', await roi(async () => (await hinh(A.p)).length === 1 && (await hinh(B.p)).length === 1));
      const E = await may1(T, {}, {}, '', anhGia); await E.p.evaluate(() => { window.__cam = 1; }); await moDB(E.p); await nut(E.p, 'Quét mã'); await cho(500); dung('không cho dùng máy ảnh: chuyển qua gõ mã', /Chưa dùng được máy ảnh/.test(await chu(E.p)) && await E.p.locator('.dbf input').isVisible(), await chu(E.p)); await nut(E.p, 'Thôi'); await nut(E.p, 'Quét mã'); await E.p.evaluate(() => { window.__cam = 0; }); await dong(E.p); await moDB(E.p); await nut(E.p, 'Quét mã'); await cho(500); await dong(E.p); dung('đóng bảng lúc đang quét: máy ảnh tắt', await E.p.evaluate(() => window.__st.getTracks().every(t => t.readyState === 'ended')));
      // tắt đồng bộ ở điện thoại
      await moDB(B.p); await nut(B.p, 'Tắt đồng bộ'); await cho(200); const hoi = await chu(B.p); await chup(B.p, '128-hoi-tat'); await nut(B.p, 'Thôi'); await cho(200); const conGhep = /Đã ghép/.test(await chu(B.p)); await nut(B.p, 'Tắt đồng bộ'); await cho(200); await nut(B.p, 'Tắt đồng bộ'); await cho(1800); dung('tắt đồng bộ phải hỏi lại; bấm Thôi thì vẫn ghép', /vẫn còn đủ ở từng máy/.test(hoi) && conGhep && /Tạo mã ghép/.test(await chu(B.p)), hoi);
      const dB = await B.p.evaluate(k => JSON.parse(localStorage.getItem(k)).may, KB), dai = Object.values(T.kho).map(k => [...k.values()].filter(e => e.tags[0][1] === dB).map(e => e.content.length)).flat(); dung('ngăn của máy vừa tắt trên máy chủ bị ghi đè bằng gói rỗng', dai.length >= 5 && dai.every(x => x < 140), dai.join(' ')); await dong(B.p);
      await B.p.tap('[data-tool=hline]'); await B.p.touchscreen.tap(200, 380); await cho(1800); dung('tắt rồi thì hai bên không đổi theo nhau, hình cũ vẫn còn', (await hinh(B.p)).length === 2 && (await hinh(A.p)).length === 1 && await roi(async () => { await moDB(A.p); return /Đã ghép với điện thoại/.test(await chu(A.p)); }), await chu(A.p)); await dong(A.p);
      await nhap(B.p, ma); dung('ghép lại bằng mã cũ: lại gộp đủ', await ghepXong(B.p) && await roi(async () => (await hinh(A.p)).length === 2 && await giong(A.p, B.p))); await het('nhóm 19, các đường ghép', T, A, B, D, E);
    };

    const le = async () => {
      // mã đúng khuôn mà không có máy nào; không có mạng
      const T = tram(), X = await may1(tram(), LAP), ma = await tao(X.p), B = await may1(T); await X.c.close(); const t0 = Date.now(); await nhap(B.p, ma); await cho(500); const tim = await chu(B.p); dung('mã đúng khuôn nhưng không có máy nào: chờ 15 giây rồi báo, không ghép bậy', /Đang tìm máy kia/.test(tim) && await roi(async () => /Không thấy máy kia/.test(await chu(B.p)), 20000) && !(await B.p.evaluate(k => JSON.parse(localStorage.getItem(k) || '{}').ma, KB)) && T.noi.size === 0 && T.goi.length === 0, await chu(B.p) + ' ' + Math.round((Date.now() - t0) / 1000) + ' giây');
      await nut(B.p, 'Ghép'); await cho(400); await nut(B.p, 'Thôi'); await cho(300); dung('đang tìm mà bấm Thôi: thôi ngay', /Tạo mã ghép/.test(await chu(B.p)), await chu(B.p)); await het('nhóm 19, mã không có ai', T, B);
    };

    // tay đang kéo hình thì máy kia đổi: chờ thả tay; máy chủ gởi tin rác; hai cửa sổ cùng một máy
    const kho = async () => {
      const T = tram({ rac: true }), [A, B] = await cap(T), a = A.p, b = B.p; await b.tap('[data-tool=hline]'); await b.touchscreen.tap(200, 300); await cho(200); await b.tap('[data-tool=cursor]'); const n = (await hinh(b))[0]; dung('máy chủ gởi kèm tin rác: vẫn chạy', await roi(async () => (await hinh(a)).length === 1));
      const cdp = await B.c.newCDPSession(b), cham = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] }); await cham('touchStart', 200, 300); for (let i = 1; i <= 5; i++) { await cham('touchMove', 200, 300 + i * 6); await cho(16); } await chiBao(a, 'rsi'); await a.click('[data-tool=line]'); await keoChuot(a, 500, 250, 650, 300); await a.keyboard.press('Escape'); await cho(2200); const giua = await dangBat(b), hb = (await hinh(b)).length; for (let i = 6; i <= 10; i++) { await cham('touchMove', 200, 300 + i * 6); await cho(16); } await cham('touchEnd'); await cho(200);
      dung('tay đang kéo hình trên điện thoại: chưa đổi gì dưới tay, thả ra mới nhận', giua === MAC && hb === 1 && await roi(async () => !(await dangBat(b)).includes('rsi') && (await hinh(b)).length === 2 && (await hinh(b)).find(d => d.id === n.id).a.p < n.a.p && await giong(a, b)), giua + ' ' + hb);
      // laptop mở hai cửa sổ
      const a2 = await A.c.newPage(); a2.loi = []; a2.on('pageerror', e => a2.loi.push(String(e))); await a2.goto(URL0); await xong(a2); await cho(800); await a2.click('[data-tool=rect]'); await keoChuot(a2, 600, 200, 760, 300); await a2.keyboard.press('Escape'); const du = 3; dung('laptop mở hai cửa sổ: vẽ ở cửa sổ này, cửa sổ kia và điện thoại đều có', await roi(async () => (await a.evaluate(() => document.querySelector('#bClear').disabled)) === false && (await hinh(b)).length === du)); await a.click('[data-tool=line]'); await keoChuot(a, 520, 380, 700, 360); await a.keyboard.press('Escape'); dung('rồi vẽ ở cửa sổ kia: không đè mất hình của cửa sổ này', await roi(async () => (await hinh(b)).length === du + 1 && (await hinh(a)).length === du + 1), (await hinh(a)).length + ' ' + (await hinh(b)).length);
      await a2.click('[data-tool=arrow]'); await keoChuot(a2, 420, 380, 480, 330); await a2.keyboard.press('Escape'); await cho(200); await a.click('[data-tool=arrow]'); await keoChuot(a, 380, 380, 440, 330); await a.keyboard.press('Escape'); dung('hai cửa sổ vẽ sát nhau: đủ cả hai', await roi(async () => (await hinh(b)).length === du + 3 && (await hinh(a)).length === du + 3), (await hinh(a)).length + ' ' + (await hinh(b)).length); sach('nhóm 19, cửa sổ thứ hai', a2); await het('nhóm 19, chuyện khó', T, A, B);
    };

    // từ bản 3.0: mã nào đang tắt ở Cài đặt cũng đồng bộ
    const cung3 = async (a, b, viec) => dung('mã giao dịch: ' + viec, await roi(() => giong(a, b)));
    const ma = async () => {
      const T = tram(), [A, B] = await cap(T, {}, { [KD + ':xaup']: JSON.stringify({ items: [net('x1', ['2026-12-15', 3700], ['2026-12-20', 3600])] }) }), a = A.p, b = B.p, thanh = p => p.evaluate(() => [...document.querySelectorAll('.hdr [data-sym]')].filter(x => x.offsetWidth).map(x => x.dataset.sym + (x.getAttribute('aria-pressed') === 'true' ? '*' : '')).join(' ')), moMa = async p => { if (!(await p.locator('#pCai').isVisible())) { await cham1(p, '#bCai'); await cho(200); } if (!(await p.locator('.mas').isVisible())) { await cham1(p, '#pCai [data-g=ma] > summary'); await cho(200); } }, tich = async (p, s) => { await moMa(p); await cham1(p, `[data-ma=${s}]`); await cho(150); };
      await b.tap('[data-sym=xaup]'); await cho(1400); const t0 = await thanh(b); await tich(a, 'xaup'); await dong(a); dung('laptop tắt XAUUSDT.P lúc điện thoại đang xem mã đó: điện thoại mất nút theo, qua BTCUSDT.P, hình vẽ của mã đó còn', t0 === 'btc lunc xaup* xau' && await roi(async () => (await thanh(b)) === 'btc* lunc xau' && (await thanh(a)) === 'btc* lunc xau') && (await b.locator('.lg .tt').first().textContent()).startsWith('BTCUSDT.P') && (await ten(b, ':xaup')) === 'x1' && (await ten(a, ':xaup')) === 'x1', await thanh(b));
      await moMa(b); await tich(a, 'xau'); await tich(a, 'lunc'); await dong(a); const tichB = () => b.evaluate(() => [...document.querySelectorAll('[data-ma]')].map(c => (c.checked ? c.dataset.ma : '-') + (c.disabled ? '!' : '')).join(' ')); dung('điện thoại đang mở Cài đặt: dấu tích đổi theo, mã cuối cùng bị khóa', await roi(async () => (await tichB()) === 'btc! - - -'), await tichB()); await chup(b, '130-ma-tu-laptop');
      await tich(b, 'lunc'); await tich(b, 'xaup'); await tich(b, 'xau'); await dong(b); dung('điện thoại tích lại: laptop có lại đủ bốn mã', await roi(async () => (await thanh(a)) === 'btc* lunc xaup xau'), await thanh(a)); await cung3(a, b, 'hai máy y như nhau');
      // mất mạng, mỗi máy tắt một ít, gộp lại thành tắt hết: để lại BTC ở cả hai máy
      cat(T); await cho(300); await tich(a, 'lunc'); await tich(a, 'btc'); await cho(1200); await tich(a, 'xaup'); await dong(a); await tich(b, 'xau'); await dong(b); const m1 = [await thanh(a), await thanh(b)].join(' | '); await noiLai(T, a, b); dung('mỗi máy tắt một ít lúc mất mạng, gộp lại thành tắt hết: cả hai máy còn BTCUSDT.P', m1 === 'xau* | btc* lunc xaup' && await roi(async () => (await thanh(a)) === 'btc*' && (await thanh(b)) === 'btc*', 12000), [m1, await thanh(a), await thanh(b)].join(' | ')); await cung3(a, b, 'gộp xong hai máy y như nhau');
      await tich(b, 'lunc'); await tich(b, 'xaup'); await tich(b, 'xau'); await dong(b); await roi(async () => (await thanh(a)) === 'btc* lunc xaup xau'); await cho(1500);
      // máy kia lên bản 3.0 sau: bản lưu của nó chưa có phần này, đừng làm hiện lại mã đã tắt
      await b.goto('about:blank'); await tich(a, 'xaup'); await dong(a); await cho(1800); await b.goto(URL0 + 'manifest.webmanifest'); await b.evaluate(([kb, k2]) => { const o = JSON.parse(localStorage.getItem(kb)); for (const k in o.kv) if (/\.hien$/.test(k)) delete o.kv[k]; localStorage.setItem(kb, JSON.stringify(o)); const s = JSON.parse(localStorage.getItem(k2)); delete s.an; localStorage.setItem(k2, JSON.stringify(s)); }, [KB, K2]); await b.goto(URL0); await xong(b); dung('máy lên bản 3.0 sau: theo máy đã tắt, không làm hiện lại mã đó', await roi(async () => (await thanh(b)) === 'btc* lunc xau') && await (async () => { await cho(1500); return (await thanh(a)) === 'btc* lunc xau'; })(), [await thanh(b), await thanh(a)].join(' | ')); await cung3(a, b, 'rồi hai máy y như nhau');
      await het('nhóm 19, mã giao dịch', T, A, B);
    };
    // LUNC (từ 3.3). Máy tính đã lên bản mới, điện thoại còn ở bản 3.2 thật (lấy từ kho git): hai bên vẫn đồng bộ phần chung; điện thoại lên bản mới rồi thì nhận đủ phần của LUNC đã sửa từ trước
    const lunc = async () => {
      const cu = fs.mkdtempSync(path.join(require('os').tmpdir(), 'ban32b-')); require('child_process').execSync(`git archive 5ee0d21 docs | tar -x -C ${cu}`, { cwd: path.join(DOCS, '..') }); let goc1 = path.join(cu, 'docs');
      const rieng1 = http.createServer((q, s) => { const f = path.join(goc1, decodeURIComponent(new URL(q.url, 'http://x').pathname).slice(9) || 'index.html'); if (!f.startsWith(goc1) || !fs.existsSync(f)) { s.writeHead(404).end(); return; } s.writeHead(200, { 'content-type': LOAI[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' }).end(fs.readFileSync(f)); }); await new Promise(r => rieng1.listen(0, '127.0.0.1', r));
      const T = tram(), [A, B] = await Promise.all([may1(T, LAP), may1(T, {}, {}, '', undefined, `http://localhost:${rieng1.address().port}/trading/`)]), a = A.p, b = B.p, ban = () => b.evaluate(() => document.querySelector('#chuY').textContent.match(/Phiên bản ([\d.]+)\./)[1]).catch(() => ''), so1 = async p => p.evaluate(k => { const o = JSON.parse(localStorage.getItem(k)).per; return ['btc', 'lunc'].map(s => o[s] ? o[s].p.rsi + (o[s].show.vol ? ' vol' : '') : '-').join(' | '); }, K2);
      const ma = await tao(a); await nhap(b, ma); const g = await ghepXong(b) && await ghepXong(a), b0 = await ban(); await dong(a); await dong(b); await b.evaluate(() => navigator.serviceWorker.ready);
      // máy tính sửa LUNC: đổi số RSI, bật khối lượng, vẽ một ô; rồi kẻ một đường trên BTC
      await cham1(a, '[data-sym=lunc]'); await cho(1300); await a.click('#bSet'); await a.click('#pSet [data-g=rsi] .gs'); await cho(200); await a.fill('#p_r0', '7'); await cho(500); await a.click('#pClose'); await chiBao(a, 'vol'); await a.click('[data-tool=rect]'); await keoChuot(a, 500, 200, 640, 280); await a.keyboard.press('Escape'); await cham1(a, '[data-sym=btc]'); await cho(1300); await a.click('[data-tool=line]'); await keoChuot(a, 500, 250, 650, 300); await a.keyboard.press('Escape');
      const c1 = await roi(async () => (await hinh(b)).length === 1); await b.tap('[data-tool=hline]'); await b.touchscreen.tap(200, 330); await cho(200); const c2 = await roi(async () => (await hinh(a)).length === 2); dung('một máy ở bản mới, một máy còn ở bản 3.2: phần của BTC vẫn đồng bộ hai chiều, bản cũ không lỗi', g && b0 === '3.2' && c1 && c2 && !b.loi.length && (await hinh(a, ':lunc')).length === 1 && (await so1(a)) === '14 | 7 vol', [g, b0, c1, c2, await so1(a), ...b.loi].join(' ; '));
      goc1 = DOCS; let b1 = b0; for (let i = 0; i < 8 && (b1 === b0 || !b1); i++) { await b.reload().catch(() => {}); await xong(b); await cho(2500); b1 = await ban(); } const d1 = await roi(async () => (await hinh(b, ':lunc')).length === 1 && (await so1(b)) === '14 | 7 vol'); dung('điện thoại lên bản mới: nhận đủ hình, số, chỉ báo của LUNC mà máy tính đã sửa, không đè lên', b1 !== '3.2' && d1 && (await so1(a)) === '14 | 7 vol' && await giong(a, b), [b1, await so1(a), await so1(b)].join(' ; '));
      await cham1(b, '[data-sym=lunc]'); await cho(1300); await b.tap('[data-tool=hline]'); await b.touchscreen.tap(200, 300); await cho(200); await chup(b, '130-lunc-dong-bo'); dung('điện thoại vẽ trên LUNC: máy tính cất đúng vào phần của LUNC', await roi(async () => (await hinh(a, ':lunc')).length === 2) && (await hinh(a)).length === 2 && await roi(() => giong(a, b)));
      await het('nhóm 19, LUNC', T, A, B); rieng1.close(); rieng1.closeAllConnections(); fs.rmSync(cu, { recursive: true, force: true });
    };
    // máy kia còn ở một bản cũ thật (lấy từ kho git), rồi tự lên bản mới. Trả về { goc: địa chỉ của nó, len: gọi thì từ đó phát bản mới, don }
    const banCu = async (so, commit) => {
      const cu = fs.mkdtempSync(path.join(require('os').tmpdir(), 'ban' + so + 'b-')); require('child_process').execSync(`git archive ${commit} docs | tar -x -C ${cu}`, { cwd: path.join(DOCS, '..') }); let goc1 = path.join(cu, 'docs');
      const m = http.createServer((q, s) => { const f = path.join(goc1, decodeURIComponent(new URL(q.url, 'http://x').pathname).slice(9) || 'index.html'); if (!f.startsWith(goc1) || !fs.existsSync(f)) { s.writeHead(404).end(); return; } s.writeHead(200, { 'content-type': LOAI[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' }).end(fs.readFileSync(f)); }); await new Promise(r => m.listen(0, '127.0.0.1', r));
      const ban = p => p.evaluate(() => document.querySelector('#chuY').textContent.match(/Phiên bản ([\d.]+)\./)[1]).catch(() => '');
      return { goc: `http://localhost:${m.address().port}/trading/`, ban, len: async p => { const b0 = await ban(p); let b1 = b0; goc1 = DOCS; for (let i = 0; i < 8 && (b1 === b0 || !b1); i++) { await p.reload().catch(() => {}); await xong(p); await cho(2500); b1 = await ban(p); } return b1; }, don: () => { m.close(); m.closeAllConnections(); fs.rmSync(cu, { recursive: true, force: true }); } };
    };
    // số vốn, số tiền nạp, bật tắt bảng nhập vốn (từ 3.4): đổi bên này thì bên kia đổi theo; đang gõ thì không bị đè. Máy kia còn ở bản 3.3: không lỗi, không làm mất số; lên bản mới rồi thì nhận đủ
    const von = async () => {
      const T = tram(), [A, B] = await cap(T, {}, {}, T30), a = A.p, b = B.p, X = tayV(a, A.C), Y = tayV(b, B.C), so = async p => { const q = await docV(p); return q && q.von + '/' + q.nap; }; await X.sang('lunc'); await Y.sang('lunc');
      await X.go('1500'); const d1 = await roi(async () => (await so(b)) === '1.500/'); await Y.go('2.750,5'); await Y.go('300', 'Enter', 'nap'); const d2 = await roi(async () => (await so(a)) === '2.750,5/300'); dung('số vốn, số tiền nạp gõ ở máy này, máy kia hiện theo, cả hai chiều', d1 && d2, [await so(a), await so(b)].join(' '));
      await Y.go('88', ''); await X.go('4000'); await cho(1800); await b.keyboard.type('8'); await cho(100); const giua = await so(b); await b.keyboard.press('Enter'); dung('đang gõ dở mà máy kia đổi: gõ tiếp vẫn đúng; ai xong sau thì lấy của người đó', /8\/300$/.test(giua) && await roi(async () => (await so(a)) === (await so(b)) && (await so(a)) !== '/300'), giua + ' → ' + [await so(a), await so(b)].join(' '));
      await chiBao(b, 'von'); const d3 = await roi(async () => (await so(a)) === null); await chiBao(b, 'von'); dung('tắt, bật bảng ở điện thoại: laptop theo', d3 && await roi(async () => (await so(a)) !== null && await giong(a, b))); await het('nhóm 19, số vốn', T, A, B);
      const O = await banCu('33', 'c95501e'), T2 = tram(), [P, Q] = await Promise.all([may1(T2, LAP, {}, '', undefined, URL0, T30), may1(T2, {}, {}, '', undefined, O.goc, T30)]), x = P.p, y = Q.p, ma = await tao(x); await nhap(y, ma); const g = await ghepXong(y) && await ghepXong(x), b0 = await O.ban(y); await dong(x); await dong(y); await y.evaluate(() => navigator.serviceWorker.ready);
      const U = tayV(x, P.C); await U.sang('lunc'); await U.go('1200'); await U.sang('btc'); await y.tap('[data-tool=hline]'); await y.touchscreen.tap(200, 330); await cho(200); const c1 = await roi(async () => (await hinh(x)).length === 1); await cho(1500); const v1 = (await chungLuu(x))[0], b1 = await O.len(y), d4 = await roi(async () => (await chungLuu(y))[0] === 1200); dung('máy kia còn ở bản 3.3: vẫn đồng bộ hình, không lỗi, không làm mất số vốn; lên bản mới thì nhận số vốn', g && b0 === '3.3' && c1 && v1 === 1200 && b1 !== '3.3' && d4 && (await chungLuu(x))[0] === 1200 && !y.loi.length, [b0, b1, c1, v1, await chungLuu(y), ...y.loi].join(' ; '));
      await het('nhóm 19, số vốn với bản 3.3', T2, P, Q); O.don();
    };
    // các lệnh đã bấm Mở lệnh (từ 3.5): mở, đóng, bỏ, hoàn tác ở máy này thì máy kia theo; mất mạng thì nối lại là gộp đủ; ghép hai máy đều đang giữ lệnh thì gộp lại. Máy kia còn ở bản 3.4: không lỗi, không làm mất lệnh; lên bản mới thì nhận đủ
    const lenhMo = async () => {
      const T = tram(), [A, B] = await cap(T, nhoV(1000, 50), {}, T30), a = A.p, b = B.p, X = tayV(a, A.C), Y = tayV(b, B.C), cau = async p => { const q = await docV(p); return q ? q.K.map(k => k.cau).join(' / ') : ''; }, GIU = 'Đang giữ B từ 30/12', CO = 'Có lệnh B, vào được tới 7:00 1/1', la = (p, s) => roi(async () => (await cau(p)).startsWith(s)), cungLuu = async () => JSON.stringify(await lenhLuu(a)) === JSON.stringify(await lenhLuu(b)); await X.sang('lunc'); await Y.sang('lunc');
      await X.nut('Mở lệnh'); await X.nut('Đúng'); const m1 = await la(b, GIU) && await cungLuu(), v1 = await docV(b); await chup(b, '131-lenh-tu-laptop'); dung('mở lệnh ở laptop: điện thoại hiện đang giữ, cùng giá, cùng số lượng, cùng lời lỗ', m1 && v1.cau === (await docV(a)).cau && v1.nut === 'Đóng lệnh' && v1.cot.length === 6, v1.cau);
      await Y.nut('Đóng lệnh'); await Y.nut('Đã đóng'); const m2 = await la(a, KHONG); await Y.nut('Hoàn tác'); const m3 = await la(a, GIU); dung('đóng lệnh ở điện thoại: laptop về một dòng không có lệnh; Hoàn tác thì cả hai lại đang giữ', m2 && m3 && await cungLuu(), [m2, m3, await cau(a)].join(' '));
      await X.nut('Đóng lệnh'); await X.nut('Chưa vào'); const m4 = await la(b, CO); dung('bấm Chưa vào ở laptop: điện thoại cũng bỏ lệnh đã ghi, lại mời Mở lệnh', m4 && JSON.stringify(await lenhLuu(b)) === '{}' && JSON.stringify(await lenhLuu(a)) === '{}', await cau(b));
      cat(T); await cho(300); await X.nut('Mở lệnh'); await X.nut('Đúng'); await Y.go('70', 'Enter', 'nap'); await cho(900); const rieng = [await cau(a), await cau(b)].map(s => s.slice(0, 10)).join(' | '); await noiLai(T, a, b); const m5 = await la(b, GIU) && await roi(async () => (await chungLuu(a))[1] === 70), m6 = await cungLuu(); dung('mất mạng: máy này mở lệnh, máy kia sửa số tiền nạp; có mạng lại thì hai máy đủ cả hai việc', rieng === 'Đang giữ B | Có lệnh B,' && m5 && m6, [rieng, m5, m6].join(' ')); await cho(600);
      dung('mở lại app ở điện thoại: lệnh vẫn còn, hai máy y như nhau', await (async () => { await b.reload(); await xong(b); await cho(1500); return (await cau(b)).startsWith(GIU) && await cungLuu() && await giong(a, b); })(), await cau(b)); await het('nhóm 19, lệnh đã mở', T, A, B);
      // hai máy đều đã có lệnh từ trước khi ghép: gộp lại, không mất lệnh nào
      const gop = async () => { const L = LUNCB(), m = (n, them) => ({ S: L.S, tp: L.tp.map((g, i) => [i + 1, [20, 50, 30][i], g]), g: .0353, n, l: T30 - 60, x: 0, ...them }), S1 = { S: 90000, tp: [[1, 20, 45000], [2, 50, 40000], [3, 30, 35000]], g: 60000, n: .01, l: giay('2026-12-20T03:00Z'), x: 0 }, T1 = tram(), [C1, D1] = await cap(T1, { [KLENH]: JSON.stringify({ [LUNC29]: m(3000) }) }, { [KLENH]: JSON.stringify({ [LUNC29]: m(5000), [lenhCa('btc', -1, '2026-12-19')]: S1 }) }, T30), ok = await roi(async () => { const x = await lenhLuu(C1.p), y = await lenhLuu(D1.p); return Object.keys(x).length === 2 && Object.keys(y).length === 2 && x[LUNC29].n === y[LUNC29].n; }), x = await lenhLuu(C1.p); dung('ghép hai máy đều đang giữ lệnh: gộp đủ, lệnh trùng thì hai máy cùng một số', ok, JSON.stringify(Object.entries(x).map(([k, r]) => [k, r.n]))); await het('nhóm 19, gộp lệnh', T1, C1, D1); };
      const cu34 = async () => { const O = await banCu('34', 'b4bf85d'), T2 = tram(), [P, Q] = await Promise.all([may1(T2, LAP, nhoV(1000, 50), '', undefined, URL0, T30), may1(T2, {}, {}, '', undefined, O.goc, T30)]), x = P.p, y = Q.p, ma = await tao(x); await nhap(y, ma); const g = await ghepXong(y) && await ghepXong(x), b0 = await O.ban(y); await dong(x); await dong(y); await y.evaluate(() => navigator.serviceWorker.ready); const U = tayV(x, P.C); await U.sang('lunc'); await U.nut('Mở lệnh'); await U.nut('Đúng'); await cho(1200); await cham1(y, '.von input'); await y.keyboard.press('ControlOrMeta+a'); await y.keyboard.type('2000'); await y.keyboard.press('Enter'); const c1 = await roi(async () => (await chungLuu(x))[0] === 2000); await cho(1500); const l1 = await lenhLuu(x), n1 = (await chungLuu(x))[1], b1 = await O.len(y), d1 = await roi(async () => JSON.stringify(await lenhLuu(y)) === JSON.stringify(l1) && (await chungLuu(y))[1] === 50); await cham1(y, '[data-sym=lunc]'); await cho(1500); const v = await docV(y); dung('điện thoại còn ở bản 3.4: số vốn vẫn đồng bộ, không lỗi, không làm mất lệnh và số tiền nạp ở laptop; lên bản mới thì nhận đủ', g && b0 === '3.4' && c1 && Object.keys(l1).join() === LUNC29 && n1 === 50 && b1 !== '3.4' && d1 && v.cau.startsWith(GIU) && !y.loi.length, [b0, b1, c1, Object.keys(l1), n1, d1, v && v.cau, ...y.loi].join(' ; ')); await het('nhóm 19, lệnh với bản 3.4', T2, P, Q); O.don(); };
      await Promise.all([gop(), cu34()]);
    };
    await phan(19, { ghep, chinh, mang, duong, le, kho, ma, lunc, von, lenhMo });
  };

  /* 20. bản 2.9, đúng như app thật (mayThat): đủ nến từ ngày đầu của từng mã, đủ nhãn từ ngày có hợp đồng, chọn ngày xưa, XAUUSDT.P, ba mã khi mất mạng, lên từ bản 2.8 thật */
  const nhom20 = async () => {
    const LAP = { viewport: { width: 1440, height: 860 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false, userAgent: undefined }, DT = { viewport: { width: 384, height: 832 } };
    const MA = { btc: ['BTCUSDT', '2019-09-08', 'BTCUSDT.P'], xau: ['XAUUSD', '2003-05-05', 'XAUUSD'], xaup: ['XAUUSDT', '2025-12-11', 'XAUUSDT.P'] }, B0 = giay('2019-09-08'), KD = 'btcusdt-binance-chart:v1:draw', K2 = 'btcusdt-binance-chart:v2';
    const mo = async (o, kho = {}, C = choGia(), url = URL1, sw = 'block') => { const [c, p] = await moi(C, { serviceWorkers: sw, ...o }); await c.addInitScript(GHI, kho); await p.goto(url); await xong(p); await cho(700); return { C, c, p, bam: s => cham1(p, s) }; };
    const yenMa = async (p, s) => { await cho1(p, s => document.querySelector(`[data-sym=${s}]`).getAttribute('aria-pressed') === 'true' && document.querySelector('#load').hidden && !document.querySelector('#upd').classList.contains('busy'), s, 15000); await cho(600); };
    const yenKhung = async (p, t) => { await cho1(p, t => document.querySelector(`[data-tf="${t}"]`).getAttribute('aria-pressed') === 'true' && document.querySelector('#load').hidden, t, 12000); await cho(500); };
    // các nến ngày phải có của một mã, từ ngày đầu được hiện tới nến đang chạy
    const nenNgayDu = (C, s) => { const [f, d0] = MA[s], g = goc[f].rows, R = g.filter(r => r[0] >= giay(d0)); if (s === 'xau') { const nay = vCuoi(C.now); for (let d = g.at(-1)[0]; d < nay;) { d = vSau(d); R.push(nenVang(C, d)); } } else for (let d = g.at(-1)[0] + DAY; d <= C.now; d += DAY) R.push(nen(C, f, d)); return R; };
    const gopRieng = (R, tf) => { const M = new Map(); for (const r of R) { const d = new Date(r[0] * 1000), k = tf === '1w' ? r[0] - (d.getUTCDay() + 6) % 7 * DAY : tf === '1M' ? Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) / 1000 : r[0], q = M.get(k); if (!q) M.set(k, [k, ...r.slice(1, 5)]); else { q[2] = Math.max(q[2], r[2]); q[3] = Math.min(q[3], r[3]); q[4] = r[4]; } } return [...M.values()]; };
    // các nến đang có trên biểu đồ, nến nào nằm lọt ra ngoài ô giá, đoạn đang xem
    const docNen = p => p.evaluate(() => { const P = __bd.panes()[0], s = P.getSeries().find(s => s.seriesType() === 'Candlestick'), D = s.data(), h = P.getHeight(), r = __bd.timeScale().getVisibleLogicalRange(); let ngoai = 0, so = 0; const N = []; D.forEach((x, i) => { if (x.open === undefined) return; N.push([typeof x.time === 'number' ? x.time : 0, x.open, x.high, x.low, x.close]); so = i; if (s.priceToCoordinate(x.high) < -1 || s.priceToCoordinate(x.low) > h + 1) ngoai++; }); return { N, ngoai, tu: r.from, den: r.to, cuoi: so }; });
    const lech = (a, b) => { if (a.length !== b.length) return 'số nến ' + a.length + ' khác ' + b.length; for (let i = 0; i < a.length - 1; i++) for (let k = 0; k < 5; k++) if (Math.abs(a[i][k] - b[i][k]) > 1e-6 * Math.abs(b[i][k])) return 'nến ' + i + ' ' + JSON.stringify(a[i]) + ' khác ' + JSON.stringify(b[i]); return ''; };   // bỏ nến đang chạy

    // bấm Tất cả ở từng mã, từng khung: đúng nến đầu, đúng số nến, đúng giá, thấy hết trong ô
    const nenDu = ten => async () => {
      const { C, c, p, bam } = await mo(ten === 'laptop' ? LAP : DT), ra = [], sai = [];
      for (const s of ['btc', 'xau', 'xaup']) {
        if (s !== 'btc') { await bam(`[data-sym=${s}]`); await yenMa(p, s); }
        for (const tf of ['1d', '1w', '1M']) {
          await bam(`[data-tf="${tf}"]`); await yenKhung(p, tf); await bam('[data-range="all"]'); await cho(500);
          const o = await docNen(p), m = gopRieng(nenNgayDu(C, s), tf), l = lech(o.N, m); ra.push(`${s} ${tf} ${o.N.length} nến từ ${vn(o.N[0][0])}`);
          if (l || o.ngoai || o.tu > .5 || o.den < o.cuoi - .5) sai.push([s, tf, l, 'ngoài ô ' + o.ngoai, o.tu.toFixed(1), o.den.toFixed(1), o.cuoi].join(' '));
          if (tf === '1d' || s === 'xaup') await chup(p, `200-${ten}-${s}-${tf}`);
        }
        await bam('[data-tf="1d"]'); await yenKhung(p, '1d');
      }
      dung(`${ten}, Tất cả: ba mã, ba khung đều đủ nến từ ngày đầu, đúng giá, thấy hết trong ô`, !sai.length, sai.join(' ; ') || ra.join(' ; ')); sach('nhóm 20, đủ nến, ' + ten, p); await c.close();
    };

    // đủ 23 nhãn từ 8/9/2019: đúng nến, không đè nhau, bấm vào kể đúng lệnh
    const nhanDu = (ten, o, kieu) => async () => {
      const { c, p, bam } = await mo(o), rows = goc.BTCUSDT.rows, hang = d => rows.find(r => r[0] === giay(d)), chi = d => (giay(d) - B0) / DAY, so = () => soNhanVe(p, LENH, false, chi, hang), kq = [];
      await bam('[data-range="all"]'); await cho(500); let q = await so(); kq.push(['nến', q]); await chup(p, '201-nhan-' + ten);
      if (kieu) { await bam('#bLog'); await cho(400); q = await so(); kq.push(['log', q]); await chup(p, '202-nhan-log-' + ten); await bam('#bLog'); await bam('[data-type=line]'); await cho(400); q = await so(); kq.push(['đường', q]); await bam('[data-type=candle]'); await cho(400); }
      dung(`${ten}: đủ ${LENH.length} nhãn từ 8/9/2019, đúng nến, không nhãn nào đè nhãn nào`, kq.every(([, q]) => q.ok && q.thay === LENH.length), kq.map(([t, q]) => t + ' ' + q.thay + ' ' + q.sai).join(' ; '));
      const R = await p.evaluate(() => { const r = document.querySelector('#chart').getBoundingClientRect(); return [r.left, r.top]; }), loi = []; let n = 0; q = await so();
      for (const [i, e] of LENH.entries()) {   // bấm đúng nhãn của từng lệnh, kể cả nhãn xếp chồng
        const t = q.M[i]; if (o === DT) await p.touchscreen.tap(R[0] + t.x, R[1] + t.y); else await p.mouse.click(R[0] + t.x, R[1] + t.y); await cho(620); const k = await p.locator('#hint').innerText(); if (k !== ke(e)) loi.push(nm(e[0], 1) + ': ' + k); else n++;
      }
      dung(`${ten}: bấm từng nhãn kể đúng cả ${LENH.length} lệnh`, !loi.length && n === LENH.length, loi.join(' ; ') || undefined);
      await bam('#bHelp'); await cho(200); const hd = await p.locator('#helpPk').textContent(); await p.keyboard.press('Escape'); dung(`${ten}: Hướng dẫn ghi kết quả từ ngày có hợp đồng`, hd.startsWith('Kết quả giao dịch tính từ 8/9/2019 tới ') && hd.includes(`: ${LENH.length} lệnh đã xong trên khung 1D (nến ngày), ${LENH.length} lời, 0 lỗ. Đây là số trên giá cũ`), hd);
      sach('nhóm 20, nhãn, ' + ten, p); await c.close();
    };

    // bảng chọn ngày: năm đầu, tháng đầu của từng mã; ngày nào có nến thì bấm được; nhảy tới ngày xưa
    const lich = async () => {
      const { C, c, p, bam } = await mo(DT), sai = [], ra = [], XA = { btc: ['2020-03-12', 2020, 3], xau: ['2003-05-08', 2003, 5], xaup: ['2025-12-24', 2025, 12] };
      for (const s of ['btc', 'xau', 'xaup']) {
        if (s !== 'btc') { await bam(`[data-sym=${s}]`); await yenMa(p, s); } const R = nenNgayDu(C, s), co = new Set(R.map(r => r[0])), [xa, xn, xt] = XA[s];
        await bam('#bNgay'); await cho(250); const nam = await p.evaluate(() => [...document.querySelector('#nNam').options].map(o => +o.value)), d0 = new Date(R[0][0] * 1000);
        await p.selectOption('#nNam', String(d0.getUTCFullYear())); await cho(100); await p.selectOption('#nThang', String(d0.getUTCMonth() + 1)); await cho(150);
        const o = await p.evaluate(() => ({ truoc: document.querySelector('#nTruoc').disabled, thang: [...document.querySelector('#nThang').options].filter(o => !o.disabled).map(o => +o.value)[0], ngay: [...document.querySelectorAll('#nO button')].filter(b => b.style.visibility !== 'hidden' && !b.disabled).map(b => +b.dataset.d) })), z = Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth() + 1, 1) / 1000, mong = [...co].filter(t => t < z);
        if (nam[0] !== d0.getUTCFullYear() || nam.at(-1) !== new Date(C.now * 1000).getUTCFullYear() || !o.truoc || o.thang !== d0.getUTCMonth() + 1 || o.ngay.join() !== mong.join()) sai.push(s + ' tháng đầu ' + JSON.stringify([nam[0], nam.at(-1), o.truoc, o.thang, o.ngay.length, mong.length]));
        await p.selectOption('#nNam', String(xn)); await cho(80); await p.selectOption('#nThang', String(xt)); await cho(100); if (s === 'xau') await chup(p, '203-chon-ngay-2003'); await bam(`#nO button[data-d="${giay(xa)}"]`); await cho(900);
        const v = await p.evaluate(t => { const s = __bd.panes()[0].getSeries().find(s => s.seriesType() === 'Candlestick'), i = s.data().findIndex(x => x.time === t), r = __bd.timeScale().getVisibleLogicalRange(); return [i, r.from, r.to, s.priceToCoordinate(s.data()[i].close), __bd.panes()[0].getHeight(), document.querySelector('.lg').innerText.split('\n')[0]]; }, giay(xa)); if (!(v[0] >= v[1] && v[0] <= v[2] && v[3] > 0 && v[3] < v[4])) sai.push(s + ' nhảy tới ' + xa + ' ' + JSON.stringify(v)); ra.push(`${s} ${nam.length} năm từ ${nam[0]}, tới ${nm(xa, 1)} được`);
        if (s === 'xau') await chup(p, '204-vang-2003'); const lac = await p.evaluate(([s, a, z, co]) => { const S = new Set(co), l = []; for (let d = a; d <= z; d += 86400) if (Nen.coNen(s, d) !== S.has(d)) l.push(d); return l; }, [s, R[0][0], R.at(-1)[0], [...co]]); if (lac.length) sai.push(`${s} lịch nghỉ lệch ${lac.length} ngày, như ` + vn(lac[0]));
        await bam('[data-range="all"]'); await cho(200);
      }
      dung('chọn ngày: mã nào cũng mở từ tháng đầu có nến, ngày nghỉ thì mờ, nhảy tới được ngày xưa', !sai.length, sai.join(' ; ') || ra.join(' ; ')); sach('nhóm 20, chọn ngày', p); await c.close();
    };

    // XAUUSDT.P: chú thích, bảng Chỉ báo, khung tháng còn ít nến, hình vẽ riêng, lúc không vào được Futures
    const hopDong = async () => {
      const { C, c, p, bam } = await mo(LAP); await bam('[data-sym=xaup]'); await yenMa(p, 'xaup'); const dau = () => p.evaluate(() => [...document.querySelectorAll('.lg')[0].querySelectorAll('.lr')].map(r => r.innerText).join(' ').replace(/\s+/g, ' ')), g = nen(C, 'XAUUSDT', ngay(C.now));
      dung('XAUUSDT.P: tên, nguồn Binance, giá đang chạy của hợp đồng', /^XAUUSDT\.P · 1D · Binance /.test(await dau()) && (await giaDong(p)) === so(g[4]) && C.goi.some(x => x.cua === 'fapi' && x.sym === 'XAUUSDT' && x.loai === '1d'), await giaDong(p) + ' ' + so(g[4]));
      await bam('#bSet'); await cho(200); const muc = await p.evaluate(() => [document.querySelector('#setHd').innerText, [...document.querySelectorAll('#pSet .psec')].filter(e => !e.hidden && e.dataset.g && e.dataset.g !== 'tat' && e.dataset.g !== 'db').map(e => e.dataset.g).sort().join(' ')]); await p.keyboard.press('Escape');
      dung('XAUUSDT.P: bảng Chỉ báo có Khối lượng, không có Lệnh phân kỳ', /^Chỉ báo của XAUUSDT\.P$/i.test(muc[0]) && / vol /.test(' ' + muc[1] + ' ') && !/ pk /.test(' ' + muc[1] + ' '), muc.join(' : ')); await chiBao(p, 'vol'); dung('XAUUSDT.P: bật khối lượng thì chú thích ghi theo XAU', /Khối lượng.*XAU/.test(await dau()), await dau()); await chiBao(p, 'vol');
      for (const tf of ['1w', '1M']) { await bam(`[data-tf="${tf}"]`); await yenKhung(p, tf); await bam('[data-range="all"]'); await cho(300); await chup(p, '205-xaup-' + tf); await p.mouse.move(700, 300); await cho(100); } dung('XAUUSDT.P khung tuần, tháng còn ít nến: không lỗi mã', !p.loi.length, p.loi.join(' | ') || undefined); await bam('[data-tf="1d"]'); await yenKhung(p, '1d');
      await bam('[data-tool=line]'); await p.mouse.move(500, 250); await p.mouse.down(); await p.mouse.move(600, 280, { steps: 3 }); await p.mouse.move(700, 300, { steps: 3 }); await p.mouse.up(); await cho(150); await p.keyboard.press('Escape'); const h = () => p.evaluate(k => ['', ':xau', ':xaup'].map(s => (JSON.parse(localStorage.getItem(k + s)) || { items: [] }).items.length).join(), KD); dung('hình vẽ trên XAUUSDT.P giữ riêng, không lẫn qua XAUUSD hay BTC', (await h()) === '0,0,1', await h());
      await bam('[data-sym=xau]'); await yenMa(p, 'xau'); const x1 = await p.locator('#bClear').isDisabled(); await bam('[data-sym=xaup]'); await yenMa(p, 'xaup'); dung('đổi mã rồi quay lại: hình của XAUUSDT.P còn đó, XAUUSD không có', x1 && !(await p.locator('#bClear').isDisabled())); await p.reload(); await xong(p); await cho(500); dung('mở lại app: vẫn ở XAUUSDT.P, còn hình', /^XAUUSDT\.P/.test(await dau()) && (await h()) === '0,0,1', await dau());
      sach('nhóm 20, XAUUSDT.P', p); await c.close();
      // không vào được Binance Futures: tạm tính theo chỉ số XAU-USD của OKX nhân với tỉ lệ ở nến đã đóng gần nhất
      const C2 = choGia(); C2.fapi = C2.www = 'chan'; const m2 = await mo(DT, { [K2]: JSON.stringify({ v: 2, def: 2, sym: 'xaup', magnet: false, per: {} }) }, C2), t = await tx(m2.p), gd = await giaDong(m2.p); await chup(m2.p, '206-xaup-tam-tinh');
      dung('không vào được Binance Futures: XAUUSDT.P tạm tính theo giá OKX, ghi rõ là tạm tính', /tạm tính/.test(t) && gd === so(g[4]), t + ' ' + gd + ' ' + so(g[4])); sach('nhóm 20, XAUUSDT.P tạm tính', m2.p); await m2.c.close();
    };

    // mở app một lần rồi mất mạng: cả ba mã vẫn mở được, đủ nến từ ngày đầu
    const matMang = async () => {
      const { c, p, bam } = await mo(DT, {}, choGia(), URL1, 'allow'); await p.evaluate(() => navigator.serviceWorker.ready); await cho(2500); await c.setOffline(true); for (const h of ['fapi.binance.com', 'www.binance.com', 'data-api.binance.vision', 'www.okx.com']) await c.route(`https://${h}/**`, r => r.abort('internetdisconnected'));
      await p.reload(); await cho1(p, () => document.querySelector('#load').hidden, null, 15000); await cho(900); const ra = [], sai = [];
      for (const s of ['btc', 'xau', 'xaup']) { if (s !== 'btc') { await bam(`[data-sym=${s}]`); await cho1(p, s => document.querySelector(`[data-sym=${s}]`).getAttribute('aria-pressed') === 'true' && document.querySelector('#load').hidden, s, 15000); await cho(900); } await bam('[data-range="all"]'); await cho(300); const o = await docNen(p); ra.push(s + ' ' + o.N.length + ' nến từ ' + vn(o.N[0][0])); if (o.N[0][0] !== giay(MA[s][1]) || o.N.length < goc[MA[s][0]].rows.filter(r => r[0] >= giay(MA[s][1])).length) sai.push(s); }
      dung('mất mạng: mở lại app vẫn đủ ba mã, đủ nến', !sai.length, [...sai, ...ra].join(' ; ')); sach('nhóm 20, mất mạng', p); await c.close();
    };

    // máy đang dùng bản 2.8 thật (lấy từ kho git) tự lên bản này: hình vẽ, thông số còn nguyên; hình vẽ ở năm 2023 thấy lại được
    const lenBan = async () => {
      const cu = fs.mkdtempSync(path.join(require('os').tmpdir(), 'ban28-')); require('child_process').execSync(`git archive 898597c docs | tar -x -C ${cu}`, { cwd: path.join(DOCS, '..') }); let goc1 = path.join(cu, 'docs');
      const rieng = http.createServer((q, s) => { const f = path.join(goc1, decodeURIComponent(new URL(q.url, 'http://x').pathname).slice(9) || 'index.html'); if (!f.startsWith(goc1) || !fs.existsSync(f)) { s.writeHead(404).end(); return; } s.writeHead(200, { 'content-type': LOAI[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' }).end(fs.readFileSync(f)); }); await new Promise(r => rieng.listen(0, '127.0.0.1', r));
      const net = (id, a, b, them) => ({ id, type: 'line', pane: 'price', a: { t: giay(a[0]), p: a[1] }, b: { t: giay(b[0]), p: b[1] }, color: 'red', w: 3.5, ...them });
      const HINH = { [KD]: JSON.stringify({ items: [net('nam2023', ['2023-03-01', 23000], ['2023-04-14', 30400]), net('nam2026', ['2026-08-27', 80000], ['2026-09-21', 86000], { type: 'arrow', color: 'blue' })] }), [KD + ':xau']: JSON.stringify({ items: [net('vang', ['2026-10-01', 4000], ['2026-11-02', 4100])] }) };
      const { c, p, bam } = await mo(LAP, HINH, choGia(), `http://localhost:${rieng.address().port}/trading/`, 'allow'), chua = () => p.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter(k => /^btcusdt-binance-chart:|^trading-app:/.test(k) && !/:nen:/.test(k)).sort().map(k => [k, localStorage.getItem(k)]))), ban = () => p.evaluate(() => document.querySelector('#chuY, #pHelp .src').textContent.match(/Phiên bản ([\d.]+)\./)[1]).catch(() => '');
      await p.evaluate(() => navigator.serviceWorker.ready); await cho(2500); const b0 = await ban(); await bam('#bSet'); await bam('#pSet [data-g=rsi] .gs'); await cho(200); await p.fill('#p_r0', '10'); await cho(500); await bam('#pClose'); await chiBao(p, 'vol'); await cho(400); const k0 = await chua(), ten0 = await p.evaluate(() => document.querySelector('.lg').innerText.split('\n')[0]);
      goc1 = DOCS; let b1 = b0; for (let i = 0; i < 8 && (b1 === b0 || !b1); i++) { await p.reload().catch(() => {}); await xong(p); await cho(2500); b1 = await ban(); } await cho(800); const k1 = await chua(), khac = Object.keys(k0).filter(k => k0[k] !== k1[k]);
      dung('từ bản 2.8 tự lên bản mới: hình vẽ, thông số trong máy còn nguyên từng chữ', b0 === '2.8' && b1 === fs.readFileSync(path.join(DOCS, 'sw.js'), 'utf8').match(/trading-([\d.]+)/)[1] && !khac.length, [b0, b1, ten0, ...khac.map(k => k + ': ' + k0[k] + ' → ' + k1[k])].join(' ').slice(0, 900));
      const bat = await dangBat(p), rs = await soRSI(p), ten1 = await p.evaluate(() => document.querySelector('.lg .tt').innerText.replace(/\s+/g, ' ')); dung('bản mới: tên BTCUSDT.P, RSI 10, khối lượng vẫn bật', /^BTCUSDT\.P · 1D · Binance/.test(ten1) && rs === '10' && / vol/.test(bat), [ten1.slice(0, 40), rs, bat].join(' ; '));
      await bam('#bNgay'); await cho(200); await p.selectOption('#nNam', '2023'); await p.selectOption('#nThang', '3'); await cho(100); await bam(`#nO button[data-d="${giay('2023-03-20')}"]`); await cho(900); await chup(p, '207-hinh-2023'); const mau = await p.evaluate(async ([anh, a, b]) => { const im = await createImageBitmap(await (await fetch('data:image/png;base64,' + anh)).blob()), cv = new OffscreenCanvas(im.width, im.height), g = cv.getContext('2d'); g.drawImage(im, 0, 0); const s = __bd.panes()[0].getSeries().find(s => s.seriesType() === 'Candlestick'), t = __bd.timeScale(), x0 = t.logicalToCoordinate(a[0]), y0 = s.priceToCoordinate(a[1]), x1 = t.logicalToCoordinate(b[0]), y1 = s.priceToCoordinate(b[1]); let n = 0; for (let i = 5; i < 95; i++) { const x = x0 + (x1 - x0) * i / 100, y = y0 + (y1 - y0) * i / 100; if ([-1, 0, 1].some(d => { const c = g.getImageData(Math.round(x), Math.round(y + d), 1, 1).data; return c[0] > 180 && c[1] < 110 && c[2] < 130; })) n++; } return n / 90; }, [(await p.locator('#chart').screenshot()).toString('base64'), [(giay('2023-03-01') - B0) / DAY, 23000], [(giay('2023-04-14') - B0) / DAY, 30400]]);
      dung('hình vẽ từ năm 2023 (bản 2.8 không hiện tới) nay thấy lại đúng chỗ', mau > .85, mau.toFixed(2)); await bam('[data-sym=xau]'); await yenMa(p, 'xau'); dung('vàng: hình cũ còn', !(await p.locator('#bClear').isDisabled()) && (await p.evaluate(() => document.querySelector('.lg .tt').innerText)).startsWith('XAUUSD · ')); sach('nhóm 20, lên từ bản 2.8', p); await c.close(); rieng.close(); rieng.closeAllConnections(); fs.rmSync(cu, { recursive: true, force: true });
    };
    await phan(20, { nenLap: nenDu('laptop'), nenDt: nenDu('điện thoại'), nhanLap: nhanDu('laptop', LAP, true), nhanToi: nhanDu('laptop nền tối', { ...LAP, colorScheme: 'dark' }), nhanDt: nhanDu('điện thoại', DT), lich, hopDong, matMang, lenBan });
  };

  /* 21. bản 2.9, những điều thầy nhờ lúc 12g40 và 12g45 ngày 30/12/2026: thùng rác hai mục, biểu đồ đường màu đen bấm vào thì đổi được màu, bảng Cài đặt với đường lưới,
     bảng ATR in đậm, thanh trên đủ chỗ ở mọi bề rộng, bỏ biểu tượng TradingView, mỗi mã một bộ chỉ báo */
  const nhom21 = async () => {
    const LAP = { viewport: { width: 1440, height: 860 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false, userAgent: undefined }, DT = { viewport: { width: 384, height: 832 } }, KD = 'btcusdt-binance-chart:v1:draw', K2 = 'btcusdt-binance-chart:v2';
    const mo = async (o, kho = {}, C = choGia()) => { const [c, p] = await moi(C, { serviceWorkers: 'block', ...o }); await c.addInitScript(GHI, kho); await p.goto(URL1); await xong(p); await cho(700); return { C, c, p, bam: s => cham1(p, s) }; };
    const sangMa = async (p, s) => { await cham1(p, `[data-sym=${s}]`); await cho1(p, s => document.querySelector(`[data-sym=${s}]`).getAttribute('aria-pressed') === 'true' && document.querySelector('#load').hidden && !document.querySelector('#upd').classList.contains('busy'), s, 15000); await cho(600); };
    const hinh = (p, s = '') => p.evaluate(k => (JSON.parse(localStorage.getItem(k)) || { items: [] }).items, KD + s), kho2 = p => p.evaluate(k => JSON.parse(localStorage.getItem(k)), K2);
    const net = (id, type, a, b, them) => ({ id, type, pane: 'price', a: { t: giay(a[0]), p: a[1] }, b: { t: giay(b[0]), p: b[1] }, color: 'amber', w: 1, ...them });
    const trongMan = (p, s) => p.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; }, s);
    // màu của một điểm trên biểu đồ (ngày, giá)
    const diem = async (p, t, g) => { const anh = (await p.locator('#chart').screenshot()).toString('base64'); return p.evaluate(async ([anh, t, g]) => { const im = await createImageBitmap(await (await fetch('data:image/png;base64,' + anh)).blob()), cv = new OffscreenCanvas(im.width, im.height), x = cv.getContext('2d'); x.drawImage(im, 0, 0); const s = __bd.panes()[0].getSeries().find(s => ['Candlestick', 'Line'].includes(s.seriesType()) && s.data().some(q => q.time === t)), i = s.data().findIndex(q => q.time === t), k = im.width / document.querySelector('#chart').getBoundingClientRect().width; return [...x.getImageData(Math.round(__bd.timeScale().logicalToCoordinate(i) * k), Math.round(s.priceToCoordinate(g) * k), 1, 1).data].slice(0, 3).join(); }, [anh, t, g]); };

    const thungRac = (ten, o) => async () => {
      const nay = Date.now(), id = (phut, d) => Math.round(nay - phut * 6e4).toString(36) + d, gio = phut => { const v = ms => new Date(ms + 7 * 36e5).toISOString(), a = v(nay - phut * 6e4), b = v(Date.now()); return (a.slice(0, 10) === b.slice(0, 10) ? '' : +a.slice(8, 10) + '/' + +a.slice(5, 7) + ' ') + a.slice(11, 16); };
      const BTC = [net(id(57600, 'aaaa'), 'line', ['2026-11-10', 80000], ['2026-12-04', 60000]), net(id(57597, 'bbbb'), 'hline', ['2026-12-04', 44000], ['2026-12-04', 44000]), net(id(95, 'gggg'), 'line', ['2026-11-20', 52000], ['2026-12-01', 50000]), net(id(12, 'cccc'), 'arrow', ['2026-12-08', 58000], ['2026-12-20', 50500], { color: 'red', w: 2 }), net(id(4, 'dddd'), 'rect', ['2026-12-10', 52000], ['2026-12-22', 45500], { color: 'teal', w: 3.5 })];
      const VANG = [net(id(300, 'vvvv'), 'line', ['2026-11-10', 4000], ['2026-12-04', 4200]), net(id(2, 'xxxx'), 'hline', ['2026-12-04', 4100], ['2026-12-04', 4100])], { c, p, bam } = await mo(o, { [KD]: JSON.stringify({ items: BTC }), [KD + ':xau']: JSON.stringify({ items: VANG }) });
      const muc = async () => { await bam('#bClear'); await cho(150); return (await p.locator('#pXoa .xd').allInnerTexts()).map(x => x.replace(/\s+/g, ' ')).join(' | '); }, ids = async s => (await hinh(p, s)).map(d => d.id.slice(8)).join(' '), nut = t => p.locator('#pXoa .tb', { hasText: t }), goc = () => diem(p, giay('2026-12-22'), 45500);
      const m0 = await muc(); await chup(p, '210-thung-rac-' + ten); dung(`${ten}, thùng rác: hai mục, ghi rõ mấy hình, vẽ lúc mấy giờ; nằm ngay trên nút, vừa màn hình`, m0 === `Xóa hình mới vẽ 2 hình, vẽ lúc ${gio(4)} | Xóa tất cả hình vẽ 5 hình của BTCUSDT.P, từ trước tới nay` && await trongMan(p, '#pXoa') && await p.evaluate(() => { const a = document.querySelector('#bClear').getBoundingClientRect(), b = document.querySelector('#pXoa').getBoundingClientRect(); return b.bottom <= a.top && a.top - b.bottom < 12 && b.left <= a.left + 1 && b.right >= a.right; }), m0);
      const g0 = await goc(); await bam(p.locator('#pXoa .xd').first()); await bam(nut('Xóa')); const con1 = (await hinh(p)).length, h1 = await p.locator('#pXoa p').innerText(), g1 = await goc(); await chup(p, '211-hoi-xoa-' + ten); dung(`${ten}: hỏi lại, bấm đúp thì chưa xóa; các hình sắp xóa hiện nút tròn ở góc`, h1 === 'Xóa 2 hình mới vẽ của BTCUSDT.P?' && con1 === 5 && g0 !== '255,255,255' && g1 === '255,255,255', [h1, con1, g0, g1].join(' ; '));
      await bam(nut('Thôi')); await cho(150); const g2 = await goc(); dung(`${ten}: bấm Thôi thì thôi, hình trở lại như thường`, !(await p.locator('#pXoa').isVisible()) && (await hinh(p)).length === 5 && g2.split(',').every((x, i) => Math.abs(x - g0.split(',')[i]) < 14), [await p.locator('#pXoa').isVisible(), (await hinh(p)).length, g0, g2].join(' ; ')); await xoaHinh(p, 0); const f = await p.locator('#hint').innerText();
      dung(`${ten}: chỉ xóa hai hình mới vẽ, hình cũ còn đủ; báo Hoàn tác`, (await ids()) === 'aaaa bbbb gggg' && f === 'Đã xóa 2 hình. Bấm Hoàn tác nếu lỡ tay.', await ids() + ' ; ' + f); await bam('#bUndo'); await cho(150); dung(`${ten}: hoàn tác thì đủ như cũ, hết dòng báo`, JSON.stringify(await hinh(p)) === JSON.stringify(BTC) && !(await p.locator('#hint').isVisible()));
      await xoaHinh(p, 0); const m2 = await muc(); await p.keyboard.press('Escape'); await cho(100); dung(`${ten}: lần sau thì tới lượt vẽ trước đó; phím Esc hay Quay lại thì đóng`, m2.startsWith(`Xóa hình mới vẽ 1 hình, vẽ lúc ${gio(95)} |`) && !(await p.locator('#pXoa').isVisible()) && (await hinh(p)).length === 3, m2);
      await sangMa(p, 'xau'); const m3 = await muc(); await p.keyboard.press('Escape'); await xoaHinh(p, 1); dung(`${ten}: đang xem vàng thì chỉ xóa hình của vàng, hình của BTC còn nguyên; hết hình thì nút mờ`, m3 === `Xóa hình mới vẽ 1 hình, vẽ lúc ${gio(2)} | Xóa tất cả hình vẽ 2 hình của XAUUSD, từ trước tới nay` && (await ids(':xau')) === '' && (await ids()) === 'aaaa bbbb gggg' && await p.locator('#bClear').isDisabled(), m3);
      await bam('#bUndo'); await cho(150); dung(`${ten}: hoàn tác bên vàng`, JSON.stringify(await hinh(p, ':xau')) === JSON.stringify(VANG)); await sangMa(p, 'btc'); await xoaHinh(p, 1); const het = await ids(); await p.reload(); await xong(p); await cho(400); dung(`${ten}: xóa tất cả của BTC; mở lại app vẫn vậy, vàng còn đủ`, het === '' && (await ids()) === '' && (await ids(':xau')) === 'vvvv xxxx' && await p.locator('#bClear').isDisabled()); sach('nhóm 21, thùng rác, ' + ten, p); await c.close();
    };

    const DEN = 'rgb(19, 23, 34)', XANH = 'rgb(41, 98, 255)', LA = 'rgb(8, 153, 129)';
    const duongGia = (ten, o) => async () => {
      const { c, p, bam } = await mo(o), mau = () => p.evaluate(() => { const s = __bd.panes()[0].getSeries().filter(s => s.seriesType() === 'Line').at(-1).options(); return s.color + ' ' + s.lineWidth; }), thanh = () => p.locator('#selbar').isVisible(), nho = async () => { const k = await kho2(p); return ['btc', 'xaup', 'xau'].map(s => k.per[s].o.mau).join(' '); };
      const cho3 = (k, d = 0) => p.evaluate(([k, d]) => { const r = document.querySelector('#chart').getBoundingClientRect(), s = __bd.panes()[0].getSeries().filter(s => s.seriesType() === 'Line' || s.seriesType() === 'Candlestick').at(-1), D = s.data(), i = D.length - 1 - k; return [r.left + __bd.timeScale().logicalToCoordinate(i), r.top + s.priceToCoordinate(D[i].value ?? D[i].close) + d]; }, [k, d]), cham = async (k, d) => { const [x, y] = await cho3(k, d); if (o === LAP) await p.mouse.click(x, y); else await p.touchscreen.tap(x, y); await cho(620); };
      await cham(10); dung(`${ten}: đang xem nến thì bấm vào nến không ra thanh màu`, !(await thanh())); await bam('[data-type=line]'); await cho(400); const m0 = await mau(), d = (await p.evaluate(() => __bd.panes()[0].getSeries().filter(s => s.seriesType() === 'Line').at(-1).data().at(-6))); await chup(p, '212-duong-den-' + ten); dung(`${ten}, biểu đồ đường: mặc định màu đen`, m0 === DEN + ' 2' && /^\d{1,2},\d{1,2},\d{1,2}$/.test(await diem(p, d.time, d.value)), m0 + ' ; ' + await diem(p, d.time, d.value));
      if (o === LAP) { const tay = async (k, d) => { const [x, y] = await cho3(k, d); await p.mouse.move(x, y); await cho(120); return p.evaluate(() => getComputedStyle(document.querySelector('#chart table')).cursor); }, t1 = await tay(10), t2 = await tay(10, 130); dung('laptop: rê vào đường thì con trỏ đổi thành bàn tay', t1 === 'pointer' && t2 !== 'pointer', t1 + ' ' + t2); }
      await cham(10); const o1 = await p.evaluate(() => [[...document.querySelectorAll('#selbar button')].filter(b => b.offsetWidth).map(b => b.dataset.color || b.id).join(), document.querySelector('#selbar [aria-pressed=true]').dataset.color, document.querySelector('#nets').hidden].join(' ')); await chup(p, '213-chon-duong-' + ten); dung(`${ten}: bấm vào đường: đường đậm lên, hiện năm màu, không có nút xóa`, await thanh() && o1 === 'blue,red,amber,teal,ink ink true' && (await mau()) === DEN + ' 3' && await trongMan(p, '#selbar'), o1 + ' ' + await mau());
      await bam('#selbar [data-color=blue]'); await cho(150); dung(`${ten}: chọn màu thì đổi ngay, chỉ nhớ cho BTCUSDT.P`, (await mau()) === XANH + ' 3' && (await nho()) === 'blue ink ink' && await thanh(), await nho()); await cham(10, o === LAP ? 130 : 90); dung(`${ten}: bấm chỗ khác thì cất thanh màu`, !(await thanh()) && (await mau()) === XANH + ' 2');
      await sangMa(p, 'xaup'); await bam('[data-type=line]'); await cho(400); const mp = await mau(); await cham(6); await bam('#selbar [data-color=teal]'); await cho(150); await p.keyboard.press('Escape'); await cho(100); const mp2 = await mau(), dongEsc = !(await thanh()); await sangMa(p, 'xau'); await bam('[data-type=line]'); await cho(400); const mx = await mau(); await sangMa(p, 'btc'); dung(`${ten}: BTC và vàng mỗi mã một màu riêng`, mp === DEN + ' 2' && mp2 === LA + ' 2' && dongEsc && mx === DEN + ' 2' && (await mau()) === XANH + ' 2' && (await nho()) === 'blue teal ink', [mp, mp2, mx, await nho()].join(' ; '));
      await p.reload(); await xong(p); await cho(500); const m4 = await mau(); for (const tf of ['1w', '1M', '1d']) { await bam(`[data-tf="${tf}"]`); await cho(500); if ((await mau()) !== XANH + ' 2') dung(`${ten}, khung ${tf}: giữ màu`, false, await mau()); } dung(`${ten}: mở lại app vẫn nhớ màu`, m4 === XANH + ' 2', m4);
      // hình vẽ nằm đè lên đường: bấm vào là chọn hình vẽ, đổi màu là đổi màu hình vẽ
      await bam('[data-tool=hline]'); { const [x, y] = await cho3(10); if (o === LAP) await p.mouse.click(x, y); else await p.touchscreen.tap(x, y); await cho(300); } await p.keyboard.press('Escape'); await cho(100); await cham(10); const xoaDuoc = await p.locator('#bDel').isVisible(); await bam('#selbar [data-color=red]'); await cho(150); const hv = (await hinh(p))[0]; await p.keyboard.press('Escape'); dung(`${ten}: hình vẽ nằm trên đường: bấm vào là chọn hình vẽ`, xoaDuoc && hv.color === 'red' && (await mau()) === XANH + ' 2', [xoaDuoc, hv && hv.color, await mau()].join(' ')); await xoaHinh(p, 1);
      await cham(10); await bam('[data-tool=arrow]'); await cho(100); const cam = !(await thanh()); await p.keyboard.press('Escape'); await cham(10); await bam('#bAn'); await cho(300); const an1 = !(await thanh()); await p.keyboard.press('Escape'); await cho(300); dung(`${ten}: cầm bút vẽ, ẩn toàn bộ thì cất thanh màu`, cam && an1 && !(await thanh()), [cam, an1].join(' '));
      await bam('#bSet'); await cho(150); await bam('#pReset'); await cho(300); await bam('#pClose'); dung(`${ten}: Khôi phục mặc định thì đường của mã đó về màu đen`, (await mau()) === DEN + ' 2' && (await nho()) === 'ink teal ink', await nho()); await p.emulateMedia({ colorScheme: 'dark' }); await cho(700); dung(`${ten}, nền tối: đường thành màu sáng cho dễ thấy`, (await mau()) === 'rgb(209, 212, 220) 2', await mau()); await chup(p, '214-duong-nen-toi-' + ten); sach('nhóm 21, biểu đồ đường, ' + ten, p); await c.close();
    };

    // Cài đặt: đường lưới đậm nhạt, đồng bộ; đường lưới là chung cho cả app
    const caiDat = (ten, o) => async () => {
      const { c, p, bam } = await mo(o), g = () => p.evaluate(() => { const g = __bd.options().grid, a = g.vertLines, b = g.horzLines; return a.color === b.color && a.visible === b.visible ? (a.visible ? a.color.match(/\d+/g).map(Number) : [-1]) : ['lệch']; }), gt = () => p.inputValue('#cLuoi'), phim = async k => { await p.focus('#cLuoi'); await p.keyboard.press(k); await cho(120); }, luu = async () => (await kho2(p) || {}).luoi, sat = (a, b, d) => a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) <= d);
      const g0 = await g(); await bam('#bCai'); await cho(250); await chup(p, '215-cai-dat-' + ten); const chu = (await p.locator('#pCai').innerText()).replace(/\s+/g, ' '); dung(`${ten}, Cài đặt: có mã giao dịch, đường lưới và đồng bộ, nằm gọn trong màn hình`, chu === 'Cài đặt Mã giao dịch cả bốn mã Đường lưới 25% Đồng bộ điện thoại, laptop chưa bật' && await trongMan(p, '#pCai') && await p.evaluate(() => { const q = document.querySelector('#pCai'), a = document.querySelector('#bCai').getBoundingClientRect(); return q.offsetHeight < 150 && q.getBoundingClientRect().top >= a.bottom; }), chu + ' ; cao ' + await p.evaluate(() => document.querySelector('#pCai').offsetHeight));
      dung(`${ten}: đường lưới lúc đầu nhạt như các bản trước`, (await gt()) === '25' && sat(g0, [240, 243, 250], 4), g0.join()); await phim('End'); const g1 = await g(), l1 = await luu(); await chup(p, '216-luoi-dam-' + ten); await phim('Home'); const g2 = await g(), l2 = await luu(); await chup(p, '217-luoi-tat-' + ten); for (let i = 0; i < 12; i++) await phim('ArrowRight'); const g3 = await g(); dung(`${ten}: kéo hết qua phải thì đậm, hết qua trái thì không còn lưới, ở giữa thì vừa; lưu liền`, sat(g1, [144, 153, 178], 3) && l1 === 100 && g2[0] === -1 && l2 === 0 && g3.every((x, i) => x < g0[i] && x > g1[i]) && (await luu()) === 60, [g0, g1, g2, g3].join(' | '));
      await bam('#cClose'); await cho(100); const dong1 = !(await p.locator('#pCai').isVisible()); await bam('#bCai'); await cho(150); await p.keyboard.press('Escape'); await cho(100); const dong2 = !(await p.locator('#pCai').isVisible()); await bam('#bCai'); await cho(150); await bam('#bCai'); await cho(150); const dong3 = !(await p.locator('#pCai').isVisible()); dung(`${ten}: đóng bằng dấu X, phím Esc, bấm lại nút`, dong1 && dong2 && dong3);
      const kq = []; for (const s of ['xaup', 'xau', 'btc']) { await sangMa(p, s); kq.push((await g()).join()); } await bam('[data-type=line]'); await cho(300); kq.push((await g()).join()); await bam('[data-type=candle]'); await cho(300); await p.reload(); await xong(p); await cho(500); kq.push((await g()).join()); await bam('#bCai'); await cho(150); dung(`${ten}: đường lưới chung cho ba mã, đổi kiểu, mở lại app vẫn vậy`, kq.every(x => x === g3.join()) && (await gt()) === '60', kq.join(' | ')); await p.keyboard.press('Escape');
      await p.emulateMedia({ colorScheme: 'dark' }); await cho(700); const t = await g(); dung(`${ten}, nền tối: lưới sáng hơn nền, theo cùng mức`, t.every((x, i) => x > [19, 23, 34][i] + 25 && x < 160), t.join()); sach('nhóm 21, Cài đặt, ' + ten, p); await c.close();
    };
    // số đường lưới lưu sai thì về như ban đầu, các thứ khác không bị ảnh hưởng
    const luoiSai = async () => { const ra = []; for (const x of ['abc', 250, -3, 12.5, null]) { const { c, p } = await mo(LAP, { [K2]: JSON.stringify({ v: 2, def: 2, sym: 'xau', magnet: true, luoi: x, per: { xau: { o: { mau: 'tím' } } } }) }); await cham1(p, '#bCai'); ra.push([await p.inputValue('#cLuoi'), await p.getAttribute('[data-sym=xau]', 'aria-pressed'), await p.getAttribute('#bMag', 'aria-pressed'), p.loi.length].join(' ')); await c.close(); } dung('số lưu sai: đường lưới về như ban đầu, thứ khác giữ nguyên', ra.every(x => x === '25 true true 0'), ra.join(' | ')); };

    // BTC và hai mã vàng: chỉ báo, số, khung, kiểu biểu đồ mỗi mã một bộ
    const rieng = async () => {
      const { c, p, bam } = await mo(DT), dat = async (k, g, v) => { await bam('#bSet'); await cho(150); await bam(`#pSet [data-g=${g}] .gs`); await cho(350); await p.fill(k, v); await cho(500); await bam('#pClose'); await cho(150); }, doc = async () => { await bam('#bSet'); await cho(200); const o = await p.evaluate(() => [document.querySelector('#setHd').textContent, [...document.querySelectorAll('#pSet [data-c]')].filter(x => x.checked).map(x => x.dataset.c).sort().join(' '), ...['#p_m0', '#p_r0', '#p_c0', '#p_d0', '#p_side'].map(s => document.querySelector(s).value), document.querySelector('[data-tf][aria-pressed=true]').dataset.tf, document.querySelector('[data-type][aria-pressed=true]').dataset.type, document.querySelector('#bLog').getAttribute('aria-pressed')].join(',')); await bam('#pClose'); await cho(100); return o; };
      await chiBao(p, 'rsi'); await dat('#p_m0', 'm', '8'); await bam('#bLog'); const b0 = await doc(); await sangMa(p, 'xaup'); const p0 = await doc(); await chiBao(p, 'vol'); await dat('#p_r0', 'rsi', '9'); await dat('#p_d0', 'dots', '3'); await bam('[data-tf="1w"]'); await cho(500); const p1 = await doc(); await sangMa(p, 'xau'); const x0 = await doc(); await chiBao(p, 'imp'); await dat('#p_c0', 'atr', '22'); await bam('[data-type=line]'); await cho(300); const x1 = await doc();
      dung('mỗi mã một bộ: BTC đã chỉnh mà vàng vẫn như ban đầu', b0 === 'Chỉ báo của BTCUSDT.P,ad atr dots e13 fi imp m pk tp von,8,14,26,2,short,1d,candle,true' && p0 === 'Chỉ báo của XAUUSDT.P,atr dots e13 imp m pk rsi tp von,12,14,26,2,short,1d,candle,false' && x0 === 'Chỉ báo của XAUUSD,atr dots e13 imp m pk rsi tp von,12,14,26,2,short,1d,candle,false', [b0, p0, x0].join(' ; '));
      const sau = []; for (const s of ['btc', 'xaup', 'xau']) { await sangMa(p, s); sau.push(await doc()); } await p.reload(); await xong(p); await cho(400); for (const s of ['btc', 'xaup', 'xau']) { await sangMa(p, s); sau.push(await doc()); } dung('chỉnh mã này thì hai mã kia không đổi, kể cả sau khi mở lại app', sau.slice(0, 3).join() === [b0, p1, x1].join() && sau.slice(3).join() === [b0, p1, x1].join() && p1 === 'Chỉ báo của XAUUSDT.P,atr dots e13 imp m pk rsi tp vol von,12,9,26,3,short,1w,candle,false' && x1 === 'Chỉ báo của XAUUSD,atr dots e13 m pk rsi tp von,12,14,22,2,short,1d,line,false', sau.join(' ; '));
      await sangMa(p, 'btc'); await bam('#bSet'); await cho(150); await bam('#pReset'); await cho(300); await bam('#pClose'); const kq = []; for (const s of ['btc', 'xaup', 'xau']) { await sangMa(p, s); kq.push(await doc()); } dung('Khôi phục mặc định của BTC không đụng tới hai mã vàng', kq[0].startsWith('Chỉ báo của BTCUSDT.P,' + MAC + ',12,14,26,2,short') && kq[1] === p1 && kq[2] === x1, kq.join(' ; ')); sach('nhóm 21, mỗi mã một bộ', p); await c.close();
    };

    // bảng ATR: chữ và số in đậm, cột ATR màu riêng; kể cả lúc rê vào nến đang giữ lệnh
    const bangDam = (ten, o) => async () => {
      const { c, p, bam } = await mo(o), kieu = () => p.evaluate(() => [...document.querySelectorAll('.bt tr')].map(r => [...r.children].filter(x => !x.hidden).map(x => { const c = getComputedStyle(x); return [c.fontWeight, c.color, x.textContent].join('/'); }))), xet = (K, tim) => K.length === 4 && K.flat().every(x => x.startsWith('700/')) && K.every(r => r[0].split('/')[1] === tim && r.slice(1).every(x => x.split('/')[1] !== tim));
      const k0 = await kieu(); dung(`${ten}, bảng ATR: số và chữ đều in đậm, cột ATR màu tím`, xet(k0, 'rgb(156, 39, 176)') && k0[0].map(x => x.split('/')[2]).join() === 'ATR,TP B,TP S', JSON.stringify(k0));
      if (o === LAP) { const [x, y] = await p.evaluate(t => { const r = document.querySelector('#chart').getBoundingClientRect(), s = __bd.panes()[0].getSeries().find(s => s.seriesType() === 'Candlestick'); return [r.left + __bd.timeScale().logicalToCoordinate(s.data().findIndex(q => q.time === t)), r.top + 300]; }, giay('2026-10-10')); await p.mouse.move(x, y); await cho(200); const k1 = await kieu(); await chup(p, '218-bang-atr-giu-lenh'); dung('bảng ATR lúc đang giữ lệnh: cũng in đậm, cột ATR màu tím', xet(k1, 'rgb(156, 39, 176)') && /TP S 28\/9/.test(k1[0][1]), JSON.stringify(k1)); await p.mouse.move(700, 20); }
      for (const s of ['xaup', 'xau']) { await sangMa(p, s); const k = await kieu(); if (!xet(k, 'rgb(156, 39, 176)')) dung(`${ten}, bảng ATR của ${s}`, false, JSON.stringify(k)); } const lt = await p.evaluate(() => { const b = document.querySelector('.bt').getBoundingClientRect(), l = [...document.querySelectorAll('.lg')][0].getBoundingClientRect(), P = __bd.panes()[0], w = __bd.timeScale().width(), r = document.querySelector('#chart').getBoundingClientRect(); return b.right <= r.left + w + 1 && b.left >= l.left && b.width < 150; }); dung(`${ten}: in đậm rồi bảng vẫn nhỏ, nằm trong ô giá`, lt);
      await p.emulateMedia({ colorScheme: 'dark' }); await cho(600); dung(`${ten}, nền tối: cũng vậy`, xet(await kieu(), 'rgb(206, 147, 216)')); sach('nhóm 21, bảng ATR, ' + ten, p); await c.close();
    };

    // thanh trên ở mọi bề rộng, mọi tình trạng của chữ Update: không nút nào mất, không đè nhau, chữ không bị cắt
    const thanhTren = async () => {
      const { c, p } = await mo({ ...LAP, viewport: { width: 1440, height: 800 } }), sai = [], ra = [];
      for (const [w, h] of [340, 350, 359, 360, 370, 375, 383, 384, 393, 400, 401, 411, 412, 430, 480, 481, 540, 600, 640, 641, 700, 767, 768, 820, 899, 900, 959, 960, 1023, 1024, 1063, 1064, 1100, 1200, 1280, 1366, 1440, 1920].map(w => [w, 800]).concat([[667, 375], [700, 360], [740, 360], [780, 360], [832, 384], [915, 412]])) {
        await p.setViewportSize({ width: w, height: h }); await cho(120);
        const q = await p.evaluate(() => {
          const loi = [], hop = s => { const r = document.querySelector(s).getBoundingClientRect(); return { s, l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width }; }, el = document.querySelector('#upd'), cu = el.innerHTML, chu = [];
          const ngay = d => `Update <b>${d}<span class="nam">/26</span></b>`, bao = (lop, dai, ngan) => `<span class="${lop}"> · <span class="lf">${dai}</span><span class="sf">${ngan}</span></span>`;
          const TT = { thuong: ngay('30/12'), nghi: ngay('26/12') + bao('nghi', 'đang nghỉ', 'nghỉ'), tam: ngay('30/12') + bao('late', 'giá tạm tính', 'tạm tính'), chua: ngay('30/12') + bao('late', 'chưa có giá mới', 'giá cũ') }, ten = s => s.replace(/\d/g, '0'); if (ten(cu) !== ten(TT.thuong)) loi.push('app viết khác: ' + cu);
          for (const k in TT) { el.innerHTML = TT[k]; const c = el.innerText.replace(/\s+/g, ' ').trim(); if (el.scrollWidth > el.clientWidth) loi.push(k + ' bị cắt ' + el.scrollWidth + '/' + el.clientWidth); if (k === 'thuong') { chu.push(c); if (c !== 'Update 30/12/26') loi.push('ghi ' + c); } if (k === 'nghi' && !(innerWidth < 360 ? /^Update · nghỉ$/ : /^Update 26\/12(\/26)? · (đang )?nghỉ$/).test(c) || k === 'tam' && !/^Update (30\/12(\/26)? )?· (giá )?tạm tính$/.test(c) || k === 'chua' && !/^Update (30\/12(\/26)? )?· (chưa có giá mới|giá cũ)$/.test(c)) loi.push(k + ' ghi ' + c); if (innerWidth >= 384 && innerHeight > 480 && !/\d\d\/12/.test(c)) loi.push(k + ' mất ngày: ' + c); }
          el.innerHTML = cu;
          const X = hop('#bSet'), Y = hop('#bCai'), Z = hop('#bReplay'); if (Math.abs(X.t - Y.t) > .6 || Y.l < X.r - .6 || Y.l > X.r + 2 || Z.l < Y.r || Y.w < 26) loi.push('nút Cài đặt không nằm kế bên nút Chỉ báo');
          const H = ['.head', '.top', '#upd', '#bHelp'].map(hop); for (const a of H) { if (a.w < 20 || a.l < -.5 || a.r > innerWidth + .5) loi.push(a.s + ' ngoài màn hình'); for (const b of H) if (a !== b && a.l < b.r - .6 && b.l < a.r - .6 && a.t < b.b - 6 && b.t < a.b - 6) loi.push(a.s + ' đè ' + b.s); }
          for (const s of ['.head', '.top']) { const e = document.querySelector(s); if (e.scrollWidth > e.clientWidth + 1) loi.push(s + ' phải cuộn'); } if (document.documentElement.scrollWidth > innerWidth) loi.push('trang rộng hơn màn hình'); if ([...document.querySelectorAll('.hdr .st')].filter(b => b.offsetWidth).length !== 4) loi.push('thiếu mã'); return { loi, chu: chu[0] };
        }); if (q.loi.length) sai.push(w + (h < 500 ? 'x' + h : '') + ': ' + q.loi.join(', ')); ra.push(w + ' ' + q.chu);
      }
      dung('thanh trên: từ 340 tới 1920 điểm đều đủ nút, không đè nhau, ghi đủ "Update 30/12/26"', !sai.length, sai.join(' ; ') || ra.filter((x, i) => !i || x.split(' ').slice(1).join() !== ra[i - 1].split(' ').slice(1).join()).join(' ; '));
      const thu = await p.evaluate(() => [...document.querySelectorAll('.hdr [data-sym]')].map(b => b.innerText.replace(/\s+/g, ' ').trim().replace(/^(₿|Au|L) ?/, '')).join(' ')); dung('các mã thầy giao dịch đứng trước, XAUUSD đứng sau', thu === 'BTCUSDT.P LUNC XAUUSDT.P XAUUSD', thu);
      // biểu tượng TradingView ở góc biểu đồ đã bỏ; tên và đường dẫn theo giấy phép nằm ở Hướng dẫn, mục Chú ý
      const lg = await p.evaluate(() => [document.querySelectorAll('#chart a, #chart [id*=attr-logo]').length, [...document.querySelectorAll('a[href*="tradingview.com"]')].map(a => a.closest('#chuY') ? 'chú ý' : 'chỗ khác').join(), /TradingView Lightweight Charts™, © 2026 TradingView, Inc\./.test(document.querySelector('#chuY').textContent)].join(' ')); dung('không còn biểu tượng TradingView trên biểu đồ; ghi tên thư viện trong mục Chú ý', lg === '0 chú ý true', lg);
      const cy = await p.evaluate(() => document.querySelector('#chuY').textContent.replace(/\s+/g, ' ')); dung('Chú ý: nguồn giá của từng mã, thứ Bảy Chủ nhật, giờ đóng nến, giờ lấy giá', /BTCUSDT\.P: giá hợp đồng tương lai trên Binance Futures, có nến từ ngày mở hợp đồng 8\/9\/2019/.test(cy) && /1000LUNCUSDT\.P: giá hợp đồng tương lai của 1000 LUNC trên Binance Futures\. Biểu đồ chỉ hiện từ 1\/12\/2026, .*9\/9\/2022/.test(cy) && /XAUUSDT\.P: .*Binance Futures, .*11\/12\/2025/.test(cy) && /XAUUSD: .*5\/2003.*Dukascopy.*OKX/.test(cy) && /Thứ Bảy, Chủ nhật: .*vẫn chạy.*XAUUSD nghỉ/.test(cy) && /7 giờ sáng.*5 giờ sáng, mùa hè 4 giờ sáng/.test(cy) && /Giá đang xem lấy lúc \d\d:\d\d:\d\d ngày \d+\/\d+\/\d{4}, giờ Việt Nam/.test(cy), cy); sach('nhóm 21, thanh trên', p); await c.close();
    };
    await phan(21, { racLap: thungRac('laptop', LAP), racDt: thungRac('điện thoại', DT), duongLap: duongGia('laptop', LAP), duongDt: duongGia('điện thoại', DT), caiLap: caiDat('laptop', LAP), caiDt: caiDat('điện thoại', DT), luoiSai, rieng, atrLap: bangDam('laptop', LAP), atrDt: bangDam('điện thoại', DT), thanhTren });
  };

  /* 22. bản 3.0, những điều thầy nhờ lúc 13g40 ngày 30/12/2026: góc trên là chữ "Update 30/12/26", bấm vào chữ thì tải lại, bỏ nút tròn; Cài đặt có mục Mã giao dịch
     (tắt mã nào thì ẩn mã đó) và nút trừ, cộng cho đường lưới; Hướng dẫn ghi Dr. Alexander Elder in đậm, "Phương pháp giao dịch cho BTC" chỉ hiện khi xem BTC */
  const nhom22 = async () => {
    const LAP = { viewport: { width: 1440, height: 860 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false, userAgent: undefined }, DT = { viewport: { width: 384, height: 832 } }, KD = 'btcusdt-binance-chart:v1:draw', K2 = 'btcusdt-binance-chart:v2';
    const mo = async (o, kho = {}, C = choGia(), url = URL1, sw = 'block') => { const [c, p] = await moi(C, { serviceWorkers: sw, ...o }); await c.addInitScript(GHI, kho); await p.goto(url); await xong(p); await cho(700); return { C, c, p, bam: s => cham1(p, s) }; };
    const yen = (p, s) => cho1(p, s => document.querySelector(`[data-sym=${s}]`).getAttribute('aria-pressed') === 'true' && document.querySelector('#load').hidden && !document.querySelector('#upd').classList.contains('busy'), s, 15000).then(() => cho(500)), sangMa = async (p, s) => { await cham1(p, `[data-sym=${s}]`); await yen(p, s); };
    const kho2 = p => p.evaluate(k => JSON.parse(localStorage.getItem(k)), K2), hinh = (p, s) => p.evaluate(k => localStorage.getItem(k), KD + s), net = (id, a, b) => ({ id, type: 'line', pane: 'price', a: { t: giay(a[0]), p: a[1] }, b: { t: giay(b[0]), p: b[1] }, color: 'amber', w: 1 });
    const HINH = { [KD]: JSON.stringify({ items: [net('b1', ['2026-11-20', 52000], ['2026-12-01', 50000])] }), [KD + ':xaup']: JSON.stringify({ items: [net('p1', ['2026-12-15', 3700], ['2026-12-20', 3600]), net('p2', ['2026-12-16', 3500], ['2026-12-22', 3650])] }), [KD + ':xau']: JSON.stringify({ items: [net('v1', ['2026-11-20', 4000], ['2026-12-01', 3900])] }) };
    // các mã đang thấy ở thanh trên (dấu sao: đang xem), các ô tích ở Cài đặt (dấu !: khóa)
    const thanh = p => p.evaluate(() => [...document.querySelectorAll('.hdr [data-sym]')].filter(b => b.offsetWidth).map(b => b.dataset.sym + (b.getAttribute('aria-pressed') === 'true' ? '*' : '')).join(' ')), tich = p => p.evaluate(() => [...document.querySelectorAll('[data-ma]')].map(c => (c.checked ? c.dataset.ma : '-') + (c.disabled ? '!' : '')).join(' '));
    const moCai = async p => { if (!(await p.locator('#pCai').isVisible())) { await cham1(p, '#bCai'); await cho(200); } if (!(await p.locator('.mas').isVisible())) { await cham1(p, '#pCai [data-g=ma] > summary'); await cho(200); } }, ma = async (p, s) => { await moCai(p); await cham1(p, `[data-ma=${s}]`); await cho(200); }, ten = p => p.locator('.lg .tt').first().textContent().then(s => s.split(' ')[0]), an = async p => ((await kho2(p) || {}).an || []).join(' ');

    const maGD = (T, o) => async () => {
      const { C, c, p, bam } = await mo(o, HINH), dt = o === DT; await danh(p); await moCai(p); await chup(p, '220-ma-giao-dich-' + T);
      const b = await p.evaluate(() => { const L = [...document.querySelectorAll('.mas label')], R = L.map(e => e.getBoundingClientRect()), q = document.querySelector('#pCai').getBoundingClientRect(); return { ten: L.map(e => e.textContent).join(' '), nut: [...document.querySelectorAll('.hdr [data-sym]')].map(e => e.innerText.replace(/\s+/g, ' ').trim().split(' ').pop()).join(' '), hang: new Set(R.map(r => Math.round(r.top))).size, cao: Math.min(...R.map(r => r.height)), trong: R.every(r => r.left >= q.left && r.right <= q.right) }; });
      dung(`${T}, Cài đặt: mục Mã giao dịch có đủ bốn mã, nằm hai hàng, lúc đầu tích hết`, b.ten === 'BTCUSDT.P 1000LUNCUSDT.P XAUUSDT.P XAUUSD' && b.nut === (dt ? 'BTCUSDT.P LUNC XAUUSDT.P XAUUSD' : b.ten) && b.hang === 2 && b.cao >= (dt ? 32 : 24) && b.trong && (await tich(p)) === 'btc lunc xaup xau', JSON.stringify(b));
      await ma(p, 'xaup'); await chup(p, '221-tat-xauusdt-' + T); dung(`${T}: bỏ tích XAUUSDT.P thì nút của nó mất ngay ở thanh trên, biểu đồ đang xem đứng yên, bảng vẫn mở, đã lưu`, (await thanh(p)) === 'btc* lunc xau' && (await tich(p)) === 'btc lunc - xau' && (await an(p)) === 'xaup' && await conCu(p) && await p.locator('#pCai').isVisible(), [await thanh(p), await tich(p), await an(p)].join(' ; '));
      await p.keyboard.press('Escape'); await bam('#bSet'); await cho(200); const ghi = await p.locator('#setNote').innerText(); await bam('#pClose'); C.goi = []; await p.reload(); await xong(p); await cho(2600); const hoi = C.goi.filter(g => g.sym === 'XAUUSDT').length, hoiV = C.goi.filter(g => g.cua === 'okx').length;
      dung(`${T}: mở lại app vẫn ẩn, không tốn mạng lấy giá mã đó; bảng Chỉ báo không nhắc tới nó`, (await thanh(p)) === 'btc* lunc xau' && !hoi && hoiV > 0 && ghi === '1000LUNCUSDT.P, XAUUSD có bộ riêng', [await thanh(p), hoi, hoiV, ghi].join(' ; '));
      await sangMa(p, 'xau'); await ma(p, 'lunc'); await ma(p, 'xau'); await yen(p, 'btc'); dung(`${T}: tắt đúng mã đang xem thì qua mã còn lại`, (await ten(p)) === 'BTCUSDT.P' && (await thanh(p)) === 'btc*' && (await tich(p)) === 'btc! - - -', [await ten(p), await thanh(p), await tich(p)].join(' ; ')); await chup(p, '222-con-mot-ma-' + T);
      await moCai(p); { const r = await p.locator('[data-ma=btc]').boundingBox(); if (dt) await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2); else await p.mouse.click(r.x + r.width / 2, r.y + r.height / 2); await cho(200); } await p.locator('.mas label').first().click({ force: true }).catch(() => {}); await cho(200); dung(`${T}: mã cuối cùng thì không tắt được`, (await thanh(p)) === 'btc*' && (await tich(p)) === 'btc! - - -' && (await an(p)) === 'lunc xaup xau', await an(p));
      await p.keyboard.press('Escape'); await bam('#bSet'); await cho(200); const ghi1 = await p.locator('#setNote').innerText(), goiY = await p.getAttribute('#pReset', 'title'); await bam('#pClose'); dung(`${T}: còn một mã thì bảng Chỉ báo khỏi ghi "có bộ riêng"`, ghi1 === '' && goiY === 'Đưa chỉ báo và các số của BTCUSDT.P về mặc định', ghi1 + ' ; ' + goiY);
      // tích lại: hình vẽ, chỉ báo của mã đã ẩn còn nguyên từng chữ
      await ma(p, 'lunc'); await ma(p, 'xaup'); await ma(p, 'xau'); await p.keyboard.press('Escape'); const t1 = await thanh(p); await sangMa(p, 'xaup'); await chiBao(p, 'vol'); const h0 = await hinh(p, ':xaup'), k0 = JSON.stringify((await kho2(p)).per.xaup), so0 = await p.locator('#bClear').isDisabled(); await ma(p, 'xaup'); await yen(p, 'btc'); await p.keyboard.press('Escape'); await chiBao(p, 'rsi'); await p.reload(); await xong(p); await cho(500); await ma(p, 'xaup'); await p.keyboard.press('Escape'); await sangMa(p, 'xaup');
      dung(`${T}: tích lại thì hiện lại; hình vẽ, chỉ báo của mã đã ẩn còn nguyên`, t1 === 'btc* lunc xaup xau' && (await thanh(p)) === 'btc lunc xaup* xau' && (await hinh(p, ':xaup')) === h0 && JSON.parse(h0).items.length === 2 && JSON.stringify((await kho2(p)).per.xaup) === k0 && !so0 && !(await p.locator('#bClear').isDisabled()) && / vol/.test(await dangBat(p)) && / rsi/.test(await dangBat(p)), [t1, await thanh(p), await dangBat(p)].join(' ; '));
      // tắt BTC lúc đang xem BTC, đang phát lại: qua mã kế tiếp, mở lại app vẫn vậy
      await sangMa(p, 'btc'); await bam('#bReplay'); await cho(500); await ma(p, 'btc'); await yen(p, 'lunc'); const s1 = [await ten(p), await thanh(p), await p.locator('#rExit').isVisible()].join(' '); await p.keyboard.press('Escape'); await p.reload(); await xong(p); await cho(600); dung(`${T}: tắt BTC thì qua 1000LUNCUSDT.P, mở lại app vào thẳng mã đó`, s1 === '1000LUNCUSDT.P lunc* xaup xau false' && (await ten(p)) === '1000LUNCUSDT.P' && (await thanh(p)) === 'lunc* xaup xau', s1 + ' ; ' + await thanh(p));
      await ma(p, 'btc'); await p.keyboard.press('Escape'); await sangMa(p, 'btc'); dung(`${T}: đủ lại như đầu, hình của BTC, XAUUSD còn nguyên`, (await thanh(p)) === 'btc* lunc xaup xau' && (await an(p)) === '' && (await hinh(p, '')) === HINH[KD] && (await hinh(p, ':xau')) === HINH[KD + ':xau']);
      if (!dt) { await moCai(p); await p.focus('[data-ma=xau]'); await p.keyboard.press('Space'); await cho(200); const k1 = await thanh(p); await p.keyboard.press('Space'); await cho(200); dung('laptop: tích, bỏ tích bằng phím cách cũng được', k1 === 'btc* lunc xaup' && (await thanh(p)) === 'btc* lunc xaup xau', k1); await p.keyboard.press('Escape'); }
      await p.emulateMedia({ colorScheme: 'dark' }); await cho(600); await moCai(p); await ma(p, 'lunc'); await ma(p, 'xaup'); await ma(p, 'xau'); await chup(p, '223-ma-giao-dich-toi-' + T); dung(`${T}, nền tối: vẫn chạy`, (await thanh(p)) === 'btc*'); sach('nhóm 22, mã giao dịch, ' + T, p); await c.close();
    };

    // nút trừ, cộng của đường lưới
    const nutLuoi = (T, o) => async () => {
      const { c, p, bam } = await mo(o), dt = o === DT, g = () => p.evaluate(() => { const g = __bd.options().grid.vertLines; return g.visible ? g.color.match(/\d+/g).map(Number) : [-1]; }), so = () => p.evaluate(() => [document.querySelector('#luoiSo').textContent, document.querySelector('#cLuoi').value, document.querySelector('#luoiTru').disabled ? 'trừ khóa' : '', document.querySelector('#luoiCong').disabled ? 'cộng khóa' : ''].filter(Boolean).join(' '));
      await moCai(p); const n = await p.evaluate(() => { const [a, b, k, s] = ['#luoiTru', '#luoiCong', '#cLuoi', '#luoiSo'].map(x => document.querySelector(x).getBoundingClientRect()); return { cao: Math.min(a.height, b.height), rong: Math.min(a.width, b.width), thu: a.right <= k.left && k.right <= b.left && b.right <= s.left, keo: Math.round(k.width) }; }), s0 = await so(), g0 = await g(); dung(`${T}, đường lưới: nút trừ bên trái thanh kéo, nút cộng bên phải`, n.thu && n.cao >= (dt ? 22 : 18) && n.rong >= (dt ? 22 : 18) && n.keo >= 60 && s0 === '25% 25', JSON.stringify(n) + ' ' + s0);
      await bam('#luoiCong'); await cho(120); const s1 = await so(), g1 = await g(), l1 = (await kho2(p)).luoi; await bam('#luoiTru'); await bam('#luoiTru'); await cho(120); const s2 = await so(), g2 = await g(), l2 = (await kho2(p)).luoi; dung(`${T}: bấm cộng thì đậm thêm một nấc, trừ thì nhạt bớt, thấy ngay trên biểu đồ, lưu liền`, s1 === '30% 30' && l1 === 30 && g1.every((x, i) => x < g0[i]) && s2 === '20% 20' && l2 === 20 && g2.every((x, i) => x > g0[i]) && await p.locator('#pCai').isVisible(), [g0, g1, g2].join(' | '));
      const het = async (nut) => { let n = 0; while (n < 40 && !(await p.locator(nut).isDisabled())) { await bam(nut); n++; } await cho(120); return n; }, n1 = await het('#luoiCong'), s3 = await so(), g3 = await g(), n2 = await het('#luoiTru'), s4 = await so(), g4 = await g(), l4 = (await kho2(p)).luoi; await chup(p, '224-luoi-0-' + T); await bam('#luoiCong'); await cho(120); const s5 = await so(), g5 = await g();
      dung(`${T}: cộng tới 100%, trừ tới 0% thì hết lưới; hết nấc thì nút mờ đi, bấm ngược lại thì có lại`, n1 === 16 && s3 === '100% 100 cộng khóa' && g3.every(x => x < 200) && n2 === 20 && s4 === '0% 0 trừ khóa' && l4 === 0 && g4[0] === -1 && s5 === '5% 5' && g5.length === 3 && g5[0] > g0[0], [n1, s3, n2, s4, s5, g5].join(' ; '));
      await p.focus('#cLuoi'); for (let i = 0; i < 11; i++) await p.keyboard.press('ArrowRight'); await cho(150); const s6 = await so(); await p.keyboard.press('Escape'); await p.reload(); await xong(p); await cho(400); await moCai(p); dung(`${T}: thanh kéo và số đi cùng nhau; mở lại app vẫn nhớ`, s6 === '60% 60' && (await so()) === '60% 60', s6 + ' ; ' + await so()); sach('nhóm 22, đường lưới, ' + T, p); await c.close();
    };

    // bản lưu có phần mã đang tắt bị sai, hay tắt hết: không bao giờ mất sạch nút; các thứ khác giữ nguyên
    const maSai = async () => {
      const ra = [], DU = 'btc lunc xaup xau*', CA = [['abc', DU], [['abc'], DU], [{ xau: 1 }, DU], [null, DU], ['xau', DU], [['btc', 'lunc', 'xaup', 'xau'], 'btc*'], [['xaup', 'xaup'], 'btc lunc xau*'], [['xau', 5], 'btc* lunc xaup'], [['btc', 'xau'], 'lunc* xaup'], [['btc', 'xaup', 'xau'], 'lunc*']];
      await Promise.all(CA.map(async ([x, mong], i) => { const { c, p } = await mo(LAP, { [K2]: JSON.stringify({ v: 2, def: 2, sym: 'xau', magnet: true, luoi: 60, an: x, per: { xau: { o: { mau: 'red' } } } }) }); await cho(300); await moCai(p); ra[i] = [await thanh(p) === mong ? 'đúng' : JSON.stringify(x) + ' ra ' + await thanh(p), await p.inputValue('#cLuoi'), await p.getAttribute('#bMag', 'aria-pressed'), p.loi.length].join(' '); await c.close(); }));
      dung('phần mã đang tắt lưu sai, hay tắt hết cả bốn: lúc nào cũng còn mã để xem; đường lưới, nam châm giữ nguyên', ra.every(x => x === 'đúng 60 true 0'), ra.join(' | '));
    };

    // hai cửa sổ của app trên cùng một máy (laptop): cửa sổ này tắt mã thì cửa sổ kia theo, không cửa sổ nào ghi đè lại
    const haiCua = async () => {
      const { c, p } = await mo(LAP, HINH), q = await c.newPage(); q.loi = []; q.on('pageerror', e => q.loi.push(String(e))); await q.goto(URL1); await xong(q); await cho(700); await sangMa(q, 'xau'); await ma(p, 'xau'); await yen(q, 'btc'); dung('hai cửa sổ: tắt XAUUSD ở cửa sổ này, cửa sổ kia đang xem nó thì qua BTCUSDT.P', (await thanh(p)) === 'btc* lunc xaup' && (await thanh(q)) === 'btc* lunc xaup' && (await ten(q)) === 'BTCUSDT.P', await thanh(q));
      await chiBao(q, 'vol'); await moCai(q); await cham1(q, '#luoiCong'); await cho(300); const x1 = [await an(p), (await kho2(p)).luoi, await p.locator('#luoiSo').textContent()].join(' '); await q.keyboard.press('Escape'); await p.keyboard.press('Escape'); await chiBao(p, 'rsi'); const x2 = [await an(p), (await kho2(p)).luoi].join(' '); dung('hai cửa sổ: chỉnh thứ khác ở cửa sổ kia thì mã đã tắt vẫn tắt, đường lưới vừa chỉnh vẫn còn', x1 === 'xau 30 30%' && x2 === 'xau 30', x1 + ' ; ' + x2);
      await ma(q, 'xau'); await cho(400); dung('hai cửa sổ: tích lại ở cửa sổ kia thì cửa sổ này có lại', (await thanh(p)) === 'btc* lunc xaup xau' && (await thanh(q)) === 'btc* lunc xaup xau', await thanh(p)); sach('nhóm 22, cửa sổ thứ nhất', p); sach('nhóm 22, cửa sổ thứ hai', q); await c.close();
    };

    // Hướng dẫn: họ tên in đậm; phương pháp chỉ có khi xem BTC, xem vàng thì cả các câu nhắc tới nó cũng không còn
    const huongDan = (T, o) => async () => {
      const { c, p, bam } = await mo(o), doc = async () => { await bam('#bHelp'); await cho(200); if (await p.locator('#pHelp details[open]').count()) await bam('#pHelp .gaph'); await bam('#pHelp .gaph'); await cho(250); const o = await p.evaluate(() => { const G = [...document.querySelectorAll('#pHelp .gm')].filter(d => d.offsetHeight); return { muc: G.map(d => d.querySelector('h4').innerText).join(' | '), mo: document.querySelectorAll('#pHelp details[open]').length, chu: document.querySelector('#pHelp').innerText.replace(/\s+/g, ' '), dam: [...document.querySelectorAll('#pHelp b')].filter(b => b.offsetWidth && /Elder/.test(b.textContent)).map(b => b.textContent + ' ' + getComputedStyle(b).fontWeight).join(), vien: getComputedStyle(G[0]).borderTopWidth, dem: G.map(d => getComputedStyle(d).counterIncrement).join() }; }); return o; };
      const b = await doc(); await chup(p, '225-huong-dan-btc-' + T); await bam('#hClose'); dung(`${T}, đang xem BTC: mục 1 là "Phương pháp giao dịch cho BTC", ghi đủ họ tên Dr. Alexander Elder, in đậm`, b.muc === 'Phương pháp giao dịch cho BTC | Các mục trong Chỉ báo, Cài đặt | Chú ý' && b.mo === 3 && /^(Dr\. Alexander Elder [67]00(,|$)){3}$/.test(b.dam) && b.chu.split('Elder').length === 4, b.muc + ' ; ' + b.dam);
      const sai = []; for (const s of ['xaup', 'xau']) { await sangMa(p, s); const v = await doc(); await chup(p, `226-huong-dan-${s}-${T}`); await bam('#hClose'); if (v.muc !== 'Các mục trong Chỉ báo, Cài đặt | Chú ý' || v.mo !== 2 || v.dam || v.vien !== '0px' || v.dem !== 'muc 1,muc 1') sai.push(s + ' ' + JSON.stringify({ ...v, chu: '' })); const m = v.chu.match(/Elder|phương pháp|mục 1\b|\bbước\b|phân kỳ MACD|đang giữ lệnh|mười/gi); if (m) sai.push(s + ' còn nhắc: ' + m.join()); if (!/Mã giao dịch: bỏ dấu tích/.test(v.chu)) sai.push(s + ' thiếu mục Mã giao dịch'); }
      dung(`${T}, đang xem vàng (cả hai mã): không có phương pháp giao dịch, không câu nào nhắc tới, số mục đếm lại từ 1`, !sai.length, sai.join(' ; ')); await sangMa(p, 'btc'); const b2 = await doc(); dung(`${T}: về lại BTC thì phương pháp hiện lại, đủ mười bước`, b2.muc === b.muc && await p.locator('#pHelp ol > li:visible').count() === 10, b2.muc); await bam('#hClose'); sach('nhóm 22, hướng dẫn, ' + T, p); await c.close();
    };

    // chữ Update: bấm chỗ nào trên chữ cũng tải lại, kể cả đúng lúc chữ đang được viết lại
    const chuUpdate = (T, o) => async () => {
      const { C, c, p, bam } = await mo(o), dt = o === DT, bao = () => p.locator('#hint').innerText(), tai = async viec => { C.goi = []; await p.evaluate(() => { document.querySelector('#hint').textContent = ''; }); await viec(); const ok = await cho1(p, () => /^Đã tải lại từ (Binance|OKX) lúc \d\d:\d\d:\d\d\.$/.test(document.querySelector('#hint').innerText.trim()), null, 3500); await cho1(p, () => !document.querySelector('#upd').classList.contains('busy'), null, 3000); return ok; };
      const co = await p.getByRole('button', { name: /^Update \d\d\/\d\d\/\d\d$/ }).count(), dang = await p.locator('#upd').evaluate(e => [e.innerText, e.querySelectorAll('svg').length, getComputedStyle(e.querySelector('b')).fontWeight, document.querySelectorAll('.hdr button svg').length].join(' ')); dung(`${T}: góc trên chỉ còn chữ "Update 30/12/26", không còn nút tròn, không còn giờ`, co === 1 && dang.startsWith(up(C.now) + ' 0 600 '), dang);
      const r = await p.locator('#upd').boundingBox(), kq = []; for (const x of [.06, .5, .94]) for (const y of dt ? [.1, .9] : [.5]) kq.push(await tai(() => dt ? p.touchscreen.tap(r.x + r.width * x, r.y + r.height * y) : p.mouse.click(r.x + r.width * x, r.y + r.height * y))); dung(`${T}: bấm đầu, giữa, cuối chữ đều tải lại, có báo`, kq.every(Boolean), kq.join(' ') + ' ; ' + await bao());
      if (!dt) {
        const giu = await tai(async () => { const b = await p.locator('#upd b').boundingBox(), g = await giaDong(p); await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.mouse.down(); await p.evaluate(() => { document.querySelector('#upd b').__cu = 1; }); C.buoc += 9; await cho1(p, g => document.querySelector('.lg .lr .cg').previousElementSibling.textContent !== g && !document.querySelector('#upd b').__cu, g, 6000); await p.mouse.up(); }); dung('laptop: đang nhấn mà chữ được viết lại, buông ra vẫn tải lại', giu, await bao());
        const phim = await tai(async () => { await p.focus('#upd'); await p.keyboard.press('Enter'); }); dung('laptop: chọn bằng phím Tab, bấm Enter cũng được', phim, await bao()); await p.mouse.move(r.x + 20, r.y + 10); const tay = await p.locator('#upd').evaluate(e => getComputedStyle(e).cursor); dung('laptop: rê vào thì con trỏ thành bàn tay, có lời giải thích kèm giờ lấy giá', tay === 'pointer' && /giá lúc \d\d:\d\d:\d\d ngày .* Bấm để tải lại biểu đồ\.$/.test(await p.getAttribute('#upd', 'title')), await p.getAttribute('#upd', 'title'));
      }
      await sangMa(p, 'xau'); const v = await tai(() => bam('#upd')); dung(`${T}: bên vàng cũng vậy`, v && /OKX/.test(await bao()), await bao()); await sangMa(p, 'btc');
      await p.emulateMedia({ reducedMotion: 'reduce' }); await bam('#upd'); const em = await p.locator('#upd').evaluate(e => [e.classList.contains('busy'), getComputedStyle(e).animationName, getComputedStyle(e).opacity].join(' ')); dung(`${T}: máy đặt bớt chuyển động thì chữ chỉ mờ đi, không nhấp nháy`, em === 'true none 0.5', em); await cho(1200);
      C.fapi = C.www = C.spot = 'dut'; await c.route('https://data.binance.vision/**', r => r.abort()); await bam('#upd'); await cho1(p, () => /Chưa lấy được giá/.test(document.querySelector('#hint').innerText), null, 5000); const mat = await bao(), con = await p.locator('#upd').innerText(); dung(`${T}: mất mạng mà bấm thì báo chưa lấy được, ngày vẫn còn`, /^Chưa lấy được giá/.test(mat) && con.startsWith(up(C.now)), mat + ' ; ' + con); sach('nhóm 22, chữ Update, ' + T, p); await c.close();
    };

    // máy đang dùng bản 2.9 thật (lấy từ kho git) tự lên bản này: hình vẽ, chỉ báo, đường lưới còn nguyên; tắt một mã thì chỉ thêm đúng phần đó
    const lenBan29 = async () => {
      const cu = fs.mkdtempSync(path.join(require('os').tmpdir(), 'ban29-')); require('child_process').execSync(`git archive 302b01e docs | tar -x -C ${cu}`, { cwd: path.join(DOCS, '..') }); let goc1 = path.join(cu, 'docs');
      const rieng = http.createServer((q, s) => { const f = path.join(goc1, decodeURIComponent(new URL(q.url, 'http://x').pathname).slice(9) || 'index.html'); if (!f.startsWith(goc1) || !fs.existsSync(f)) { s.writeHead(404).end(); return; } s.writeHead(200, { 'content-type': LOAI[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' }).end(fs.readFileSync(f)); }); await new Promise(r => rieng.listen(0, '127.0.0.1', r));
      const { c, p, bam } = await mo(DT, HINH, choGia(), `http://localhost:${rieng.address().port}/trading/`, 'allow'), chua = () => p.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter(k => /^btcusdt-binance-chart:|^trading-app:/.test(k) && !/:nen:/.test(k)).sort().map(k => [k, localStorage.getItem(k)]))), ban = () => p.evaluate(() => document.querySelector('#chuY').textContent.match(/Phiên bản ([\d.]+)\./)[1]).catch(() => '');
      await p.evaluate(() => navigator.serviceWorker.ready); await cho(2500); const b0 = await ban(); await bam('#bSet'); await bam('#pSet [data-g=rsi] .gs'); await cho(200); await p.fill('#p_r0', '10'); await cho(500); await bam('#pClose'); await bam('#bCai'); await cho(150); await p.focus('#cLuoi'); for (let i = 0; i < 7; i++) await p.keyboard.press('ArrowRight'); await cho(150); await p.keyboard.press('Escape'); await sangMa(p, 'xaup'); await chiBao(p, 'vol'); await cho(400); const k0 = await chua();
      goc1 = DOCS; let b1 = b0; for (let i = 0; i < 8 && (b1 === b0 || !b1); i++) { await p.reload().catch(() => {}); await xong(p); await cho(2500); b1 = await ban(); } await cho(800); const k1 = await chua(), khac = Object.keys(k0).filter(k => k0[k] !== k1[k]), moi1 = fs.readFileSync(path.join(DOCS, 'sw.js'), 'utf8').match(/trading-([\d.]+)/)[1];
      dung('từ bản 2.9 tự lên bản mới: hình vẽ của ba mã, chỉ báo, đường lưới còn nguyên từng chữ; đang xem mã nào thì vẫn mã đó', b0 === '2.9' && b1 === moi1 && !khac.length && (await ten(p)) === 'XAUUSDT.P' && / vol/.test(await dangBat(p)) && (await thanh(p)) === 'btc lunc xaup* xau', [b0, b1, await thanh(p), ...khac.map(k => k + ': ' + k0[k] + ' → ' + k1[k])].join(' ').slice(0, 900));
      await ma(p, 'xau'); const s0 = await p.locator('#luoiSo').textContent(); await p.keyboard.press('Escape'); const k2 = await chua(), khac2 = Object.keys(k2).filter(k => k0[k] !== k2[k]), a = JSON.parse(k0[K2]), z = JSON.parse(k2[K2]); a.an = ['xau']; const L33 = z.per.lunc, nhuBtc = !!L33 && JSON.stringify(L33) === JSON.stringify({ ...z.per.btc, tf: '1d' }); delete z.per.lunc; /* mã mới của bản 3.3: lấy theo bộ đang để ở BTC */ for (const s in z.per) { delete z.per[s].show.fi; delete z.per[s].show.ad; delete z.per[s].p.fi; } /* hai chỉ báo của bản 3.2 */ const von0 = z.von === 0 && z.nap === 0 && Object.values(z.per).every(q => q.show.von === true); delete z.von; delete z.nap; for (const s in z.per) delete z.per[s].show.von; /* bảng nhập vốn của bản 3.4 */ const deu = o => JSON.stringify(Object.keys(o).sort().map(k => [k, o[k]])); await chup(p, '227-len-tu-ban-2.9'); dung('lên bản mới rồi tắt một mã: bản lưu chỉ thêm đúng phần đó', khac2.join() === K2 && deu(a) === deu(z) && nhuBtc && von0 && s0 === '60%' && (await thanh(p)) === 'btc lunc xaup*', [khac2.join(), s0, await thanh(p), nhuBtc, von0].join(' ; '));
      sach('nhóm 22, lên từ bản 2.9', p); await c.close(); rieng.close(); rieng.closeAllConnections(); fs.rmSync(cu, { recursive: true, force: true });
    };
    await phan(22, { maLap: maGD('laptop', LAP), maDt: maGD('điện thoại', DT), luoiLap: nutLuoi('laptop', LAP), luoiDt: nutLuoi('điện thoại', DT), maSai, haiCua, hdLap: huongDan('laptop', LAP), hdDt: huongDan('điện thoại', DT), updLap: chuUpdate('laptop', LAP), updDt: chuUpdate('điện thoại', DT), lenBan29 });
  };

  /* 23. bản 3.1, những điều thầy nhờ lúc 14g30 ngày 30/12/2026: nút Cài đặt nằm kế bên nút Chỉ báo; ô tích, ô trừ cộng nhỏ lại; mục Mã giao dịch thu gọn được */
  const nhom23 = async () => {
    const LAP = { viewport: { width: 1440, height: 860 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false, userAgent: undefined }, DT = { viewport: { width: 384, height: 832 } }, KD = 'btcusdt-binance-chart:v1:draw', K2 = 'btcusdt-binance-chart:v2', MA = '#pCai [data-g=ma]';
    const mo = async (o, kho = {}, C = choGia(), url = URL1, sw = 'block') => { const [c, p] = await moi(C, { serviceWorkers: sw, ...o }); await c.addInitScript(GHI, kho); await p.goto(url); await xong(p); await cho(700); return { C, c, p, bam: s => cham1(p, s) }; };
    const thanh = p => p.evaluate(() => [...document.querySelectorAll('.hdr [data-sym]')].filter(b => b.offsetWidth).map(b => b.dataset.sym + (b.getAttribute('aria-pressed') === 'true' ? '*' : '')).join(' ')), ghiMa = p => p.locator(MA + ' > summary .gs').innerText(), moRa = p => p.locator('.mas').isVisible();
    const hop = (p, s) => p.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, r: r.right, b: r.bottom }; }, s);

    const gonLai = (T, o) => async () => {
      const { c, p, bam } = await mo(o), dt = o === DT, cham = (x, y) => dt ? p.touchscreen.tap(x, y) : p.mouse.click(x, y);
      // nút Cài đặt: ngay bên phải nút Chỉ báo, không có vạch ngăn ở giữa; bảng mở ra ngay dưới nút, nằm gọn trong màn hình
      const a = await hop(p, '#bSet'), b = await hop(p, '#bCai'), ke = await p.evaluate(() => document.querySelector('#bSet').nextElementSibling.id), h = await hop(p, '#bHelp'); await bam('#bCai'); await cho(200); const q = await hop(p, '#pCai'); await chup(p, '230-cai-dat-gon-' + T);
      dung(`${T}: nút Cài đặt nằm sát bên phải nút Chỉ báo, cùng một hàng`, ke === 'bCai' && Math.abs(a.y - b.y) < .6 && b.x - a.r >= 0 && b.x - a.r <= 2 && Math.abs(a.h - b.h) < .6, JSON.stringify([a, b]));
      dung(`${T}: bảng Cài đặt mở ra ngay dưới nút, nằm gọn trong màn hình; nút Hướng dẫn ở góc trên bên phải`, q.y >= b.b && q.y - b.b <= 10 && q.x >= 7 && q.r <= o.viewport.width - 7 && q.h < (dt ? 150 : 128) && h.y < 8 && o.viewport.width - h.r < 8, JSON.stringify([q, h]));

      // Mã giao dịch: lúc mở bảng thì thu gọn, ghi đang hiện mã nào; bấm vào thì mở ra, bấm nữa thì thu lại
      const g0 = [await moRa(p), await ghiMa(p)].join(' '); await bam(MA + ' > summary'); await cho(250); const g1 = [await moRa(p), await ghiMa(p)].join(' '), cao = await hop(p, '#pCai'); await chup(p, '231-ma-giao-dich-mo-' + T); await bam(MA + ' > summary'); await cho(250); const g2 = [await moRa(p), await ghiMa(p)].join(' '); dung(`${T}: mục Mã giao dịch lúc đầu thu gọn, ghi "cả bốn mã"; bấm thì mở ra, bấm nữa thì thu lại`, g0 === 'false cả bốn mã' && g1 === 'true ' && g2 === g0 && cao.h > q.h + 20, [g0, g1, g2].join(' ; '));
      const ghi = []; await bam(MA + ' > summary'); await cho(200); for (const s of ['xau', 'xaup']) { await bam(`[data-ma=${s}]`); await cho(250); await bam(MA + ' > summary'); await cho(200); ghi.push(await ghiMa(p), await p.locator(MA + ' > summary .gs').evaluate(e => e.scrollWidth <= e.clientWidth)); await chup(p, `232-tat-${s}-${T}`); await bam(MA + ' > summary'); await cho(200); } dung(`${T}: tắt bớt mã rồi thu gọn thì dòng đó ghi các mã đang hiện, đủ chữ`, ghi.join(' | ') === 'BTCUSDT.P, LUNC, XAUUSDT.P | true | BTCUSDT.P, LUNC | true' && (await thanh(p)) === 'btc* lunc', ghi.join(' | '));
      await p.keyboard.press('Escape'); await bam('#bCai'); await cho(200); const g3 = [await moRa(p), await ghiMa(p)].join(' '); await bam(MA + ' > summary'); await cho(200); await bam('[data-ma=xau]'); await bam('[data-ma=xaup]'); await cho(250); dung(`${T}: đóng bảng rồi mở lại thì mục này lại thu gọn; tích lại đủ bốn mã`, g3 === 'false BTCUSDT.P, LUNC' && (await thanh(p)) === 'btc* lunc xaup xau', g3 + ' ; ' + await thanh(p));
      if (!dt) { await p.focus(MA + ' > summary'); await p.keyboard.press('Enter'); await cho(200); const k1 = await moRa(p); await p.keyboard.press('Space'); await cho(200); dung('laptop: mở, thu gọn bằng phím Enter, phím cách cũng được', !k1 && await moRa(p)); }

      // ô tích nhỏ lại, chỗ chạm thì vẫn cao như trước: chạm vào chữ hay khoảng trống của dòng đều được
      const oTich = () => p.evaluate(() => { const L = [...document.querySelectorAll('.pset input[type=checkbox]')].filter(e => e.offsetWidth); return { so: L.length, co: [...new Set(L.map(e => e.offsetWidth + 'x' + e.offsetHeight))].join(), cao: Math.min(...L.map(e => e.closest('label').getBoundingClientRect().height)) }; });
      const m0 = await oTich(); { const r = await p.locator('.mas label').nth(1).boundingBox(); await cham(r.x + r.width - 6, r.y + 3); await cho(250); } const m1 = await thanh(p); { const r = await p.locator('.mas label').nth(1).boundingBox(); await cham(r.x + r.width - 6, r.y + r.height - 3); await cho(250); } const m2 = await thanh(p); await p.keyboard.press('Escape');
      await bam('#bSet'); await cho(150); await bam('#pSet .gaph'); await cho(250); const m3 = await oTich(), le = await p.evaluate(() => [...document.querySelectorAll('#pSet details[open]')].filter(d => d.dataset.g !== 'tat').map(d => Math.round((d.querySelector('.gb').firstElementChild.getBoundingClientRect().left - d.querySelector('h4').getBoundingClientRect().left) * 10) / 10)); await chup(p, '233-chi-bao-mo-het-' + T); await p.keyboard.press('Escape'); const CO = dt ? '12x12' : '11x11';
      dung(`${T}: ô tích ở Cài đặt và Chỉ báo đều nhỏ lại (${CO}), chỗ chạm vẫn cao như cũ`, m0.so === 4 && m0.co === CO && m0.cao >= (dt ? 32 : 24) && m3.so >= 14 && m3.co === CO && m3.cao >= (dt ? 28 : 23), JSON.stringify([m0, m3])); dung(`${T}: chạm vào chữ, vào mép trên mép dưới của dòng cũng tích được`, m1 === 'btc* xaup xau' && m2 === 'btc* lunc xaup xau', m1 + ' ; ' + m2); dung(`${T}: phần mở ra vẫn thẳng hàng với tên chỉ báo`, le.length >= 5 && le.every(x => Math.abs(x) <= .6), le.join(' '));

      // ô trừ, cộng nhỏ lại; chạm hụt ra ngoài ô vài điểm vẫn ăn, mà không giành chỗ của thanh kéo
      await bam('#bCai'); await cho(200); const t = await hop(p, '#luoiTru'), k = await hop(p, '#cLuoi'), g = await hop(p, '#luoiCong'), so = () => p.locator('#luoiSo').textContent(), CT = dt ? 22 : 18; dung(`${T}: ô trừ, cộng là ô vuông nhỏ ${CT} điểm, đều nhau, thanh kéo dài hơn`, [t.w, t.h, g.w, g.h].every(x => Math.abs(x - CT) < .1) && Math.abs(t.y - g.y) < .1 && k.w >= 110, JSON.stringify([t, k, g]));
      const nac = []; for (const [x, y] of [[g.x + 9, g.y - 4], [g.x + 9, g.b + 4], [g.x - 3, g.y + 9], [g.r + 3, g.y + 9]]) { await cham(x, y); await cho(120); nac.push(await so()); } for (const [x, y] of [[t.x + 9, t.y - 4], [t.x + 9, t.b + 4], [t.x - 3, t.y + 9], [t.r + 3, t.y + 9]]) { await cham(x, y); await cho(120); nac.push(await so()); } dung(`${T}: chạm hụt ra ngoài ô trừ, cộng vài điểm vẫn ăn`, nac.join(' ') === '30% 35% 40% 45% 40% 35% 30% 25%', nac.join(' '));
      const keo = []; for (const x of [k.x + 2, k.r - 2, k.x + k.w / 2]) { await cham(x, k.y + k.h / 2); await cho(150); keo.push(await so()); } dung(`${T}: chạm hai đầu và giữa thanh kéo thì thanh kéo nhận, không lẫn qua ô trừ, cộng`, keo.join(' ') === '0% 100% 50%', keo.join(' ')); await p.keyboard.press('Escape'); sach('nhóm 23, ' + T, p); await c.close();
    };

    // điện thoại nằm ngang, máy hẹp: mở hết cả hai mục thì bảng cuộn bên trong, không tràn khỏi màn hình
    const manNho = async () => {
      const sai = []; await Promise.all([[832, 384], [667, 375], [360, 640], [340, 600]].map(async ([w, h]) => { const { c, p, bam } = await mo({ viewport: { width: w, height: h } }); await bam('#bCai'); await cho(200); await bam(MA + ' > summary'); await cho(200); await bam('#pCai [data-g=db] > summary'); await cho(500); const q = await hop(p, '#pCai'), x = await p.evaluate(() => { const L = [...document.querySelectorAll('.mas label')].map(e => e.getBoundingClientRect()), q = document.querySelector('#pCai'), r = q.getBoundingClientRect(); return { tran: q.scrollWidth > q.clientWidth, trong: L.every(e => e.left >= r.left && e.right <= r.right), hang: new Set(L.map(e => Math.round(e.top))).size }; }); await chup(p, `234-man-${w}`); if (q.x < 0 || q.r > w || q.y < 0 || q.b > h || x.tran || !x.trong || x.hang > 2) sai.push(w + ' ' + JSON.stringify([q, x])); sach('nhóm 23, màn ' + w, p); await c.close(); })); dung('màn nằm ngang, màn hẹp: mở cả hai mục của Cài đặt vẫn nằm trong màn hình, bốn mã nằm hai hàng', !sai.length, sai.join(' ; '));
    };

    // máy đang dùng bản 3.0 thật (lấy từ kho git), đã tắt một mã, tự lên bản này: mọi thứ còn nguyên
    const lenBan30 = async () => {
      const cu = fs.mkdtempSync(path.join(require('os').tmpdir(), 'ban30-')); require('child_process').execSync(`git archive 1fa8747 docs | tar -x -C ${cu}`, { cwd: path.join(DOCS, '..') }); let goc1 = path.join(cu, 'docs');
      const rieng = http.createServer((q, s) => { const f = path.join(goc1, decodeURIComponent(new URL(q.url, 'http://x').pathname).slice(9) || 'index.html'); if (!f.startsWith(goc1) || !fs.existsSync(f)) { s.writeHead(404).end(); return; } s.writeHead(200, { 'content-type': LOAI[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' }).end(fs.readFileSync(f)); }); await new Promise(r => rieng.listen(0, '127.0.0.1', r));
      const net = (id, a, b) => ({ id, type: 'line', pane: 'price', a: { t: giay(a[0]), p: a[1] }, b: { t: giay(b[0]), p: b[1] }, color: 'amber', w: 1 }), HINH = { [KD]: JSON.stringify({ items: [net('b1', ['2026-11-20', 52000], ['2026-12-01', 50000])] }), [KD + ':xaup']: JSON.stringify({ items: [net('p1', ['2026-12-15', 3700], ['2026-12-20', 3600])] }), [KD + ':xau']: JSON.stringify({ items: [net('v1', ['2026-11-20', 4000], ['2026-12-01', 3900])] }) };
      const { c, p, bam } = await mo(DT, HINH, choGia(), `http://localhost:${rieng.address().port}/trading/`, 'allow'), chua = () => p.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter(k => /^btcusdt-binance-chart:|^trading-app:/.test(k) && !/:nen:/.test(k)).sort().map(k => [k, localStorage.getItem(k)]))), ban = () => p.evaluate(() => document.querySelector('#chuY').textContent.match(/Phiên bản ([\d.]+)\./)[1]).catch(() => '');
      await p.evaluate(() => navigator.serviceWorker.ready); await cho(2500); const b0 = await ban(); await bam('#bCai'); await cho(200); await bam('[data-ma=xau]'); await cho(150); for (let i = 0; i < 3; i++) await bam('#luoiCong'); await cho(150); await p.keyboard.press('Escape'); await bam('[data-sym=xaup]'); await cho(1400); await chiBao(p, 'vol'); await cho(400); const k0 = await chua();
      goc1 = DOCS; let b1 = b0; for (let i = 0; i < 8 && (b1 === b0 || !b1); i++) { await p.reload().catch(() => {}); await xong(p); await cho(2500); b1 = await ban(); } await cho(800); const k1 = await chua(), khac = Object.keys(k0).filter(k => k0[k] !== k1[k]), moi1 = fs.readFileSync(path.join(DOCS, 'sw.js'), 'utf8').match(/trading-([\d.]+)/)[1]; await bam('#bCai'); await cho(200); await chup(p, '235-len-tu-ban-3.0');
      dung('từ bản 3.0 tự lên bản mới: hình vẽ, chỉ báo, đường lưới, mã đã tắt còn nguyên từng chữ', b0 === '3.0' && b1 === moi1 && !khac.length && Object.keys(k1).length === Object.keys(k0).length && JSON.parse(k1[K2]).an.join() === 'xau' && / vol/.test(await dangBat(p)) && (await thanh(p)) === 'btc lunc xaup*' && (await ghiMa(p)) === 'BTCUSDT.P, LUNC, XAUUSDT.P' && (await p.locator('#luoiSo').textContent()) === '40%', [b0, b1, await thanh(p), await ghiMa(p), ...khac.map(k => k + ': ' + k0[k] + ' → ' + k1[k])].join(' ').slice(0, 900));
      sach('nhóm 23, lên từ bản 3.0', p); await c.close(); rieng.close(); rieng.closeAllConnections(); fs.rmSync(cu, { recursive: true, force: true });
    };
    await phan(23, { gonLap: gonLai('laptop', LAP), gonDt: gonLai('điện thoại', DT), manNho, lenBan30 });
  };

  /* 24. từ bản 3.2 (thầy nhờ 30/12/2026, 15g24 và 15g34): Force Index, A/D mỗi thứ một ô, có đường cam khi chỉ báo đó cũng phân kỳ; công cụ vẽ dời xuống thanh dưới,
     điện thoại đứng thì nằm sau nút cây bút; vẽ xong vẫn cầm bút đó; các khoảng thời gian viết tắt; khung 1W, 1M nói rõ phân kỳ nằm ở khung nào */
  const nhom24 = async () => {
    const LAP = { viewport: { width: 1440, height: 860 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false, userAgent: undefined }, DT = { viewport: { width: 384, height: 832 } }, KD = 'btcusdt-binance-chart:v1:draw', K2 = 'btcusdt-binance-chart:v2', MOC = giay('2019-09-08'), chi = d => (giay(d) - MOC) / DAY;
    const mo = async (o, kho = {}, C = choGia(), url = URL1, sw = 'block') => { const [c, p] = await moi(C, { serviceWorkers: sw, ...o }); await c.addInitScript(GHI, kho); await p.goto(url); await xong(p); await cho(700); return { C, c, p, bam: s => cham1(p, s) }; };
    const hinh = (p, s = '') => p.evaluate(k => (JSON.parse(localStorage.getItem(k)) || { items: [] }).items, KD + s), chu = d => [d.type, d.color, d.w, d.pane].join(' '), ke = async p => (await hinh(p)).map(chu).join(' | ');
    const but = p => p.evaluate(() => [...document.querySelectorAll('[data-tool][aria-pressed=true]')].map(b => b.dataset.tool).join()), net = p => p.evaluate(() => [...document.querySelectorAll('#nets [aria-pressed=true]')].map(b => b.dataset.w).join()), tam = p => p.evaluate(() => { const r = __bd.timeScale().getVisibleLogicalRange(); return [r.from, r.to]; });
    const cacO = p => p.evaluate(() => __bd.panes().map(q => { const r = q.getHTMLElement().getBoundingClientRect(); return { y: r.top, h: r.height, b: r.bottom }; })), chon = p => p.locator('#selbar').isVisible(), dangO = p => p.evaluate(() => document.querySelector('[data-tf][aria-pressed=true]').dataset.tf);
    const duong = (p, k, n = 400) => p.evaluate(([k, n]) => __bd.panes()[k].getSeries().find(s => s.seriesType() === 'Line').data().slice(-n).map(x => x.value), [k, n]), sangMa = async (p, s) => { await cham1(p, `[data-sym=${s}]`); await cho(1300); };
    const chuot = p => async (x0, y0, x1, y1) => { await p.mouse.move(x0, y0); await p.mouse.down(); await p.mouse.move((x0 + x1) / 2, (y0 + y1) / 2, { steps: 4 }); await p.mouse.move(x1, y1, { steps: 4 }); await p.mouse.up(); await cho(150); };

    // hai chỉ báo tính riêng ở đây, R: [ngày, mở, cao, thấp, đóng, khối lượng]; gop: gộp nến ngày thành nến tuần, tuần đầu chỉ tính từ ngày mở hợp đồng
    const fiDo = (R, n) => { let e = 0; return R.map((r, i) => { const x = i ? (r[4] - R[i - 1][4]) * r[5] : 0; return e = i < n ? (e * i + x) / (i + 1) : e + (x - e) * 2 / (n + 1); }); }, adDo = R => { let a = 0; return R.map(r => a += r[2] > r[3] ? (r[4] - r[1]) / (r[2] - r[3]) * r[5] : 0); };
    const du = (C, s) => { const R = goc[s].rows.slice(); for (let t = goc[s].last_closed + DAY; t <= ngay(C.now); t += DAY) R.push(nen(C, s, t)); return R; }, bang = (a, b) => a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) <= 1e-7 * Math.max(1, Math.abs(b[i])));
    const gop = R => { const W = []; for (const r of R) { const t = r[0] - ((r[0] / DAY + 3) % 7) * DAY, w = W.at(-1); if (!w || w[0] !== t) W.push([t, ...r.slice(1)]); else if (r[0] === MOC) W[W.length - 1] = [t, ...r.slice(1)]; else { w[2] = Math.max(w[2], r[2]); w[3] = Math.min(w[3], r[3]); w[4] = r[4]; w[5] += r[5]; } } return W; };
    const doc = s => { const m = s.replace('−', '-').match(/^(-?[\d.]+(?:,\d+)?)(?:\s(tr|tỷ))?$/); return m ? parseFloat(m[1].replace(/\./g, '').replace(',', '.')) * ({ tr: 1e6, 'tỷ': 1e9 }[m[2]] || 1) : NaN; }, sat = (a, b) => Math.abs(a - b) <= .006 * Math.abs(b) + .5, ghi = (p, k) => p.locator('.lg .c-' + k).first().innerText();

    const chiSo = async () => {
      const { C, c, p, bam } = await mo(DT), R = du(C, 'BTCUSDT'), F = fiDo(R, 2), A = adDo(R), f = await duong(p, 2), a = await duong(p, 3), g = [await ghi(p, 'fi'), await ghi(p, 'ad')]; await chup(p, '240-force-index-ad');
      dung('Force Index, A/D của BTCUSDT.P khung ngày: đúng bằng số tính riêng từ tệp nến, 400 nến', bang(f, F.slice(-400)) && bang(a, A.slice(-400)), [f.at(-1), F.at(-1), a.at(-1), A.at(-1)].map(x => x.toFixed(0)).join(' '));
      dung('chú thích ghi gọn (tr là triệu), đúng số của nến cuối', sat(doc(g[0]), F.at(-1)) && sat(doc(g[1]), A.at(-1)) && g.every(x => x.length <= 8), g.join(' ; '));
      await bam('[data-tf="1w"]'); await cho(900); const W = gop(R), fw = await duong(p, 2, 120), aw = await duong(p, 3, 120); dung('khung tuần: tính trên nến tuần, đúng bằng số tính riêng', bang(fw, fiDo(W, 2).slice(-120)) && bang(aw, adDo(W).slice(-120)), [fw.at(-1), fiDo(W, 2).at(-1), aw.at(-1), adDo(W).at(-1)].map(x => x.toFixed(0)).join(' ')); await bam('[data-tf="1d"]'); await cho(900);
      // giá chạy thì đầu đường chạy theo
      C.buoc = 40; await cho(4200); const R2 = du(C, 'BTCUSDT'), f2 = await duong(p, 2), a2 = await duong(p, 3); dung('giá chạy: hai đường chạy theo nến hôm nay, vẫn đúng số', f2.at(-1) !== f.at(-1) && bang(f2, fiDo(R2, 2).slice(-400)) && bang(a2, adDo(R2).slice(-400)), f2.at(-1).toFixed(0));
      // chú thích của hai ô vừa một dòng ở mọi bề ngang, mọi khung
      const cao = []; for (const w of [340, 360, 412]) { await p.setViewportSize({ width: w, height: 780 }); await cho(300); for (const tf of ['1M', '1w', '1d']) { await bam(`[data-tf="${tf}"]`); await cho(700); const h = await p.evaluate(() => ['fi', 'ad'].map(k => document.querySelector('.lg .c-' + k).closest('.lg').offsetHeight)); if (h.some(x => !x || x >= 20)) cao.push([w, tf, h].join(' ')); } } dung('máy hẹp: chú thích của hai ô vừa một dòng, khung nào cũng vậy', !cao.length, cao.join(' ; ') || undefined); await p.setViewportSize(DT.viewport); await cho(400);
      // ba mã: BTCUSDT.P hiện sẵn, XAUUSDT.P để tắt nhưng bật được, XAUUSD không có khối lượng nên không có
      await sangMa(p, 'xaup'); const m0 = await dangBat(p); await chiBao(p, 'fi'); await chiBao(p, 'ad'); await cho(300); const X = du(C, 'XAUUSDT'), n = Math.min(400, X.length), fx = await duong(p, 2, n), ax = await duong(p, 3, n); dung('XAUUSDT.P: lúc đầu tắt, bật lên thì đúng số tính riêng', m0 === MAV && (await dangBat(p)) === MAC && bang(fx.slice(-300), fiDo(X, 2).slice(-300)) && bang(ax, adDo(X).slice(-ax.length)), [m0, fx.at(-1), fiDo(X, 2).at(-1)].join(' '));
      await sangMa(p, 'xau'); await bam('#bSet'); await cho(200); const x1 = await p.evaluate(() => ['fi', 'ad', 'vol'].filter(k => document.querySelector(`#pSet [data-c=${k}]`).offsetWidth).join()); await bam('#pClose'); dung('XAUUSD: không có khối lượng nên bảng Chỉ báo không có Force Index, A/D', x1 === '' && (await dangBat(p)) === MAV && (await p.evaluate(() => __bd.panes().length)) === 3, x1);
      await p.reload(); await xong(p); await cho(500); await sangMa(p, 'xaup'); const m2 = await dangBat(p); await bam('#bSet'); await cho(150); await bam('#pReset'); await cho(300); await bam('#pClose'); const m3 = await dangBat(p); await sangMa(p, 'btc'); dung('mở lại app vẫn nhớ; Khôi phục mặc định thì XAUUSDT.P về tắt, BTCUSDT.P vẫn bật', m2 === MAC && m3 === MAV && (await dangBat(p)) === MAC, [m2, m3].join(' ; '));
      sach('nhóm 24, số của hai chỉ báo', p); await c.close();
    };

    // bật, tắt, đổi số
    const bat = async () => {
      const { C, c, p, bam } = await mo(DT), ten = () => chuThich(p), dong = k => p.locator(`.lg .lr:has(.c-${k})`), soO = () => p.evaluate(() => __bd.panes().length), hang = b => p.evaluate(b => [...document.querySelectorAll(b + ' > .psec')].filter(e => !e.hidden).map(e => e.dataset.g).join(' '), b);
      dung('BTCUSDT.P: mở app là có sẵn ô Force Index, ô A/D, nằm giữa MACD và RSI', (await ten()).endsWith('| MACD | Force Index | A/D | RSI') && (await soO()) === 5, await ten());
      await dong('ad').locator('.lb').last().tap(); await cho(300); const t1 = await ten(); await dong('fi').locator('.lb').last().tap(); await cho(300); const t2 = await ten(), n2 = await soO(); await p.reload(); await xong(p); await cho(500); await bam('#bSet'); await cho(200); const h2 = await hang('#mucTat'); await bam('#pClose');
      dung('bấm × ở ô A/D, ô Force Index: ô đó mất, mở lại app vẫn tắt, bảng Chỉ báo để ở nhóm Đang tắt', t1.endsWith('| MACD | Force Index | RSI') && t2.endsWith('| MACD | RSI') && n2 === 3 && (await soO()) === 3 && h2 === 'fi ad vol', [t1, t2, h2].join(' ; '));
      await chiBao(p, 'ad'); await chiBao(p, 'fi'); await cho(300); dung('bật lại trong bảng Chỉ báo: hai ô về đúng chỗ cũ', (await ten()).endsWith('| MACD | Force Index | A/D | RSI') && (await dangBat(p)) === MAC, await ten());
      // đổi độ dài Force Index
      await dong('fi').locator('.gr').tap(); await cho(400); const mo1 = await p.locator('#p_f0').isVisible() && (await p.inputValue('#p_f0')) === '2' && await p.evaluate(() => { const r = document.querySelector('#pSet').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }); await p.fill('#p_f0', '13'); await cho(600); await chup(p, '241-force-index-so'); const v13 = await duong(p, 2), dg = (await dong('fi').innerText()).replace(/\s+/g, ' '); dung('nút ở chú thích Force Index: mở bảng ngay chỗ số của nó; đổi 2 thành 13 thì đường tính lại đúng', mo1 && bang(v13, fiDo(du(C, 'BTCUSDT'), 13).slice(-400)) && /^Force Index 13 /.test(dg), dg);
      const loi = []; for (const x of ['0', '201', '', '1.5']) { await p.fill('#p_f0', x); await cho(500); loi.push(/^Force Index: độ dài từ 1 đến 200/.test(await p.locator('#pErr').innerText())); } await p.locator('#pSet [data-g=fi] > summary').tap({ position: { x: 200, y: 12 } }); await cho(350); const g = await p.locator('#pSet [data-g=fi] .gs').innerText(); await p.fill('#p_f0', '1').catch(() => {}); await bam('#pClose'); dung('số không hợp lệ thì báo, không đổi; thu gọn lại ghi EMA 13', loi.every(Boolean) && g === 'EMA 13', loi.join() + ' ' + g);
      await p.reload(); await xong(p); await cho(500); const v = await p.evaluate(k => JSON.parse(localStorage.getItem(k)).per.btc.p.fi, K2); await bam('#bSet'); await cho(150); await bam('#pReset'); await cho(300); await bam('#pClose'); dung('mở lại app vẫn nhớ 13; Khôi phục mặc định thì về 2', v === 13 && bang(await duong(p, 2), fiDo(du(C, 'BTCUSDT'), 2).slice(-400)), v);
      sach('nhóm 24, bật tắt', p); await c.close();
    };

    // đường cam ở ô Force Index, ô A/D: hai đầu là hai đỉnh (đáy) của chỉ báo đó, 0 là chỉ báo đó không phân kỳ; tính bằng chương trình Python viết riêng (kiem-app-29.py)
    const DAU = [['2021-07-18', ['2021-06-25', '2021-07-15'], ['2021-06-21', '2021-07-16']], ['2021-11-12', ['2021-10-06', '2021-11-08'], ['2021-10-20', '2021-11-09']], ['2024-09-09', ['2024-08-05', '2024-09-06'], 0], ['2025-04-09', ['2025-02-26', '2025-04-06'], 0], ['2025-08-14', ['2025-07-11', '2025-08-13'], ['2025-07-14', '2025-08-13']], ['2025-09-03', 0, 0], ['2026-05-17', ['2026-04-13', '2026-05-04'], 0], ['2026-07-04', ['2026-06-05', '2026-06-25'], 0], ['2026-09-28', 0, 0]];
    const camO = async () => {
      const xem = async (T, o, ds) => {
        const { c, p, bam } = await mo(o), toi = async d => { await p.evaluate(([a, b]) => __bd.timeScale().setVisibleLogicalRange({ from: a, to: b }), [chi(d) - 62, chi(d) + 8]); await cho(400); };
        // ở ô k: phần màu cam dọc đường nối hai nến a, b (nét đứt 5-3 thì chừng 0,6), và số cột có màu cam trong khoảng đó
        const doCam = async (k, a, b) => { const anh = (await p.locator('#chart').screenshot()).toString('base64'); return p.evaluate(async ([anh, k, a, b]) => {
          const im = await createImageBitmap(await (await fetch('data:image/png;base64,' + anh)).blob()), cv = new OffscreenCanvas(im.width, im.height), g = cv.getContext('2d'); g.drawImage(im, 0, 0);
          const R = document.querySelector('#chart').getBoundingClientRect(), z = im.width / R.width, P = __bd.panes()[k], q = P.getHTMLElement().getBoundingClientRect(), L = P.getSeries().find(s => s.seriesType() === 'Line'), D = L.data(), X = i => __bd.timeScale().logicalToCoordinate(i), Y = i => q.top - R.top + L.priceToCoordinate(D[i].value), cam = (d, i) => d[i] > 205 && d[i + 1] > 90 && d[i + 1] < 205 && d[i + 2] < 140;
          let dem = 0; for (let i = 0; i < 80; i++) { const f = (i + .5) / 80, x = X(a) + (X(b) - X(a)) * f, y = Y(a) + (Y(b) - Y(a)) * f; if ([-1, 0, 1].some(e => cam(g.getImageData(Math.round(x * z), Math.round((y + e) * z), 1, 1).data, 0))) dem++; }
          const x0 = Math.round(X(a) * z), w = Math.round((X(b) - X(a)) * z), d = g.getImageData(x0, Math.round((q.top - R.top + 18) * z), w, Math.round((q.height - 18) * z)).data, cot = new Set(); for (let i = 0; i < d.length; i += 4) if (cam(d, i)) cot.add((i / 4) % w);
          return [+(dem / 80).toFixed(2), cot.size]; }, [anh, k, a, b]); };
        const sai = []; for (const [d, fi, ad] of ds) { await toi(d); await chup(p, `242-duong-cam-${T}-${d}`); for (const [k, v, t] of [[2, fi, 'Force Index'], [3, ad, 'A/D']]) { const [ty, cot] = v ? await doCam(k, chi(v[0]), chi(v[1])) : await doCam(k, chi(d) - 12, chi(d)); if (v ? ty < .4 || ty > .95 : cot) sai.push([d, t, ty, cot].join(' ')); } }
        dung(`${T}: ô Force Index, ô A/D có đường cam nối đúng hai đỉnh (đáy) khi chỉ báo đó cũng phân kỳ, không phân kỳ thì không có`, !sai.length, sai.join(' ; ') || undefined);
        if (o === LAP) { await toi('2025-08-14'); await chiBao(p, 'pk'); const t0 = [await doCam(2, chi('2025-07-11'), chi('2025-08-13')), await doCam(3, chi('2025-07-14'), chi('2025-08-13'))].map(x => x[1]).join(); await chiBao(p, 'pk'); await bam('#bSet'); await bam('#pSet [data-g=fi] .gs'); await cho(200); await p.fill('#p_f0', '13'); await cho(600); await bam('#pClose'); await p.mouse.move(700, 15); await toi('2025-08-14'); const t1 = await doCam(2, chi('2025-07-11'), chi('2025-08-13')), t2 = await doCam(3, chi('2025-07-14'), chi('2025-08-13')); dung('tắt Lệnh phân kỳ thì hai ô cũng hết đường cam; Force Index đặt số khác 2 thì ô đó thôi vẽ, ô A/D vẫn có', t0 === '0,0' && t1[1] === 0 && t2[0] > .4, [t0, t1, t2].join(' ; ')); }
        sach('nhóm 24, đường cam, ' + T, p); await c.close();
      };
      await Promise.all([xem('laptop', LAP, DAU), xem('điện thoại', DT, DAU.slice(3, 6))]);
    };

    // vẽ ở hai ô mới
    const veO = async () => {
      const { c, p, bam } = await mo(LAP), keo = chuot(p), O = await cacO(p), F = O[2], A = O[3];
      await bam('[data-tool=line]'); await keo(500, F.y + 30, 640, F.y + 60); await bam('[data-tool=rect]'); await keo(500, A.y + 24, 640, A.y + 62); await bam('[data-tool=hline]'); await p.mouse.click(800, A.y + 45); await cho(150); await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await chup(p, '243-ve-o-moi'); const h0 = JSON.stringify(await hinh(p));
      dung('vẽ được ở ô Force Index, ô A/D', (await ke(p)) === 'line amber 1 fi | rect amber 1 ad | hline amber 1 ad' && O.length === 5, await ke(p));
      await p.reload(); await xong(p); await cho(600); await p.mouse.click(570, F.y + 45); await cho(200); const c1 = await chon(p); await p.keyboard.press('Escape'); await p.mouse.click(1000, A.y + 45); await cho(200); const c2 = await chon(p); await p.keyboard.press('Escape'); dung('mở lại app: hình ở hai ô đó còn nguyên, bấm vào thì chọn được', c1 && c2 && JSON.stringify(await hinh(p)) === h0, c1 + ' ' + c2);
      await chiBao(p, 'fi'); await cho(300); await p.click('#bClear'); await cho(150); const m = (await p.locator('#pXoa .xd').nth(1).innerText()).replace(/\s+/g, ' '); await p.keyboard.press('Escape'); const h1 = JSON.stringify(await hinh(p)); await chiBao(p, 'fi'); await cho(400); await p.mouse.click(570, F.y + 45); await cho(200); dung('ẩn ô Force Index: hình ở ô đó cất theo mà không mất, hiện ô lại thì hình về', h1 === h0 && /3 hình/.test(m) && await chon(p), m); await p.keyboard.press('Escape');
      // nam châm bám vào đường của ô đó
      const q = await p.evaluate(() => [2, 3].map(k => { const P = __bd.panes()[k], L = P.getSeries().find(s => s.seriesType() === 'Line'), d = L.data(), r = P.getHTMLElement().getBoundingClientRect(); let i = d.length - 12; while (k === 2 && Math.abs(L.priceToCoordinate(d[i].value) - L.priceToCoordinate(0)) < 12) i--; return { x: r.left + __bd.timeScale().logicalToCoordinate(i), y: r.top + L.priceToCoordinate(d[i].value), v: d[i].value }; })); await bam('#bMag'); await bam('[data-tool=line]'); for (const z of q) await keo(z.x, z.y + 3, z.x - 90, z.y + (z.y > 700 ? -14 : 14)); await p.keyboard.press('Escape'); const N = (await hinh(p)).slice(-2); dung('nam châm bám vào đường Force Index, đường A/D', N.length === 2 && N[0].pane === 'fi' && N[1].pane === 'ad' && N.every((d, i) => Math.abs(d.a.p - q[i].v) <= 1e-6 * Math.abs(q[i].v)), N.map(d => d.pane + ' ' + d.a.p.toFixed(0)).join(' ; ') + ' so với ' + q.map(z => z.v.toFixed(0)).join(' ; ')); await bam('#bMag');
      sach('nhóm 24, vẽ ở ô mới', p); await c.close();
    };

    // thanh dưới của laptop
    const TAT = '3T 6T ĐN 1N 2N TC', DU = '3 tháng gần nhất | 6 tháng gần nhất | Từ đầu năm nay | 1 năm gần nhất | 2 năm gần nhất | Tất cả các nến đang có';
    const nutDuoi = p => p.evaluate(() => [...document.querySelectorAll('.bot button')].filter(b => b.offsetWidth).map(b => { const r = b.getBoundingClientRect(); return { ten: b.dataset.range || b.dataset.tool || b.dataset.w || b.id, x: r.left, r: r.right, y: r.top, b: r.bottom, w: r.width, h: r.height }; }).sort((a, b) => a.x - b.x)), khongDe = (L, w) => L.every((q, i) => q.x >= -.5 && q.r <= w + .5 && (!i || q.x >= L[i - 1].r - .5));
    const thanhLap = async () => {
      const { c, p, bam } = await mo(LAP), keo = chuot(p), H = await nutDuoi(p), kq = []; await chup(p, '244-thanh-duoi-laptop');
      dung('laptop: mọi thứ ở thanh dưới, một hàng: khoảng thời gian, lịch, công cụ vẽ, rồi log, auto, Ẩn toàn bộ sát bên phải', H.map(x => x.ten).join(' ') === '3m 6m ytd 1y 2y all bNgay cursor line arrow hline rect bMag bUndo bClear bLog bAuto bAn' && new Set(H.map(x => x.y)).size <= 2 && Math.max(...H.map(x => x.b)) - Math.min(...H.map(x => x.y)) <= 24 && khongDe(H, 1440) && 1440 - H.at(-1).r < 8, H.map(x => x.ten).join(' '));
      dung('không còn cột công cụ bên trái: biểu đồ sát mép trái, trọn bề ngang', await p.evaluate(() => { const r = document.querySelector('#chart').getBoundingClientRect(); return !document.querySelector('.rail') && r.left === 0 && r.width === innerWidth; }));
      const vt = await p.evaluate(() => { const b = [...document.querySelectorAll('[data-range]')]; return [b.map(x => x.innerText).join(' '), b.map(x => x.title).join(' | ')]; }); dung('các khoảng thời gian viết tắt, rê chuột thì hiện đủ chữ', vt[0] === TAT && vt[1] === DU, vt.join(' ; '));
      await bam('[data-tool=arrow]'); for (const w of [1440, 1280, 1100, 1024, 900, 760, 700, 641]) { await p.setViewportSize({ width: w, height: 800 }); await cho(250); const L = await nutDuoi(p); if (L.length !== 22 || !khongDe(L, w) || Math.max(...L.map(x => x.b)) - Math.min(...L.map(x => x.y)) > 24) kq.push(w + ': ' + L.length + ' nút'); if (w === 641) await chup(p, '245-thanh-duoi-641'); } dung('cửa sổ rộng hẹp từ 641 tới 1440, đang cầm bút: vẫn một hàng, đủ nút nét vẽ, không nút nào đè nhau hay bị cắt', !kq.length, kq.join(' ; ') || undefined); await p.setViewportSize(LAP.viewport); await cho(400);
      // vẽ liền tay, không phải chọn lại bút
      await keo(500, 200, 600, 260); const s1 = [await but(p), await chon(p)].join(' '), g1 = await p.locator('#hint').isVisible(); await keo(650, 220, 760, 300); const g2 = await p.locator('#hint').isVisible(); await chup(p, '246-hai-mui-ten'); dung('laptop: bấm mũi tên một lần rồi vẽ liền hai mũi tên; vẽ xong vẫn cầm mũi tên, đều nét mảnh, màu cam; lời chỉ cách vẽ cất sau hình đầu', s1 === 'arrow true' && (await but(p)) === 'arrow' && (await ke(p)) === 'arrow amber 1 price | arrow amber 1 price' && !g1 && !g2, [s1, await ke(p), g1, g2].join(' ; '));
      await bam('#nets [data-w="5.5"]'); await bam('#selbar [data-color=red]'); const w1 = await net(p); await keo(800, 240, 900, 300); dung('đổi nét, đổi màu: chỉ hình vừa vẽ đổi, mũi tên kế tiếp lại nét mảnh, màu cam', w1 === '5.5' && (await net(p)) === '1' && (await ke(p)).endsWith('arrow red 5.5 price | arrow amber 1 price'), await ke(p));
      for (const [t, viec] of [['line', async i => { await p.mouse.click(400 + i * 90, 180); await cho(420); await p.mouse.click(460 + i * 90, 230 + i * 20); await cho(420); }], ['hline', async i => { await p.mouse.click(900, 330 + i * 40); await cho(420); }], ['rect', i => keo(950 + i * 80, 180, 1010 + i * 80, 230)]]) { await bam(`[data-tool=${t}]`); await viec(0); await viec(1); } dung('đường thẳng, đường ngang, ô chữ nhật cũng vậy: chọn một lần, vẽ liền hai hình', (await ke(p)).split(' | ').slice(3).join(' | ') === 'line amber 1 price | line amber 1 price | hline amber 1 price | hline amber 1 price | rect amber 1 price | rect amber 1 price' && (await but(p)) === 'rect', await ke(p));
      // bấm đúp lúc xong, kéo quá ngắn, Esc, Ctrl+Z, lăn chuột
      const n0 = (await hinh(p)).length; await bam('[data-tool=line]'); await p.mouse.click(600, 420); await cho(400); await p.mouse.dblclick(720, 440); await cho(300); const d1 = [(await hinh(p)).length - n0, await p.locator('#hint').isVisible()].join(' '); await p.mouse.click(400, 420); await cho(200); const d2 = await p.locator('#hint').innerText(); await p.keyboard.press('Escape'); await cho(100); const d3 = [(await hinh(p)).length - n0, await but(p)].join(' '); await p.keyboard.press('Escape'); await cho(100); const d4 = [await but(p), await chon(p)].join(' ');
      dung('laptop: bấm đúp lúc xong không mở thêm hình; Esc lần đầu bỏ hình đang vẽ dở, lần nữa thì thôi cầm bút', d1 === '1 false' && /^Bấm để đặt điểm cuối/.test(d2) && d3 === '1 line' && d4 === 'cursor false', [d1, d2, d3, d4].join(' ; '));
      await bam('[data-tool=arrow]'); await p.mouse.click(600, 480); await cho(420); await p.mouse.click(601, 480); await cho(420); const k1 = [(await hinh(p)).length - n0, await but(p)].join(' '); await keo(600, 400, 700, 420); await p.keyboard.press('Control+z'); await cho(100); const k2 = [(await hinh(p)).length - n0, await but(p)].join(' '); const v0 = await tam(p); await p.mouse.move(700, 300); for (let i = 0; i < 4; i++) { await p.mouse.wheel(0, 240); await cho(60); } await cho(300); const v1 = await tam(p); dung('hai đầu trùng nhau thì bỏ, Ctrl+Z bỏ hình vừa vẽ, lăn chuột thu nhỏ biểu đồ: lúc nào cũng vẫn cầm bút', k1 === '1 arrow' && k2 === '1 arrow' && v1[1] - v1[0] > (v0[1] - v0[0]) * 1.1 && (await but(p)) === 'arrow' && (await hinh(p)).length === n0 + 1, [k1, k2, v0.map(Math.round), v1.map(Math.round)].join(' ; '));
      await bam('#bAn'); await cho(400); const a1 = await p.evaluate(() => [...document.querySelectorAll('.bot button')].filter(b => b.offsetWidth).map(b => b.id).join()); await p.keyboard.press('Escape'); await cho(400); dung('Ẩn toàn bộ: công cụ vẽ cất theo, bỏ bút; hiện lại thì đủ nút', a1 === 'bAn' && (await but(p)) === 'cursor' && (await nutDuoi(p)).length === 18, a1);
      sach('nhóm 24, thanh dưới laptop', p); await c.close();
    };

    // điện thoại: công cụ vẽ nằm sau nút cây bút
    const thanhDt = async () => {
      const { c, p } = await mo(DT), keo = await keoVoi(c, p), sai = [], day = async () => (await nutDuoi(p)).filter(x => x.y > (innerH - 30)), innerH = DT.viewport.height, ve = () => p.locator('.ve').isVisible(), khung = s => p.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }, s);
      dung('điện thoại: lúc đầu công cụ vẽ cất đi, thanh dưới có nút cây bút; các khoảng thời gian viết tắt', !(await ve()) && await p.locator('#bVe').isVisible() && (await p.getAttribute('#bVe', 'aria-expanded')) === 'false' && (await p.evaluate(() => [...document.querySelectorAll('[data-range]')].map(x => x.innerText).join(' '))) === TAT);
      for (const w of [340, 360, 384, 412]) {
        await p.setViewportSize({ width: w, height: innerH }); await cho(300); const D0 = await day(), h0 = (await cacO(p)).at(-1).b, cuon = await p.evaluate(() => { const k = document.querySelector('.kh'); return k.scrollWidth > k.clientWidth; }); if (w >= 360 && (cuon || !khongDe(D0, w) || D0.length !== 11)) sai.push(w + ' thanh dưới ' + D0.length + ' ' + cuon);
        await p.tap('#bVe'); await cho(350); const D1 = await day(), V = (await nutDuoi(p)).filter(x => x.y < innerH - 30), h1 = (await cacO(p)).at(-1).b; if (V.map(x => x.ten).join(' ') !== 'cursor line arrow hline rect bMag bUndo bClear' || JSON.stringify(D1) !== JSON.stringify(D0) || Math.abs(D1[0].y - V[0].b) > 6 || !(h0 - h1 > 30 && h0 - h1 < 40)) sai.push(w + ' mở ra ' + JSON.stringify([V.map(x => x.ten).join(), h0 - h1]));
        await p.tap('[data-tool=arrow]'); await cho(250); const V2 = (await nutDuoi(p)).filter(x => x.y < innerH - 30); if (V2.length !== 12 || !khongDe(V2, w) || V2.some(x => x.w < 26 || x.h < 30) || V2.slice(0, 8).some((x, i) => x.x !== V[i].x)) sai.push(w + ' cầm bút ' + JSON.stringify(V2.map(x => [x.ten, Math.round(x.x), Math.round(x.w)]))); if (w !== 412) await chup(p, '247-hang-ve-' + w); await p.tap('#bVe'); await cho(300); if (await ve() || (await but(p)) !== 'cursor') sai.push(w + ' không cất');
      }
      dung('340 tới 412 điểm: bấm cây bút thì hàng công cụ hiện ngay trên thanh dưới, thanh dưới đứng yên; cầm bút thì có thêm bốn nét vẽ, đủ to để chạm, không đè nhau; bấm lần nữa thì cất, bỏ bút', !sai.length, sai.join(' ; ') || undefined); await p.setViewportSize(DT.viewport); await cho(400);
      // vẽ liền tay
      await p.tap('#bVe'); await p.tap('[data-tool=arrow]'); await cho(200); await keo(110, 250, 190, 300); await keo(210, 260, 290, 330); await chup(p, '248-dien-thoai-hai-mui-ten'); dung('điện thoại: chọn mũi tên một lần, vẽ liền hai mũi tên, vẫn cầm mũi tên', (await ke(p)) === 'arrow amber 1 price | arrow amber 1 price' && (await but(p)) === 'arrow' && await chon(p), await ke(p));
      // đang cầm bút thì chạm trúng nút nhỏ của ô chỉ báo cũng là vẽ, không tắt mất ô đó
      await p.tap('[data-tool=cursor]'); const x = await p.locator('.lg .lr:has(.c-ad) .lb').last().boundingBox(), y = await p.locator('.lg .lr:has(.c-fi) .gr').boundingBox(); await p.tap('[data-tool=line]'); await cho(150); await keo(x.x + 8, x.y + 8, x.x + 90, x.y + 40); await keo(y.x + 8, y.y + 8, y.x + 90, y.y + 34); dung('đang cầm bút, chạm trúng nút × hay nút chỉnh của ô chỉ báo: vẽ ở ô đó, ô không bị tắt, bảng không mở', (await ke(p)).endsWith('line amber 1 ad | line amber 1 fi') && (await dangBat(p)) === MAC && !(await p.locator('#pSet').isVisible()), await ke(p)); await p.tap('[data-tool=cursor]'); await cho(150); dung('về con trỏ thì các nút nhỏ hiện lại, bấm được', await p.locator('.lg .lr:has(.c-ad) .lb').last().isVisible() && await (async () => { await p.locator('.lg .lr:has(.c-ad) .lb').last().tap(); await cho(300); return (await dangBat(p)) === MAC.replace('ad ', ''); })()); await chiBao(p, 'ad'); await cho(300);
      // cất hàng công cụ: kéo được biểu đồ; chạm hình cũ thì nét vẽ nằm trong thanh màu
      await p.tap('[data-tool=arrow]'); await p.tap('#bVe'); await cho(350); const n0 = (await hinh(p)).length, v0 = await tam(p); await keo(120, 380, 240, 381); await cho(300); const v1 = await tam(p); dung('bấm cây bút cất hàng công cụ: bỏ bút, kéo biểu đồ được ngay', (await but(p)) === 'cursor' && !(await ve()) && v1[0] < v0[0] - 5 && (await hinh(p)).length === n0, [v0[0], v1[0]].map(Math.round).join(' ')); await p.tap('#bAuto'); await cho(400);
      await p.reload(); await xong(p); await cho(500); const d = await p.evaluate(k => { const h = JSON.parse(localStorage.getItem(k)).items[0], s = __bd.panes()[0].getSeries().find(s => s.seriesType() === 'Candlestick'), D = s.data(), i = t => D.findIndex(q => q.time === t), r = document.querySelector('#chart').getBoundingClientRect(), P = q => [r.left + __bd.timeScale().logicalToCoordinate(i(q.t)), r.top + s.priceToCoordinate(q.p)], a = P(h.a), b = P(h.b); return [a[0] + (b[0] - a[0]) * .3, a[1] + (b[1] - a[1]) * .3]; }, KD); await p.touchscreen.tap(...d); await cho(300); const s1 = await chon(p), b1 = await khung('#selbar'), trong = await p.evaluate(() => [...document.querySelectorAll('#selbar #nets [data-w]')].filter(b => b.offsetWidth).length); await p.tap('#selbar [data-w="3.5"]'); await cho(150); await chup(p, '249-chon-hinh-cu'); dung('hàng công cụ đang cất, chạm vào mũi tên cũ: thanh màu có sẵn bốn nét vẽ, đổi được nét, nằm gọn trong màn hình', s1 && trong === 4 && b1[0] >= 0 && b1[2] <= 384 && !(await ve()) && (await hinh(p))[0].w === 3.5, [s1, trong, b1.map(Math.round), (await hinh(p))[0].w].join(' ')); await p.touchscreen.tap(330, 420); await cho(200);
      // xoay ngang, xoay dọc, Ẩn toàn bộ
      await p.tap('#bVe'); await p.tap('[data-tool=rect]'); await p.setViewportSize({ width: 832, height: 384 }); await cho(700); const L = await nutDuoi(p); await chup(p, '250-nam-ngang'); const ng1 = L.length === 22 && khongDe(L, 832) && Math.max(...L.map(x => x.b)) - Math.min(...L.map(x => x.y)) <= 28 && !(await p.locator('#bVe').isVisible()); await p.setViewportSize(DT.viewport); await cho(700); dung('xoay ngang: công cụ vẽ nằm sẵn trong thanh dưới, một hàng; xoay dọc lại vẫn như lúc trước', ng1 && await ve() && (await but(p)) === 'rect' && (await nutDuoi(p)).length === 23, L.length + ' ' + (await nutDuoi(p)).length);
      await p.tap('#bAn'); await cho(500); const an1 = (await nutDuoi(p)).map(q => q.ten).join(); await p.tap('#bAn'); await cho(500); dung('Ẩn toàn bộ rồi hiện lại: hàng công cụ vẫn mở như trước, bút đã cất', an1 === 'bAn' && await ve() && (await but(p)) === 'cursor', an1);
      // Đầu năm: trước đây điện thoại không có nút này
      await p.tap('#bVe'); await p.tap('[data-range=ytd]'); await cho(500); const y0 = await tam(p), dn = (Date.UTC(new Date(Date.now()).getUTCFullYear(), 0, 1) / 1000 - MOC) / DAY; dung('ĐN: biểu đồ hiện từ 1 tháng 1 năm nay', Math.abs(y0[0] - dn) < 6, y0[0].toFixed(1) + ' ' + dn);
      sach('nhóm 24, thanh dưới điện thoại', p); await c.close();
    };

    // chú thích nói rõ phân kỳ nằm ở đâu, bấm là tới
    const loiDan = async () => {
      await Promise.all([['laptop', LAP, 'Phân kỳ MACD: xem ở khung 1D', 'gần nhất: S 28/9/2026, lời 9,2%', 'gần nhất: B 9/4/2025, lời 11,7%'], ['điện thoại', DT, 'Phân kỳ: ở khung 1D', 'Phân kỳ: S 28/9/2026', 'Phân kỳ: B 9/4/2025']].map(async ([T, o, cau, ganCau, phatCau]) => {
        const { c, p, bam } = await mo(o), lk = async () => p.evaluate(() => [...document.querySelectorAll('.lg .lr .lk')].filter(b => b.getClientRects().length).map(b => b.innerText.replace(/\s+/g, ' ').trim()).join(' / ')), S = async () => (await docNhan(p)).filter(n => n.ten === 'S').length, xa = async i => { await p.evaluate(i => __bd.timeScale().setVisibleLogicalRange({ from: i, to: i + 90 }), i); await cho(300); }, kq = [], ngay = [];
        for (const tf of ['1w', '1M']) { await bam(`[data-tf="${tf}"]`); await cho(900); const t = await lk(); await chup(p, `251-loi-dan-${tf}-${T}`); await bam('.lg .lr .lk'); if (o === LAP) { await cho(1200); ngay.push(await lk()); await p.mouse.move(700, 15); } await cho(1500); kq.push([t, await dangO(p), await S() > 0].join(' ')); }
        dung(`${T}: khung 1W, 1M ghi phân kỳ xem ở khung 1D; bấm vào là qua khung 1D, thấy ngay nhãn của lệnh gần nhất`, kq.every(x => x === cau + ' 1d true') && ngay.every(x => x === ganCau), [...kq, ...ngay].join(' ; '));
        const g0 = await lk(); await xa(600); const s0 = await S(); await bam('.lg .lr .lk'); if (o === LAP) await p.mouse.move(700, 15); await cho(900); const s1 = await S(), v = await tam(p); dung(`${T}: khung 1D ghi lệnh gần nhất, đang ở đoạn cũ mà bấm vào thì biểu đồ chạy tới lệnh đó`, g0 === ganCau && s0 === 0 && s1 >= 1 && v[0] < chi('2026-09-28') && v[1] > chi('2026-09-28'), [g0, s0, s1, v.map(Math.round)].join(' ')); await chup(p, '252-lenh-gan-nhat-' + T);
        // chuột đi từ giữa biểu đồ tới chỗ "gần nhất": ngang qua nến đang giữ lệnh thì dòng Lệnh nói về nến đó, tới nơi thì chỗ bấm phải còn nguyên ở đó
        if (o === LAP) {
          const hong = []; let giu = 0;
          for (const [i, n] of [[2560, 90], [2500, 90], [2480, 180], [2400, 180], [1300, 90], [600, 365]]) {
            await p.mouse.move(700, 15); await p.evaluate(([i, n]) => __bd.timeScale().setVisibleLogicalRange({ from: i, to: i + n }), [i, n]); await cho(200);
            const r = await p.evaluate(() => { const r = document.querySelector('.lg .lr .lk').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
            await p.mouse.move(r[0], 300); await cho(60); giu += /Giữ|Chạm|SL/.test(await p.evaluate(() => document.querySelector('.lg .lr.pk b').textContent)) ? 1 : 0;
            for (let k = 1; k <= 8; k++) { await p.mouse.move(r[0], 300 + (r[1] - 300) * k / 8); await cho(16); } await cho(100);
            const s = await p.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('.lk')?.innerText || '', r); if (s !== ganCau) hong.push(`${i} ${n}: "${s}"`);
          }
          await p.mouse.down(); await p.mouse.up(); await p.mouse.move(700, 15); await cho(900); const v = await tam(p);
          dung('laptop: đưa chuột ngang qua các nến đang giữ lệnh tới chỗ "gần nhất" thì nó vẫn ở đó, bấm được', !hong.length && giu >= 4 && v[0] < chi('2026-09-28') && v[1] > chi('2026-09-28'), [giu, ...hong, v.map(Math.round)].join(' ; '));
        }
        // phát lại: chỉ kể lệnh đã xong tới ngày đó. Bên vàng, hay khi tắt Lệnh phân kỳ thì không có dòng này
        await bam('#bReplay'); await cho(200); await p.evaluate(() => { document.querySelector('#rDate').value = '2025-06-01'; }); await bam('#rGo'); await cho(500); const r1 = await lk(); await bam('#rExit'); await cho(400); await chiBao(p, 'pk'); const t1 = await lk(); await bam('[data-tf="1w"]'); await cho(900); const t2 = await lk(); await chiBao(p, 'pk'); await cho(300); const t3 = await lk(); await sangMa(p, 'xaup'); const t4 = await lk(); await bam('[data-tf="1w"]'); await cho(900); const t5 = await lk(); await sangMa(p, 'xau'); const t6 = await lk();
        dung(`${T}: phát lại thì chỉ kể lệnh đã xong tới ngày đó; tắt Lệnh phân kỳ, hay xem vàng thì không có dòng này`, r1 === phatCau && t1 === '' && t2 === '' && t3 === cau && t4 === '' && t5 === '' && t6 === '', [r1, t1, t2, t3, t4, t5, t6].join(' ; ')); sach('nhóm 24, lời dẫn, ' + T, p); await c.close();
      }));
    };

    // máy đang dùng bản 3.1 thật (lấy từ kho git), để như laptop của thầy lúc nhắn: khung 1W, tắt RSI, EMA 13, Impulse, ẩn XAUUSDT.P; tự lên bản này: mọi thứ còn nguyên, chỉ thêm hai ô mới
    const lenBan31 = async () => {
      const cu = fs.mkdtempSync(path.join(require('os').tmpdir(), 'ban31-')); require('child_process').execSync(`git archive 663cd58 docs | tar -x -C ${cu}`, { cwd: path.join(DOCS, '..') }); let goc1 = path.join(cu, 'docs');
      const rieng = http.createServer((q, s) => { const f = path.join(goc1, decodeURIComponent(new URL(q.url, 'http://x').pathname).slice(9) || 'index.html'); if (!f.startsWith(goc1) || !fs.existsSync(f)) { s.writeHead(404).end(); return; } s.writeHead(200, { 'content-type': LOAI[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' }).end(fs.readFileSync(f)); }); await new Promise(r => rieng.listen(0, '127.0.0.1', r));
      const net1 = (id, a, b, them) => ({ id, type: 'line', pane: 'price', a: { t: giay(a[0]), p: a[1] }, b: { t: giay(b[0]), p: b[1] }, color: 'amber', w: 1, ...them }), HINH = { [KD]: JSON.stringify({ items: [net1('b1', ['2026-11-20', 52000], ['2026-12-01', 50000]), net1('b2', ['2026-10-20', 900], ['2026-12-01', 400], { type: 'arrow', pane: 'm', color: 'red', w: 3.5 }), net1('b3', ['2026-10-20', 60], ['2026-12-01', 40], { type: 'rect', pane: 'rsi' })] }), [KD + ':xaup']: JSON.stringify({ items: [net1('p1', ['2026-12-15', 3700], ['2026-12-20', 3600])] }) };
      const { c, p, bam } = await mo(LAP, HINH, choGia(), `http://localhost:${rieng.address().port}/trading/`, 'allow'), chua = () => p.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter(k => /^btcusdt-binance-chart:|^trading-app:/.test(k) && !/:nen:/.test(k)).sort().map(k => [k, localStorage.getItem(k)]))), ban = () => p.evaluate(() => document.querySelector('#chuY').textContent.match(/Phiên bản ([\d.]+)\./)[1]).catch(() => '');
      await p.evaluate(() => navigator.serviceWorker.ready); await cho(2500); const b0 = await ban(); for (const k of ['rsi', 'e13', 'imp']) await chiBao(p, k); await bam('#bCai'); await cho(200); await bam('#pCai [data-g=ma] > summary'); await cho(200); await bam('[data-ma=xaup]'); await p.keyboard.press('Escape'); await bam('[data-tf="1w"]'); await cho(900); const d0 = await dangBat(p), k0 = await chua(); await chup(p, '253-ban-3.1');
      goc1 = DOCS; let b1 = b0; for (let i = 0; i < 8 && (b1 === b0 || !b1); i++) { await p.reload().catch(() => {}); await xong(p); await cho(2500); b1 = await ban(); } await cho(800); const k1 = await chua(), khac = Object.keys(k0).filter(k => k0[k] !== k1[k]), moi1 = fs.readFileSync(path.join(DOCS, 'sw.js'), 'utf8').match(/trading-([\d.]+)/)[1]; await chup(p, '254-len-tu-ban-3.1');
      dung('từ bản 3.1 tự lên bản mới: hình vẽ, chỉ báo đang tắt, khung 1W, mã đã ẩn còn nguyên từng chữ', b0 === '3.1' && b1 === moi1 && !khac.length && Object.keys(k1).length === Object.keys(k0).length && d0 === 'atr dots m pk tp' && (await dangO(p)) === '1w' && !(await p.locator('.hdr [data-sym=xaup]').isVisible()), [b0, b1, d0, ...khac.map(k => k + ': ' + k0[k] + ' → ' + k1[k])].join(' ').slice(0, 900));
      dung('lên bản mới thì BTCUSDT.P có thêm hai ô Force Index, A/D, các thứ đang tắt vẫn tắt', (await dangBat(p)) === 'ad atr dots fi m pk tp von' && (await p.evaluate(() => __bd.panes().length)) === 4, await dangBat(p));
      await bam('.lg .lr .lk'); await cho(1500); dung('bấm dòng Phân kỳ MACD: qua khung 1D, thấy nhãn S', (await dangO(p)) === '1d' && (await docNhan(p)).some(n => n.ten === 'S')); await chup(p, '255-qua-khung-1d'); await cho(300); const k2 = await chua(), khac2 = Object.keys(k2).filter(k => k0[k] !== k2[k]), a = JSON.parse(k0[K2]), z = JSON.parse(k2[K2]), moiThem = []; const L33 = z.per.lunc, nhuBtc = !!L33 && JSON.stringify(L33) === JSON.stringify({ ...z.per.btc, tf: '1d' }); delete z.per.lunc; /* mã mới của bản 3.3: lấy theo bộ đang để ở BTC */ /* bản 3.4: số vốn chưa gõ, bảng nhập vốn hiện sẵn ở mọi mã */ const von0 = z.von === 0 && z.nap === 0 && Object.values(z.per).every(q => q.show.von === true); delete z.von; delete z.nap; for (const s in z.per) delete z.per[s].show.von; for (const s in z.per) { const q = z.per[s]; for (const x of ['fi', 'ad']) if (x in q.show) { moiThem.push(s + x + q.show[x]); delete q.show[x]; } if ('fi' in q.p) { moiThem.push(s + q.p.fi); delete q.p.fi; } } a.per.btc.tf = '1d'; const deu = o => JSON.stringify(Object.keys(o).sort().map(k => [k, k === 'per' ? Object.keys(o[k]).sort().map(s => [s, o[k][s]]) : o[k]]));
      dung('sau đó bản lưu chỉ thêm đúng phần của hai chỉ báo mới và bảng nhập vốn', khac2.join() === K2 && deu(a) === deu(z) && nhuBtc && von0 && moiThem.join(' ').startsWith('btcfitrue btcadtrue btc2'), [nhuBtc, von0, khac2.join(), moiThem.join(' '), deu(a) === deu(z) ? '' : deu(a) + ' ; ' + deu(z)].join(' ; ').slice(0, 1500));
      sach('nhóm 24, lên từ bản 3.1', p); await c.close(); rieng.close(); rieng.closeAllConnections(); fs.rmSync(cu, { recursive: true, force: true });
    };
    await phan(24, { chiSo, bat, camO, veO, thanhLap, thanhDt, loiDan, lenBan31 });
  };

  /* 25. bản 3.3, thầy nhờ lúc 21g45 ngày 30/12/2026: "Vẽ biểu đồ lunc vào app cho tôi nhé. Chỉ trong tháng 12 về sau thôi". Mã 1000LUNCUSDT.P chỉ hiện từ 1/12/2026, chỉ báo và lệnh
     phân kỳ vẫn tính từ nến đầu tiên (9/9/2022); giá có năm chữ số lẻ; cùng luật với BTC. Các con số của lệnh lấy từ chương trình đo coin viết riêng (do-ds.js, sổ tay 16 của project) */
  const nhom25 = async () => {
    const LAP = { viewport: { width: 1440, height: 860 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false, userAgent: undefined }, DT = { viewport: { width: 384, height: 832 } }, TOI = { ...LAP, colorScheme: 'dark' }, KD = 'btcusdt-binance-chart:v1:draw', K2 = 'btcusdt-binance-chart:v2';
    const F = '1000LUNCUSDT', R0 = goc[F].rows, L0 = giay('2026-12-01'), T30 = giay('2026-12-30T15:00Z'), chi = d => (giay(d) - L0) / DAY, N30 = [.03525, .03592, .03488, .0353, 21e9], so5 = (x, d = 5) => (x < 0 ? '−' : '') + new Intl.NumberFormat('vi-VN', { minimumFractionDigits: d, maximumFractionDigits: d }).format(Math.abs(x));
    // mở app rồi qua LUNC. now: đồng hồ của máy và của chợ giả cùng đứng ở lúc đó, tệp gốc chỉ có các nến đã đóng; thay: các nến LUNC đặt riêng
    const mo = async (o, { kho = {}, now = 0, thay = {}, url = URL1, sw = 'block', C = choGia(), qua = true } = {}) => {
      if (now) C.now = now; C.thayMa = F; C.thay = Object.fromEntries(Object.entries(thay).map(([d, r]) => [giay(d), [giay(d), ...r]]));
      const [c, p] = await moi(C, { serviceWorkers: sw, ...o }); await c.addInitScript(GHI, kho);
      if (now) { const dong = Math.min(ngay(now) - DAY, giay('2026-12-29')); await p.clock.install({ time: now * 1000 }); for (const [t, m] of [['btcusdt', 'BTCUSDT'], ['1000luncusdt', F]]) await c.route(`**/data/${t}-1d.json`, r => r.fulfill({ json: { ...goc[m], last_closed: dong, rows: goc[m].rows.filter(x => x[0] <= dong) } })); }
      await p.goto(url); await xong(p); await cho(600); const sang = async s => { await cham1(p, `[data-sym=${s}]`); await cho1(p, s => document.querySelector(`[data-sym=${s}]`).getAttribute('aria-pressed') === 'true' && document.querySelector('#load').hidden && !document.querySelector('#upd').classList.contains('busy'), s, 15000); await cho(700); }; if (qua) await sang('lunc');
      const khung = async t => { await cham1(p, `[data-tf="${t}"]`); await cho1(p, t => document.querySelector(`[data-tf="${t}"]`).getAttribute('aria-pressed') === 'true' && document.querySelector('#load').hidden, t, 12000); await cho(500); };
      return { C, c, p, sang, khung, bam: s => cham1(p, s) };
    };
    const du = C => { const R = R0.filter(r => r[0] <= C.now); for (let t = R.at(-1)[0] + DAY; t <= C.now; t += DAY) R.push(nen(C, F, t)); return R; };   // đủ nến ngày từ 9/9/2022 tới nến đang chạy
    const gop = (R, tf) => { const M = new Map(); for (const r of R) { const d = new Date(r[0] * 1000), k = tf === '1w' ? r[0] - (d.getUTCDay() + 6) % 7 * DAY : tf === '1M' ? Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) / 1000 : r[0], q = M.get(k); if (!q) M.set(k, [k, ...r.slice(1)]); else { q[2] = Math.max(q[2], r[2]); q[3] = Math.min(q[3], r[3]); q[4] = r[4]; q[5] += r[5]; } } return [...M.values()]; };
    const docNen = p => p.evaluate(() => { const P = __bd.panes()[0], s = P.getSeries().find(s => s.seriesType() === 'Candlestick'), h = P.getHeight(), r = __bd.timeScale().getVisibleLogicalRange(); let ngoai = 0; const N = []; s.data().forEach((x, i) => { if (x.open === undefined) return; N.push([x.time, x.open, x.high, x.low, x.close]); if (i >= r.from && i <= r.to && (s.priceToCoordinate(x.high) < -1 || s.priceToCoordinate(x.low) > h + 1)) ngoai++; }); return { N, ngoai, tu: r.from, den: r.to }; });
    const lech = (a, b) => { if (a.length !== b.length) return `${a.length} nến, phải là ${b.length}`; for (let i = 0; i < a.length; i++) for (let k = 0; k < 5; k++) if (Math.abs(a[i][k] - b[i][k]) > 1e-9 + (i === a.length - 1 && k ? 1e-3 : 0)) return `nến ${i}: ${a[i]} khác ${b[i]}`; return ''; };
    const dongLenh = p => p.evaluate(() => { const r = document.querySelector('.lg .lr.pk'); return r ? [...r.children].filter(x => x.getClientRects().length).map(x => x.innerText.replace(/\s+/g, ' ').trim()).filter(x => x && x !== 'Lệnh').join(' | ') : ''; });   // màn hẹp thì không có chữ Lệnh
    const toaNen = (p, d, g) => p.evaluate(([i, g]) => { const r = document.querySelector('#chart').getBoundingClientRect(), s = __bd.panes()[0].getSeries().find(s => s.seriesType() === 'Candlestick'); return [r.left + __bd.timeScale().logicalToCoordinate(i), r.top + (g ? s.priceToCoordinate(g) : 300)]; }, [chi(d), g || 0]);
    const LUAT = ds => ds.map(e => [e, 1]), hang = d => R0.find(r => r[0] === giay(d));

    // chỉ hiện từ 1/12/2026 ở cả ba khung, tuần đầu đủ bảy ngày; mọi khoảng thời gian đều bấm được
    const nenDu = (ten, o) => async () => {
      const { C, c, p, khung, bam } = await mo(o), sai = [], ra = [], R = du(C);
      for (const tf of ['1d', '1w', '1M']) {
        await khung(tf); const mong = gop(R, tf).filter(r => r[0] + (tf === '1w' ? 6 * DAY : 0) >= L0); await bam('[data-range="all"]'); await cho(400); const q = await docNen(p), l = lech(q.N, mong); ra.push(`${tf} ${q.N.length} nến từ ${vn(q.N[0][0])}`); if (l || q.ngoai || q.tu > .5 || q.den < q.N.length - 1.5) sai.push([tf, l, q.ngoai, q.tu.toFixed(1), q.den.toFixed(1)].join(' ')); await chup(p, `260-${ten}-${tf}`);
        for (const k of ['3m', '6m', 'ytd', '1y', '2y']) { await bam(`[data-range="${k}"]`); await cho(150); const v = await docNen(p); if (v.ngoai || v.den < v.N.length - 1.5 || v.tu > v.N.length - 1) sai.push(tf + ' ' + k + ' ' + v.tu.toFixed(1) + ' ' + v.den.toFixed(1)); }
        if (tf !== '1d') { const t = await p.evaluate(() => [...document.querySelectorAll('.lg .lr .lk')].filter(b => b.getClientRects().length).map(b => b.innerText.replace(/\s+/g, ' ')).join()); if (t !== (o === DT ? 'Phân kỳ: ở khung 1D' : 'Phân kỳ MACD: xem ở khung 1D')) sai.push(tf + ' ' + t); }
      }
      dung(`${ten}: 1000LUNCUSDT.P chỉ có nến từ 1/12/2026 (tuần từ 30/11, đủ bảy ngày; tháng từ tháng 12), đúng giá, khoảng thời gian nào cũng bấm được`, !sai.length, sai.join(' ; ') || ra.join(' ; ')); sach('nhóm 25, đủ nến, ' + ten, p); await c.close();
    };

    // chỉ báo tính từ nến đầu tiên 9/9/2022, đúng bằng số tính riêng; đủ chữ số lẻ ở chú thích, bảng ATR, trục giá
    const chiSo = async () => {
      const { C, c, p, khung } = await mo(LAP), R = du(C), n = R.length - R.findIndex(r => r[0] === L0), ema = (x, n) => { let e = x[0]; return x.map(v => e += (v - e) * 2 / (n + 1)); }, wil = (x, n) => { let e = x[0]; return x.map(v => e += (v - e) / n); };
      const G = R.map(r => r[4]), m = ema(G, 12).map((x, i) => x - ema(G, 26)[i]), sg1 = ema(m, 9), H = m.map((x, i) => x - sg1[i]), TR = R.map((r, i) => i ? Math.max(r[2], G[i - 1]) - Math.min(r[3], G[i - 1]) : r[2] - r[3]), a13 = wil(TR, 13), e26 = ema(G, 26), e13 = ema(G, 13);
      const len = R.map((r, i) => i ? Math.max(G[i] - G[i - 1], 0) : 0), xuong = R.map((r, i) => i ? Math.max(G[i - 1] - G[i], 0) : 0), rl = wil(len, 14), rx = wil(xuong, 14), rsi = rl.map((x, i) => 100 - 100 / (1 + x / rx[i])), fi = ema(G.map((x, i) => i ? (x - G[i - 1]) * R[i][5] : 0), 2); let t = 0; const ad = R.map(r => t += r[2] > r[3] ? (r[4] - r[1]) / (r[2] - r[3]) * r[5] : 0);
      const B = await p.evaluate(() => { const P = __bd.panes(), L = (k, t) => P[k].getSeries().filter(s => s.seriesType() === t).map(s => s.data().filter(x => x.value !== undefined).map(x => x.value)); return { gia: L(0, 'Line'), m: L(1, 'Histogram')[0], fi: L(2, 'Line')[0], ad: L(3, 'Line')[0], rsi: L(4, 'Line') }; }), gan1 = (a, b, s) => a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) <= s * Math.max(Math.abs(b[i]), 1e-5)), duoi = x => x.slice(-n), co = (M, x, s) => M.some(q => gan1(q, duoi(x), s));
      const kq = { MACD: gan1(B.m, duoi(H), 1e-4), FI: gan1(B.fi, duoi(fi), 1e-6), AD: gan1(B.ad.map(x => x - B.ad[0]), duoi(ad).map((x, i, a) => x - a[0]), 1e-6), RSI: co(B.rsi, rsi, 1e-6), 'EMA 13': co(B.gia, e13, 1e-6), 'EMA 26': co(B.gia, e26, 1e-6), '+3 ATR': co(B.gia, e26.map((x, i) => x + 3 * a13[i]), 1e-6), '−3 ATR': co(B.gia, e26.map((x, i) => x - 3 * a13[i]), 1e-6) };
      dung('các chỉ báo của LUNC tính từ nến đầu tiên 9/9/2022, đúng bằng số tính riêng ở mọi nến đang hiện', Object.values(kq).every(Boolean) && n === B.m.length, Object.entries(kq).map(x => x.join(' ')).join(', '));
      const k = R.findIndex(r => r[0] === giay('2026-12-20')), [x, y] = await toaNen(p, '2026-12-20'); await p.mouse.move(x, y); await cho(200); const bang = await bangATR(p), lg = (await p.locator('.lg').allInnerTexts()).join(' ').replace(/\s+/g, ' '), mong = 'ATR TP B TP S | ' + [1, 2, 3].map(j => `±${j} ${so5(e26[k] + j * a13[k])} ${so5(e26[k] - j * a13[k])}`).join(' | ');
      dung('rê vào nến 20/12: bảng ATR, chú thích đủ năm chữ số lẻ, MACD sáu chữ số', bang === mong && lg.includes(['Mở', 'Cao', 'Thấp', 'Đóng'].map((q, j) => q + ' ' + so5(R[k][j + 1])).join(' ')) && lg.includes(so5(H[k], 6)), bang + ' ; ' + lg.slice(0, 420));
      await chup(p, '261-re-20-12'); await p.mouse.move(700, 15); const truc = await p.evaluate(() => [...__chu].filter(t => /^−?0,0\d+$/.test(t))); dung('trục giá, trục MACD ghi số lẻ, không vạch nào ghi trùng 0,00 hay 0,04', truc.some(t => t.length >= 6) && !truc.includes('0,00') && !(await p.evaluate(() => __chu.has('0,04') || __chu.has('0,03'))), truc.slice(0, 14).join(' '));
      // khối lượng tính theo đồng LUNC (một hợp đồng là 1.000 đồng)
      await chiBao(p, 'vol'); const kl = (await p.locator('.lg .lr:has(.c-vol)').innerText().catch(() => '')) || (await p.locator('.lg').first().innerText()); const v = R.at(-1)[5] * 1000, so0 = v >= 1e9 ? /tỷ LUNC/ : v >= 1e6 ? /tr LUNC/ : /LUNC/; dung('bật khối lượng: ghi gọn theo đồng LUNC', so0.test(kl), kl.replace(/\s+/g, ' ').slice(-60)); await khung('1w'); const kl2 = (await p.locator('.lg').first().innerText()).replace(/\s+/g, ' '); dung('khung tuần: khối lượng ghi theo tỷ LUNC', /Khối lượng ?[\d.,]+ tỷ LUNC/.test(kl2), kl2.slice(-60));
      sach('nhóm 25, số của chỉ báo', p); await c.close();
    };

    // lúc thầy nhờ (tối 30/12): nhãn B ở nến 29/12, SL, ba mốc TP như bản dò đã báo thầy
    const lenh = (ten, o) => async () => {
      const { c, p, bam, sang } = await mo(o, { now: T30, thay: { '2026-12-30': N30 } }), q = await soNhanVe(p, LUAT(['2026-12-29']), false, chi, hang); await chup(p, '262-lenh-' + ten); dung(`${ten}: chỉ một nhãn B, đúng nến 29/12/2026`, q.ok && q.thay === 1, JSON.stringify(q));
      const d1 = await dongLenh(p), b1 = await bangATR(p); dung(`${ten}: đang giữ lệnh mua 0,03525, SL 0,03028; TP 0,03947, 0,04155, 0,04364 chốt 20%, 50%, 30%`, d1 === (o === LAP || o === TOI ? '▲ Giữ B 0,03525 | SL 0,03028' : '▲ Giữ B 0,03525') && b1 === 'ATR TP B 29/12 | +1 0,03947 20% | +2 0,04155 50% | +3 0,04364 30%', d1 + ' ; ' + b1);
      if (o !== LAP && o !== TOI) { const v = () => p.evaluate(() => { const v = document.querySelector('.von'); return v ? v.innerText.replace(/\s+/g, ' ') : ''; }), v1 = await v(); await chiBao(p, 'von'); await cho(300); const d2 = await dongLenh(p), v2 = await v(); await chiBao(p, 'von'); await cho(300); dung(`${ten}: SL đã ghi ở bảng nhập vốn thì dòng Lệnh khỏi ghi lại; tắt bảng nhập vốn thì dòng Lệnh có SL`, /SL 0,03028/.test(v1) && v2 === '' && d2 === '▲ Giữ B 0,03525 | SL 0,03028' && (await dongLenh(p)) === '▲ Giữ B 0,03525', v1 + ' ; ' + d2); }
      const r = await p.evaluate(() => { const r = document.querySelector('#chart').getBoundingClientRect(); return [r.left, r.top]; }), n = q.M[0]; if (o === DT) await p.touchscreen.tap(r[0] + n.x, r[1] + n.y); else await p.mouse.click(r[0] + n.x, r[1] + n.y); await cho(620); const k = await p.locator('#hint').innerText(); dung(`${ten}: bấm nhãn B thì kể lệnh đó`, k === 'Mua 29/12/2026 ở 0,03525, SL 0,03028. Đang giữ.', k);
      const cam = await p.evaluate(async anh => { const im = await createImageBitmap(await (await fetch('data:image/png;base64,' + anh)).blob()), cv = new OffscreenCanvas(im.width, im.height), g = cv.getContext('2d'); g.drawImage(im, 0, 0); const R = document.querySelector('#chart').getBoundingClientRect(), z = im.width / R.width; return [0, 1].map(k => { const q = __bd.panes()[k].getHTMLElement().getBoundingClientRect(), d = g.getImageData(0, Math.round((q.top - R.top) * z), Math.round((__bd.timeScale().width() - 4) * z), Math.round(q.height * z)).data, W = Math.round((__bd.timeScale().width() - 4) * z), S = new Set(); for (let i = 0; i < d.length; i += 4) if (d[i] > 225 && d[i + 1] > 100 && d[i + 1] < 170 && d[i + 2] < 60) S.add((i / 4) % W); return Math.round(S.size / z); }); }, (await p.locator('#chart').screenshot()).toString('base64')); dung(`${ten}: đường phân kỳ màu cam ở ô giá và ô MACD`, cam.every(x => x > 60) && await p.evaluate(() => [...__dut].length === 1), cam.join(' '));
      await bam('#bHelp'); await cho(250); const h = await p.evaluate(() => ({ t: [...document.querySelectorAll('#pHelp h3, #pHelp h2, #pHelp summary, #pHelp b')].map(x => x.innerText.trim()).find(x => /^(1\. ?)?Phương pháp/.test(x)), k: document.querySelector('#helpPk').textContent, thay: document.querySelector('#helpPk').getClientRects().length > 0 })); await chup(p, '263-huong-dan-' + ten); await p.keyboard.press('Escape');
      dung(`${ten}: Hướng dẫn ghi phương pháp cho LUNC, đếm từ ngày đầu có nến, nói rõ các lệnh cũ không hiện`, /Phương pháp giao dịch cho LUNC$/.test(h.t || '') && h.thay && h.k === 'Kết quả giao dịch tính từ 9/9/2022 tới 30/12/2026: 3 lệnh đã xong trên khung 1D (nến ngày), 3 lời, 0 lỗ, còn 1 lệnh đang giữ. Đây là số trên giá cũ, lệnh còn ít, không có nghĩa là lần sau cũng lời. Biểu đồ chỉ hiện từ 1/12/2026 nên không thấy các lệnh trước đó.', h.t + ' ; ' + h.k);
      await sang('btc'); await bam('#bHelp'); await cho(250); const h2 = await p.evaluate(() => document.querySelector('#pHelp').innerText); await p.keyboard.press('Escape'); await sang('xaup'); await bam('#bHelp'); await cho(250); const h3 = await p.evaluate(() => document.querySelector('#pHelp').innerText); await p.keyboard.press('Escape'); dung(`${ten}: qua BTC thì ghi phương pháp cho BTC, qua vàng thì mục đó cất đi`, /Phương pháp giao dịch cho BTC/.test(h2) && !/cho LUNC/.test(h2) && !/Phương pháp giao dịch cho/.test(h3)); sach('nhóm 25, lệnh, ' + ten, p); await c.close();
    };

    // giá chạy tiếp: chạm TP1, TP2 rồi về giá vào; chạm SL; có đáy mới lúc đang giữ thì vẫn là lệnh cũ
    const chay = async () => {
      const thu = async (ten, thay, now, lenh, ke, bang) => { const { c, p } = await mo(LAP, { now: giay(now), thay }), q = await soNhanVe(p, LUAT(['2026-12-29']), false, chi, hang), d = await dongLenh(p); const r = await p.evaluate(() => { const r = document.querySelector('#chart').getBoundingClientRect(); return [r.left, r.top]; }); await p.mouse.click(r[0] + q.M[0].x, r[1] + q.M[0].y); await cho(620); const k = await p.locator('#hint').innerText(); await p.mouse.move(700, 15); await cho(150); const b = await bangATR(p); await chup(p, '264-' + ten.replace(/\W+/g, '-')); dung(ten, q.ok && q.thay === 1 && d === lenh && k === ke && (!bang || bang.test(b)), [q.sai, d, k, b].join(' ; ')); sach('nhóm 25, ' + ten, p); await c.close(); };
      const A = { '2026-12-30': N30, '2026-12-31': [.0353, .0399, .0351, .0396, 3e10], '2027-01-01': [.0396, .0419, .0391, .0405, 3e10], '2027-01-02': [.0405, .0408, .0370, .0372, 2e10], '2027-01-03': [.0372, .0374, .0351, .0355, 2e10], '2027-01-04': [.0355, .0361, .0352, .0357, 1e10] };
      await Promise.all([
        thu('chạm TP1, TP2 rồi về giá vào: phần cuối hòa vốn, cả lệnh lời', A, '2027-01-04T09:00Z', 'chưa có chỗ đủ luật · | gần nhất: B 29/12/2026, lời 11,3%', 'Mua 29/12/2026 ở 0,03525, SL 0,03028. TP1 31/12 ở 0,03947, TP2 1/1 ở 0,04155. Phần còn lại về giá vào 3/1. Cả lệnh lời 11,3%.'),
        thu('mới chạm TP1: còn giữ, SL để yên, mốc đã chạm thì mờ', { '2026-12-30': N30, '2026-12-31': A['2026-12-31'], '2027-01-01': [.0396, .0402, .0385, .0388, 2e10] }, '2027-01-01T09:00Z', '▲ Giữ B 0,03525 | SL 0,03028', 'Mua 29/12/2026 ở 0,03525, SL 0,03028. TP1 31/12 ở 0,03947. Đang giữ.', /\+1 0,03947 ✓ mờ \| \+2 0,04155 50% \| \+3 0,04364 30%$/),
        thu('chạm SL: ghi lỗ', { '2026-12-30': N30, '2026-12-31': [.0353, .0356, .0298, .0309, 4e10], '2027-01-01': [.0309, .0315, .0305, .0311, 2e10] }, '2027-01-01T09:00Z', 'chưa có chỗ đủ luật · | gần nhất: B 29/12/2026, lỗ 14,1%', 'Mua 29/12/2026 ở 0,03525, SL 0,03028. Chạm SL 31/12. Cả lệnh lỗ 14,1%.')]);
    };

    // đổi số, hình vẽ, chọn ngày, phát lại, thang log, biểu đồ đường
    const dung1 = (ten, o) => async () => {
      const { C, c, p, bam, sang, khung } = await mo(o), hinh = s => p.evaluate(k => (JSON.parse(localStorage.getItem(k)) || { items: [] }).items, KD + s), per = () => p.evaluate(k => JSON.parse(localStorage.getItem(k)).per, K2), rsi = async v => { await bam('#bSet'); await cho(150); await bam('#pSet [data-g=rsi] .gs'); await cho(350); await p.fill('#p_r0', v); await cho(500); await bam('#pClose'); await cho(150); };
      await rsi('9'); const p1 = await per(); dung(`${ten}: đổi số ở LUNC thì chỉ LUNC đổi, các mã kia giữ nguyên`, p1.lunc.p.rsi === 9 && ['btc', 'xaup', 'xau'].every(s => p1[s].p.rsi === 14) && (await soRSI(p)) === '9', ['btc', 'lunc', 'xaup', 'xau'].map(s => p1[s].p.rsi).join(' '));
      // vẽ đường ngang ở đúng một mức giá; ghi nhãn đủ năm chữ số
      await bam('[data-tool=hline]'); await cho(150); const [x, y] = await toaNen(p, '2026-12-15', .0335); await p.evaluate(() => __chu.clear()); if (o === DT) await p.touchscreen.tap(x, y); else await p.mouse.click(x, y); await cho(300); await bam('[data-tool=cursor]'); await p.keyboard.press('Escape'); await cho(200); const h = await hinh(':lunc'), buoc = await p.evaluate(() => { const s = __bd.panes()[0].getSeries().find(s => s.seriesType() === 'Candlestick'); return Math.abs(s.coordinateToPrice(100) - s.coordinateToPrice(101)); }); await chup(p, '265-ve-lunc-' + ten);
      dung(`${ten}: vẽ trên LUNC đúng mức giá, cất riêng, nhãn giá năm chữ số lẻ`, h.length === 1 && Math.abs(h[0].a.p - .0335) <= buoc * 1.5 && !(await hinh('')).length && await p.evaluate(g => __chu.has(g), so5(h[0].a.p)), JSON.stringify(h.map(q => q.a.p)) + ' ' + so5(h[0] ? h[0].a.p : 0));
      await p.reload(); await xong(p); await cho(500); const lai = [await p.evaluate(() => document.querySelector('[data-sym][aria-pressed=true]').dataset.sym), (await hinh(':lunc')).length, await soRSI(p)].join(' '); await bam('#bClear'); await cho(150); const m = (await p.locator('#pXoa .xd').nth(1).innerText()).replace(/\s+/g, ' '); await p.keyboard.press('Escape'); await xoaHinh(p, 1); dung(`${ten}: mở lại app vẫn ở LUNC, còn hình, còn số; xóa hình thì ghi đúng tên mã`, lai === 'lunc 1 9' && m === 'Xóa tất cả hình vẽ 1 hình của 1000LUNCUSDT.P, từ trước tới nay' && !(await hinh(':lunc')).length, lai + ' ; ' + m);
      // chọn ngày: tháng đầu là 12/2026, ngày 1 trở đi mới bấm được
      await bam('#bNgay'); await cho(250); await p.selectOption('#nNam', '2026'); await cho(80); const L = await p.evaluate(() => ({ nam: [...document.querySelector('#nNam').options].map(o => +o.value)[0], thang: [...document.querySelector('#nThang').options].filter(o => !o.disabled).map(o => +o.value), truoc: document.querySelector('#nTruoc').disabled, ngay: [...document.querySelectorAll('#nO button')].filter(b => b.style.visibility !== 'hidden' && !b.disabled).map(b => +b.dataset.d) })), cuoi12 = Math.min(ngay(C.now), giay('2026-12-31')); await chup(p, '266-lich-lunc-' + ten); await bam(`#nO button[data-d="${giay('2026-12-10')}"]`); await cho(700); const v = await p.evaluate(() => { const r = __bd.timeScale().getVisibleLogicalRange(); return [r.from, r.to]; });
      dung(`${ten}: chọn ngày mở từ tháng 12/2026, bấm được từ ngày 1`, L.nam === 2026 && L.thang.join() === '12' && L.truoc && L.ngay[0] === L0 && L.ngay.at(-1) === cuoi12 && L.ngay.length === (cuoi12 - L0) / DAY + 1 && v[0] <= 9 && v[1] >= 9, [L.nam, L.thang, L.truoc, L.ngay.length, v.map(Math.round)].join(' '));
      // phát lại từ giữa tháng 12, rồi từ ngày đầu tiên
      const phat = async d => { if (await p.locator('#rbPlay').isVisible()) await bam('#rRepick'); else await bam('#bReplay'); await cho(150); await p.evaluate(d => { document.querySelector('#rDate').value = d; }, d); await bam('#rGo'); await cho(400); return (await docNen(p)).N.length; }, f1 = await phat('2026-12-15'), n1 = await dongLenh(p); await bam('#rFwd'); await cho(200); const f2 = (await docNen(p)).N.length, f3 = await phat('2026-12-02'), t3 = await p.locator('.lg').first().innerText(); await phat('2026-12-29'); const n4 = await docNhan(p); await bam('#rExit'); await cho(400); dung(`${ten}: phát lại trên LUNC: tới đúng ngày đã chọn, tới 29/12 thì có nhãn B`, f1 === 15 && f2 === 16 && f3 === 2 && !/NaN|undefined/.test(t3) && n4.length === 1 && n4[0].ten === 'B', [f1, f2, f3, n1, n4.length].join(' ; '));
      for (const s of ['#bLog', '[data-type=line]']) { await bam(s); await cho(250); for (const t of ['1w', '1M', '1d']) await khung(t); } await chup(p, '267-log-duong-' + ten); await bam('#bLog'); await bam('[data-type=candle]'); await bam('#bSet'); await cho(150); await bam('#pReset'); await cho(300); await bam('#pClose'); const p2 = await per(); await sang('btc'); dung(`${ten}: thang log, biểu đồ đường ở ba khung; Khôi phục mặc định thì LUNC như BTC lúc đầu`, p2.lunc.p.rsi === 14 && (await dangBat(p)) === MAC && JSON.stringify(p2.lunc.show) === JSON.stringify(p2.btc.show), JSON.stringify(p2.lunc.show)); sach('nhóm 25, dùng thử, ' + ten, p); await c.close();
    };

    // không vào được Binance Futures thì tạm tính theo giá giao ngay (tính một đồng, nhân lên cho khớp hợp đồng 1.000 đồng); mất mạng thì vẫn mở được
    const tam = async () => {
      const C = choGia(); C.fapi = C.www = 'chan'; const a = await mo(DT, { now: T30, C }), t = await tx(a.p), g = await giaDong(a.p), mong = so5(nen(a.C, F, giay('2026-12-30'))[4]); await chup(a.p, '268-lunc-tam-tinh'); dung('không vào được Binance Futures: LUNC tạm tính theo giá giao ngay, đúng cỡ giá của hợp đồng, ghi rõ là tạm tính', /tạm tính/.test(t) && g === mong && a.C.goi.some(q => q.cua === 'spot' && q.sym === 'LUNCUSDT'), [t, g, mong].join(' ; ')); sach('nhóm 25, tạm tính', a.p); await a.c.close();
      const b = await mo(DT, { sw: 'allow', qua: false }); await b.p.evaluate(() => navigator.serviceWorker.ready); await cho(2500); await b.c.setOffline(true); for (const h of ['fapi.binance.com', 'www.binance.com', 'data-api.binance.vision', 'www.okx.com', 'data.binance.vision']) await b.c.route(`https://${h}/**`, r => r.abort('internetdisconnected')); await b.p.reload(); await cho1(b.p, () => document.querySelector('#load').hidden, null, 15000); await cho(900); await b.sang('lunc'); const q = await docNen(b.p), Rf = R0.filter(r => r[0] >= L0); dung('mất mạng, chưa mở LUNC lần nào: vẫn có đủ nến đã đóng trong app', q.N.length >= Rf.length && !lech(q.N.slice(0, Rf.length), Rf), q.N.length + ' nến'); await chup(b.p, '269-lunc-mat-mang'); sach('nhóm 25, mất mạng', b.p); await b.c.close();
    };

    // máy đang dùng bản 3.2 thật (lấy từ kho git) tự lên bản này: BTC, vàng, mã đang ẩn, hình vẽ còn nguyên; có thêm nút LUNC, lấy theo bộ đang để ở BTC
    const lenBan32 = async () => {
      const cu = fs.mkdtempSync(path.join(require('os').tmpdir(), 'ban32-')); require('child_process').execSync(`git archive 5ee0d21 docs | tar -x -C ${cu}`, { cwd: path.join(DOCS, '..') }); let goc1 = path.join(cu, 'docs');
      const rieng = http.createServer((q, s) => { const f = path.join(goc1, decodeURIComponent(new URL(q.url, 'http://x').pathname).slice(9) || 'index.html'); if (!f.startsWith(goc1) || !fs.existsSync(f)) { s.writeHead(404).end(); return; } s.writeHead(200, { 'content-type': LOAI[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' }).end(fs.readFileSync(f)); }); await new Promise(r => rieng.listen(0, '127.0.0.1', r));
      const net1 = (id, a, b) => ({ id, type: 'line', pane: 'price', a: { t: giay(a[0]), p: a[1] }, b: { t: giay(b[0]), p: b[1] }, color: 'amber', w: 1 }), HINH = { [KD]: JSON.stringify({ items: [net1('b1', ['2026-11-20', 52000], ['2026-12-01', 50000])] }), [KD + ':xaup']: JSON.stringify({ items: [net1('p1', ['2026-12-15', 3700], ['2026-12-20', 3600])] }) };
      const { c, p, bam, sang } = await mo(DT, { kho: HINH, url: `http://localhost:${rieng.address().port}/trading/`, sw: 'allow', qua: false }), chua = () => p.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter(k => /^btcusdt-binance-chart:|^trading-app:/.test(k) && !/:nen:/.test(k)).sort().map(k => [k, localStorage.getItem(k)]))), ban = () => p.evaluate(() => document.querySelector('#chuY').textContent.match(/Phiên bản ([\d.]+)\./)[1]).catch(() => ''), thanh = () => p.evaluate(() => [...document.querySelectorAll('.hdr [data-sym]')].filter(b => b.offsetWidth).map(b => b.dataset.sym).join(' '));
      await p.evaluate(() => navigator.serviceWorker.ready); await cho(2500); const b0 = await ban(); await chiBao(p, 'vol'); await chiBao(p, 'e13'); await bam('#bCai'); await cho(200); await bam('#pCai [data-g=ma] > summary'); await cho(250); await bam('[data-ma=xau]'); await p.keyboard.press('Escape'); await cho(400); const k0 = await chua(), t0 = await thanh();
      goc1 = DOCS; let b1 = b0; for (let i = 0; i < 8 && (b1 === b0 || !b1); i++) { await p.reload().catch(() => {}); await xong(p); await cho(2500); b1 = await ban(); } await cho(600); const k1 = await chua(), khac = Object.keys(k0).filter(k => k0[k] !== k1[k]), t1 = await thanh(); await chup(p, '270-len-tu-ban-3.2');
      dung('từ bản 3.2 tự lên bản mới: mọi thứ trong máy còn nguyên từng chữ, có thêm nút LUNC', b0 === '3.2' && b1 === fs.readFileSync(path.join(DOCS, 'sw.js'), 'utf8').match(/trading-([\d.]+)/)[1] && !khac.length && t0 === 'btc xaup' && t1 === 'btc lunc xaup', [b0, b1, t0, t1, ...khac].join(' ; '));
      const bt = await dangBat(p); await sang('lunc'); const lu = await dangBat(p), a = JSON.parse(k0[K2]), z = JSON.parse((await chua())[K2]); dung('LUNC lần đầu mở: chỉ báo y như đang để ở BTC, khung 1D; phần của BTC, vàng không đổi', bt === lu && / vol/.test(lu) && !/e13/.test(lu) && z.per.lunc.tf === '1d' && ['btc', 'xaup', 'xau'].every(s => { const o = JSON.parse(JSON.stringify(z.per[s])); delete o.show.von; return JSON.stringify(a.per[s]) === JSON.stringify(o); }) && JSON.stringify(a.an) === JSON.stringify(z.an), bt + ' ; ' + lu);
      sach('nhóm 25, lên từ bản 3.2', p); await c.close(); rieng.close(); rieng.closeAllConnections(); fs.rmSync(cu, { recursive: true, force: true });
    };
    await phan(25, { nenLap: nenDu('laptop', LAP), nenDt: nenDu('điện thoại', DT), chiSo, lenhLap: lenh('laptop', LAP), lenhDt: lenh('điện thoại', DT), lenhToi: lenh('laptop nền tối', TOI), chay, dungLap: dung1('laptop', LAP), dungDt: dung1('điện thoại', DT), tam, lenBan32 });
  };

  /* Dùng chung cho nhóm 19, 26, 27 (bảng nhập vốn và các lệnh đã mở): mở app đúng như ở một lúc đã định, đọc xem bảng đang ghi gì, và tính lại mọi con số từ nến, không gọi mã của app */
  const LAPV = { viewport: { width: 1440, height: 860 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false, userAgent: undefined }, DTV = { viewport: { width: 384, height: 832 } }, MAF = '1000LUNCUSDT', KLENH = 'trading-app:lenh:v1', KV2 = 'btcusdt-binance-chart:v2';
  const T30 = giay('2026-12-30T15:00Z'), N30 = [.03525, .03592, .03488, .0353, 21e9], N29 = goc[MAF].rows.find(r => r[0] === giay('2026-12-29')).slice(1), KHONG = 'Hiện tại không có lệnh giao dịch', LUNC29 = 'lunc.b' + giay('2026-12-29');
  const so1 = (x, d) => (x < 0 ? '−' : '') + new Intl.NumberFormat('vi-VN', { minimumFractionDigits: d, maximumFractionDigits: d }).format(Math.abs(x)), tien = x => { const a = Math.abs(x); return so1(x, a >= 100 ? 0 : a >= 10 ? 1 : 2); }, nhoV = (von, nap = 0, them = {}) => ({ [KV2]: JSON.stringify({ v: 2, def: 2, sym: 'btc', magnet: false, luoi: 25, an: [], von, nap, per: {}, ...them }) });
  // tệp gốc chỉ có nến đã đóng tính tới lúc now, và không quá ngày 29/12/2026 (các ngày sau là nến đặt riêng của phép thử)
  const tepToi = async (c, now) => { for (const [t, m] of Object.entries({ btcusdt: 'BTCUSDT', '1000luncusdt': MAF, xauusdt: 'XAUUSDT' })) await c.route(`**/data/${t}-1d.json`, r => { const dong = Math.min(ngay(now) - DAY, giay('2026-12-29'), goc[m].last_closed); return r.fulfill({ json: { ...goc[m], last_closed: dong, rows: goc[m].rows.filter(x => x[0] <= dong) } }); }); };
  // các việc hay làm trên một trang: đổi mã, đổi khung, gõ một ô trong bảng, bấm một nút trong bảng
  const tayV = (p, C) => {
    const bam = s => cham1(p, s), O = { von: 'Vốn', nap: 'Số tiền', gia: 'Giá vào', kl: 'Số lượng' }, o = k => p.locator(`.von input[aria-label^="${O[k]}"]`), het = s => cho1(p, s => document.querySelector(s).getAttribute('aria-pressed') === 'true' && document.querySelector('#load').hidden && !document.querySelector('#upd').classList.contains('busy'), s, 15000);
    return { bam, o, sang: async s => { await bam(`[data-sym=${s}]`); await het(`[data-sym=${s}]`); await cho(600); }, khung: async t => { await bam(`[data-tf="${t}"]`); await het(`[data-tf="${t}"]`); await cho(400); },
      go: async (s, phim = 'Enter', k = 'von') => { await cham1(p, o(k)); await p.keyboard.press('ControlOrMeta+a'); if (s) await p.keyboard.type(s); else await p.keyboard.press('Delete'); if (phim) await p.keyboard.press(phim); await cho(120); },
      nut: async (ten, nghi = 560) => { await cham1(p, p.locator('.von button.nv', { hasText: new RegExp('^' + ten + '$') }).first()); await cho(nghi); },   // nghi: hai cú bấm cách nhau dưới nửa giây thì app bỏ cú sau
      dat: async (d, r) => { C.thay[giay(d)] = [giay(d), ...r]; await p.clock.runFor(3200); await xong(p); await cho(250); } };   // đổi nến của một ngày, chờ app lấy giá lượt kế
  };
  // mở app đúng như lúc now: đồng hồ của máy và chợ giả đứng ở lúc đó (chay: chạy tiếp theo giờ thật); thay: các nến đặt riêng của mã ma; kho: bản lưu có sẵn trong máy
  const moV = async (o, { now = T30, thay = { '2026-12-30': N30 }, ma = MAF, sym = 'lunc', kho = {}, chay = false, C = choGia(), sw = 'block' } = {}) => {
    if (chay) { const t0 = Date.now(); Object.defineProperty(C, 'now', { configurable: true, get: () => now + Math.floor((Date.now() - t0) / 1000) }); } else C.now = now;
    C.thayMa = ma; C.thay = Object.fromEntries(Object.entries(thay).map(([d, r]) => [giay(d), [giay(d), ...r]]));
    const [c, p] = await moi(C, { serviceWorkers: sw, ...o }); await c.addInitScript(GHI, kho); await p.clock.install({ time: now * 1000 }); await tepToi(c, now);
    await p.goto(URL1); await xong(p); await cho(500); const T = tayV(p, C); if (sym !== 'btc') await T.sang(sym); return { C, c, p, ...T };
  };
  // bảng đang ghi gì: chu là hết thảy chữ thấy được; von, nap, gia, kl là bốn ô gõ (null là không thấy); rui: phần chữ cạnh hai ô vốn, nạp; K: từng khối { k tên lệnh, cau câu báo, nut các nút, mo: đang mở hay cất các số (null là không có chỗ bấm), cot: lưới số, nhac: câu nhắc }.
  // cau, nut, mo, cot, nhac ở ngoài là của khối đầu. null là không có bảng
  const docV = p => p.evaluate(() => {
    const v = document.querySelector('.von'); if (!v || !v.getClientRects().length) return null;
    const thay = e => e.getClientRects().length > 0, chu = e => e.innerText.replace(/\s+/g, ' ').trim(), o = t => { const i = [...v.querySelectorAll('input')].find(i => i.getAttribute('aria-label').startsWith(t)); return i && thay(i) ? i.value : null; };
    const K = [...v.children].map(g => { const m = g.querySelector('.vm'); return { k: g.dataset.k, cau: [...g.querySelectorAll('.vc,.vf>label')].map(chu).join(' ; '), nut: [...g.querySelectorAll('.nv')].map(chu).join(' | '), mo: m && m.getAttribute('aria-expanded'), cot: [...g.querySelectorAll('.vh')].map(h => [...h.children].map(chu).join(' ; ') + (h.classList.contains('roi') ? ' ; mờ' : '')), nhac: [...g.querySelectorAll('.vn')].map(chu).join(' ; ') }; });
    return { chu: chu(v), von: o('Vốn'), nap: o('Số tiền'), gia: o('Giá vào'), kl: o('Số lượng'), rui: [...v.querySelectorAll('.vr')].filter(thay).map(chu).join(' | '), K, ...K[0], cao: v.offsetHeight };
  });
  const cham = p => p.evaluate(() => [...document.querySelectorAll('.head [data-sym]')].filter(b => getComputedStyle(b, '::after').content !== 'none').map(b => b.dataset.sym + ' ' + b.dataset.lenh + (/Đang có lệnh [BS] vào được/.test(b.title) ? '' : ' thiếu lời')).join(', '));   // mã nào có chấm nhỏ ở góc tên
  const lenhLuu = p => p.evaluate(k => JSON.parse(localStorage.getItem(k) || '{}'), KLENH), chungLuu = p => p.evaluate(k => { const o = JSON.parse(localStorage.getItem(k)) || {}; return [o.von, o.nap]; }, KV2);
  const lenhCa = (sym, ch, d) => `${sym}.${ch > 0 ? 'b' : 's'}${giay(d)}`;

  // lệnh tính riêng từ nến: E giá đóng cửa ngày có nhãn, SL cách 2 ATR 26, TP ở EMA 26 ± 1, 2, 3 ATR 13, đều làm tròn như app ghi (thô: số chưa làm tròn). R: nến ngày từ nến đầu tiên tới ngày đó; ch: 1 mua, −1 bán
  const tuNen = (R, ch, le) => { const wil = n => { let a = 0; R.forEach((r, i) => { const tr = i ? Math.max(r[2], R[i - 1][4]) - Math.min(r[3], R[i - 1][4]) : r[2] - r[3]; a = i < n ? (a * i + tr) / (i + 1) : a + (tr - a) / n; }); return a; }, tron = x => Number(x.toFixed(le)); let e = 0; R.forEach((r, i) => { e = i < 26 ? (e * i + r[4]) / (i + 1) : e + (r[4] - e) * 2 / 27; }); const E = R.at(-1)[4], a13 = wil(13), S = E - ch * 2 * wil(26), tp = [1, 2, 3].map(k => e + ch * k * a13); return { ch, E: tron(E), S: tron(S), tp: tp.map(tron), tho: { S, tp } }; };
  const toiNgay = (ma, d) => goc[ma].rows.filter(r => r[0] <= giay(d));
  // b: bước số lượng của sàn, leB: số chữ số lẻ của bước, toi: giá trị lệnh nhỏ nhất, le: số chữ số lẻ của giá, mm: tỷ lệ ký quỹ duy trì
  const BTCS = { b: .001, leB: 3, toi: 50, le: 0, mm: .01 }, LUNS = { b: 1, leB: 0, toi: 5, le: 5, mm: .025 }, PHI = .0005, LUNCB = () => tuNen(toiNgay(MAF, '2026-12-29'), 1, 5);
  const laiMot = (ch, E, g) => ch * (g - E) - PHI * (E + g);   // lời của một đơn vị vào ở E ra ở g, trừ phí hai lần khớp
  /* Các con số phải có của lệnh l lúc giá đang là P, vốn V, nạp nap (0 là không ghi). Số lượng dò từng bước của sàn tới mức lớn nhất mà chạm SL không lỗ quá 2% vốn, dù vào ở giá đang chạy hay giá lúc có nhãn; có ghi số tiền nạp thì ký quỹ
     ở đòn bẩy cao nhất được phép cũng phải vừa số đó. Giá thanh lý dò bằng cách chia đôi: chỗ mà ký quỹ cộng lời lỗ vừa bằng mức duy trì; đòn bẩy chỉ được tới mức chỗ đó còn cách giá vào ít nhất 1,5 lần quãng tới SL, và không quá 10 lần */
  const tinhV = (l, V, nap, P, { b, leB, toi, le, mm }) => {
    const E = Number(P.toFixed(le)), lo = x => -laiMot(l.ch, x, l.S), xau = Math.max(lo(E), lo(l.E)), it = Math.max(1, Math.ceil(toi / E / b - 1e-9));
    const thanhLy = L => { let a = l.ch > 0 ? 0 : E, z = l.ch > 0 ? E : E * 20; for (let i = 0; i < 200; i++) { const x = (a + z) / 2, con = E / L + l.ch * (x - E) - mm * x; if ((con > 0) === (l.ch > 0)) z = x; else a = x; } return (a + z) / 2; };
    let max = 1; for (let L = 2; L <= 10 && Math.abs(E - thanhLy(L)) >= 1.5 * Math.abs(E - l.S); L++) max = L;
    const ky = (n, L) => n * b * E * (1 / L + 2 * PHI); let du2 = Math.max(0, Math.floor(V * .02 / (xau * b)) - 3); while ((du2 + 1) * b * xau <= V * .02 + 1e-9) du2++;
    let n = du2; if (nap) { n = Math.min(n, Math.max(0, Math.floor(nap / ky(1, max)) - 3)); while (n < du2 && ky(n + 1, max) <= nap + 1e-9) n++; }
    const du = V > 0 && n >= it, coTien = nap || V; let bay = 1; if (n > 0) while (bay < max && ky(n, bay) > coTien + 1e-9) bay++;
    const len = x => so1(Math.ceil(x), 0), nhac = !V || (du && n === du2) ? '' : du2 < it ? `Cần vốn từ ${len(it * b * xau / .02)} USDT mới đủ lệnh nhỏ nhất` : du ? `Nạp từ ${len(ky(du2, max))} USDT mới đủ cỡ lệnh 2%` : `Cần nạp từ ${len(ky(it, max))} USDT mới đủ lệnh nhỏ nhất`;
    return { E, n: n * b, buoc: n, du, bay, max, ky: ky(n, bay), nhac, thanhLy: thanhLy(bay), it, du2, xau, leB, le };
  };
  // chia n bước cho ba TP; các cột của lưới số: q số lượng từng TP, con: phần còn giữ, roi: mấy TP đầu đã chạm
  const chiaV = n => { const a = Math.round(n * 20 / 100), c = Math.round(n * 70 / 100) - a; return [a, c, n - a - c]; };
  const cotV = (l, E, S, n, { b, leB, le }, dau, roi = 0) => { const q = chiaV(n), con = q.slice(roi).reduce((x, y) => x + y, 0), usd = (k, g) => { const x = k * b * laiMot(l.ch, E, g); return (x > 0 ? '+' : '') + tien(x); }, o = (k, t) => !n ? [] : k ? [so1(k * b, leB), t] : ['–', '–']; return [n ? dau : dau.split(' ; ').slice(0, 2).join(' ; '), ['Entry', so1(E, le), ...o(n, tien(n * b * E))].join(' ; '), ['SL', so1(S, le), ...o(con, usd(con, S))].join(' ; '), ...l.tp.map((g, i) => [`TP${i + 1} ${[20, 50, 30][i]}%`, so1(g, le), ...o(q[i], usd(q[i], g))].join(' ; ') + (i < roi ? ' ; mờ' : ''))]; };
  const dauV = (o, ten, dv) => o === LAPV ? `${ten} ; Giá ; ${dv} ; USDT` : `${ten.slice(0, 1)} ; Giá ; KL ; USDT`;
  const ruiV = (o, V, nap, t) => [`Rủi ro 2% ${V ? tien(V * .02) : '–'}`, ...o === LAPV ? [`Cả tháng 6% ${V ? tien(V * .06) : '–'}`] : [], `Đòn bẩy ${t.bay}x` + (nap && t.du ? ' Cô lập' + (o === LAPV ? `, ký quỹ ${so1(Math.ceil(t.ky), 0)}` : '') : t.max > t.bay ? `, tối đa ${t.max}x` : '')].join(' | ');

  /* 26. bảng nhập vốn. Bản 3.4, thầy nhờ từ 22g51 ngày 30/12/2026: "hiện cho tôi một cái bảng nhập vốn. rồi tôi nhập vốn, tính rủi ro theo dr elder rồi cho tôi sl, entry, tp nhé", "bảng nằm dưới bảng atr",
     "số tiền tôi nhập sẽ là usdt". Bản 3.5, 12g53 ngày 31/12/2026: "Ở những cái coin mà không có đang giao dịch đó thì cứ hiện đơn giản là hiện tại không có giao dịch vậy thôi", "sửa app theo 48 giờ nhé";
     12g59, 13g05: thêm số tiền nạp vào sàn và đòn bẩy. Giá, số lượng, tiền, đòn bẩy ở đây tính riêng từ nến (tinhV, cotV), không gọi mã của app */
  const nhom26 = async () => {
    const motDong = q => !!q && q.chu === KHONG && q.von === null && q.nap === null && !q.nut && !q.cot.length && q.cao <= 20;   // không có lệnh: đúng một dòng, không có gì khác

    // số tính ra: LUNC lúc giá cao hơn, thấp hơn giá có nhãn; BTC một lệnh mua, một lệnh bán; nhiều mức vốn, nhiều mức tiền nạp
    const soTinh = (tenM, o) => async () => {
      const ca = async (ten, l, san, dv, P, m, ds) => {
        const { c, p, go } = await moV(o, m), sai = [], ra = []; let cu = [null, null];
        for (const [v, k] of ds) {
          const V = v ? Number(v.replace(',', '.')) : 0, N = k ? Number(k.replace(',', '.')) : 0; if (cu[0] !== v) await go(v); if (cu[1] !== k) await go(k, 'Enter', 'nap'); cu = [v, k];
          const q = await docV(p), t = tinhV(l, V, N, P, san), mong = cotV(l, t.E, l.S, t.du ? t.buoc : 0, san, dauV(o, `${l.ch > 0 ? 'B' : 'S'} ${nm(l.d)}`, dv)), ten1 = `vốn ${v || 'trống'}, nạp ${k || 'trống'}: `;
          if (JSON.stringify(q.cot) !== JSON.stringify(mong)) sai.push(ten1 + `${q.cot.join(' | ')} ≠ ${mong.join(' | ')}`); if (q.rui !== ruiV(o, V, N, t)) sai.push(ten1 + `"${q.rui}" ≠ "${ruiV(o, V, N, t)}"`); if (q.nhac !== t.nhac) sai.push(ten1 + `nhắc "${q.nhac}" ≠ "${t.nhac}"`);
          // soát chéo: lỗ không quá 2%, thêm một bước là quá (hay quá số tiền nạp); ở đòn bẩy đó giá tới SL thì chưa bị thanh lý; ký quỹ vừa số tiền nạp
          if (V && (t.n * t.xau > V * .02 + 1e-9 || (t.buoc === t.du2 && (t.buoc + 1) * san.b * t.xau <= V * .02))) sai.push(ten1 + 'phép tính riêng sai số lượng'); if (l.ch * (l.S - t.thanhLy) <= 0 || (N && t.du && t.ky > N + 1e-6)) sai.push(ten1 + `thanh lý ${t.thanhLy} trước SL, hay ký quỹ ${t.ky} quá số nạp`);
          ra.push(`${v || 'trống'}/${k || 'trống'}: ${t.n.toFixed(san.leB)} ${t.bay}x/${t.max}x`);
          // câu nhắc nói cần bao nhiêu thì đúng chừng đó là đủ, bớt một đồng là thiếu
          const can = (q.nhac.match(/từ ([\d.]+) USDT/) || [])[1]; if (can) { const x = Number(can.replace(/\./g, '')), oGo = q.nhac.startsWith('Cần vốn') ? 'von' : 'nap'; await go(String(x), 'Enter', oGo); const d = await docV(p); await go(String(x - 1), 'Enter', oGo); const e = await docV(p); const dau = q.nhac.slice(0, 8); if (d.nhac.startsWith(dau) || (dau.startsWith('Nạp') && d.nhac) || !e.nhac.startsWith(dau)) sai.push(ten1 + `số ${can} trong câu nhắc không đúng: "${d.nhac}" ; "${e.nhac}"`); cu = [null, null]; }
        }
        await go(ds[0][0]); await go(ds[0][1], 'Enter', 'nap'); await chup(p, `271-von-${tenM.replace(/ /g, '-')}-${ten.replace(/[^\p{L}\d]+/gu, '-').slice(0, 30)}`); dung(`${tenM}, ${ten}: Entry, SL, ba TP, số lượng, tiền, đòn bẩy, câu nhắc đúng bằng số tính riêng ở mọi mức vốn, mức nạp`, !sai.length, sai.join(' ;; ') || ra.slice(0, 4).join(' ; ')); sach('nhóm 26, số, ' + ten, p); await c.close();
      };
      const L = { ...LUNCB(), d: '2026-12-29' }, D1 = [['1000', '50'], ['1000', ''], ['1000', '20'], ['1000', '1'], ['1000', '300'], ['250', ''], ['36', ''], ['35', ''], ['123456,78', '5000'], ['', '500'], ['', '']], D2 = [['20000', '500'], ['20000', ''], ['20000', '3000'], ['20000', '100'], ['1000', ''], ['1000', '5'], ['100', ''], ['777,7', '99,5'], ['', '']];
      const M = { ...tuNen(toiNgay('BTCUSDT', '2025-04-09'), 1, 0), d: '2025-04-09' }, B = { ...tuNen(toiNgay('BTCUSDT', '2026-09-28'), -1, 0), d: '2026-09-28' }, gia = (d, k = 4) => goc.BTCUSDT.rows.find(r => r[0] === giay(d))[k];
      await Promise.all([
        ca('1000LUNCUSDT.P mua 29-12, giá đang cao hơn', L, LUNS, '1000LUNC', N30[3], {}, D1),
        ca('1000LUNCUSDT.P mua 29-12, giá đang thấp hơn', L, LUNS, '1000LUNC', .0331, { thay: { '2026-12-30': [.03525, .0355, .0329, .0331, 21e9] } }, [['1000', '50'], ['1000', ''], ['123456,78', '5000'], ['5000', '100']]),
        ca('BTCUSDT.P mua 9-4-2025', M, BTCS, 'BTC', gia('2025-04-10'), { sym: 'btc', thay: {}, now: giay('2025-04-10T06:00Z') }, D2),
        ca('BTCUSDT.P bán 28-9-2026', B, BTCS, 'BTC', gia('2026-09-29'), { sym: 'btc', thay: {}, now: giay('2026-09-29T03:00Z') }, D2)]);
    };

    // lúc nào thì có lệnh: không có lệnh, chưa đóng nến, đã chạm TP1, chạm SL, quá 48 giờ, vàng, 1W, 1M
    const luc = async () => {
      const CO = 'Có lệnh B, vào được tới 7:00 1/1', kho = nhoV(1000, 50), kt = async (ten, o, m, f) => { const a = await moV(o, { kho, ...m }), r = await f(a); dung(ten, r[0], r[1]); await chup(a.p, '272-' + ten.replace(/[^\p{L}\d]+/gu, '-').slice(0, 40)); sach('nhóm 26, ' + ten.slice(0, 40), a.p); await a.c.close(); };
      const gon = q => q && [q.chu.slice(0, 90), q.nut, q.cot.length, q.cao].join(' ; '), khongLenh = (ten, m, o = DTV) => kt(ten, o, m, async ({ p, sang }) => { const q = await docV(p), k = await cham(p); await sang('btc'); const r = await docV(p); return [motDong(q) && motDong(r) && !k, gon(q) + ' | ' + gon(r) + ' | ' + k]; });
      const coLenh = (ten, m, P, o = LAPV) => kt(ten, o, m, async ({ p }) => { const q = await docV(p), k = await cham(p); return [q.cau === CO && q.nut === 'Mở lệnh' && q.cot.length === 6 && q.cot[1].startsWith('Entry ; ' + so1(P, 5)) && k === 'lunc B', gon(q) + ' | ' + k]; });
      await Promise.all([
        kt('BTC không có lệnh: đúng một dòng câu thầy đặt, không vốn, không rủi ro; chấm xanh ở tên LUNC báo bên đó đang có lệnh', DTV, { sym: 'btc' }, async ({ p, sang }) => { const q = await docV(p), k = await cham(p); await sang('lunc'); const r = await docV(p); return [motDong(q) && k === 'lunc B' && r.cau === CO && r.cot.length === 6 && r.von === '1.000' && r.nap === '50', gon(q) + ' ; ' + k + ' → ' + gon(r)]; }),
        kt('hai mã vàng: cũng chỉ một dòng', LAPV, { sym: 'xaup' }, async ({ p, sang }) => { const a = await docV(p); await sang('xau'); const b = await docV(p); return [motDong(a) && motDong(b), gon(a) + ' | ' + gon(b)]; }),
        kt('khung 1W, 1M: cùng một lệnh với khung 1D', DTV, {}, async ({ p, khung }) => { const a = JSON.stringify(await docV(p)); await khung('1w'); const b = JSON.stringify(await docV(p)); await khung('1M'); const c = JSON.stringify(await docV(p)); return [a === b && b === c && JSON.parse(a).cau === CO, a === b ? '' : a + ' ≠ ' + b]; }),
        kt('nến 29/12 chưa đóng (nhãn B? còn nhạt): chưa phải lệnh', DTV, { now: giay('2026-12-29T15:00Z'), thay: { '2026-12-29': N29 } }, async ({ p }) => { const n = await docNhan(p, true), q = await docV(p), k = await cham(p); return [n.length === 1 && motDong(q) && !k, n.length + ' ; ' + gon(q)]; })]);
      await Promise.all([
        khongLenh('giá trong ngày đã chạm TP1: hết vào được, chấm cũng mất', { thay: { '2026-12-30': [.03525, .0397, .03488, .0353, 21e9] } }), khongLenh('giá trong ngày đã chạm SL: hết lệnh', { thay: { '2026-12-30': [.03525, .0355, .0301, .0309, 21e9] } }),
        coLenh('đã qua 24 giờ (7g30 sáng 31/12): vẫn vào được, Entry là giá đang chạy', { now: giay('2026-12-31T00:30Z'), thay: { '2026-12-30': N30, '2026-12-31': [.0353, .0358, .0351, .0357, 1e10] } }, .0357), coLenh('6g30 sáng 1/1/2027, chưa đủ 48 giờ: còn vào được', { now: giay('2026-12-31T23:30Z'), thay: { '2026-12-30': N30, '2026-12-31': [.0353, .0359, .0334, .0339, 1e10] } }, .0339, DTV)]);
      await Promise.all([
        khongLenh('7g30 sáng 1/1/2027, quá 48 giờ: chỉ còn một dòng', { now: giay('2027-01-01T00:30Z'), thay: { '2026-12-30': N30, '2026-12-31': [.0353, .0359, .0334, .0339, 1e10], '2027-01-01': [.0339, .0341, .0338, .034, 1e9] } }, LAPV), khongLenh('chạm TP1 ở ngày thứ hai: hết vào được', { now: giay('2026-12-31T15:00Z'), thay: { '2026-12-30': N30, '2026-12-31': [.0353, .0399, .0351, .0381, 3e10] } }, LAPV)]);
    };

    // đồng hồ qua 7 giờ sáng lúc app đang mở: nến 29/12 đóng thì lệnh tự hiện, sang ngày thứ hai vẫn còn, hết 48 giờ thì tự về một dòng; mất mạng đúng lúc đó thì ghi đang chờ giá
    const quaNgay = async () => {
      const cauLa = (p, s, ms = 16000) => cho1(p, s => document.querySelector('.von .vc') && document.querySelector('.von .vc').textContent === s, s, ms), H = { '2026-12-29': N29, '2026-12-30': N30, '2026-12-31': [.0353, .0356, .0350, .0354, 1e10], '2027-01-01': [.0354, .0357, .0352, .0355, 1e10] }, CO = 'Có lệnh B, vào được tới 7:00 1/1', kho = nhoV(1000);
      const moi1 = async () => { const { c, p } = await moV(DTV, { now: giay('2026-12-29T23:59:52Z'), thay: H, chay: true, kho }); const a = await docV(p), ok = await cauLa(p, CO); await cho(300); const b = await docV(p), t = tinhV(LUNCB(), 1000, 0, N30[3], LUNS); dung('app đang mở lúc 7 giờ sáng: nến ngày vừa đóng thì cả bảng tự hiện, đủ số', motDong(a) && ok && b.cot[1] === `Entry ; 0,03530 ; ${so1(t.n, 0)} ; ${tien(t.n * t.E)}` && b.von === '1.000', a.chu + ' → ' + b.cau + ' ' + b.cot[1]); sach('nhóm 26, 7 giờ sáng có lệnh', p); await c.close(); };
      const con1 = async () => { const { c, p } = await moV(LAPV, { now: giay('2026-12-30T23:59:52Z'), thay: H, chay: true, kho }), a = await docV(p), ok = await cho1(p, () => /0,03540/.test((document.querySelector('.von .vl') || {}).textContent), null, 16000), b = await docV(p); dung('7 giờ sáng hôm sau: lệnh còn vào được, Entry theo giá ngày mới', a.cau === CO && ok && b.cau === CO && b.nut === 'Mở lệnh', a.cot[1] + ' → ' + b.cot[1]); sach('nhóm 26, 7 giờ sáng ngày thứ hai', p); await c.close(); };
      const het1 = async () => { const { c, p } = await moV(LAPV, { now: giay('2026-12-31T23:59:52Z'), thay: H, chay: true, kho }), a = await docV(p), k0 = await cham(p), ok = await cauLa(p, KHONG), b = await docV(p); dung('đủ 48 giờ: bảng tự về một dòng, chấm ở tên mã cũng mất', a.cau === CO && k0 === 'lunc B' && ok && motDong(b) && !(await cham(p)), a.cau + ' → ' + b.chu); sach('nhóm 26, đủ 48 giờ', p); await c.close(); };
      // đang xem BTC: LUNC phải được lấy giá lại lúc sang ngày thì mới biết có lệnh
      const maKhac = async () => { const { C, c, p } = await moV(LAPV, { now: giay('2026-12-29T23:59:52Z'), thay: H, chay: true, sym: 'btc', kho }), a = await cham(p), ok = await cho1(p, () => !!document.querySelector('[data-sym=lunc][data-lenh=B]'), null, 16000); C.goi = []; await cho(9000); const n = C.goi.filter(g => g.sym === MAF).length, m = C.goi.filter(g => g.sym === 'BTCUSDT').length; dung('đang xem BTC lúc 7 giờ sáng: LUNC có lệnh thì chấm xanh tự hiện; giá của mã khác không hỏi liên tục', !a && ok && motDong(await docV(p)) && n === 0 && m >= 2, [a, ok, n, m].join(' ')); sach('nhóm 26, 7 giờ sáng, mã khác', p); await c.close(); };
      const mat = async () => { const { C, c, p } = await moV(DTV, { now: giay('2026-12-31T23:59:50Z'), thay: H, chay: true, kho }); C.fapi = C.www = C.spot = 'dut'; const ok = await cauLa(p, 'Đang chờ giá mới…'), q = await docV(p), k = await cham(p); C.fapi = C.www = C.spot = 'ok'; const lai = await cauLa(p, KHONG, 40000); dung('mất mạng lúc sang ngày: ghi đang chờ giá, không báo lệnh cũ; có mạng lại thì đúng ngay', ok && !q.cot.length && !q.nut && !k && lai, [ok, q.cau, k, lai].join(' ')); sach('nhóm 26, mất mạng', p); await c.close(); };
      await Promise.all([moi1(), con1(), het1()]); await Promise.all([maKhac(), mat()]);
    };

    // gõ số ở hai ô: các kiểu dấu; Enter, Esc, chạm ra ngoài; nhớ khi mở lại; giá chạy, biểu đồ dựng lại lúc đang gõ thì không mất chữ
    const goSo = (ten, o) => async () => {
      const { c, p, go, sang, bam, o: oV } = await moV(o), sai = [];
      for (const [chu, mong, hien] of [['1000', 1000, '1.000'], ['1.000', 1000, '1.000'], ['1,000', 1000, '1.000'], ['1.234,5', 1234.5, '1.234,5'], ['1,234.56', 1234.56, '1.234,56'], ['12.345.678', 12345678, '12.345.678'], ['1 500', 1500, '1.500'], ['2500 usdt', 2500, '2.500'], ['99,5', 99.5, '99,5'], ['0,5', .5, '0,5'], ['0.125', .13, '0,13'], ['12.5', 12.5, '12,5'], ['abc', 0, ''], ['1000', 1000, '1.000'], ['', 0, '']]) for (const [i, k] of ['von', 'nap'].entries()) { await go(chu, 'Enter', k); const a = (await chungLuu(p))[i], b = (await docV(p))[k]; if (a !== mong || b !== hien) sai.push(`${k} "${chu}" → ${a} "${b}"`); }
      dung(`${ten}: ô Vốn, ô Nạp Binance gõ kiểu nào cũng hiểu đúng (1000; 1.000; 1,000; 1.234,5; có chữ usdt), để trống thì thôi tính`, !sai.length, sai.join(' ; ') || undefined);
      await go('2000'); await go('70', 'Enter', 'nap'); await cham1(p, oV('von')); const boi = await p.evaluate(() => { const o = document.activeElement; return o.value.slice(o.selectionStart, o.selectionEnd); }); await p.keyboard.type('77'); const giua = (await docV(p)).rui; await p.keyboard.press('Escape'); await cho(150); const esc = [(await docV(p)).von, ...await chungLuu(p)].join(' '); dung(`${ten}: chạm vào ô là bôi sẵn số cũ để gõ đè; gõ tới đâu tính tới đó; Esc thì về số cũ, ô kia không đổi`, boi === '2000' && giua.startsWith('Rủi ro 2% 1,54') && esc === '2.000 2000 70', [boi, giua, esc].join(' ; '));
      await go('3000', ''); await cho(100); const chua = (await chungLuu(p))[0], r = await p.evaluate(() => { const r = document.querySelector('#chart').getBoundingClientRect(); return [r.left + 60, r.top + r.height * .42]; }); if (o === DTV) await p.touchscreen.tap(...r); else await p.mouse.click(...r); await cho(200); dung(`${ten}: gõ xong chạm vào biểu đồ là xong, đã lưu`, chua === 2000 && (await chungLuu(p))[0] === 3000 && (await docV(p)).von === '3.000' && await p.evaluate(() => document.activeElement.tagName !== 'INPUT'), chua + ' → ' + await chungLuu(p));
      for (const k of ['von', 'nap']) { await go('45', '', k); await danh(p); await p.emulateMedia({ colorScheme: k === 'von' ? 'dark' : 'light' }); await cho(700); const dungLai = !(await conCu(p)); await p.keyboard.type('6'); await cho(3600); await p.keyboard.type('7'); const con = await oV(k).evaluate(e => [document.activeElement === e, e.value].join(' ')); await p.keyboard.press('Enter'); await cho(150); dung(`${ten}: đang gõ ở ô ${k === 'von' ? 'Vốn' : 'Nạp Binance'} mà giá đổi, biểu đồ dựng lại: chữ và con trỏ còn nguyên`, con === 'true 4567' && (await chungLuu(p))[k === 'von' ? 0 : 1] === 4567, [dungLai, con].join(' ')); }
      await sang('btc'); const b = await docV(p); await p.reload(); await xong(p); await cho(500); await sang('lunc'); const l = await docV(p); dung(`${ten}: qua mã khác, mở lại app: hai số vẫn nhớ`, motDong(b) && l.von === '4.567' && l.nap === '4.567', [b.chu, l.von, l.nap].join(' '));
      sach('nhóm 26, gõ số, ' + ten, p); await c.close();
    };

    // chỗ nằm trên từng cỡ màn: ngay dưới bảng ATR, trong ô giá, không đè chú thích, không chữ nào tràn, nến không khuất. xem trả về các lỗi và cỡ bảng
    const xem = p => p.evaluate(() => {
      const v = document.querySelector('.von'), t = document.querySelector('.bt'); if (!v || !v.offsetWidth) return { sai: ['không thấy bảng'] };
      const b = v.getBoundingClientRect(), a = t.getBoundingClientRect(), o = document.querySelector('#chart table tr td:nth-child(2)').getBoundingClientRect(), sai = [], T = __bd.timeScale(), s = __bd.panes()[0].getSeries().find(s => s.seriesType() === 'Candlestick') || __bd.panes()[0].getSeries().at(-1), nam = innerHeight <= 480 && innerWidth > 640;
      if (nam ? b.top - o.top > 12 || a.left - b.right < 1 || a.left - b.right > 16 : b.top < a.bottom + 1 || Math.abs(b.right - a.right) > 9) sai.push('không ở ngay dưới bảng ATR ' + [b.left, b.top, b.right, a.right, a.bottom].map(Math.round)); if (b.right > o.right || b.left < o.left || b.bottom > o.bottom) sai.push('lọt ra ngoài ô giá');
      for (const x of v.querySelectorAll('*')) { const d = [...x.childNodes].filter(n => n.nodeType === 3 && n.data.trim()); for (const n of d) { const g = document.createRange(); g.selectNodeContents(n); for (const q of g.getClientRects()) if (q.right > b.right + .5 || q.left < b.left - .5) sai.push('chữ tràn: ' + n.data); } }
      const Q = [...v.querySelectorAll('.vh > *')].filter(x => x.getClientRects().length).map(x => { const g = document.createRange(); g.selectNodeContents(x); return [x.textContent, g.getBoundingClientRect()]; }); Q.forEach(([c, q], i) => Q.slice(i + 1).forEach(([d, r]) => { if (q.right > r.left - 1.5 && q.left < r.right + 1.5 && q.bottom > r.top + 1 && q.top < r.bottom - 1 && q.width && r.width) sai.push(`hai số dính nhau: ${c} ${d}`); }));
      // các ô gõ, nút, chữ trong từng hàng không đè nhau; hai nút của câu hỏi nằm chung một hàng
      const I = [...v.querySelectorAll('input,button,.vr,.vn0,.dv,.vc,.vf>label')].filter(x => x.getClientRects().length).map(x => [x, x.getBoundingClientRect()]); I.forEach(([x, q], i) => I.slice(i + 1).forEach(([y, r]) => { if (!x.contains(y) && !y.contains(x) && q.right > r.left + .5 && q.left < r.right - .5 && q.bottom > r.top + .5 && q.top < r.bottom - .5) sai.push(`đè nhau: ${x.textContent || x.value} ${y.textContent || y.value}`); }));
      const H = [...v.querySelectorAll('.vp button')].map(x => x.getBoundingClientRect().top); if (new Set(H.map(Math.round)).size > 1) sai.push('nút của câu hỏi rớt hàng');
      for (const r of document.querySelector('.lg').querySelectorAll('.lr')) for (const x of [...r.children].filter(x => x.offsetWidth)) for (const q of x.getClientRects()) if (q.right > b.left + .5 && q.left < b.right - .5 && q.bottom > b.top + 1 && q.top < b.bottom - 1) sai.push('chú thích đè bảng: ' + x.textContent);
      const w = T.logicalToCoordinate(1) - T.logicalToCoordinate(0); let n = 0, khuat = 0; s.data().forEach((q, i) => { const x = T.logicalToCoordinate(i); if (q.high === undefined && q.value === undefined || x < b.left - o.left - w / 2 || x > T.width()) return; n++; if (s.priceToCoordinate(q.high ?? q.value) < b.bottom - o.top - 1.5) khuat++; }); if (khuat) sai.push(khuat + ' nến khuất sau bảng');
      return { sai, n, co: Math.round(b.width) + 'x' + Math.round(b.height), cao: b.height };
    });
    const dePhai = (p, coAtr) => p.evaluate(coAtr => {   // chỗ bảng nhập vốn sai chỗ, đè chữ của chú thích, hay chú thích cao quá
      const v = document.querySelector('.von'), b = v.getBoundingClientRect(), o = document.querySelector('#chart table tr td:nth-child(2)').getBoundingClientRect(), s = [], lg = v.parentNode, ngang = innerHeight <= 480 && innerWidth > 640;
      if (!document.querySelector('.bt') === !!coAtr) s.push('bảng ATR'); if (b.right > o.right || b.left < o.left || (!coAtr && b.right < o.right - 12)) s.push('sai chỗ');
      for (const r of lg.querySelectorAll('.lr')) for (const e of r.children) for (const q of e.getClientRects()) if (q.width > 1 && q.right > b.left + 1 && q.left < b.right - 1 && q.bottom > b.top + 1 && q.top < b.bottom - 1) s.push('đè ' + e.textContent);
      if (lg.offsetHeight > (ngang ? Math.max(b.height + 14, 66) : innerWidth <= 640 ? 130 : 200)) s.push('chú thích cao ' + lg.offsetHeight); return s.join(', ');
    }, coAtr);
    const viTri = ds => async () => { for (const [ten, o] of ds) {
      const ten0 = ten.replace(/ .*/, ''), { c, p, go, sang, khung, bam, nut, dat } = await moV(o, { sym: 'btc' }), sai = [], co = [], soat = async (luc, h) => { const x = await xem(p); if (luc === 'gõ giá sai') x.sai = x.sai.filter(s => !/nến khuất/.test(s)); /* chỉ trong lúc sửa số, câu báo thêm một hàng */ if (x.sai.length || x.cao > h) sai.push(luc + ': ' + [...new Set(x.sai)].join(', ') + ' cao ' + x.cao); co.push(luc + ' ' + x.co); };
      await soat('BTC', 20); for (const s of ['xaup', 'xau']) { await sang(s); await soat(s, 20); } await sang('lunc'); await soat('chưa gõ', 122); await go('20000'); await go('300', 'Enter', 'nap'); await soat('LUNC có lệnh', 136); await chup(p, '273-von-' + ten0); await go('5000', 'Enter', 'nap'); await go('123456,78'); await soat('vốn lớn', 122); await go('20'); await soat('vốn ít quá', 136); await go('123456,78'); await go('300', 'Enter', 'nap'); await soat('nạp ít', 150);
      for (const t of ['1w', '1M', '1d']) { await khung(t); await soat('khung ' + t, 150); } await bam('#bLog'); await cho(300); await soat('thang log', 150); await bam('#bLog'); await bam('[data-type=line]'); await cho(300); await soat('kiểu đường', 150); await bam('[data-type=candle]'); await cho(200); await chiBao(p, 'tp'); await cho(300); const kb = await dePhai(p); if (kb) sai.push('tắt bảng ATR: ' + kb); await chup(p, '276-tat-atr-' + ten0); await chiBao(p, 'tp'); await cho(300); const kc = await dePhai(p, true); if (kc) sai.push('bật lại bảng ATR: ' + kc);
      // các lúc hỏi lại, lúc đang giữ lệnh, lệnh đã xong
      await go('5000', 'Enter', 'nap'); await nut('Mở lệnh'); await soat('hỏi mở lệnh', 148); await chup(p, '273-hoi-mo-' + ten0); await go('1', 'Enter', 'gia'); await nut('Đúng'); await soat('gõ giá sai', 164); await chup(p, '273-gia-sai-' + ten0); await nut('Thôi'); await nut('Mở lệnh'); await nut('Đúng'); await soat('đang giữ', 102); await chup(p, '273-dang-giu-' + ten0); await nut('Đóng lệnh'); await soat('hỏi đóng lệnh', 106); await chup(p, '273-hoi-dong-' + ten0); await nut('Thôi');
      await dat('2026-12-30', [.03525, .0419, .03488, .0411, 9e10]); const g = await docV(p); if (!/về giá vào/.test(g.nhac) || g.cot.filter(x => x.endsWith('mờ')).length !== 2) sai.push('chưa thấy chạm TP2: ' + g.chu); await soat('đã chạm TP2', 116); await chup(p, '273-cham-tp2-' + ten0); await dat('2026-12-30', [.03525, .0439, .03488, .0431, 9e10]); await soat('đã xong', 56); await nut('Cất'); await soat('hoàn tác', 24); await chup(p, '273-hoan-tac-' + ten0);
      dung(`bảng nhập vốn trên màn ${ten}: ngay dưới bảng ATR, trong ô giá, không đè chữ, không che nến, ở mọi lúc`, !sai.length, sai.join(' ; ') || [...new Set(co)].join(', ')); sach('nhóm 26, ' + ten, p); await c.close();
    } };

    // lệnh S vừa có: nhãn S nằm trên nến, ngay sau lưng bảng nhập vốn, nên trục giá phải nới cho nhãn thấy trọn. Hai ngày bán thật, lúc đang vào được, rồi phát lại tới đúng ngày đó: thanh phát lại làm ô giá thấp đi, nên ở điện thoại các con số chờ bấm mới mở
    const nhanS = ds => async () => { for (const [ten, o] of ds) {
      const sai = [], co = []; let loi = [];
      for (const d of ['2025-06-12', '2026-09-28']) {
        const { c, p, bam, go } = await moV(o, { sym: 'btc', now: giay(d) + DAY + 6 * 3600 }), soat = async (luc, lui) => {
          const a = await docV(p), N = (await docNhan(p)).filter(n => n.ten === 'S'), [x, H] = await p.evaluate(lui => [__bd.timeScale().logicalToCoordinate(__bd.panes()[0].getSeries()[0].data().length - 1 - lui), __bd.paneSize(0).height], lui), n = N.find(n => gan(n.x, x, 12)), day = a.cot.length === 6 && a.cot[0].split(' ; ').length === 4;
          if (!/^Có lệnh S, vào được tới 7:00 /.test(a.cau) || (lui ? !day || a.nut !== 'Mở lệnh' || a.mo !== null : o === LAPV ? !day || a.nut : a.mo !== 'false' || a.cot.length || a.nut)) sai.push(`${d} ${luc}: ${a.cau} ${a.nut} ${a.mo} ${a.cot[0]}`); if (!n) sai.push(`${d} ${luc}: không thấy trọn nhãn S ở nến ${x.toFixed(0)}, thấy ${N.map(n => n.x.toFixed(0) + ',' + n.y.toFixed(0)).join(' ')}`); else co.push((n.y / H).toFixed(2));
        };
        await go('20000'); await cho(300); await soat('đang vào được', 1); await chup(p, `277-nhan-S-${ten.replace(/ .*/, '')}-${d}`);
        await bam('#bReplay'); await cho(150); await p.evaluate(d => { document.querySelector('#rDate').value = d; }, d); await bam('#rGo'); await cho(600); await soat('phát lại', 0); await chup(p, `278-nhan-S-phat-lai-${ten.replace(/ .*/, '')}-${d}`);
        if (o !== LAPV) { await bam('.von .vm'); await cho(560); const b = await docV(p); await bam('.von .vm'); await cho(300); const e = await docV(p); if (b.cot.length !== 6 || b.cot[0].split(' ; ').length !== 4 || e.cot.length) sai.push(`${d} phát lại, bấm mở rồi đóng: ${b.cot.length} ${e.cot.length}`); } loi = loi.concat(p.loi); await c.close();
      }
      dung(`lệnh S đang vào được, màn ${ten}: bảng ghi đủ số mà nhãn S trên nến vẫn thấy trọn`, !sai.length && !loi.length, [...sai, ...loi].join(' ; ') || 'nhãn ở ' + co.join(' '));
    } };

    // bật tắt riêng từng mã, ẩn toàn bộ, thu gọn chú thích, phát lại, cầm bút vẽ, kéo biểu đồ qua bảng
    const dungThu = async () => {
      const { c, p, bam, sang, go } = await moV(DTV), an0 = () => docV(p).then(q => q ? 1 : 0), keo = await keoVoi(c, p); await go('1000');
      await chiBao(p, 'von'); const t1 = await an0(), k1 = await cham(p); await sang('btc'); const t2 = await an0(), k2 = await cham(p); await sang('lunc'); await p.reload(); await xong(p); await cho(500); const t3 = await an0(); await chiBao(p, 'von'); const t4 = await docV(p); dung('bỏ tích ở mã nào thì mất bảng ở mã đó (chấm báo lệnh ở tên mã cũng thôi), mở lại app vẫn nhớ; tích lại thì về, còn nguyên số vốn', !t1 && !k1 && t2 && k2 === 'lunc B' && !t3 && t4 && t4.von === '1.000' && t4.cot.length === 6, [t1, k1, t2, k2, t3].join(' '));
      await bam('#bAn'); await cho(400); const a1 = await an0(); await bam('#bAn'); await cho(400); await p.locator('.lg .lr .lb').first().tap(); await cho(300); const a2 = await docV(p); await p.locator('.lg .lr .lb').first().tap(); await cho(300); dung('ẩn toàn bộ thì bảng cũng ẩn; thu gọn chú thích thì bảng vẫn còn', !a1 && a2 && a2.cot.length === 6, a1 + ' ' + !!a2);
      // kéo bắt đầu trên bảng: biểu đồ vẫn chạy theo tay; cầm bút thì vẽ được cả ở chỗ ô gõ vốn, chỗ nút Mở lệnh
      const v = () => p.evaluate(() => __bd.timeScale().getVisibleLogicalRange().from), so = () => p.evaluate(() => (JSON.parse(localStorage.getItem('btcusdt-binance-chart:v1:draw:lunc')) || { items: [] }).items.length), hop = s => p.locator(s).first().boundingBox(), B = await hop('.von .vl'), v0 = await v(); await keo(B.x + 150, B.y + B.height - 8, B.x + 40, B.y + B.height - 8); const v1 = await v(), I = await hop('.von input'), M = await hop('.von .nv'); await bam('[data-tool=hline]'); await cho(150); await p.touchscreen.tap(I.x + 20, I.y + 8); await cho(300); await p.touchscreen.tap(M.x + 20, M.y + 8); await cho(300); const n = await so(), tro = await p.evaluate(() => document.activeElement.tagName === 'INPUT'), hoi = await docV(p), khungApp = await p.evaluate(() => document.querySelector('.app').offsetHeight === innerHeight); await bam('[data-tool=cursor]'); dung('kéo biểu đồ bắt đầu ngay trên lưới số vẫn chạy; cầm bút thì chạm vào ô vốn, nút Mở lệnh là vẽ, không mở bàn phím, không hỏi mở lệnh, app vẫn cao hết màn', v1 > v0 + 3 && n === 2 && !tro && hoi.gia === null && khungApp, [khungApp, v0.toFixed(1), v1.toFixed(1), n, tro, hoi.nut].join(' '));
      // phát lại: theo ngày đang phát, không lộ chuyện về sau, không có nút Mở lệnh, không chấm ở tên mã
      await sang('btc'); const phat = async d => { if (await p.locator('#rbPlay').isVisible()) await bam('#rRepick'); else await bam('#bReplay'); await cho(150); await p.evaluate(d => { document.querySelector('#rDate').value = d; }, d); await bam('#rGo'); await cho(500); return docV(p); }, toi = async () => { await bam('#rFwd'); await cho(300); return docV(p); };
      const r1 = await phat('2025-04-08'), r2 = await phat('2025-04-09'), kp = await cham(p); await bam('.von .vm'); await cho(560); const r2b = await docV(p), r3 = await toi(), r4 = await toi(), l = tuNen(toiNgay('BTCUSDT', '2025-04-09'), 1, 0), g = d => goc.BTCUSDT.rows.find(r => r[0] === giay(d)), con = [g('2025-04-10')].every(r => r[2] < l.tp[0] && r[3] > l.S), t = tinhV(l, 1000, 0, g('2025-04-10')[4], BTCS); await bam('#rExit'); await cho(400); const r5 = await docV(p);
      dung('phát lại: đúng ngày 9/4/2025 mới có lệnh B, hôm trước chưa, hôm sau còn vào được theo giá hôm đó, đủ 48 giờ thì hết; không có nút Mở lệnh; thoát ra thì về hiện tại', motDong(r1) && r2.cau === 'Có lệnh B, vào được tới 7:00 12/4' && !r2.cot.length && r2.mo === 'false' && !r2.nut && !kp && String(r2b.cot[1]).startsWith('Entry ; ' + so1(l.E, 0)) && con && r3.cau === r2.cau && r3.cot[1] === `Entry ; ${so1(t.E, 0)} ; ${so1(t.n, 3)} ; ${tien(t.n * t.E)}` && motDong(r4) && motDong(r5) && (await cham(p)) === 'lunc B', [r1.chu, r2.cau, r2.mo, kp, r2b.chu, con, r3.cau, r3.cot[1], r4.chu, r5.chu].join(' ; ')); sach('nhóm 26, dùng thử', p); await c.close();
    };

    // Hướng dẫn: câu kết quả mở đầu đúng chữ thầy dặn, ghi rõ khung, màu khác hẳn các mục khác, đọc rõ ở cả hai nền; mục 2 có phần bảng nhập vốn, số tiền nạp, Mở lệnh
    const huongDan1 = async () => {
      const mau = p => p.evaluate(() => { const g = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), rgb = c => { g.clearRect(0, 0, 1, 1); g.fillStyle = c; g.fillRect(0, 0, 1, 1); return [...g.getImageData(0, 0, 1, 1).data].slice(0, 3); }, L = c => { const q = c.map(x => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * q[0] + .7152 * q[1] + .0722 * q[2]; }, e = document.querySelector('#helpPk'), s = getComputedStyle(e), chu = rgb(s.color), nen = rgb(s.backgroundColor), a = L(chu), b = L(nen), khac = [...document.querySelectorAll('#pHelp p, #pHelp li')].filter(x => x !== e).map(x => rgb(getComputedStyle(x).color).join()); return { chu: chu.join(), ro: (Math.max(a, b) + .05) / (Math.min(a, b) + .05), khac: [...new Set(khac)], nen: s.backgroundColor, dam: e.querySelector('b').textContent, thay: e.getClientRects().length }; });
      const { c, p, bam, sang } = await moV(LAPV), kq = []; for (const nen of ['light', 'dark']) { await p.emulateMedia({ colorScheme: nen }); await cho(500); await bam('#bHelp'); await cho(250); const nh = p.locator('#pHelp button', { hasText: 'Mở hết' }); if (await nh.count()) await nh.first().click(); await cho(250); await p.evaluate(() => document.querySelector('#helpPk').scrollIntoView({ block: 'center' })); await chup(p, '274-ket-qua-' + nen); kq.push(await mau(p)); await p.keyboard.press('Escape'); await cho(150); }
      dung('Hướng dẫn: câu kết quả mở đầu "Kết quả giao dịch tính từ", ghi rõ khung 1D; màu khác mọi mục khác, chữ rõ ở nền sáng và nền tối', kq.every(k => k.thay && k.dam === 'Kết quả giao dịch tính từ 9/9/2022 tới 30/12/2026: 3 lệnh đã xong trên khung 1D (nến ngày), 3 lời, 0 lỗ, còn 1 lệnh đang giữ.' && !k.khac.includes(k.chu) && k.ro >= 4.5 && k.nen !== 'rgba(0, 0, 0, 0)'), kq.map(k => k.chu + ' ' + k.ro.toFixed(1)).join(' ; '));
      const muc = () => p.evaluate(() => [...document.querySelectorAll('#pHelp li')].filter(l => /^(Bảng nhập vốn|Nạp Binance|Mở lệnh)/.test(l.textContent) && l.getClientRects().length).map(l => l.innerText.replace(/\s+/g, ' '))), mo2 = async () => { await bam('#bHelp'); await cho(200); const n = p.locator('#pHelp button', { hasText: 'Mở hết' }); if (await n.count()) await n.first().click(); await cho(200); const t = await muc(); await p.evaluate(() => [...document.querySelectorAll('#pHelp li')].find(l => /^Bảng nhập vốn/.test(l.textContent)).scrollIntoView({ block: 'start' })); await cho(100); await chup(p, '274-huong-dan-von'); await p.keyboard.press('Escape'); await cho(100); return t; }, a = await mo2(); await sang('xaup'); const b = await mo2(), co = (s, ...x) => x.every(y => s.includes(y));
      dung('Hướng dẫn mục 2: có Bảng nhập vốn (USDT, 2%, 6%, phí, 48 giờ), Nạp Binance và Đòn bẩy, Mở lệnh (app không đặt lệnh trên sàn); xem vàng thì cất hết phần nói về lệnh', a.length === 3 && co(a[0], 'USDT', 'Dr. Alexander Elder', '2% vốn', '6% vốn', '0,05%', '48 giờ', '7 giờ sáng') && co(a[1], 'ký quỹ Cô lập', 'app tự tính', 'Dr. Alexander Elder') && co(a[2], 'không đặt lệnh, không đặt SL trên Binance') && b.length === 1 && !/TP|7 giờ sáng|Elder|Entry|Vốn là/.test(b[0]), b.join(' | ')); sach('nhóm 26, hướng dẫn', p); await c.close();
    };

    // máy đang dùng bản cũ thật (lấy từ kho git: 3.3, và 3.4 đã gõ vốn) tự lên bản này: mọi thứ còn nguyên, bảng hiện ở cả bốn mã, số vốn đã gõ còn đó
    const lenBan = (soCu, commit) => async () => {
      const cu = fs.mkdtempSync(path.join(require('os').tmpdir(), 'ban' + soCu + '-')); require('child_process').execSync(`git archive ${commit} docs | tar -x -C ${cu}`, { cwd: path.join(DOCS, '..') }); let goc1 = path.join(cu, 'docs');
      const rieng = http.createServer((q, s) => { const f = path.join(goc1, decodeURIComponent(new URL(q.url, 'http://x').pathname).slice(9) || 'index.html'); if (!f.startsWith(goc1) || !fs.existsSync(f)) { s.writeHead(404).end(); return; } s.writeHead(200, { 'content-type': LOAI[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' }).end(fs.readFileSync(f)); }); await new Promise(r => rieng.listen(0, '127.0.0.1', r));
      const KD = 'btcusdt-binance-chart:v1:draw', net1 = (id, a, b) => ({ id, type: 'line', pane: 'price', a: { t: giay(a[0]), p: a[1] }, b: { t: giay(b[0]), p: b[1] }, color: 'amber', w: 1 }), C = choGia(), [c, p] = await moi(C, { ...DTV }); await c.addInitScript(GHI, { [KD]: JSON.stringify({ items: [net1('b1', ['2026-11-20', 52000], ['2026-12-01', 50000])] }), [KD + ':lunc']: JSON.stringify({ items: [net1('l1', ['2026-12-10', .037], ['2026-12-20', .036])] }) });
      await p.goto(`http://localhost:${rieng.address().port}/trading/`); await xong(p); await cho(500); const ban = () => p.evaluate(() => document.querySelector('#chuY').textContent.match(/Phiên bản ([\d.]+)\./)[1]).catch(() => ''), chua = () => p.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter(k => /^btcusdt-binance-chart:|^trading-app:/.test(k) && !/:nen:/.test(k)).sort().map(k => [k, localStorage.getItem(k)])));
      await p.evaluate(() => navigator.serviceWorker.ready); await cho(2500); const b0 = await ban(), coVon = soCu !== '3.3'; if (coVon) { await cham1(p, '.von input'); await p.keyboard.type('1500'); await p.keyboard.press('Enter'); await cho(300); } await chiBao(p, 'dots'); await cham1(p, '[data-sym=lunc]'); await cho(1200); await chiBao(p, 'e13'); await cho(300); const k0 = await chua(); goc1 = DOCS; let b1 = b0; for (let i = 0; i < 8 && (b1 === b0 || !b1); i++) { await p.reload().catch(() => {}); await xong(p); await cho(2500); b1 = await ban(); } await cho(600); const k1 = await chua(), khac = Object.keys(k0).filter(k => k0[k] !== k1[k]), bat = await dangBat(p);
      const thay = []; for (const s of ['btc', 'xaup', 'xau', 'lunc']) { await cham1(p, `[data-sym=${s}]`); await cho(1100); thay.push(!!(await docV(p))); } await chiBao(p, 'vol'); await cho(300); const z = JSON.parse((await chua())[KV2]), a = JSON.parse(k0[KV2]), per = s => { const o = JSON.parse(JSON.stringify(z.per[s])), g = JSON.parse(JSON.stringify(a.per[s])); if (!coVon) delete o.show.von; delete o.show.vol; delete g.show.vol; return JSON.stringify(o) === JSON.stringify(g); }; await chup(p, '275-len-tu-ban-' + soCu);
      dung(`từ bản ${soCu} tự lên bản mới: mọi thứ trong máy còn nguyên từng chữ, bảng nhập vốn hiện ở cả bốn mã${coVon ? ', số vốn đã gõ còn đó' : ''}`, b0 === soCu && b1 === fs.readFileSync(path.join(DOCS, 'sw.js'), 'utf8').match(/trading-([\d.]+)/)[1] && !khac.length && bat === MAC.replace('e13 ', '') && z.von === (coVon ? 1500 : 0) && z.nap === 0 && ['btc', 'lunc', 'xaup', 'xau'].every(per) && thay.every(Boolean), [b0, b1, bat, thay, z.von, z.nap, ...khac].join(' ; '));
      sach('nhóm 26, lên từ bản ' + soCu, p); await c.close(); rieng.close(); rieng.closeAllConnections(); fs.rmSync(cu, { recursive: true, force: true });
    };
    await phan(26, { soLap: soTinh('laptop', LAPV), soDt: soTinh('điện thoại', DTV), luc, quaNgay, goLap: goSo('laptop', LAPV), goDt: goSo('điện thoại', DTV), viTriDt: viTri([['384x832 điện thoại đứng', DTV], ['344x800 điện thoại nhỏ', { viewport: { width: 344, height: 800 } }]]), viTriNho: viTri([['360x780 điện thoại đứng', { viewport: { width: 360, height: 780 } }], ['832x384 điện thoại nằm', { viewport: { width: 832, height: 384 } }]]), viTriNam: viTri([['740x360 điện thoại nhỏ nằm', { viewport: { width: 740, height: 360 } }]]), viTriLap: viTri([['1440x860 laptop', LAPV], ['760x640 cửa sổ hẹp', { ...LAPV, viewport: { width: 760, height: 640 } }]]), nhanSDt: nhanS([['384x832 điện thoại đứng', DTV], ['384x700 điện thoại đứng, mở trong trình duyệt', { viewport: { width: 384, height: 700 } }]]), nhanSNho: nhanS([['360x780 điện thoại đứng', { viewport: { width: 360, height: 780 } }], ['832x384 điện thoại nằm', { viewport: { width: 832, height: 384 } }]]), nhanSLap: nhanS([['1440x860 laptop', LAPV]]), dungThu, huongDan1, lenBan33: lenBan('3.3', 'c95501e'), lenBan34: lenBan('3.4', 'b4bf85d') });
  };

  /* 27. bản 3.5, thầy nhờ 12g53 ngày 31/12/2026: "trong cái mục mà giao dịch đó thì Sẽ có nút Mở lệnh. Nút này tôi bấm vô thì xác nhận là tôi đã vào giao dịch rồi. Tức là tôi đã bắt đầu tiến hành mua hoặc là bán rồi đó, mua hoặc là bán khống rồi đó".
     Đường đi của lệnh (chạm TP, dời SL, chạm SL), tiền lời lỗ ở đây tính riêng từ nến (diV), không gọi mã của app */
  const nhom27 = async () => {
    const L29 = LUNCB(), ma29 = LUNC29, ghi = (them = {}) => ({ S: L29.S, tp: L29.tp.map((g, i) => [i + 1, [20, 50, 30][i], g]), g: .0353, n: 4000, l: T30, x: 0, ...them }), khoL = o => ({ [KLENH]: JSON.stringify(o) }), pt = x => so1(x, 1);
    /* đi theo một lệnh qua các nến N (nến đầu là ngày vào): mỗi nến hỏi SL trước, rồi mới tới các TP; chạm TP2 thì từ nến sau SL là giá vào. Mở cửa nhảy qua SL thì ra ở giá mở cửa, trừ ngày vào.
       Trả về { roi: mấy TP đã chạm, SL đang dùng, ra: '' | 'SL' | 'TP' | 've', ngay: nến kết thúc, lai: tiền cả lệnh, tính phần còn giữ ở giá P } */
    const diV = (r, ch, N, P, b) => {
      const q = r.n ? chiaV(Math.round(r.n / b)).map(x => x * b) : [.2, .5, .3].map(x => x / r.g); let roi = 0, sl = r.S, ra = '', luc = 0, cuoi = P;
      for (const [i, k] of N.entries()) { const cu = sl; if (ch > 0 ? k[3] <= cu : k[2] >= cu) { ra = roi >= 2 ? 've' : 'SL'; luc = k[0]; cuoi = !i ? cu : ch > 0 ? Math.min(k[1], cu) : Math.max(k[1], cu); break; } while (roi < 3 && (ch > 0 ? k[2] >= r.tp[roi][2] : k[3] <= r.tp[roi][2])) roi++; if (roi >= 2) sl = r.g; if (roi === 3) { ra = 'TP'; luc = k[0]; break; } }
      return { roi, sl, ra, luc, lai: q.reduce((x, k, i) => x + k * laiMot(ch, r.g, i < roi ? r.tp[i][2] : cuoi), 0) };
    };
    const lai = (x, n) => (x < 0 ? 'lỗ ' : 'lời ') + (n ? tien(Math.abs(x)) + ' USDT' : pt(Math.abs(x) * 100) + '%');

    // bấm Mở lệnh, sửa giá, số lượng, Đúng, Thôi, Esc, bấm đúp; giá chạy trong lúc đang hỏi; ghi xong thì mở lại app vẫn còn
    const moLenh = (ten, o) => async () => {
      const { c, p, go, nut, bam, sang, dat, o: oV } = await moV(o, { kho: nhoV(1000, 50) }), q0 = await docV(p), dangO = () => p.evaluate(() => document.activeElement.textContent || document.activeElement.tagName);
      await nut('Mở lệnh', 100); const a = await docV(p), f = await dangO(); await chup(p, '280-hoi-mo-' + ten.replace(/ /g, '-')); dung(`${ten}: bấm Mở lệnh thì hỏi lại, điền sẵn giá đang chạy và số lượng app tính, chưa ghi gì; không bật bàn phím, đang chờ ở nút Thôi`, a.cau === 'Đã mua giá ; KL' && a.gia === '0,03530' && a.kl === '3.958' && a.nut === 'Đúng | Thôi' && JSON.stringify(a.cot) === JSON.stringify(q0.cot) && f === 'Thôi' && JSON.stringify(await lenhLuu(p)) === '{}', [a.cau, a.gia, a.kl, a.nut, f].join(' ; '));
      await dat('2026-12-30', [.03525, .0362, .03488, .036, 22e9]); const b = await docV(p); await nut('Thôi'); const d = await docV(p); dung(`${ten}: đang hỏi mà giá chạy: các số đứng yên ở giá lúc bấm; Thôi thì về như cũ, theo giá mới, chưa ghi gì`, JSON.stringify(b.cot) === JSON.stringify(a.cot) && b.gia === '0,03530' && d.nut === 'Mở lệnh' && d.cot[1].startsWith('Entry ; 0,03600') && JSON.stringify(await lenhLuu(p)) === '{}', [b.cot[1], d.cot[1]].join(' → '));
      // Esc ở bất cứ đâu cũng là thôi; bấm đúp chỉ tính một lần
      await nut('Mở lệnh'); await p.keyboard.press('Escape'); await cho(120); const e1 = await docV(p); await nut('Mở lệnh'); await cham1(p, oV('gia')); await p.keyboard.type('9'); await p.keyboard.press('Escape'); await cho(120); const e2 = await docV(p); const M = await p.locator('.von button.nv').first().boundingBox(), dup = async () => { for (let i = 0; i < 2; i++) { if (o === LAPV) await p.mouse.click(M.x + M.width / 2, M.y + M.height / 2); else await p.touchscreen.tap(M.x + M.width / 2, M.y + M.height / 2); await cho(90); } }; await cho(600); await dup(); await cho(500); const e3 = await docV(p), l3 = JSON.stringify(await lenhLuu(p)); await nut('Thôi'); dung(`${ten}: Esc là thôi, kể cả lúc đang gõ; bấm đúp nút Mở lệnh thì chỉ mở câu hỏi, không tự đồng ý`, e1.nut === 'Mở lệnh' && e2.nut === 'Mở lệnh' && e3.nut === 'Đúng | Thôi' && l3 === '{}', [e1.nut, e2.nut, e3.nut].join(' ; '));
      // gõ sai thì không ghi, báo ngay; đang gõ mà giá đổi, biểu đồ dựng lại thì chữ còn nguyên
      await nut('Mở lệnh'); const sai = []; for (const [k, s, mong] of [['gia', '0,03', 'Giá phải ở giữa SL và TP1'], ['gia', '0,0395', 'Giá phải ở giữa SL và TP1'], ['gia', '', 'Giá phải ở giữa SL và TP1'], ['kl', '0', 'KL chưa đúng'], ['kl', '0,3', 'KL chưa đúng']]) { await go(s, 'Enter', k); await nut('Đúng'); const x = await docV(p); if (x.nhac !== mong || JSON.stringify(await lenhLuu(p)) !== '{}' || !(await oV(k).evaluate(e => e === document.activeElement))) sai.push(`${k} "${s}": ${x.nhac}`); await go(k === 'gia' ? '0,0353' : '3958', 'Enter', k); } dung(`${ten}: giá ngoài khoảng SL tới TP1, KL bằng 0 thì không ghi, báo ngay, con trỏ về đúng ô sai`, !sai.length, sai.join(' ; ') || undefined);
      const kieu = []; for (const [k, s, mong] of [['gia', '0,0354', .0354], ['gia', '0.0354', .0354], ['gia', '.0354', .0354], ['kl', '4000', 4000], ['kl', '4.000', 4000], ['kl', '4,000', 4000], ['kl', '4 000', 4000], ['kl', '4.000,4', 4000], ['kl', '12', 12], ['kl', '', 0]]) { await go(s, 'Enter', k); await nut('Đúng'); const r = (await lenhLuu(p))[ma29]; if (!r || r[k === 'gia' ? 'g' : 'n'] !== mong) kieu.push(`${k} "${s}" → ${JSON.stringify(r)}`); if (r) { await nut('Đóng lệnh'); await nut('Chưa vào'); } await nut('Mở lệnh'); } dung(`${ten}: giá, KL gõ kiểu nào cũng hiểu đúng; KL để trống thì chỉ ghi giá`, !kieu.length, kieu.join(' ; ') || undefined);
      await go('0,03', '', 'gia'); await danh(p); await p.emulateMedia({ colorScheme: 'dark' }); await cho(700); await p.keyboard.type('5'); await dat('2026-12-30', [.03525, .0362, .03488, .0355, 23e9]); await p.keyboard.type('4'); const con = await oV('gia').evaluate(e => [document.activeElement === e, e.value].join(' ')), moi2 = !(await conCu(p)); await p.emulateMedia({ colorScheme: 'light' }); await cho(600); dung(`${ten}: đang gõ giá mà giá chạy, biểu đồ dựng lại: chữ và con trỏ còn nguyên`, con === 'true 0,0354' && moi2, con);
      await go('4.000', 'Enter', 'kl'); await nut('Đúng', 200); const g = await docV(p), l = await lenhLuu(p), gio = await p.evaluate(() => Date.now() / 1000), h = await p.locator('#hint').textContent(), r = l[ma29], x = diV({ ...ghi(), g: .0354 }, 1, [[T30, .03525, .0362, .03488, .0355]], .0355, 1); await chup(p, '281-dang-giu-' + ten.replace(/ /g, '-'));
      dung(`${ten}: bấm Đúng thì ghi đúng giá, số lượng thầy sửa, SL và TP như ở bảng; bảng chuyển sang theo dõi lệnh, có lời lỗ; nói rõ app không đặt lệnh trên Binance`, Object.keys(l).join() === ma29 && r.g === .0354 && r.n === 4000 && r.S === L29.S && JSON.stringify(r.tp) === JSON.stringify(ghi().tp) && r.x === 0 && Math.abs(r.l - gio) < 5 && g.cau === `Đang giữ B từ 30/12, ${lai(x.lai, 1)}` && g.nut === 'Đóng lệnh' && g.mo === 'true' && JSON.stringify(g.cot) === JSON.stringify(cotV(L29, .0354, L29.S, 4000, LUNS, dauV(o, 'B 30/12', '1000LUNC'))) && /không đặt lệnh trên Binance/.test(h) && g.von === null, [JSON.stringify(r), g.cau, h].join(' ; '));
      const k1 = await cham(p); await sang('btc'); const m = await docV(p); await p.reload(); await xong(p); await cho(500); await sang('lunc'); const z = await docV(p); await dat('2026-12-30', [.03525, .0363, .03488, .0362, 24e9]); const z2 = await docV(p), x2 = diV({ ...ghi(), g: .0354 }, 1, [[T30, .03525, .0363, .03488, .0362]], .0362, 1); dung(`${ten}: đã vào rồi thì thôi báo ở tên mã; mở lại app lệnh vẫn còn; giá chạy thì lời lỗ chạy theo`, !k1 && m.chu === KHONG && z.cau === g.cau && z2.cau === `Đang giữ B từ 30/12, ${lai(x2.lai, 1)}`, [k1, m.chu, z.cau, z2.cau].join(' ; '));
      await bam('.von .vm'); await cho(300); const y1 = await docV(p); await cho(300); await bam('.von .vm'); await cho(300); const y2 = await docV(p); dung(`${ten}: bấm vào câu Đang giữ thì cất, mở các con số`, y1.mo === 'false' && !y1.cot.length && y1.nut === 'Đóng lệnh' && y2.mo === 'true' && y2.cot.length === 6, y1.mo + ' ' + y2.mo);
      sach('nhóm 27, mở lệnh, ' + ten, p); await c.close();
    };

    // không ghi số lượng: theo dõi bằng phần trăm; chưa gõ vốn vẫn mở được; mở lệnh bán khống trên BTC
    const moKhac = async () => {
      const a = async () => { const { c, p, go, nut } = await moV(DTV); await nut('Mở lệnh'); const q = await docV(p); await nut('Đúng', 200); const g = await docV(p), r = (await lenhLuu(p))[ma29], x = diV({ ...ghi(), n: 0 }, 1, [[T30, ...N30]], .0353, 1); dung('chưa gõ vốn vẫn mở lệnh được: ô KL để trống, bảng theo dõi bằng phần trăm, chỉ ghi giá', q.kl === '' && r.n === 0 && r.g === .0353 && g.cau === `Đang giữ B từ 30/12, ${lai(x.lai, 0)}` && JSON.stringify(g.cot) === JSON.stringify(cotV(L29, .0353, L29.S, 0, LUNS, dauV(DTV, 'B 30/12', 'KL'))), g.cau + ' ; ' + g.cot.join(' | ')); sach('nhóm 27, chưa gõ vốn', p); await c.close(); };
      const b = async () => { const d = '2026-09-28', { c, p, go, nut } = await moV(LAPV, { sym: 'btc', thay: {}, now: giay('2026-09-29T03:00Z'), kho: nhoV(20000, 3000) }), l = tuNen(toiNgay('BTCUSDT', d), -1, 0), g0 = goc.BTCUSDT.rows.find(r => r[0] === giay('2026-09-29')); await nut('Mở lệnh'); const q = await docV(p); await go('83.400,5', 'Enter', 'gia'); await go('0,085', 'Enter', 'kl'); await nut('Đúng', 200); const r = (await lenhLuu(p))[lenhCa('btc', -1, d)], g = await docV(p), x = diV({ ...r }, -1, [g0], g0[4], .001); await chup(p, '282-btc-ban'); dung('BTC lệnh bán khống: hỏi "Đã bán khống giá", nhận giá lẻ, số lượng lẻ; SL trên, TP dưới; lời lỗ đúng chiều', q.cau === 'Đã bán khống giá ; KL' && r.g === 83400.5 && r.n === .085 && r.S === l.S && r.tp.map(t => t[2]).join() === l.tp.join() && g.cau === `Đang giữ S từ 29/9, ${lai(x.lai, 1)}` && JSON.stringify(g.cot) === JSON.stringify(cotV(l, 83400.5, l.S, 85, BTCS, 'S 29/9 ; Giá ; BTC ; USDT')), [q.cau, JSON.stringify(r), g.cau, g.cot.join(' | ')].join(' ; ')); sach('nhóm 27, BTC bán khống', p); await c.close(); };
      await Promise.all([a(), b()]);
    };

    // lệnh đã mở đi tiếp nhiều ngày: chạm từng TP, dời SL, về giá vào, chạm SL, nhảy qua SL, chạm SL ngay trong ngày vào; lệnh bán khống BTC đi trên giá thật
    const duongDi = async () => {
      const N = { '2026-12-30': [.03525, .0396, .0349, .0395, 1e10], '2026-12-31': [.0395, .0399, .0372, .0381, 1e10], '2027-01-01': [.0381, .0417, .0378, .0412, 1e10], '2027-01-02': [.0412, .0415, .0388, .0391, 1e10] }, ngayCuoi = o => giay(Object.keys(o).at(-1)), nenCua = o => Object.entries(o).map(([d, r]) => [giay(d), ...r]);
      const ca = async (ten, thay, r = ghi(), o = LAPV) => {
        const { c, p } = await moV(o, { thay, now: ngayCuoi(thay) + 15 * 3600, kho: { ...khoL({ [ma29]: r }), ...nhoV(1000) } }), q = await docV(p), P = Object.values(thay).at(-1)[3], x = diV(r, 1, nenCua(thay), P, 1), K = q.K.find(k => k.k === ma29) || q, nd = nm(new Date(x.luc * 1000).toISOString().slice(0, 10));
        const cau = !x.ra ? `Đang giữ B từ 30/12, ${lai(x.lai, r.n)}` : `Lệnh B 30/12 ${x.ra === 'SL' ? 'chạm SL' : x.ra === 'TP' ? 'chạm TP3' : 'về giá vào'} ${nd}, ${lai(x.lai, r.n)}`, cot = x.ra ? [] : cotV(L29, r.g, x.sl, r.n, LUNS, dauV(o, 'B 30/12', '1000LUNC'), x.roi), nhac = !x.ra && x.roi >= 2 ? 'Đã chạm TP2: dời SL về giá vào' : '';
        await chup(p, '283-' + ten.replace(/[^\p{L}\d]+/gu, '-').slice(0, 40)); dung('lệnh đã mở, ' + ten, K.cau === cau && K.nut === (x.ra ? 'Cất' : 'Đóng lệnh') && JSON.stringify(K.cot) === JSON.stringify(cot) && K.nhac === nhac, `${K.cau} ; ${K.nhac}` + (K.cau === cau && JSON.stringify(K.cot) === JSON.stringify(cot) ? '' : ` ≠ ${cau} ; ${K.cot.join(' | ')} ≠ ${cot.join(' | ')}`)); sach('nhóm 27, ' + ten.slice(0, 30), p); await c.close();
      }, toi = n => Object.fromEntries(Object.entries(N).slice(0, n));
      await Promise.all([ca('chạm TP1 ngay trong ngày: cột TP1 mờ, SL còn 80%', toi(1)), ca('qua hôm sau, chưa thêm mốc nào', toi(2), ghi(), DTV), ca('chạm TP2: SL về giá vào, có câu nhắc dời SL', toi(3)), ca('về giá vào sau TP2: không lỗ', { ...toi(4), '2027-01-03': [.0391, .0394, .0349, .0351, 1e10] })]);
      await Promise.all([ca('chạm đủ ba TP', { ...toi(3), '2027-01-02': [.0412, .0441, .0405, .0436, 2e10] }, ghi(), DTV), ca('chạm SL ở ngày sau', { '2026-12-30': N30, '2026-12-31': [.0353, .0356, .0301, .0306, 1e10] }), ca('mở cửa nhảy qua SL: tính ở giá mở cửa', { '2026-12-30': N30, '2026-12-31': [.0298, .0305, .0291, .0299, 1e10] }), ca('chạm SL ngay trong ngày vào', { '2026-12-30': [.03525, .0355, .0301, .0309, 1e10] })]);
      await Promise.all([ca('một nến chạm cả TP2 lẫn SL thì tính là SL', { '2026-12-30': N30, '2026-12-31': [.0353, .0418, .0302, .0331, 1e10] }), ca('không ghi số lượng: lời lỗ bằng phần trăm', toi(3), ghi({ n: 0 }), DTV)]);
      // vào ngày 31/12: nến 30/12 đã có đỉnh cao hơn TP1 thì cũng không được tính là chạm
      const tre = async () => { const r = ghi({ l: giay('2026-12-31T02:00Z') }), { c, p } = await moV(LAPV, { thay: { '2026-12-30': [.03525, .0398, .0349, .0353, 1e10], '2026-12-31': [.0353, .0366, .0349, .0361, 1e10] }, now: giay('2026-12-31T10:00Z'), kho: khoL({ [ma29]: r }) }), q = await docV(p), x = diV(r, 1, [[0, .0353, .0366, .0349, .0361]], .0361, 1); dung('lệnh đã mở, chỉ tính từ ngày bấm Mở lệnh: đỉnh cũ của hôm trước không thành chạm TP', !x.roi && q.cau === `Đang giữ B từ 31/12, ${lai(x.lai, 1)}` && !q.cot.some(k => k.endsWith('mờ')), q.cau); sach('nhóm 27, vào trễ', p); await c.close(); };
      const ban = async () => {   // lệnh bán 28/9/2026, đi trên giá thật của BTC, xem ở bốn ngày
        const d = '2026-09-28', l = tuNen(toiNgay('BTCUSDT', d), -1, 0), r = { S: l.S, tp: l.tp.map((g, i) => [i + 1, [20, 50, 30][i], g]), g: 83400, n: .087, l: giay('2026-09-29T03:00Z'), x: 0 }, sai = [], ra = [];
        await Promise.all([['2026-10-02', DTV], ['2026-10-29', LAPV], ['2026-11-04', DTV], ['2026-11-09', LAPV]].map(async ([t, o]) => { const { c, p } = await moV(o, { sym: 'btc', thay: {}, now: giay(t) + 10 * 3600, kho: { ...khoL({ [lenhCa('btc', -1, d)]: r }), ...nhoV(20000) } }), q = (await docV(p)).K.find(k => k.k === lenhCa('btc', -1, d)), N = goc.BTCUSDT.rows.filter(x => x[0] >= giay('2026-09-29') && x[0] <= giay(t)), x = diV(r, -1, N, N.at(-1)[4], .001), cau = !x.ra ? `Đang giữ S từ 29/9, ${lai(x.lai, 1)}` : `Lệnh S 29/9 ${x.ra === 'TP' ? 'chạm TP3' : x.ra} ${nm(new Date(x.luc * 1000).toISOString().slice(0, 10))}, ${lai(x.lai, 1)}`, cot = x.ra ? [] : cotV(l, r.g, x.sl, 87, BTCS, dauV(o, 'S 29/9', 'BTC'), x.roi); if (q.cau !== cau || JSON.stringify(q.cot) !== JSON.stringify(cot)) sai.push(`${t}: ${q.cau} ≠ ${cau} ; ${q.cot.join(' | ')} ≠ ${cot.join(' | ')}`); ra.push(`${t} ${q.cau}`); if (p.loi.length) sai.push(...p.loi); await c.close(); }));
        dung('lệnh bán khống BTC đi trên giá thật từ 29/9 tới 8/11/2026: chạm TP1, TP2, TP3 đúng ngày, đúng tiền', !sai.length && /chạm TP3 8\/11/.test(ra.join()), sai.join(' ;; ') || ra.sort().join(' ; '));
      };
      await Promise.all([tre(), ban()]);
    };

    // Đóng lệnh: hỏi lại; Đã đóng, Chưa vào, Thôi; Hoàn tác trong 15 giây; Cất lệnh đã xong
    const dong = (ten, o) => async () => {
      const { c, p, nut, dat } = await moV(o, { kho: { ...khoL({ [ma29]: ghi() }), ...nhoV(1000) } }), g0 = JSON.stringify(ghi()), luu = async () => JSON.stringify((await lenhLuu(p))[ma29]), q0 = await docV(p);
      await nut('Đóng lệnh'); const a = await docV(p); await nut('Thôi'); const b = await docV(p); dung(`${ten}: Đóng lệnh thì hỏi lại, Thôi thì như cũ`, a.cau === 'Đóng lệnh B 30/12?' && a.nut === 'Đã đóng | Chưa vào | Thôi' && a.cot.length === 6 && b.cau === q0.cau && await luu() === g0, a.cau + ' ' + a.nut);
      await nut('Đóng lệnh'); await nut('Đã đóng'); const d = await docV(p), l1 = JSON.parse(await luu()); await nut('Hoàn tác'); const e = await docV(p); dung(`${ten}: Đã đóng thì cất lệnh, ghi lúc đóng, không mời vào lại lệnh đó; Hoàn tác thì lệnh về y như cũ`, d.chu === 'Đã đóng lệnh B 30/12 Hoàn tác' && l1.x >= T30 && l1.x < T30 + 120 && JSON.stringify({ ...l1, x: 0 }) === g0 && e.cau === q0.cau && await luu() === g0, [d.chu, l1.x - T30, e.cau].join(' ; '));
      await nut('Đóng lệnh'); await nut('Đã đóng'); await p.clock.fastForward(16000); await cho(500); const h = await docV(p), k = await cham(p); dung(`${ten}: quá 15 giây thì chỗ Hoàn tác tự hết, còn đúng một dòng không có lệnh`, h.chu === KHONG && !k, h.chu + ' ' + k);
      sach('nhóm 27, đóng lệnh, ' + ten, p); await c.close();
      const { c: c2, p: p2, nut: n2, dat: dat2 } = await moV(o, { kho: { ...khoL({ [ma29]: ghi() }), ...nhoV(1000) } }); await n2('Đóng lệnh'); await n2('Chưa vào'); const u = await docV(p2), l2 = JSON.stringify(await lenhLuu(p2)), k2 = await cham(p2); await n2('Hoàn tác'); const v = await docV(p2); dung(`${ten}: Chưa vào thì bỏ hẳn lệnh đã ghi, bảng lại mời Mở lệnh; Hoàn tác được`, u.K[0].cau === 'Đã bỏ lệnh B 30/12' && u.K[1].cau === 'Có lệnh B, vào được tới 7:00 1/1' && u.K[1].nut === 'Mở lệnh' && l2 === '{}' && k2 === 'lunc B' && v.cau === q0.cau && JSON.stringify((await lenhLuu(p2))[ma29]) === g0, [u.K.map(x => x.cau), l2, v.cau].join(' ; '));
      await dat2('2026-12-30', [.03525, .0355, .0301, .0309, 1e10]); const w = await docV(p2); await n2('Cất'); const y = await docV(p2), l3 = (await lenhLuu(p2))[ma29]; await n2('Hoàn tác'); const z = await docV(p2); await n2('Cất'); await p2.clock.fastForward(16000); await cho(500); dung(`${ten}: lệnh chạm SL thì nằm lại một dòng kèm số lỗ tới khi bấm Cất; cất rồi vẫn hoàn tác được`, /^Lệnh B 30\/12 chạm SL 30\/12, lỗ 20,2 USDT$/.test(w.cau) && w.nut === 'Cất' && y.chu === 'Đã cất lệnh B 30/12 Hoàn tác' && l3.x > 0 && z.cau === w.cau && (await docV(p2)).chu === KHONG, [w.cau, y.chu, z.cau].join(' ; '));
      sach('nhóm 27, bỏ lệnh, cất lệnh, ' + ten, p2); await c2.close();
    };

    // vừa giữ một lệnh cũ vừa có lệnh mới; giữ hai lệnh; lệnh của mã khác không lẫn qua; hai cửa sổ trên cùng một máy
    const nhieu = async () => {
      const cu = { S: .05, tp: [[1, 20, .034], [2, 50, .031], [3, 30, .028]], g: .038, n: 1000, l: giay('2026-12-20T03:00Z'), x: 0 }, maCu = lenhCa('lunc', -1, '2026-12-19'), khac = { S: 40000, tp: [[1, 20, 60000]], g: 50000, n: .01, l: giay('2026-12-25'), x: 0 };
      const hai = async o => { const { c, p, bam, nut } = await moV(o, { kho: { ...khoL({ [maCu]: cu, 'btc.b1797000000': khac }), ...nhoV(1000) } }), q = await docV(p), x = diV(cu, -1, [...goc[MAF].rows.filter(r => r[0] >= giay('2026-12-20')), [T30, ...N30]], .0353, 1), hang = p.locator('.von .vm'); await hang.nth(1)[o === LAPV ? 'click' : 'tap'](); await cho(560); const a = await docV(p); await hang.nth(0)[o === LAPV ? 'click' : 'tap'](); await cho(560); const b = await docV(p); await nut('Mở lệnh'); await nut('Đúng', 300); const d = await docV(p); await chup(p, '284-hai-lenh-' + (o === LAPV ? 'laptop' : 'dien-thoai'));
        dung(`${o === LAPV ? 'laptop' : 'điện thoại'}: đang giữ lệnh cũ mà có lệnh mới: lệnh mới ở trên, bày đủ số; lệnh cũ một dòng, bấm mới mở; mở lệnh mới thì giữ cả hai; lệnh của mã khác không lẫn vào`, q.K.length === 2 && q.K[0].cau.startsWith('Có lệnh B') && q.K[0].mo === 'true' && q.K[0].cot.length === 6 && q.K[1].cau === `Đang giữ S từ 20/12, ${lai(x.lai, 1)}` && q.K[1].mo === 'false' && !q.K[1].cot.length && a.K[1].cot.length === 6 && !b.K[0].cot.length && b.K[1].cot.length === 6 && d.K.length === 2 && d.K.map(k => k.cau.slice(0, 20)).join('|') === 'Đang giữ B từ 30/12,|Đang giữ S từ 20/12,', [q.K.map(k => k.cau + ' ' + k.mo), a.K.map(k => k.cot.length), b.K.map(k => k.cot.length), d.K.map(k => k.cau)].join(' ; ')); sach('nhóm 27, hai lệnh', p); await c.close(); };
      const cuaSo = async () => { const { c, p, C, nut } = await moV(LAPV, { kho: nhoV(1000) }), p2 = await c.newPage(); p2.loi = []; p2.on('pageerror', e => p2.loi.push(String(e))); await p2.clock.install({ time: T30 * 1000 }); await p2.goto(URL1); await xong(p2); await cho(400); const T2 = tayV(p2, C); if (!(await p2.evaluate(() => document.querySelector('[data-sym=lunc]').getAttribute('aria-pressed') === 'true'))) await T2.sang('lunc');
        await nut('Mở lệnh'); await T2.nut('Mở lệnh'); await T2.nut('Đúng', 400); const a = await docV(p), b = await docV(p2); await nut('Đóng lệnh'); await T2.nut('Đóng lệnh'); await T2.nut('Đã đóng', 400); const d = await docV(p); dung('hai cửa sổ trên một máy: bên này mở, đóng lệnh thì bên kia theo ngay, câu đang hỏi dở tự thôi', a.cau === b.cau && a.nut === 'Đóng lệnh' && d.chu === KHONG, [a.cau, b.cau, d.chu].join(' ; ')); sach('nhóm 27, hai cửa sổ', p); sach('nhóm 27, cửa sổ thứ hai', p2); await c.close(); };
      await Promise.all([hai(LAPV), hai(DTV), cuaSo()]);
    };

    // bản lưu hỏng, phát lại, lệnh đã đóng từ trước, đồng hồ, tắt bảng
    const le = async () => {
      const hongs = [['chữ rác', '{hỏng'], ['mảng', '[1,2]'], ['thiếu số', JSON.stringify({ [ma29]: { S: 1 } })], ['SL sai phía', JSON.stringify({ [ma29]: ghi({ S: .05 }) })], ['TP không tăng dần', JSON.stringify({ [ma29]: ghi({ tp: [[1, 20, .04], [2, 50, .039]] }) })], ['mã lạ', JSON.stringify({ 'eth.b1798502400': ghi(), 'xau.b1798502400': ghi(), 'lunc.k1': ghi(), __proto__: ghi() })], ['số âm', JSON.stringify({ [ma29]: ghi({ n: -5 }) })]];
      await Promise.all([0, 1, 2].map(async k => { for (const [ten, s] of hongs.filter((x, i) => i % 3 === k)) { const { c, p, nut } = await moV(k ? DTV : LAPV, { kho: { [KLENH]: s, ...nhoV(1000) } }), q = await docV(p); await nut('Mở lệnh'); await nut('Đúng', 200); const r = await lenhLuu(p); dung(`bản lưu lệnh hỏng (${ten}): bỏ qua, vẫn mở lệnh mới được`, q.K.length === 1 && q.cau.startsWith('Có lệnh B') && r[ma29] && r[ma29].n === 3958 && !p.loi.length, [q.cau, ...p.loi].join(' ; ')); await c.close(); } }));
      const phat = async () => { const { c, p, bam } = await moV(LAPV, { kho: { ...khoL({ [ma29]: ghi() }), ...nhoV(1000) } }), q0 = await docV(p); await bam('#bReplay'); await cho(150); await p.evaluate(() => { document.querySelector('#rDate').value = '2026-12-29'; }); await bam('#rGo'); await cho(600); const a = await docV(p); await bam('#rExit'); await cho(500); const b = await docV(p); dung('phát lại tới ngày 29/12 lúc đang giữ lệnh đó: ghi như chưa vào, không có nút Mở lệnh; thoát ra thì lại là lệnh đang giữ', a.cau === 'Có lệnh B, vào được tới 7:00 1/1' && !a.nut && a.cot[1].startsWith('Entry ; 0,03525') && b.cau === q0.cau && b.nut === 'Đóng lệnh', [a.cau, a.nut, a.cot[1], b.cau].join(' ; ')); sach('nhóm 27, phát lại', p); await c.close(); };
      const daDong = async () => { const { c, p } = await moV(DTV, { kho: { ...khoL({ [ma29]: ghi({ x: T30 + 60 }) }), ...nhoV(1000) } }), q = await docV(p); dung('lệnh đã đóng từ trước: không hiện lại, không mời vào lại', q.chu === KHONG && !(await cham(p)), q.chu); sach('nhóm 27, đã đóng', p); await c.close(); };
      // hết 48 giờ đúng lúc đang hỏi Mở lệnh: vẫn trả lời được, vì thầy đã vào từ trước đó rồi
      const het = async () => { const { c, p, nut } = await moV(LAPV, { now: giay('2026-12-31T23:59:50Z'), chay: true, thay: { '2026-12-30': N30, '2026-12-31': [.0353, .0356, .0350, .0354, 1e10], '2027-01-01': [.0354, .0357, .0352, .0355, 1e10] }, kho: nhoV(1000) }); await nut('Mở lệnh'); await cho(13000); const a = await docV(p); await nut('Đúng', 300); const b = await docV(p); dung('đang hỏi Mở lệnh mà hết 48 giờ: câu hỏi còn đó, bấm Đúng vẫn ghi được', a.nut === 'Đúng | Thôi' && a.gia === '0,03540' && b.cau.startsWith('Đang giữ B từ 1/1, '), [a.nut, a.gia, b.cau].join(' ; ')); sach('nhóm 27, hết 48 giờ lúc đang hỏi', p); await c.close(); };
      await Promise.all([phat(), daDong(), het()]);
    };
    await phan(27, { moLap: moLenh('laptop', LAPV), moDt: moLenh('điện thoại', DTV), moKhac, duongDi, dongLap: dong('laptop', LAPV), dongDt: dong('điện thoại', DTV), nhieu, le });
  };

  await Promise.all([nhom1, nhom2, nhom3, nhom4, nhom5, nhom6, nhom7, nhom8, nhom9, nhom10, nhom11, nhom12, nhom13, nhom14, nhom15, nhom16, nhom17, nhom18, nhom19, nhom20, nhom21, nhom22, nhom23, nhom24, nhom25, nhom26, nhom27].filter(f => !CHI.length || CHI.includes(f.name.slice(4))).map(f => f().catch(e => dung(f.name + ' chạy hết', false, e.message.split('\n')[0]))));
  await b.close(); may.close(); mayThat.close();
  console.log(hong ? `\n${hong} mục hỏng` : '\nĐạt hết');
  process.exit(hong ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
