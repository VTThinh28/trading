// Thử app trên Chrome thật, cỡ màn hình Samsung S24 (360 x 780, cảm ứng).
// Chạy: NODE_PATH=$(npm root -g) node tools/thu.cjs [thư mục ảnh] [chỉ các nhóm này, ví dụ 1,8]
// Binance Futures và OKX được đóng giả (route) vì máy thử có thể không vào được; kho data.binance.vision và giá giao ngay ở nhóm 5 thì gọi thật.
// Mỗi nhóm có trình duyệt riêng, chợ giả riêng, chạy song song.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const DOCS = path.join(__dirname, '..', 'docs'), ANH = process.argv[2] || null, CHI = (process.argv[3] || '').split(',').filter(Boolean), DAY = 86400;
const LOAI = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const may = http.createServer((q, s) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (!p.startsWith('/trading/')) { s.writeHead(404).end(); return; }
  p = path.join(DOCS, p.slice(9) || 'index.html');
  if (!p.startsWith(DOCS) || !fs.existsSync(p)) { s.writeHead(404).end(); return; }
  s.writeHead(200, { 'content-type': LOAI[path.extname(p)] || 'application/octet-stream' }).end(fs.readFileSync(p));
});
let hong = 0;
const dung = (ten, ok, them) => { if (!ok) hong++; console.log((ok ? 'đạt   ' : 'HỎNG  ') + ten + (them !== undefined ? '  [' + them + ']' : '')); };
const cho = ms => new Promise(r => setTimeout(r, ms));
const vn = t => { const d = new Date(t * 1000); return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`; };
const ngay = t => Math.floor(t / DAY) * DAY;

/* ---------- chợ giả: nến đã đóng cố định theo ngày, nến đang chạy đổi giá theo C.buoc ---------- */
const goc = { BTCUSDT: JSON.parse(fs.readFileSync(DOCS + '/data/btcusdt-1d.json')), XAUUSD: JSON.parse(fs.readFileSync(DOCS + '/data/xauusd-1d.json')) };
// fapi, www: hai cửa Futures; spot: giá giao ngay của Binance; okx: chỉ số XAU-USD. ok: trả lời; chan: mã 451; dut: đứt mạng; treo: không trả lời; hong: trả về rác; that: gọi thật
const choGia = () => ({ now: Math.floor(Date.now() / 1000), buoc: 0, goi: [], fapi: 'ok', www: 'ok', spot: 'ok', okx: 'ok', tre: 0 });
function nen(C, sym, t) {
  if (sym === 'XAUUSD') return nenVang(C, t);
  if (C.thay && C.thay[t] && sym === 'BTCUSDT') return C.thay[t];   // nhóm 15: nến BTC sửa riêng cho phép thử
  const g = goc[sym].rows, i = (t - g[0][0]) / DAY;
  if (i < g.length) return g[i];
  const c0 = g[g.length - 1][4], k = i - g.length, o = c0 * (1 + 0.004 * k), chay = t + DAY > C.now;
  const c = chay ? o * (1.003 + 0.001 * C.buoc) : o * 1.012;
  return [t, o, Math.max(o, c) * 1.004, Math.min(o, c) * 0.996, c, chay ? 111 + Math.abs(C.buoc) : 99999].map((x, j) => j ? +x.toFixed(2) : x);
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
  const out = []; for (let t = Math.min(nay, sau - GIO); out.length < lim; t -= GIO) if (t !== C.lo) out.push([...gioVang(C, t).map((x, i) => String(i ? x + (C.lechGoc && t < moGoc ? 7 : 0) : x * 1000)), t === nay ? '0' : '1']);   // C.lo: một giờ bị thiếu; C.lechGoc: OKX cao hơn 7 đô la ở những ngày đã có trong tệp gốc
  const tre = C.treV; C.treV = 0; if (tre) await cho(tre);
  return route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: kieu === 'hong' ? '{"code":"50011","data":[]}' : JSON.stringify({ code: '0', msg: '', data: out }) }).catch(() => {});
}
async function traLoi(C, cua, route) {
  const u = new URL(route.request().url()), sym = u.searchParams.get('symbol') || u.searchParams.get('pair'), from = +u.searchParams.get('startTime') / 1000, lim = +u.searchParams.get('limit'), kieu = C[cua];
  const loai = u.searchParams.get('interval'), chiSo = /indexPriceKlines$/.test(u.pathname);
  C.goi.push({ cua, sym, from, lim, loai, chiSo, luc: Date.now() });
  if (kieu === 'that') return route.continue();
  if (kieu === 'chan') return route.fulfill({ status: 451, headers: { 'access-control-allow-origin': '*' }, body: '{}' });
  if (kieu === 'dut') return route.abort('connectionfailed');
  if (kieu === 'treo') return;
  const out = [], he = cua === 'spot' ? 0.99 : chiSo ? 1.01 : 1;      // giá giao ngay giả thấp hơn đúng 1%; chỉ số vàng của Binance cao hơn đúng 1%
  if (chiSo) for (let t = from; t <= C.now && out.length < lim; t += GIO) out.push([t * 1000, ...gioVang(C, t).slice(1).map(x => String(x * he)), '0', (t + GIO) * 1000 - 1]);
  else for (let t = from; t <= C.now && out.length < lim; t += DAY) { const r = nen(C, sym, t); out.push([t * 1000, ...r.slice(1).map(x => String(x * he)), (t + DAY) * 1000 - 1]); }
  const tre = C.tre; C.tre = 0;                        // tre: lần hỏi kế tiếp trả lời chậm bấy nhiêu ms
  if (tre) await cho(tre);
  return route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: kieu === 'hong' ? '[[1,"x"]]' : JSON.stringify(out) }).catch(() => {});
}

(async () => {
  await new Promise(r => may.listen(0, '127.0.0.1', r));
  const URL0 = `http://localhost:${may.address().port}/trading/`;
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined });
  const moi = async (C, o = {}) => {
    const c = await b.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'vi-VN', timezoneId: 'Asia/Ho_Chi_Minh', userAgent: 'Mozilla/5.0 (Linux; Android 16; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Mobile Safari/537.36', ...o });
    await c.route('https://fapi.binance.com/**', r => traLoi(C, 'fapi', r));
    await c.route('https://www.binance.com/**', r => traLoi(C, 'www', r));
    await c.route('https://data-api.binance.vision/**', r => traLoi(C, 'spot', r));
    await c.route('https://www.okx.com/**', r => traOkx(C, r));
    const p = await c.newPage(); p.loi = [];
    p.on('pageerror', e => p.loi.push(String(e)));
    return [c, p];
  };
  const chup = async (p, ten) => { if (ANH) await p.screenshot({ path: path.join(ANH, ten + '.png') }); };
  const tx = p => p.locator('#updTx').innerText();
  const luu = (p, s) => p.evaluate(k => JSON.parse(localStorage.getItem('trading-app:nen:v1:' + k)), s === 'xau' ? 'xauusd' : s);
  const cho1 = (p, f, arg, ms = 9000) => p.waitForFunction(f, arg, { timeout: ms }).then(() => true, () => false);
  const xong = p => cho1(p, () => document.querySelector('#load').hidden && !document.querySelector('#upd').classList.contains('busy') && /\d\d:\d\d:\d\d|chưa có|tạm tính|đang nghỉ/.test(document.querySelector('#updTx').textContent), null, 20000);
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
  const cham1 = async (p, s) => { const o = typeof s === 'string' ? p.locator(s) : s; return await p.evaluate(() => navigator.maxTouchPoints > 0) ? o.tap() : o.click(); };   // máy cảm ứng thì chạm, kẻo con chuột ảo nằm lại trên biểu đồ
  const chiBao = async (p, k) => { await cham1(p, '#bSet'); await cho(100); const o = p.locator(`#pSet [data-c=${k}]`); if (!(await o.isVisible())) { await cham1(p, k === 'ml' ? '#pSet [data-g=m] .gs' : '#pSet [data-g=tat] > summary'); await cho(350); } await cham1(p, o); await cho(200); await p.keyboard.press('Escape'); await cho(100); };   // bật, tắt trong bảng Thông số (thứ đang tắt nằm trong nhóm Đang tắt)
  const soRSI = p => p.evaluate(() => { const r = [...document.querySelectorAll('.lg .lr')].find(r => r.firstChild.textContent === 'RSI'); return r ? r.querySelector('.pv').textContent : ''; });   // độ dài RSI đang dùng, ghi ở chú thích
  const MAC = 'atr dots e13 imp m pk rsi tp';                                                                                                              // mặc định: kênh ATR, chấm SL, EMA 13, Impulse, MACD, lệnh phân kỳ, RSI, bảng ATR
  // bảng ATR (từ bản 2.2): chữ của từng dòng, dòng đã mờ thì thêm chữ mờ; kenhDo: EMA 26 và ATR 13 của từng nến, tính riêng để đối chiếu
  const bangATR = p => p.evaluate(() => [...document.querySelectorAll('.bt tr')].map(r => [...r.children].filter(x => !x.hidden).map(x => x.textContent).join(' ').trim() + (r.classList.contains('roi') ? ' mờ' : '')).join(' | '));
  const kenhDo = R => { let e = 0, a = 0; return R.map((r, i) => { const tr = i ? Math.max(r[2], R[i - 1][4]) - Math.min(r[3], R[i - 1][4]) : r[2] - r[3]; e = i < 26 ? (e * i + r[4]) / (i + 1) : e + (r[4] - e) * 2 / 27; a = i < 13 ? (a * i + tr) / (i + 1) : a + (tr - a) / 13; return i < 25 ? null : [e, a]; }); };
  const phan = (so, nhom) => Promise.all(Object.keys(nhom).filter(k => !process.env.PHAN || process.env.PHAN.split(',').includes(k)).map(k => nhom[k]().catch(e => dung('nhóm ' + so + ', ' + k + ' chạy hết', false, e.message.split('\n')[0]))));   // PHAN=a,b: chỉ chạy vài phần của nhóm
  const sach = (ten, p) => dung(ten + ': không lỗi mã', p.loi.length === 0, p.loi.length ? p.loi.join(' | ') : undefined);

  /* 1. mở app, đổi mã, đổi khung, các bảng, vẽ bằng cảm ứng, phát lại */
  const nhom1 = async () => {
    const C = choGia(), [c, p] = await moi(C), hom = ngay(C.now);
    await p.goto(URL0); await xong(p); await cho(1500);
    dung('mở lần đầu: có nến hôm nay', (await tx(p)).includes(vn(C.now)), await tx(p));
    const s = await luu(p, 'btc');
    dung('giữ trong máy, hôm qua là nến đóng gần nhất', s.closed === hom - DAY && s.src === 'that');
    dung('hỏi Binance từ đúng nến đã đóng gần nhất', C.goi[0].cua === 'fapi' && C.goi[0].from === goc.BTCUSDT.last_closed);
    dung('lấy cả vàng', !!(await luu(p, 'xau')));
    dung('mặc định chỉ hiện RSI, MACD, kênh ATR, bảng ATR, chấm SL, EMA 13, Impulse, lệnh phân kỳ', (await dangBat(p)) === MAC, await dangBat(p));
    dung('không tràn ngang', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const nut = await p.locator('#upd .xoay').boundingBox(), dong = await p.locator('#updTx').evaluate(e => e.scrollWidth <= e.clientWidth + 1);
    dung('nút xoay tròn, đủ to để chạm, dòng cập nhật không bị cắt', nut.width === nut.height && nut.width >= 30 && nut.x + nut.width <= p.viewportSize().width && dong, `${nut.width} x ${nut.height}`);
    await chup(p, '1-btc');
    await p.tap('[data-sym=xau]'); await cho(900); await chup(p, '2-vang');
    dung('đổi sang vàng', (await p.locator('.lg .tt').first().textContent()) === 'XAUUSD · 1D · OKX', await p.locator('.lg .tt').first().textContent());
    for (const tf of ['1w', '1M', '1d']) { await p.tap(`[data-tf="${tf}"]`); await cho(500); if (tf === '1w') await chup(p, '3-vang-tuan'); }
    await p.tap('[data-sym=btc]'); await cho(700);

    await p.tap('#bSet'); await cho(200);
    dung('mở bảng Thông số; không còn nút fx', await p.locator('#pSet').isVisible() && !(await p.locator('#bInd, #pInd').count()));
    await p.keyboard.press('Escape'); await cho(200);
    dung('đóng bảng bằng nút Quay lại (Esc)', !(await p.locator('#pSet').isVisible()));
    await p.tap('#bSet'); await cho(250); await chup(p, '5-thong-so');
    dung('bảng Thông số vừa màn hình', await p.evaluate(() => { const r = document.querySelector('#pSet').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; }));
    await p.tap('#pClose'); await p.tap('#bHelp'); await cho(250); await chup(p, '6-huong-dan'); await p.tap('#hClose');

    const keo = await keoVoi(c, p), hinh = () => p.evaluate(() => JSON.parse(localStorage.getItem('btcusdt-binance-chart:v1:draw') || '{"items":[]}').items);
    await p.tap('[data-tool=hline]'); await p.touchscreen.tap(180, 240); await cho(200);
    let h = await hinh();
    dung('kẻ đường ngang', h.length === 1 && h[0].type === 'hline');
    const g0 = h[0].a.p;
    await p.touchscreen.tap(120, 340); await cho(200);                 // bỏ chọn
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
    await p.tap('#bClear'); await cho(100); await p.tap('#bClear'); await cho(200);
    dung('xóa hết phải bấm hai lần', (await hinh()).length === 0);
    await p.tap('#bReplay'); await cho(200); await p.tap('#rGo'); await cho(300); await p.tap('#rFwd'); await cho(200); await chup(p, '8-phat-lai');
    dung('phát lại', (await p.locator('#rInfo').innerText()).includes('Đóng'));
    const dangPhat = await giaDong(p); C.buoc = 5; await cho(3800);
    dung('đang phát lại thì giá mới không chen vào', (await giaDong(p)) === dangPhat);
    await p.tap('#rExit'); await cho(300);
    dung('thoát phát lại thì thấy giá mới', (await giaDong(p)) === so(nen(C, 'BTCUSDT', hom)[4]), await giaDong(p));
    sach('nhóm 1', p); await c.close();
  };

  /* 2. giá chạy liên tục, nút tải lại, qua ngày mới */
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

    await keo(150, 270, 290, 272); await danh(p);
    dung('kéo biểu đồ: chữ auto tắt', (await p.getAttribute('#bAuto', 'aria-pressed')) === 'false');
    C.buoc++; await cho(3600);
    dung('đang xem đoạn cũ: giá chạy mà khung không nhảy', (await p.getAttribute('#bAuto', 'aria-pressed')) === 'false' && await conCu(p) && (await giaDong(p)) === so(nen(C, 'BTCUSDT', hom)[4]));

    C.goi = []; await p.tap('#upd .xoay');
    dung('bấm nút xoay: nút xoay ngay', await p.evaluate(() => document.querySelector('#upd').classList.contains('busy')) && await p.locator('#upd svg').evaluate(e => getComputedStyle(e).animationName) === 'xoay');
    await cho(500);
    dung('bấm nút xoay: lấy lại 90 nến', C.goi[0].from === hom - 91 * DAY && C.goi[0].lim >= 93, vn(C.goi[0].from));
    dung('bấm nút xoay: dựng lại cả biểu đồ, giữ đoạn đang xem', !(await conCu(p)) && (await p.getAttribute('#bAuto', 'aria-pressed')) === 'false');
    dung('bấm nút xoay: có báo', /Đã tải lại từ Binance lúc \d\d:\d\d:\d\d/.test(await p.locator('#hint').innerText()), await p.locator('#hint').innerText());
    await chup(p, '10-tai-lai'); await cho(700);
    dung('xoay xong thì đứng', !(await p.evaluate(() => document.querySelector('#upd').classList.contains('busy'))));
    for (let i = 0; i < 6; i++) p.tap('#upd .xoay').catch(() => {}); await cho(1800);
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
    dung('qua ngày: tự có nến mới', await cho1(p, d => document.querySelector('#updTx').textContent.includes(d), vn(C.now), 5000), await tx(p));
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
    dung('mất mạng vẫn còn nến lần trước', (await tx(p)).includes(vn(C.now)));
    await chup(p, '12-mat-mang');
    C.fapi = C.www = C.spot = 'ok'; await c.setOffline(false);
    dung('có mạng lại thì tự lấy ngay', await cho1(p, () => /\d\d:\d\d:\d\d/.test(document.querySelector('#updTx').textContent) && !document.querySelector('#upd.warn'), null, 3000), await tx(p));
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
    dung('fapi treo: chừng 3 giây là có giá qua cửa kia', Date.now() - t0 < 5000 && (await tx(p)).includes(vn(T.now)) && !/tạm|chưa/.test(await tx(p)), (Date.now() - t0) + ' ms');
    T.goi = []; await cho(3600);
    dung('các lần sau hỏi thẳng cửa đang chạy', T.goi.length > 0 && T.goi.filter(g => g.sym === 'BTCUSDT').every(g => g.cua === 'www'), T.goi.map(g => g.cua).join(' '));
    await c.close();
  };

  /* 5. không vào được Futures: kho và giá giao ngay gọi thật; vào lại được thì về số thật */
  const nhom5 = async () => {
    const C = choGia(); C.fapi = C.www = 'chan'; C.spot = 'that'; const [c, p] = await moi(C);
    await p.goto(URL0); await xong(p); await cho(2500);
    const s = await luu(p, 'btc'), x = await luu(p, 'xau'), hom = ngay(C.now), cuoi = s.rows[s.rows.length - 1];
    dung('Futures bị chặn: vẫn có nến hôm nay, ghi rõ giá tạm tính', (await tx(p)).includes(vn(C.now)) && (await tx(p)).includes('tạm tính') && await p.locator('#upd.warn').count() === 1, await tx(p));
    dung('nến đã đóng lấy từ kho thật', s.src === 'tam' && s.closed > goc.BTCUSDT.last_closed && s.closed < hom && s.rows.find(r => r[0] === s.closed)[5] > 0, 'kho tới ' + vn(s.closed));
    dung('đủ ngày tới hôm nay, cả vàng', cuoi[0] === hom && x.rows[x.rows.length - 1][0] === vCuoi(C.now) && x.rows.every((r, i, a) => !i || r[0] === vSau(a[i - 1][0])) && s.rows.every((r, i, a) => !i || r[0] - a[i - 1][0] === DAY), `BTC ${cuoi[4]}, vàng ${x.rows[x.rows.length - 1][4]}`);
    await chup(p, '13-gia-tam');
    // chợ giả có giá giao ngay thấp hơn đúng 1%: nhân tỉ lệ xong phải ra đúng giá hợp đồng
    C.spot = 'ok'; const g = await p.evaluate(async () => { const D = await Nen.update('btc'); return [D.c[D.N - 1], D.t[D.N - 1], D.tam]; });
    const k = s.rows.find(r => r[0] === s.closed)[4] / nen(C, 'BTCUSDT', s.closed)[4], mong = nen(C, 'BTCUSDT', hom)[4] * k;
    dung('nhân tỉ lệ đúng', g[1] === hom && g[2] && Math.abs(g[0] / mong - 1) < 1e-5, g[0] + ' so với ' + mong.toFixed(2));
    C.fapi = C.www = 'ok';
    dung('vào lại được Futures: tự về số thật', await cho1(p, () => /\d\d:\d\d:\d\d/.test(document.querySelector('#updTx').textContent) && !document.querySelector('#upd.warn'), null, 40000), await tx(p));
    dung('số thật đè lên số tạm', (await giaDong(p)) === so(nen(C, 'BTCUSDT', hom)[4]));
    sach('nhóm 5', p); await c.close();
  };

  /* 7. mặc định chỉ hiện RSI, MACD, kênh ATR, chấm SL, EMA 13, Impulse; máy đang bật thứ khác từ bản cũ thì được đưa về mặc định một lần */
  const nhom7 = async () => {
    const [c, p] = await moi(choGia()), cu = () => ({ tf: '1d', type: 'candle', show: { f: true, m: true, s: false, rsi: true, sma: true, vol: true, atr: true, dots: true, en: true }, p: { rsi: 10 }, o: {}, log: false });
    await c.addInitScript(o => { if (!localStorage.getItem('btcusdt-binance-chart:v2')) localStorage.setItem('btcusdt-binance-chart:v2', o); }, JSON.stringify({ v: 2, sym: 'btc', magnet: false, color: 'red', per: { btc: cu(), xau: cu() } }));
    await p.goto(URL0); await xong(p); await cho(300);
    dung('máy dùng bản cũ: về đúng tám thứ mặc định', (await dangBat(p)) === MAC, await dangBat(p));
    dung('chú thích không có khối lượng', (await chuThich(p)) === 'BTCUSDT.P · 1D · Binance | Lệnh | Impulse | Kênh ATR | EMA 13 | Chấm SL | MACD | RSI', await chuThich(p));
    dung('thông số cũ giữ nguyên', (await soRSI(p)) === '10');
    await chiBao(p, 'vol');
    dung('bật khối lượng trong menu thì hiện', /Khối lượng/.test(await chuThich(p)));
    await p.tap('[data-sym=xau]'); await cho(900); dung('vàng cũng về mặc định', (await dangBat(p)) === MAC, await dangBat(p)); await p.tap('[data-sym=btc]'); await cho(500);
    await p.reload(); await xong(p); await cho(300);
    dung('mở lại: khối lượng tự bật vẫn còn, không bị đưa về lần nữa', (await dangBat(p)) === 'atr dots e13 imp m pk rsi tp vol', await dangBat(p));
    const mat = () => p.evaluate(() => [...document.querySelectorAll('.lg')].map(l => [...l.querySelectorAll('.lr+.lr .lb')].filter(b => b.offsetWidth).length)[0]), m0 = await mat(); await chiBao(p, 'tp'); const m1 = await mat();
    dung('điện thoại: có bảng ATR thì chú thích bỏ con mắt cho gọn, tắt bảng thì con mắt về lại', m0 === 0 && m1 === 5, m0 + ' rồi ' + m1);
    await p.locator('.lg .lr:has-text("Khối lượng") .lb').first().tap(); await cho(300);
    dung('bấm con mắt của khối lượng: mất hẳn dòng', !/Khối lượng/.test(await chuThich(p)));
    await p.locator('.lg .lr:has-text("Chấm SL") .lb').first().tap(); await cho(300);
    dung('bấm con mắt của chấm SL: còn dòng mờ để bật lại', /Chấm SL/.test(await chuThich(p)) && (await dangBat(p)) === 'atr e13 imp m pk rsi');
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
    await c.addInitScript(() => localStorage.setItem('trading-app:an-dong-cai', '1'));                                    // dòng mời cài hiện ra giữa chừng thì xê biểu đồ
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
    await p.touchscreen.tap(145, 510); await cho(200);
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

    // dấu thập còn lại từ lần giữ tay trước: bắt đầu vẽ thì cất, vẽ xong vuốt là kéo được biểu đồ ngay
    await p.touchscreen.tap(60, 420); await cho(700); await cham('touchStart', [220, 300]); await cho(700); await nhac();
    dung('giữ tay trên nến: dấu thập vẫn như cũ', (a = await dut(220))[3] > 0.5 && (await rsi()) !== r0, a);
    await p.tap('[data-tool=arrow]'); await p.touchscreen.tap(110, 250); await cho(150);
    dung('bấm điểm đầu: dấu thập cũ mất, có gợi ý bấm tiếp', (a = await dut(220))[3] < 0.4 && /đầu mũi tên/.test(await p.locator('#hint').innerText()), a);
    await cham('touchStart', [180, 330]); await di(180, 330, 200, 300); dung('giữ tay ở điểm cuối: có đường dóng', du(a = await dut(200)) && a[3] > 0.5, a); await nhac();
    h = await cuoi(); dung('nhấc tay mới chốt điểm cuối', (await hinh()).length === 2 && h.pane === 'price' && Math.abs(so1(h) - n1) <= 1, so1(h) + ' nến');
    dung('mũi tên sau lại là nét mảnh nhất, màu cam, dù lần trước đã chọn nét rất to', h.w === 1 && h.color === 'amber', h.w + ' ' + h.color);
    await cham('touchStart', [250, 420]); await di(250, 420, 150, 422); await nhac();
    dung('vẽ xong vuốt biểu đồ: kéo được ngay, không còn dấu thập', (await auto()) === 'false' && (a = await dut(150))[3] < 0.4, a); await p.tap('#bAuto'); await cho(300);

    // chọn hình rồi đổi màu, đổi nét thì chỉ hình đó đổi; đường thẳng, đường ngang cũng bắt đầu bằng nét mảnh, màu cam; hình vẽ từ bản cũ (không có nét) giữ cỡ 2
    await p.tap('[data-tool=line]'); await cham('touchStart', [100, 640]); await di(100, 640, 200, 660); dung('đường thẳng cũng có đường dóng', du(a = await dut(200)), a); await nhac();
    await p.reload(); await xong(p); await cho(400);
    await p.tap('[data-tool=arrow]'); dung('mở lại app: bút vẫn bắt đầu bằng nét mảnh nhất', (await chon()) === '1'); await p.tap('[data-tool=arrow]');
    await p.evaluate(() => { const k = 'btcusdt-binance-chart:v1:draw', o = JSON.parse(localStorage.getItem(k)); delete o.items[0].w; localStorage.setItem(k, JSON.stringify(o)); });
    await p.reload(); await xong(p); await cho(400); await p.tap('[data-tool=hline]'); await p.touchscreen.tap(200, 200); await cho(150);
    h = await hinh(); dung('hình từ bản cũ giữ nét 2; đường thẳng, đường ngang vẽ bằng nét mảnh, màu cam', h.map(d => d.type + d.w).join(' ') === 'arrow2 arrow1 line1 hline1' && h.slice(1).every(d => d.color === 'amber'), h.map(d => d.type + d.w).join(' '));

    await p.tap('[data-tool=cursor]'); await p.touchscreen.tap(120, 700); await cho(200);   // bỏ chọn hình rồi mới xoay ngang
    await p.setViewportSize({ width: 780, height: 360 }); await cho(500); await p.tap('[data-tool=arrow]'); await cho(150); await chup(p, '23-ngang-cam-but');
    dung('màn hình nằm ngang: thấy đủ nút nét và nút mũi tên', await p.evaluate(() => { const r = document.querySelector('.rail').getBoundingClientRect(); return [...document.querySelectorAll('#nets [data-w], [data-tool=arrow]')].every(b => { const q = b.getBoundingClientRect(); return q.top >= r.top - 1 && q.bottom <= r.bottom + 1; }); }));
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
    dung('laptop: có nút tải lại, không tràn', await p.locator('#upd .xoay').isVisible() && await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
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
    dung('thứ đã bỏ thì hết; khối lượng, RSI và thông số đã chỉnh giữ nguyên', (await dangBat(p)) === 'atr dots e13 imp m pk rsi tp vol' && (await soRSI(p)) === '9', await dangBat(p));
    await p.tap('#bSet'); await cho(250); dung('bảng Thông số mở được, số đã chỉnh còn nguyên', (await p.inputValue('#p_r0')) === '9' && (await p.inputValue('#p_side')) === 'both' && (await p.inputValue('#p_m1')) === '26'); await p.tap('#pClose'); await cho(150);
    dung('chú thích gọn: không còn SMA, Entry, MACD nhanh, chậm', (await chuThich(p)) === 'BTCUSDT.P · 1D · Binance | Lệnh | Impulse | Kênh ATR | EMA 13 | Chấm SL | Khối lượng | MACD | RSI', await chuThich(p));
    // những gì còn lại trên các thanh và bảng
    const con = { khung: await ds('[data-tf]', 'tf'), but: await ds('[data-tool]', 'tool'), chiBao: await ds('#pSet [data-c]', 'c'), muc: (await ds('#mucBat > .psec', 'g')) + ' | ' + (await ds('#mucTat > .psec', 'g')) + ' | ' + (await ds('#pSet > details', 'g')), khoang: await ds('[data-range]', 'range') };
    dung('còn đúng ba khung 1D, 1W, 1M', con.khung === '1d 1w 1M', con.khung); dung('công cụ vẽ: con trỏ, đường thẳng, mũi tên, đường ngang, ô chữ nhật', con.but === 'cursor line arrow hline rect', con.but);
    dung('Thông số: đủ thứ đang dùng, có RSI và khối lượng', con.chiBao.split(' ').sort().join(' ') === 'atr dots e13 imp m ml pk rsi tp vol', con.chiBao); dung('Thông số: mỗi chỉ báo một dòng, rồi tới nhóm đang tắt và phần đồng bộ', con.muc === 'pk m rsi atr tp dots e13 imp vol year |  | tat db', con.muc); dung('khoảng thời gian: 3 tháng tới tất cả', con.khoang === '3m 6m ytd 1y 2y all', con.khoang);
    const chu = await p.evaluate(() => { const b = document.body.cloneNode(true); b.querySelectorAll('script,select').forEach(e => e.remove()); return (b.textContent.match(/Entry|SMA|MACD (?:nhanh|chậm|trung bình)|nến (?:giờ|5 phút)|25 phút|\b1H\b|\b5p\b|rủi ro|công cụ Lệnh/gi) || []).join(', '); }); dung('không còn chữ nào nhắc tới thứ đã bỏ', chu === '', chu);
    dung('360 tới 412 điểm: thanh trên đủ nút, không phải cuộn', await (async () => { for (const w of [340, 360, 384, 412]) { await p.setViewportSize({ width: w, height: 832 }); await cho(150); if (!(await p.evaluate(() => { const t = document.querySelector('.top'), b = [...t.querySelectorAll('button')].filter(x => x.offsetWidth); return b.length === 6 && t.scrollWidth <= t.clientWidth && b.every(x => { const r = x.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth - 30 && r.width >= 26; }); }))) return false; } return true; })()); await p.setViewportSize({ width: 384, height: 832 }); await cho(300);
    // hướng dẫn: ba mục, nút dấu chấm hỏi
    await p.tap('#bHelp'); await cho(200); const de = await p.evaluate(() => [...document.querySelectorAll('#pHelp h4')].map(h => h.textContent).join(' | ')); dung('Hướng dẫn còn ba mục', de === 'Histogram là gì? | Phương pháp giao dịch | Các mục trong Thông số', de);
    const dau = await p.evaluate(() => { const chuan = s => s.replace(/\s+/g, ' ').trim().toLowerCase(), H = [...document.querySelectorAll('#pHelp .gm')].pop(), h = chuan(H.textContent), thieu = [], ten = [...document.querySelectorAll('#pSet .psec')].filter(d => d.dataset.g !== 'tat').map(d => d.querySelector('h4,.h4').textContent), de = [...H.querySelectorAll('li > b')].map(b => b.textContent); if (ten.join() !== de.join()) thieu.push('tên, thứ tự: ' + de.join()); for (const l of document.querySelectorAll('#pSet .pgrid label, #pSet .pchk label, #pSet .prow > label')) { const x = chuan(l.textContent); if (x && !h.includes(x) && !/^(tô nền|tô màu khi|kẻ đường|đường trung bình|độ dày)/.test(x)) thieu.push(x); } return thieu.join(', '); }); dung('mục 3 giải thích đủ các ô trong bảng Thông số', dau === '', dau);
    dung('hướng dẫn không nói tới các nút: chọn ngày, phát lại, về hiện tại, ẩn toàn bộ, vẽ', !(await p.evaluate(() => /lịch|chọn ngày|phát lại|hiện tại|ẩn toàn bộ|mũi tên|chữ nhật|phím/i.test(document.querySelector('#pHelp').textContent)))); await p.tap('#hClose');
    // hình cũ của các ô đã bỏ: không vẽ, không chọn được, không mất; hình của ô còn lại vẫn như cũ
    const giu = () => p.evaluate(k => JSON.parse(localStorage.getItem(k)).items.map(d => d.id), KD), goc0 = await p.evaluate(k => JSON.parse(localStorage.getItem(k)).items, KD);
    dung('mở lên không đụng gì tới các hình đã vẽ', JSON.stringify(goc0) === JSON.stringify(hinh));
    await p.tap('[data-tool=hline]'); await p.touchscreen.tap(200, 420); await cho(200); const g1 = await giu(); dung('vẽ thêm: hình cũ đã ẩn vẫn được giữ nguyên', g1.length === 7 && ['lenh', 'nhanh', 'cham', 'gia', 'tb', 'rsi'].every(x => g1.includes(x)), g1.join(' '));
    const nguyen = await p.evaluate(([k, h]) => { const o = JSON.parse(localStorage.getItem(k)).items; return h.every(d => JSON.stringify(o.find(x => x.id === d.id)) === JSON.stringify(d)); }, [KD, hinh]); dung('từng hình cũ còn y nguyên số liệu', nguyen);
    await p.tap('#bUndo'); await cho(150); dung('hoàn tác: chỉ mất hình vừa vẽ', (await giu()).length === 6); await p.tap('#bClear'); await cho(100); await p.tap('#bClear'); await cho(200); const g2 = await giu(); dung('Xóa tất cả: chỉ xóa hình đang thấy, hình ẩn của bản cũ còn trong máy', g2.sort().join(' ') === 'cham lenh nhanh', g2.join(' ')); await p.tap('#bUndo'); await cho(150); dung('hoàn tác xóa: hình về đủ', (await giu()).length === 6);
    await p.tap('[data-sym=xau]'); await cho(1000); dung('vàng đang ở 5p của bản cũ: mở ra cũng là 1D', (await khung()).includes('XAUUSD · 1D'), await khung()); await p.tap('[data-tf="1M"]'); await cho(500); dung('khung tháng vẫn có; vàng giao ngay thì không có khối lượng, dù bản cũ đang bật', (await khung()).includes('1M') && !/Khối lượng/.test(await chuThich(p)), await chuThich(p)); await chup(p, '25-vang-khung-thang');
    // hộp nến nhỏ của bản cũ được dọn; chỉ còn hỏi nến ngày
    await p.evaluate(async () => { const h = await caches.open('nen-trading-v1'); await h.put('nen/btc-1h', new Response('{}')); }); C.goi = []; await p.reload(); await xong(p); await cho(900); const hop = await p.evaluate(() => caches.keys()); dung('hộp nến nhỏ của bản cũ đã dọn', !hop.includes('nen-trading-v1'), hop.join(' '));
    dung('BTC chỉ hỏi Binance nến ngày, vàng chỉ hỏi OKX nến giờ', C.goi.length > 0 && C.goi.every(x => x.cua === 'okx' ? x.sym === 'XAU-USD' && x.loai === '1H' : x.sym === 'BTCUSDT' && x.loai === '1d'), [...new Set(C.goi.map(x => x.cua + ' ' + x.loai))].join(' ')); dung('mở lại: vàng vẫn ở khung tháng đã chọn', (await khung()).includes('XAUUSD · 1M'), await khung());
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
    dung('từ bản 1.4 lên: thêm EMA 13, Impulse, bảng ATR, còn lại giữ như đã chỉnh', (await dangBat(p)) === 'atr e13 imp m pk rsi tp' && (await soRSI(p)) === '9', await dangBat(p));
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
    await chiBao(p, 'tp'); dung('tắt bảng ATR: chú thích vẫn gọn trong 5 dòng', (await cao()) <= 5 * 16 + 2, await cao());   // từ đây xem như lúc chưa có bảng: con mắt ở từng dòng
    await p.locator('.lg .lr:has-text("Impulse") .lb').first().tap(); await cho(400);
    dung('bấm con mắt của Impulse: nến đen trắng, hết dải, còn dòng mờ', (await den()) > 300 && !(await day(0)) && /Impulse/.test(await chuThich(p)), [await den(), await day(0), await chuThich(p)].join(' ; '));
    await p.locator('.lg .lr:has-text("Impulse") .lb').first().tap(); await cho(400); dung('bấm lần nữa thì hiện lại', (await den()) < 5 && await day(0));
    await p.locator('.lg .lr:has-text("EMA 13") .lb').first().tap(); await cho(300); dung('ẩn riêng EMA 13', (await dangBat(p)) === 'atr dots imp m pk rsi', await dangBat(p)); await p.locator('.lg .lr:has-text("EMA 13") .lb').first().tap(); await cho(300);
    await p.locator('.lg .lr:first-child .lb').first().tap(); await cho(300);
    dung('thu gọn chú thích: còn dòng giá và Impulse', await p.evaluate(() => [...document.querySelector('.lg').querySelectorAll('.lr')].filter(r => r.offsetHeight).map(r => r.firstChild.textContent).join(' | ')) === 'BTCUSDT.P · 1D · Binance | Impulse'); await p.locator('.lg .lr:first-child .lb').first().tap();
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

  /* 12. từ bản 1.6: mục thu gọn trong Thông số, Chỉ báo, Hướng dẫn; ẩn toàn bộ; nút Hiện tại; bút luôn mảnh nhất, màu cam */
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
      const TREN = 'pk m rsi atr tp dots e13 imp year', ngan = () => p.evaluate(() => { const e = document.querySelector('#pSet'); return [e.offsetHeight, e.scrollHeight <= e.clientHeight, e.querySelector('.gaph').textContent].join(' '); });
      await p.tap('#bSet'); await cho(250); await chup(p, '35-thong-so-moi'); const n0 = await ngan();
      dung('Thông số: mỗi chỉ báo đang bật một dòng, mọi dòng thu gọn, khỏi cuộn; thứ đang tắt nằm trong nhóm Đang tắt', (await hang('#mucBat')) === TREN && (await hang('#mucTat')) === 'vol-' && (await mos()) === '' && (await ghi('tat')) === 'Khối lượng' && / true Mở hết$/.test(n0) && parseInt(n0) < 580 && await vua(), [await hang('#mucBat'), await hang('#mucTat'), n0].join(' | '));
      dung('dòng thu gọn ghi các số đang đặt', (await ghi('m')) === '12 26 9' && (await ghi('rsi')) === '14, ngưỡng 70 và 30' && (await ghi('atr')) === 'EMA 26, ATR 13' && (await ghi('dots')) === '2 ATR 26, lệnh bán' && (await ghi('imp')) === 'tô màu nến', await ghi('dots'));
      dung('dòng nào cũng đủ cao để chạm', await p.evaluate(() => [...document.querySelectorAll('#mucBat .phang, #pSet summary')].filter(e => e.offsetHeight).every(e => e.offsetHeight >= 40)));
      await ten('rsi'); dung('bấm tên RSI: tắt ngay, dòng đứng yên chỗ cũ để bấm lại được, số của nó cất đi', (await dangBat(p)) === 'atr dots e13 imp m pk tp' && (await hang('#mucBat')) === TREN.replace('rsi', 'rsi-') && (await ghi('rsi')) === '' && (await mos()) === '' && (await chuThich(p)).indexOf('RSI') < 0, await hang('#mucBat'));
      await so('rsi'); dung('chỗ nào trên dòng đang tắt cũng bật lại được', (await dangBat(p)) === MAC && (await mos()) === ''); await ten('rsi'); await lai();
      dung('mở lại bảng: thứ đã tắt xuống nhóm Đang tắt', (await hang('#mucBat')) === TREN.replace('rsi ', '') && (await hang('#mucTat')) === 'rsi- vol-' && (await ghi('tat')) === 'RSI, Khối lượng', await ghi('tat'));
      await p.tap('#pSet [data-g=tat] > summary'); await cho(400); await chup(p, '36-thong-so-dang-tat'); await ten('rsi'); dung('bật lại trong nhóm: dòng đứng yên, ô RSI hiện lại', (await hang('#mucTat')) === 'rsi vol-' && (await dangBat(p)) === MAC && /RSI/.test(await chuThich(p))); await lai(); dung('mở lại bảng: về đúng thứ tự cũ', (await hang('#mucBat')) === TREN, await hang('#mucBat'));
      await p.locator('#pSet [data-g=tp] .gs').tap(); await cho(250); const e0 = await dangBat(p); await p.locator('#pSet [data-g=tp] .bat').tap(); await cho(250); dung('dòng chỉ có bật tắt: bấm đâu trên dòng, hay đúng ô tích, đều ăn một lần', e0 === 'atr dots e13 imp m pk rsi' && (await dangBat(p)) === MAC, e0);
      await p.locator('#pSet [data-g=dots] .bat').tap(); await cho(250); const d0 = await dangBat(p), m0 = await mos(); await p.locator('#pSet [data-g=dots] .bat').tap(); await cho(250); dung('bấm đúng ô tích của dòng có số: chỉ bật tắt, không mở ra', d0 === 'atr e13 imp m pk rsi tp' && m0 === '' && (await mos()) === '' && (await dangBat(p)) === MAC, d0 + ' | ' + m0);
      await so('rsi'); dung('bấm phần còn lại của dòng: mở ra chỉnh số, không tắt', (await mos()) === 'rsi' && await thay(p, '#p_r0') && (await p.inputValue('#p_r1')) === '70' && (await ghi('rsi')) === '' && (await dangBat(p)) === MAC, await mos());
      await ten('rsi'); dung('đang mở mà tắt: các ô số cất luôn', (await mos()) === '' && !(await thay(p, '#p_r0'))); await ten('rsi'); await lai(); dung('mở lại bảng: mọi dòng thu gọn', (await mos()) === '');
      await p.tap('#pSet .gaph'); await cho(200); dung('Mở hết: mọi dòng có số mở ra, trừ phần đồng bộ; bảng vẫn nằm trong màn hình', (await mos()) === 'm rsi atr dots imp tat' && await vua() && (await p.locator('#pSet .gaph').innerText()) === 'Thu gọn hết', await mos()); await p.tap('#pSet .gaph'); await cho(150); dung('Thu gọn hết', (await mos()) === '' && (await ngan()) === n0, await ngan());
      // số gõ sai rồi thu gọn: trả lại số đang dùng; gõ đúng rồi thu gọn ngay: vẫn áp dụng
      await so('rsi'); await p.fill('#p_r0', '0'); await cho(500); const loi = await p.locator('#pErr').innerText(); await so('rsi'); await so('rsi');
      dung('gõ sai rồi thu gọn: trả lại số cũ, hết báo lỗi', /RSI/.test(loi) && (await p.inputValue('#p_r0')) === '14' && (await p.locator('#pErr').innerText()) === '');
      await p.fill('#p_r0', '10'); await so('rsi'); dung('gõ xong thu gọn ngay: số vẫn áp dụng', (await ghi('rsi')).startsWith('10,') && (await soRSI(p)) === '10', await ghi('rsi'));
      await p.tap('#pReset'); await cho(300); dung('Khôi phục mặc định', (await soRSI(p)) === '14' && (await dangBat(p)) === MAC); await p.tap('#pClose');
      await p.locator('.lg .lr:has-text("RSI") .gr').tap(); await cho(300); const b0 = await mos(), b1 = await thay(p, '#p_r0'); await p.keyboard.press('Escape'); await cho(100); await p.locator('.lg .lr:has-text("MACD") .gr').tap(); await cho(300); dung('nút Thông số ở chú thích RSI, MACD: mở bảng ngay chỗ số của nó', b0 === 'rsi' && b1 && (await mos()) === 'm' && await thay(p, '#p_m0') && await vua(), b0 + ' ' + await mos()); await p.keyboard.press('Escape'); await cho(100);
      await p.tap('[data-sym=xau]'); await cho(900); await p.tap('#bSet'); await cho(200); dung('bảng của vàng: không có lệnh phân kỳ, khối lượng, nhóm Đang tắt', await vua() && (await hang('#mucBat')) === 'm rsi atr tp dots e13 imp year' && !(await thay(p, '#pSet [data-g=tat]')) && /^Thông số của Vàng/i.test(await p.locator('#setHd').innerText()), await hang('#mucBat')); await p.tap('#pClose'); await p.tap('[data-sym=btc]'); await cho(500);

      await p.tap('#bHelp'); await cho(200); const hd = () => p.evaluate(() => [document.querySelectorAll('#pHelp details').length, document.querySelectorAll('#pHelp details[open]').length, document.querySelector('#pHelp .gaph').textContent].join(' ')); await chup(p, '37-huong-dan-moi');
      dung('Hướng dẫn: lúc đầu chỉ có các đề mục', (await hd()) === '3 0 Mở hết', await hd()); const ve = p.locator('#pHelp details:has(h4:text-is("Các mục trong Thông số"))'); await ve.locator('summary').scrollIntoViewIfNeeded(); await ve.locator('summary').tap(); await cho(900); await chup(p, '38-huong-dan-muc-3');
      dung('bấm một đề mục ở cuối: chỉ mục đó mở, tự cuộn cho thấy', (await hd()).startsWith('3 1') && await ve.evaluate(d => { const r = d.querySelector('.gb').getBoundingClientRect(), s = d.querySelector('summary').getBoundingClientRect(), q = d.closest('.pop').getBoundingClientRect(), h = d.closest('.pop').querySelector('.hhead').getBoundingClientRect(); return r.top >= q.top && s.top >= h.bottom - 1 && Math.min(r.bottom, q.bottom) - r.top > Math.min(200, r.height - 2); }));
      dung('Hướng dẫn: mục nào cũng có số thứ tự, đếm từ 1', await p.evaluate(() => { const h = document.querySelector('#pHelp'), g = [...h.querySelectorAll('details.gm')]; return getComputedStyle(h).counterReset === 'muc 0' && g.length === 3 && g.every(d => d.parentNode === h && getComputedStyle(d).counterIncrement === 'muc 1' && getComputedStyle(d.querySelector('h4'), '::before').content === 'counter(muc) "."'); }));
      await p.tap('#pHelp .gaph'); await cho(150); const g0 = await hd(); await p.tap('#pHelp .gaph'); await cho(150); const g1 = await hd(); await p.tap('#pHelp .gaph'); await cho(100); dung('Hướng dẫn: Thu gọn hết, Mở hết', g0 === '3 0 Mở hết' && g1 === '3 3 Thu gọn hết' && (await hd()) === '3 0 Mở hết', g0 + ' | ' + g1); await p.tap('#hClose');
      dung('Hướng dẫn ghi đúng số phiên bản với bản trong máy', await p.evaluate(async () => { const sw = await (await fetch('sw.js')).text(); return document.querySelector('#pHelp .src').textContent.includes('Phiên bản ' + sw.match(/BAN = 'trading-([\d.]+)'/)[1] + '.'); }));
      // dòng mời cài đang hiện thì thanh công cụ nằm ở số lẻ
      await p.addStyleTag({ content: '.hdr{margin-top:42.4px}' }); await cho(200); const cho2 = []; for (const [n, b] of [['#bSet', '#pSet'], ['#bHelp', '#pHelp']]) { await p.tap(n); await cho(200); cho2.push(await p.evaluate(([n, b]) => { const r = document.querySelector(n).getBoundingClientRect(), q = document.querySelector(b).getBoundingClientRect(); return q.top >= r.bottom && q.bottom <= innerHeight; }, [n, b])); await p.keyboard.press('Escape'); await cho(100); }
      dung('đang hiện dòng mời cài: các bảng vẫn mở dưới thanh công cụ', cho2.every(Boolean), cho2.join(' '));
      sach('nhóm 12, các bảng', p); await c.close();
    };

    const man = async () => {
      const [, c, p] = await mo(), T = await cham(c, p), auto = () => p.getAttribute('#bAuto', 'aria-pressed');
      const goc = () => p.evaluate(() => { const r = document.querySelector('#bAn').getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round); });
      const n0 = await goc(); dung('nút Ẩn toàn bộ ở góc dưới bên phải, đủ to để chạm; không còn nút Xoay ngang', n0[0] + n0[2] <= 384 && n0[1] + n0[3] <= 832 && n0[2] >= 34 && n0[3] >= 24 && (await p.locator('.goc button').count()) === 1, JSON.stringify(n0));
      // ẩn toàn bộ, đứng
      await p.tap('#bAn'); await cho(400); await chup(p, '39-an-toan-bo');
      const chi = await p.evaluate(() => { const v = s => [...document.querySelectorAll(s)].some(e => e.offsetWidth && e.offsetHeight); return ['.hdr', '.rail', '.kh', '#bLog', '#bAuto', '#rbar', '.lg', '#selbar', '.inst'].filter(v).join(' '); }), kho = await p.evaluate(() => { const r = document.querySelector('#chart').getBoundingClientRect(); return [r.left, r.top, r.width, r.height].join(' '); });
      dung('Ẩn toàn bộ: cất hết thanh nút và chú thích, biểu đồ chiếm trọn màn hình', chi === '' && kho === '0 0 384 832' && await toan(p), chi + ' | ' + kho); dung('lần đầu có nhắc chỗ hiện lại', /góc dưới bên phải/.test(await p.locator('#hint').innerText()));
      const truc = await p.evaluate(() => { const c = document.querySelector('#chart table tr td:nth-child(2) canvas').getBoundingClientRect(), r = [...document.querySelectorAll('#chart tr')].pop().getBoundingClientRect(); return [c.right, r.top]; }), n1 = await goc();
      dung('nút mờ nằm trong góc trống giữa hai trục, không che nến', n1[0] >= truc[0] - 1 && n1[1] >= truc[1] - 1 && n1[0] + n1[2] <= 384 && n1[1] + n1[3] <= 832 && +(await p.locator('#bAn').evaluate(e => getComputedStyle(e).opacity)) < .6, JSON.stringify(n1) + ' trục ' + truc.map(Math.round));
      await T('touchStart', [150, 300]); await cho(750); const giu = await p.evaluate(() => [...document.querySelectorAll('.lg')].map(l => [...l.querySelectorAll('.lr')].filter(r => r.offsetHeight).length + ':' + [...l.querySelectorAll('button')].filter(b => b.offsetWidth).length).join(' ')); await chup(p, '40-an-toan-bo-giu-nen'); await T('touchEnd'); await p.touchscreen.tap(150, 350); await cho(250);
      dung('chạm giữ một nến: hiện số của nến đó, mỗi ô một dòng, không có nút; bỏ ra thì mất', giu === '1:0 1:0 1:0' && !(await thay(p, '.lg')), giu);
      await p.tap('#bAn'); await cho(400); dung('bấm lại đúng góc đó thì hiện đủ', !(await an12(p)) && !(await toan(p)) && await thay(p, '.hdr') && await thay(p, '.rail') && await thay(p, '.lg') && JSON.stringify(await goc()) === JSON.stringify(n0));
      await p.tap('#bAn'); await cho(300); await p.evaluate(() => document.exitFullscreen()); await cho(400); dung('nút Quay lại của điện thoại (thoát toàn màn hình): cũng hiện đủ', !(await an12(p)) && await thay(p, '.hdr'));

      // hình vẽ khi đang ẩn: chạm vào không chọn, không kéo; cất cả bút đang cầm và bảng đang mở
      await p.tap('[data-tool=hline]'); await p.touchscreen.tap(180, 330); await cho(200); await p.tap('[data-tool=arrow]'); await cho(100); await p.tap('#bAn'); await cho(400);
      const h0 = await p.evaluate(() => localStorage.getItem('btcusdt-binance-chart:v1:draw')); for (let q = 200; q <= 420; q += 12) await p.touchscreen.tap(100, q); await cho(200);
      dung('đang ẩn: bút đã cất, chạm vào hình vẽ không chọn, không vẽ thêm', !(await thay(p, '#selbar')) && (await p.evaluate(() => localStorage.getItem('btcusdt-binance-chart:v1:draw'))) === h0 && (await p.getAttribute('[data-tool=arrow]', 'aria-pressed')) === 'false'); await p.tap('#bAn'); await cho(400); dung('từ lần thứ ba không nhắc nữa', !(await thay(p, '#hint')));

      await p.tap('#bLog'); await p.tap('#bLog'); await p.evaluate(() => { const b = document.querySelector('#bAn'); b.click(); b.click(); }); await cho(700); dung('ẩn rồi hiện lại thật nhanh: không kẹt ở toàn màn hình', !(await an12(p)) && !(await toan(p)) && await thay(p, '.hdr'));

      // điện thoại nằm ngang (máy tự xoay)
      await p.setViewportSize({ width: 832, height: 384 }); await cho(700); await chup(p, '41-nam-ngang'); dung('nằm ngang: biểu đồ ở dạng mặc định vừa bề rộng', (await auto()) === 'true' && !(await thay(p, '.rst')));
      const caoN = await p.locator('.lg').first().evaluate(e => [Math.max(...[...e.querySelectorAll('.lr')].map(r => r.getBoundingClientRect().bottom)) - e.getBoundingClientRect().top, e.offsetHeight]); dung('nằm ngang: chú thích ô giá gọn trong 3 dòng, kể cả bảng ATR thì cao chưa tới 60', caoN[0] <= 50 && caoN[1] < 60, caoN.join(' '));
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
      await p.tap('[data-range="1y"]'); await cho(400); const a2 = await anh(p); await keo(80, 330, 260, 331); await p.tap('#bAuto'); await cho(450); dung('nút auto thì giữ khoảng vừa bấm (1 năm)', (await anh(p)) === a2 && a2 !== a0);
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
      await p.tap('[data-tool=arrow]'); await keo(100, 600, 200, 590); dung('mũi tên kế tiếp lại mảnh nhất, màu cam', (await hinh()).pop() === 'arrow amber 1', (await hinh()).pop());
      await p.tap('[data-tool=arrow]'); await p.tap('#nets [data-w="3.5"]'); await keo(100, 520, 200, 510); dung('chọn nét to trước khi vẽ: hình đó nét to', (await hinh()).pop() === 'arrow amber 3.5'); await p.tap('[data-tool=line]'); dung('cầm bút khác: lại mảnh nhất', (await chon()) === '1'); await keo(100, 700, 200, 710); await p.tap('[data-tool=hline]'); await p.touchscreen.tap(200, 300); await cho(200);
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
      await p.click('#bSet'); await cho(250); await chup(p, '48-laptop-thong-so'); dung('laptop: bảng Thông số một cột, vừa màn hình, khỏi cuộn', await p.evaluate(() => { const e = document.querySelector('#pSet'), r = e.getBoundingClientRect(); return r.bottom <= innerHeight && r.width === 400 && e.scrollHeight <= e.clientHeight; })); await p.click('#pClose');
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
      const o = await ve.boundingBox(), x = o.x + 14, y = o.y + 14, so = () => p.evaluate(() => (JSON.parse(localStorage.getItem('btcusdt-binance-chart:v1:draw') || '{"items":[]}').items || []).length), an = async () => !(await ve.isVisible());
      await p.tap('[data-tool=arrow]'); await cho(100); const a1 = await an(), giua = await xem(); await keo(x, y, 120, 380); const n1 = await so(), a2 = await an(); await chup(p, '58-ve-ngay-cho-nut'); dung('cầm bút: » tạm ẩn, vẽ bắt đầu ngay chỗ đó được; vẽ xong nút hiện lại, biểu đồ đứng yên', a1 && n1 === 1 && !a2 && (await xem()).tu === giua.tu);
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
            if (h === o.length - 1) nhan = nhat; else if (nhat > .35) so++;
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
      dung('vạch đứt dọc đúng nến đó, qua cả ba ô, có nhãn ngày; chú thích là số của ngày đó; có nút » để về', (await vach(a)) === '3 nhãn' && await dong(A) && !(await auto()) && (await ve.count()) === 1 && (await p.locator('.rst:not(.now)').count()) === 0, await vach(a));
      C.buoc += 7; await cho(3800); dung('giá vẫn chạy: khung đứng yên, vạch và số của ngày đó giữ nguyên', gan((await xem()).tu, v.tu, 1e-6) && await dong(A) && (await vach(a)) === '3 nhãn');
      await keo(200, 330, 120, 331); await cho(1200); dung('kéo qua một chút: vạch đi theo nến', !gan((await xem()).giua, a, 3) && (await vach(a)) === '3 nhãn' && await dong(A));
      for (let i = 0; i < 4; i++) await keo(285, 330, 50, 331); await cho(1300); const xa = await xem(); dung('kéo đi xa: chú thích về nến mới nhất', xa.tu > a && await dong(hom), xa.tu.toFixed(0)); for (let i = 0; i < 9 && (v = await xem()).tu > a - 8; i++) { await keo(70, 330, 200, 331); await cho(700); } await cho(500); v = await xem(); dung('kéo về lại: còn thấy vạch và số của ngày đó', v.tu < a && v.den > a && (await vach(a)) === '3 nhãn' && await dong(A), [v.tu, v.den].map(Math.round).join(' '));
      await lich(); const st = await p.evaluate(() => nThang.value + '/' + nNam.value + ' ' + [...document.querySelectorAll('#nO [aria-pressed=true]')].map(b => b.textContent).join()); await p.keyboard.press('Escape'); dung('mở lại lịch: đúng tháng đó, ngày đang đánh dấu được tô', st === '8/2025 14', st);
      await p.touchscreen.tap(200, 300); await cho(300); dung('chạm vào biểu đồ: vạch mất, chú thích về nến mới nhất, khung đứng yên', (await vach()) === '0' && await dong(hom) && gan((await xem()).den, v.den, 1e-6), [await vach(), (await xem()).den.toFixed(3), v.den.toFixed(3), (await xem()).tu.toFixed(2), v.tu.toFixed(2)].join(' '));   // so mép phải: chú thích đổi số hàng thì trục giá co giãn lại, chữ trên trục rộng hẹp khác nhau vài điểm nên mép trái xê dịch chừng một nến
      await lich(); const st2 = await p.evaluate(() => nThang.value + '/' + nNam.value); await p.keyboard.press('Escape'); const gi = new Date((T0 + Math.round((v.tu + v.den) / 2) * DAY) * 1000); dung('không có vạch: lịch mở ở tháng đang xem', st2 === (gi.getUTCMonth() + 1) + '/' + gi.getUTCFullYear(), st2);
      await ve.tap(); await cho(500); v = await xem(); dung('bấm »: về nến mới nhất', await auto() && gan(v.den, v0.den, .05));
      // ngày gần đây, hôm nay, ngày đầu tiên
      const g = hom - 8 * DAY, gd = new Date(g * 1000); await chon(gd.getUTCFullYear(), gd.getUTCMonth() + 1, gd.getUTCDate()); v = await xem(); dung('chọn ngày cách đây 8 hôm: vẫn ở khung mặc định, không lòi khoảng trống, có vạch', await auto() && gan(v.den, v0.den, .05) && gan(v.tu, v0.tu, .05) && (await vach(chi(g))) === '3 nhãn' && await dong(g), await vach(chi(g)));
      await bam('#bAuto'); await cho(400); dung('bấm auto: vạch mất', (await vach()) === '0' && await dong(hom));
      await chon(2024, 1, 1); v = await xem(); await chup(p, '62-ngay-dau-tien'); dung('chọn 1/1/2024: tới nến đầu tiên, không để trống quá mép trái', gan(v.tu, -2, .05) && gan(v.rong, v0.rong, v0.rong * .035) && (await vach(0)) === '3 nhãn' && await dong(T0), v.tu);
      await lich(); await bam('#nNay'); await cho(600); v = await xem(); dung('bấm Hôm nay: về nến mới nhất, không vạch', await auto() && gan(v.den, v0.den, .05) && (await vach()) === '0' && await dong(hom));
      // đang xem rộng quá: nến mảnh như sợi chỉ thì lấy lại độ dày lúc mở app; đang phóng to thì giữ
      for (const r of ['2y', 'all']) { await bam(`[data-range="${r}"]`); await cho(400); await chon(2024, 3, 14); v = await xem(); dung(`đang xem ${r === 'all' ? 'Tất cả' : '2 năm'}: chọn ngày thì nến dày lại như lúc mở app, đúng ngày ở giữa`, gan(v.giua, chi(ng(2024, 3, 14)), .6) && gan(v.rong, v0.rong, v0.rong * .035) && (await p.locator('.rst:not(.now)').count()) === 0, v.rong.toFixed(2)); }
      await p.tap('[data-range="3m"]'); await cho(400); const b3 = await xem(); await chon(2024, 3, 14); v = await xem(); dung('đang xem 3 tháng: giữ độ rộng 3 tháng', gan(v.rong, b3.rong, b3.rong * .035) && gan(v.giua, chi(ng(2024, 3, 14)), .6)); await ve.tap(); await cho(500);
      // vẽ ở chỗ vừa tìm tới
      await chon(2025, 4, 9); await bam('[data-tool=arrow]'); await cho(120); const co = await vach(chi(ng(2025, 4, 9))), x = await p.evaluate(i => document.querySelector('#chart').getBoundingClientRect().left + __bd.timeScale().logicalToCoordinate(i), chi(ng(2025, 4, 9))); await keo(x, 380, x + 60, 360); const h = await p.evaluate(() => JSON.parse(localStorage.getItem('btcusdt-binance-chart:v1:draw')).items[0]); dung('cầm bút: vạch còn đó để canh; đặt tay vẽ thì vạch mất, mũi tên bắt đầu đúng ngày', co === '3 nhãn' && (await vach()) === '0' && h.a.t === ng(2025, 4, 9), co); await bam('#bUndo');
      await chon(2025, 4, 9); await p.reload(); await xong(p); await cho(600); dung('mở lại app: ở nến mới nhất, không vạch', await auto() && (await vach()) === '0');
      sach('nhóm 14, chạy tới ngày', p); await c.close();
    };

    // các khung khác, hai mã, phát lại, ẩn toàn bộ, xoay ngang
    const khung = async () => {
      const { C, c, p, bam, lich, chon, xem, doi, vach, dong, auto, ve, keo } = await mo(), hom = ngay(C.now), nay = homVN(C);
      const nhan = i => p.evaluate(i => { const s = __bd.panes()[0].getSeries().find(s => s.seriesType() === 'Candlestick'); return s.data()[i].time; }, i), so1 = () => p.evaluate(() => __bd.panes()[0].getSeries().find(s => s.seriesType() === 'Candlestick').data().length);
      await doi('1w'); const w0 = await xem(); await chon(2025, 3, 14); let v = await xem(), i = (tuan(ng(2025, 3, 14)) - tuan(T0)) / 7 / DAY; dung('khung tuần: tới nến tuần chứa ngày đó', gan(v.giua, i, .6) && gan(v.rong, w0.rong, w0.rong * .035) && (await nhan(i)) === ng(2025, 3, 10) && (await vach(i)) === '3 nhãn', await vach(i)); await chup(p, '63-khung-tuan');
      await doi('1M'); v = await xem(); i = 12 + 2; dung('đổi qua khung tháng: vẫn đứng ở ngày đó', (await nhan(i)) === ng(2025, 3, 1) && v.tu < i && v.den > i && (await vach(i)) === '3 nhãn', [await vach(i), v.tu, v.den].join(' '));
      await lich(); const nam = await p.evaluate(() => [...nNam.options].map(o => o.value)[0]); await p.keyboard.press('Escape'); await chon(2024, 11, 10); i = 10; dung('khung tháng: cũng chỉ chọn được từ 2024, tới đúng nến tháng', nam === '2024' && (await nhan(0)) === T0 && (await nhan(i)) === ng(2024, 11, 1) && (await vach(i)) === '3 nhãn', nam);
      await doi('1d'); v = await xem(); dung('từ khung tháng qua khung ngày: đứng ở đúng ngày đã chọn', gan(v.giua, chi(ng(2024, 11, 10)), .6) && (await vach(chi(ng(2024, 11, 10)))) === '3 nhãn'); await bam('#bAuto'); await cho(400);
      const d0 = await xem(); await chon(2025, 8, 14); await doi('1w'); i = (tuan(ng(2025, 8, 14)) - tuan(T0)) / 7 / DAY; v = await xem(); const t1 = gan(v.giua, i, .6) && (await vach(i)) === '3 nhãn'; await doi('1d'); v = await xem(); dung('ngày qua tuần rồi về lại ngày: lúc nào cũng đứng ở ngày đó', t1 && gan(v.giua, chi(ng(2025, 8, 14)), .6) && gan(v.rong, d0.rong, d0.rong * .035) && (await vach(chi(ng(2025, 8, 14)))) === '3 nhãn');
      await chon(2026, 3, 5);
      // hai mã riêng nhau
      await p.tap('[data-sym=xau]'); await cho(1200); const x1 = await vach(), x2 = await auto(); await chon(2024, 10, 30); const x3 = await dong(ng(2024, 10, 30), 'XAUUSD') && (await vach(chiV(ng(2024, 10, 30)))) === '3 nhãn'; await p.tap('[data-sym=btc]'); await cho(900); v = await xem(); dung('vàng có ngày riêng, về lại BTC thì vẫn ở ngày của BTC', x1 === '0' && x2 && x3 && gan(v.giua, chi(ng(2026, 3, 5)), 1) && (await vach(chi(ng(2026, 3, 5)))) === '3 nhãn', [x1, x2, x3].join(' '));
      // ẩn toàn bộ, xoay ngang, xoay dọc lại
      await bam('#bAn'); await cho(3600); const n1 = await vach(chi(ng(2026, 3, 5))); await p.setViewportSize({ width: 832, height: 384 }); await cho(900); const n2 = await vach(chi(ng(2026, 3, 5))); await chup(p, '65-an-nam-ngang'); await p.setViewportSize({ width: 384, height: 832 }); await cho(900); v = await xem(); dung('ẩn toàn bộ, xoay ngang rồi xoay dọc: vẫn thấy ngày đó', n1 === '3 nhãn' && n2 === '3 nhãn' && v.tu < chi(ng(2026, 3, 5)) && v.den > chi(ng(2026, 3, 5)), [n1, n2, v.tu.toFixed(0), v.den.toFixed(0)].join(' ')); await p.touchscreen.tap(200, 300); await cho(250); dung('ẩn toàn bộ: chạm vào biểu đồ thì vạch cũng mất', (await vach()) === '0'); await bam('#bAn'); await cho(500);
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
      dung('laptop: nút có chữ Chọn ngày', (await p.locator('#bNgay').innerText()).trim() === 'Chọn ngày'); await p.keyboard.press('Alt+KeyG'); await cho(150); const m1 = await p.locator('#pNgay').isVisible(); await p.keyboard.press('Alt+KeyG'); await cho(150); dung('laptop: Alt+G mở, đóng lịch', m1 && !(await p.locator('#pNgay').isVisible()));
      await chon(2024, 8, 5); await p.mouse.move(700, 15); await cho(200); let v = await xem(); await chup(p, '66-laptop-toi'); dung('laptop, nền tối: ngày đó ở giữa, có vạch, chú thích đúng ngày', gan(v.giua, a, .6) && gan(v.rong, v0.rong, v0.rong * .035) && (await vach(a)) === '3 nhãn' && await dong(ng(2024, 8, 5)), await vach(a));
      await lich(); await chup(p, '67-laptop-lich'); const ro = await p.evaluate(() => { const L = c => { const [r, g, b] = c.match(/[\d.]+/g).map(x => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; }, tp = (a, b) => (Math.max(a, b) + .05) / (Math.min(a, b) + .05), nen = L(getComputedStyle(pNgay).backgroundColor), s = document.querySelector('#nO [aria-pressed=true]'), o = [...document.querySelectorAll('#nO button')].find(b => !b.disabled && b !== s && b.style.visibility !== 'hidden'); return [tp(L(getComputedStyle(o).color), nen), tp(L(getComputedStyle(s).color), L(getComputedStyle(s).backgroundColor)), tp(L(getComputedStyle(nNay).color), nen)].map(x => +x.toFixed(1)); }); dung('laptop, nền tối: chữ trong lịch đủ rõ', ro.every(x => x >= 4.5) && await kin(p), ro.join(' ')); await p.keyboard.press('Escape');
      const x = await p.evaluate(i => document.querySelector('#chart').getBoundingClientRect().left + __bd.timeScale().logicalToCoordinate(i), a - 20); await p.mouse.move(x, 300); await cho(200); const r1 = await dong(ng(2024, 7, 16)); await p.mouse.move(700, 15); await cho(200); dung('laptop: rê chuột thì chú thích theo chuột, đưa chuột ra thì về số của ngày đã chọn', r1 && await dong(ng(2024, 8, 5)));
      await p.mouse.move(700, 300); await p.mouse.down(); await p.mouse.move(600, 300, { steps: 6 }); await p.mouse.up(); await p.mouse.move(700, 15); await cho(300); const k1 = await vach(a); await p.mouse.click(500, 300); await p.mouse.move(700, 15); await cho(250); dung('laptop: kéo thì vạch còn, bấm một cái thì mất', k1 === '3 nhãn' && (await vach()) === '0' && await dong(hom), k1);
      await chon(2024, 8, 5); await p.keyboard.press('Escape'); await cho(200); await p.mouse.move(700, 15); await cho(150); dung('laptop: phím Esc cũng bỏ vạch', (await vach()) === '0');
      await p.click('[data-range="all"]'); await cho(400); await chon(2024, 9, 11); v = await xem(); const al = v.rong; await doi('1w'); await p.click('[data-range="all"]'); await cho(400); const w = await xem(); await chon(2024, 8, 5); const w2 = await xem(); dung('laptop: khung ngày xem Tất cả thì nến dày lại; khung tuần xem Tất cả vốn đã rõ thì đứng yên, chỉ có vạch', gan(al, v0.rong, v0.rong * .035) && gan(w.tu, w2.tu, .05) && gan(w.den, w2.den, .05) && await auto() && (await vach((tuan(ng(2024, 8, 5)) - tuan(T0)) / 7 / DAY)) === '3 nhãn', [al, w.tu, w2.tu].map(x => x.toFixed(1)).join(' '));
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
      // bảng Thông số, bộ nhanh, vàng riêng, mở lại, khôi phục
      await bam('#bSet'); await cho(250); const tich = await p.isChecked('#pSet [data-c=ml]'); const gs = await p.locator('#pSet [data-g=m] .gs').innerText(); dung('bảng Thông số: có ô tích, dòng tóm tắt ghi đủ', tich && gs === '12 26 9, có đường MACD', gs); await p.tap('#pClose');
      await p.tap('[data-sym=xau]'); await cho(1100); const vg = (await o(1)).co; await p.tap('[data-sym=btc]'); await cho(700); await p.reload(); await xong(p); await cho(500); dung('chỉ bật bên BTC, vàng không đổi; mở lại app vẫn nhớ', !vg && (await o(1)).co && (await dangBat(p)) === 'atr dots e13 imp m ml pk rsi tp', await dangBat(p));
      const hai = []; await p.setViewportSize({ width: 360, height: 780 }); await cho(400);
      for (const tf of ['1M', '1w', '1d']) { await doi(tf); if (!(await o(1)).co) dung('khung ' + tf + ': vẫn có đường', false); const h = await p.evaluate(() => document.querySelectorAll('.lg')[1].offsetHeight); if (h >= 20) hai.push(tf + ': ' + await ct(1) + ' cao ' + h); }
      dung('máy hẹp 360px: khung nào chú thích MACD cũng vừa một dòng', !hai.length, hai.join('; ') || undefined); await p.setViewportSize({ width: 384, height: 832 }); await cho(400); await doi('1d');
      await p.tap('#bReplay'); await cho(200); await p.evaluate(() => { document.querySelector('#rDate').value = '2025-06-10'; }); await p.tap('#rGo'); await cho(400); const n = () => p.evaluate(() => __bd.panes()[1].getSeries().map(s => s.data().length).join(' ')), n1 = await n(); await p.tap('#rFwd'); await cho(200); const n2 = await n(); await p.tap('#rBack'); await p.tap('#rBack'); await cho(200); const n3 = await n(); await p.tap('#rExit'); await cho(300); const N = chi(ng(2025, 6, 10)) + 1; dung('phát lại: đường cũng ẩn phần sau, tiến lùi theo nến', n1 === `${N} ${N}` && n2 === `${N + 1} ${N + 1}` && n3 === `${N - 1} ${N - 1}`, [n1, n2, n3].join(' | '));
      await bam('#bSet'); await cho(200); await p.tap('#pReset'); await cho(300); await p.tap('#pClose'); dung('Khôi phục mặc định: đường MACD tắt', !(await o(1)).co && (await dangBat(p)) === MAC); await chiBao(p, 'ml'); await chiBao(p, 'm'); await cho(200); const an = await p.evaluate(() => __bd.panes().length); await chiBao(p, 'm'); await cho(200); dung('ẩn MACD rồi hiện lại: đường MACD vẫn bật như trước', an === 2 && (await dangBat(p)) === 'atr dots e13 imp m ml pk rsi tp' && (await o(1)).co, an + ' ' + await dangBat(p));
      sach('nhóm 14, đường MACD', p); await c.close();
    };
    await phan(14, { bang, chay, khung, dem, laptop, duong });
  };

  /* 15. từ bản 2.0: lệnh phân kỳ MACD tự đánh dấu ở BTC khung ngày (luật thầy chốt 29/12/2026), so với các lệnh đã đo bằng bộ tính riêng (sổ tay 11) */
  const nhom15 = async () => {
    const LAP = { viewport: { width: 1440, height: 860 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false, userAgent: undefined }, T0 = Date.UTC(2024, 0, 1) / 1000;
    const chi = s => (giay(s) - T0) / DAY, gan = (a, b, d) => Math.abs(a - b) <= d, rows = goc.BTCUSDT.rows, hang = s => rows.find(r => r[0] === giay(s));
    // ngày vào, 1 mua hay -1 bán, giá vào, SL, ngày xong lệnh, ba mốc TP [giá, ngày chạm], lời cả lệnh; tính bằng chương trình Python viết riêng (kiem-ba-moc-app.py)
    const DO = [
      ['2024-01-12', -1, 42789, 46841, '2024-01-28', [[41323, '2024-01-18'], [38846, '2024-01-23'], [36369]], '5,3'],
      ['2024-09-09', 1, 57010, 51655, '2024-09-27', [[61015, '2024-09-17'], [63626, '2024-09-19'], [66236, '2024-09-27']], '12,1'],
      ['2024-12-18', -1, 100181, 107887, '2025-01-15', [[93838, '2024-12-20'], [89624, '2025-01-13'], [85410]], '6,5'],
      ['2025-04-09', 1, 82588, 74449, '2025-05-01', [[87618, '2025-04-21'], [91856, '2025-04-22'], [96094, '2025-05-01']], '11,7'],
      ['2025-08-14', -1, 118242, 124315, '2025-08-30', [[113756, '2025-08-19'], [110526, '2025-08-24'], [107296, '2025-08-30']], '6,8'],
      ['2026-05-17', -1, 77430, 82023, '2026-06-01', [[76286, '2026-05-18'], [74132, '2026-05-28'], [71979, '2026-06-01']], '4,5'],
      ['2026-07-04', 1, 63115, 58600, '2026-08-19', [[65236, '2026-07-15'], [67451, '2026-08-19'], [69666, '2026-08-19']], '7,2'],
      ['2026-09-28', -1, 83461, 87963, '2026-11-08', [[78330, '2026-10-29'], [76043, '2026-11-04'], [73755, '2026-11-08']], '9,2']];
    const nm = (d, nam) => { const [a, b, g] = d.split('-').map(Number); return `${g}/${b}` + (nam ? '/' + a : ''); }, sg = so => new Intl.NumberFormat('vi-VN').format(so);
    // bảng ATR lúc đang giữ lệnh e, tính tới ngày d; lúc không giữ lệnh
    const bangLenh = (e, d) => `ATR TP ${e[1] > 0 ? 'B' : 'S'} ${nm(e[0])} | ` + e[5].map((m, i) => `${e[1] > 0 ? '+' : '−'}${i + 1} ${sg(m[0])} ` + (m[1] && m[1] <= d ? '✓ mờ' : [20, 50, 30][i] + '%')).join(' | ');
    const slDo = (R, ch) => { let a = 0; R.forEach((r, i) => { const tr = i ? Math.max(r[2], R[i - 1][4]) - Math.min(r[3], R[i - 1][4]) : r[2] - r[3]; a = i < 26 ? (a * i + tr) / (i + 1) : a + (tr - a) / 26; }); return sg(Math.round(R.at(-1)[4] - ch * 2 * a)); };   // SL của lệnh vào ở nến cuối: 2 ATR 26
    const KENH = kenhDo(rows), bangKenh = d => { const [e, a] = KENH[rows.findIndex(r => r[0] === giay(d))]; return 'ATR TP B TP S | ' + [1, 2, 3].map(k => `±${k} ${sg(Math.round(e + k * a))} ${sg(Math.round(e - k * a))}`).join(' | '); };
    const ke = ([d, ch, E, S, x, tp, loi]) => `${ch > 0 ? 'Mua' : 'Bán'} ${nm(d, 1)} ở ${sg(E)}, SL ${sg(S)}. ${tp.filter(m => m[1]).map((m, i) => `TP${i + 1} ${nm(m[1])} ở ${sg(m[0])}`).join(', ')}.${tp[2][1] ? '' : ` Phần còn lại về giá vào ${nm(x)}.`} Cả lệnh lời ${loi}%.`;   // câu app kể khi bấm vào nhãn
    const mo = async (o = {}, { kho = {}, now = 0, thay = {}, tu = '' } = {}) => {   // tu: cho app hiện từ ngày khác 1/1/2024
      const C = choGia(); C.thay = Object.fromEntries(Object.entries(thay).map(([d, r]) => [giay(d), [giay(d), ...r]])); if (now) C.now = now;
      const [c, p] = await moi(C, { viewport: { width: 384, height: 832 }, serviceWorkers: 'block', ...o }), chuot = o.hasTouch === false, bam = s => chuot ? p.click(s) : p.tap(s);
      await c.addInitScript(k => {
        localStorage.setItem('trading-app:an-dong-cai', '1'); for (const x in k) if (localStorage.getItem(x) === null) localStorage.setItem(x, k[x]);
        let L; Object.defineProperty(window, 'LightweightCharts', { configurable: true, get: () => L, set: v => { L = { ...v, createChart: (...a) => (window.__bd = v.createChart(...a)) }; } });
        const P = CanvasRenderingContext2D.prototype, f = P.fillText, s = P.stroke; window.__chu = new Set(); window.__dut = new Set();   // mọi chữ đã viết lên biểu đồ, màu của các nét đứt 5-3 (đường phân kỳ)
        P.fillText = function (t, ...a) { __chu.add(String(t)); return f.call(this, t, ...a); }; P.stroke = function (...a) { if (this.getLineDash().join() === '5,3') __dut.add(this.strokeStyle); return s.apply(this, a); };
      }, kho);
      if (tu) await c.route('**/app.js', r => { const s = fs.readFileSync(path.join(DOCS, 'app.js'), 'utf8'), m = s.replace('const START = 1704067200;', `const START = ${giay(tu)};`); if (m === s) throw new Error('không thấy mốc START'); return r.fulfill({ contentType: 'text/javascript', body: m }); });
      if (now) {                                                                                                            // như mở app vào đúng lúc đó: tệp gốc chỉ có các nến đã đóng
        const dong = ngay(now) - DAY; await p.clock.install({ time: now * 1000 });
        await c.route('**/data/btcusdt-1d.json', r => r.fulfill({ json: { ...goc.BTCUSDT, last_closed: dong, rows: rows.filter(x => x[0] <= dong).map(x => C.thay[x[0]] || x) } }));
      }
      await p.goto(URL0); await xong(p); await cho(700);
      const doi = async tf => { await bam(`[data-tf="${tf}"]`); await cho1(p, t => document.querySelector(`[data-tf="${t}"]`).getAttribute('aria-pressed') === 'true' && document.querySelector('#load').hidden, tf, 12000); await cho(600); };
      const dong = () => p.evaluate(() => { const r = [...document.querySelectorAll('.lg .lr')].find(x => x.firstChild.textContent === 'Lệnh'); return r && r.offsetHeight ? [...r.children].slice(2).map(x => x.innerText.replace(/\s+/g, ' ').trim()).filter(Boolean).join(' | ') || 'mờ' : ''; });   // chữ đang thấy ở dòng Lệnh
      // các nhãn B, S đang vẽ, dò trên ảnh chụp ô giá: mảng màu đặc dài từ 17 điểm trở lên (nhãn rộng chừng 20); nhat: nhãn nhạt của nến chưa đóng. Trả về giữa nhãn, tính từ góc ô giá
      const nhan = async nhat => { const anh = (await p.locator('#chart').screenshot()).toString('base64'); return p.evaluate(async ([anh, nhat]) => {
        const im = await createImageBitmap(await (await fetch('data:image/png;base64,' + anh)).blob()), cv = new OffscreenCanvas(im.width, im.height), g = cv.getContext('2d'); g.drawImage(im, 0, 0);
        const k = im.width / document.querySelector('#chart').getBoundingClientRect().width, W = Math.round(__bd.timeScale().width() * k), H = Math.round(__bd.paneSize(0).height * k), d = g.getImageData(0, 0, W, H).data, toi = matchMedia('(prefers-color-scheme: dark)').matches, nen = toi ? [19, 23, 34] : [255, 255, 255], out = [];
        for (const [ten, goc] of [['B', toi ? [34, 171, 148] : [8, 153, 129]], ['S', toi ? [247, 82, 95] : [242, 54, 69]]]) {
          const m = goc.map((v, i) => nhat ? v * .6 + nen[i] * .4 : v), o = [];
          for (let y = 0; y < H; y++) for (let x = 0, dai = 0; x <= W; x++) {
            const q = (y * W + x) * 4; if (x < W && m.every((v, i) => Math.abs(d[q + i] - v) < (nhat ? 16 : 9))) { dai++; continue; }
            if (dai >= 17 * k) { const X = x - dai / 2, c = o.find(c => Math.abs(c.x - X) < 16 * k && y - c.y1 < 20 * k); if (c) { c.y1 = y; c.x = (c.x * c.n + X) / (c.n + 1); c.n++; } else o.push({ x: X, y0: y, y1: y, n: 1 }); }
            dai = 0;
          }
          for (const c of o) if (c.y1 - c.y0 > 8 * k) out.push({ ten, x: c.x / k, y: (c.y0 + c.y1) / 2 / k });
        }
        return out.sort((a, b) => a.x - b.x);
      }, [anh, nhat]); };
      // so các nhãn thấy trên ảnh với danh sách lệnh: đúng nến, đúng phía, không thừa, không thiếu; ds: các lệnh phải thấy
      const soNhan = async (ds, nhat) => {
        const N = await nhan(nhat), W = await p.evaluate(() => __bd.timeScale().width()), kieu = await p.evaluate(() => __bd.panes()[0].getSeries().some(s => s.seriesType() === 'Candlestick'));
        const mong = await p.evaluate(ds => { const s = __bd.panes()[0].getSeries().find(s => s.seriesType() === 'Candlestick') || __bd.panes()[0].getSeries().at(-1); return ds.map(([i, g]) => [__bd.timeScale().logicalToCoordinate(i), s.priceToCoordinate(g)]); }, ds.map(e => { const r = C.thay[giay(e[0])] || hang(e[0]); return [chi(e[0]), kieu ? e[1] > 0 ? r[3] : r[2] : r[4]]; }));
        const M = ds.map((e, i) => ({ ten: e[1] > 0 ? 'B' : 'S', x: mong[i][0], y: mong[i][1] + e[1] * 18.5 })), trong = M.filter(m => m.x >= 0 && m.x <= W), sai = trong.filter(m => !N.some(n => n.ten === m.ten && gan(n.x, m.x, m.x < 25 || m.x > W - 25 ? 26 : 2.5) && gan(n.y, m.y, 3))), thua = N.filter(n => !M.some(m => m.ten === n.ten && gan(n.x, m.x, 45)));
        return { ok: !sai.length && !thua.length && N.length >= trong.length, thay: N.length, phai: trong.length, sai: [...sai.map(m => 'thiếu ' + m.ten + ' ' + m.x.toFixed(0) + ',' + m.y.toFixed(0)), ...thua.map(m => 'thừa ' + m.ten + ' ' + m.x.toFixed(0) + ',' + m.y.toFixed(0))].join(' ') }; };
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

    // laptop, sáng rồi tối: tám lệnh đúng chỗ, chấm TP, dòng Lệnh, bấm nhãn, khung khác, vàng
    const laptop = async () => {
      const { c, p, bam, doi, dong, soNhan, nhan, veGi, vetCam } = await mo(LAP); let q = await soNhan(DO); dung('laptop lúc mở app: nhãn đúng nến, đúng phía', q.ok && q.phai >= 1, JSON.stringify(q));
      dung('laptop: dòng Lệnh ghi chưa có chỗ, và lệnh gần nhất', (await dong()) === 'chưa có chỗ đủ luật · gần nhất: S 28/9/2026, lời 9,2%', await dong());
      await bam('[data-range="all"]'); await cho(500); q = await soNhan(DO); await chup(p, '70-laptop-tat-ca'); dung('Tất cả: đủ tám nhãn từ 2024, khớp các lệnh đã đo, không thừa cái nào', q.ok && q.thay === 8, JSON.stringify(q));
      const vg = await veGi(); await bam('[data-range="6m"]'); await cho(500); const vt = [await vetCam(0, ['2026-08-27', hang('2026-08-27')[4]], ['2026-09-21', hang('2026-09-21')[4]]), await vetCam(1, ['2026-08-24', 1671], ['2026-09-22', 602])]; await chup(p, '70-laptop-duong-cam'); await bam('[data-range="all"]'); await cho(400);
      dung('trên hình không còn số 1, 2, 3, không còn chữ hòa vốn; đường phân kỳ của lệnh mua lẫn bán chỉ một màu cam', vg === ';#f57c00', vg); dung('đường màu cam nối đúng hai đỉnh ở ô giá và ô MACD', vt.every(v => v > .4 && v < .95), vt.map(v => v.toFixed(2)).join(' '));
      await bam('#bLog'); await cho(400); q = await soNhan(DO); dung('thang log: vẫn đủ tám nhãn', q.ok && q.thay === 8, JSON.stringify(q)); await bam('#bLog'); await bam('[data-type=line]'); await cho(400); q = await soNhan(DO); dung('biểu đồ đường: nhãn bám giá đóng cửa', q.ok && q.thay === 8, JSON.stringify(q)); await bam('[data-type=candle]'); await cho(400);
      const R = await p.evaluate(() => { const r = document.querySelector('#chart').getBoundingClientRect(); return [r.left, r.top]; }), ds = await nhan(), loi = [];
      for (const [i, n] of ds.entries()) { await p.mouse.move(R[0] + n.x, R[1] + n.y); await cho(600); /* bấm sát nhau thì thư viện coi là bấm đúp */ const tay = await p.evaluate(() => getComputedStyle(document.querySelector('#chart table')).cursor); await p.mouse.click(R[0] + n.x, R[1] + n.y); await cho(80); const t = await p.locator('#hint').innerText(); if (tay !== 'pointer' || t !== ke(DO[i])) loi.push(tay + ' ' + t); }
      dung('bấm vào từng nhãn: kể đúng ngày vào, giá vào, SL, ngày chạm từng TP, lời bao nhiêu như bộ đo', !loi.length && ds.length === 8, loi.join(' ; ') || undefined); await p.mouse.click(R[0] + 1290, R[1] + 60); await cho(100);
      const khac = []; for (const tf of ['1w', '1M']) { await doi(tf); if ((await nhan()).length || (await dong())) khac.push(tf); } await doi('1d'); await bam('[data-sym=xau]'); await cho(1100); const v = (await nhan()).length || await dong(); await bam('#bSet'); await cho(120); const mv = await p.locator('#pSet [data-c=pk]').isVisible(); await p.keyboard.press('Escape'); dung('khung khác và vàng: không có dấu; bảng Thông số của vàng không có mục này', !khac.length && !v && !mv, [khac, v, mv].join(' '));
      await bam('#bHelp'); await cho(150); const hd = await p.locator('#helpPk').textContent(), buoc = await p.locator('#pHelp ol li').allTextContents(); await bam('#hClose'); dung('Hướng dẫn: mười bước, có ba dấu hiệu, Impulse ngày, cột MACD tuần, vùng EMA 13 và 26, kênh rộng từ 15%, ghi đúng ba mốc TP, ghi kết quả của BTC dù đang xem vàng', buoc.length === 10 && /^Cột sau không quá ba phần tư cột trước/.test(buoc[1]) && /hai trong ba dấu hiệu: cột sau không quá nửa cột trước; đường MACD cũng phân kỳ; Force Index 2 ngày cũng phân kỳ/.test(buoc[2]) && /nến ngày đó và nến tuần này.*đỏ thì chưa mua, đang xanh lá thì chưa bán.*tối đa 10 nến/.test(buoc[4]) && /cột MACD của nến tuần này.*mua thì cột phải còn dưới mức 0, bán thì cột phải còn trên mức 0/.test(buoc[5]) && /vùng giữa đường EMA 13 \(cam\) và đường EMA 26 \(tím\): cách vùng đó không quá 1 ATR/.test(buoc[6]) && /từ đường −3 ATR tới đường \+3 ATR ít nhất bằng 15% giá.*Hẹp hơn thì bỏ lệnh đó/.test(buoc[7]) && /TP2 thì dời SL về giá vào/.test(buoc[8]) && /20% ở TP1, 50% ở TP2, 30% ở TP3, là đường 1, 2, 3 ATR/.test(buoc[9]) && /^Tính từ 1\/1\/2024 tới .*: \d+ lệnh đã xong, \d+ lời, \d+ lỗ.*giá cũ/.test(hd), hd); await bam('[data-sym=btc]'); await cho(900);
      await bam('[data-range="all"]'); await cho(300); const mat = p.locator('.lg .lr:has-text("Lệnh") .lb').first(); await mat.click(); await cho(300); const n0 = (await nhan()).length, d0 = await dong(); await p.reload(); await xong(p); await cho(500); const n1 = (await nhan()).length; await p.locator('.lg .lr:has-text("Lệnh") .lb').first().click(); await cho(300); dung('bấm con mắt: ẩn hết dấu, còn dòng mờ; mở lại app vẫn nhớ; bấm nữa thì hiện', n0 === 0 && d0 === 'mờ' && n1 === 0 && (await nhan()).length >= 1, [n0, d0, n1].join(' '));
      await p.emulateMedia({ colorScheme: 'dark' }); await cho(700); await bam('[data-range="all"]'); await cho(500); q = await soNhan(DO); await chup(p, '71-laptop-toi'); dung('nền tối: đủ tám nhãn', q.ok && q.thay === 8, JSON.stringify(q)); dung('nền tối: đường phân kỳ cũng màu cam', (await veGi()) === ';#f57c00 #ffa726', await veGi()); sach('nhóm 15, laptop', p); await c.close();
    };

    // điện thoại: chú thích không che nhãn, bấm bằng ngón tay, ẩn toàn bộ, nằm ngang, bật tắt trong menu; máy đang dùng bản 1.9
    const dienThoai = async () => {
      const item = (id, type, a, b) => ({ id, type, pane: 'price', color: 'amber', w: 2, a: { t: giay(a[0]), p: a[1] }, b: { t: giay(b[0]), p: b[1] } }), cu = [item('a1', 'arrow', ['2023-03-14', 24700], ['2023-04-14', 30500]), item('a2', 'arrow', ['2024-08-05', 54000], ['2024-09-06', 53950]), item('a3', 'hline', ['2023-07-01', 45000], ['2023-07-01', 45000])];
      const { c, p, bam, dong, soNhan, nhan } = await mo({}, { kho: { 'btcusdt-binance-chart:v2': JSON.stringify({ v: 2, def: 2, sym: 'btc', magnet: false, per: { btc: { tf: '1d', type: 'candle', show: { m: true, f: false, s: false, rsi: true, atr: true, dots: true, e13: true, imp: true, en: false, sma: false, vol: false, ml: false } } } }), 'btcusdt-binance-chart:v1:draw': JSON.stringify({ items: cu }) } });
      const luuVe = () => p.evaluate(() => JSON.parse(localStorage.getItem('btcusdt-binance-chart:v1:draw')).items.map(d => d.id).join()), cao = () => p.locator('.lg').first().evaluate(e => e.getBoundingClientRect().height), hinh = (tu, den) => p.evaluate(([a, b]) => __bd.timeScale().setVisibleLogicalRange({ from: a, to: b }), [tu, den]).then(() => cho(300));
      dung('máy đang dùng bản 1.9 lên: có dấu ngay, các thứ khác như cũ', (await dangBat(p)) === MAC, await dangBat(p)); dung('chưa có lệnh nào đang chờ: màn hẹp không hiện dòng Lệnh, chú thích vẫn trong 5 dòng', (await dong()) === '' && (await cao()) <= 82, await cao());
      const kq = []; for (const r of ['3m', '6m', '1y', '2y', 'all']) { await bam(`[data-range="${r}"]`); await cho(450); const q = await soNhan(DO); if (!q.ok) kq.push(r + ' ' + q.sai); if (r === 'all') { await chup(p, '72-dien-thoai-tat-ca'); if (q.thay !== 8) kq.push('Tất cả chỉ thấy ' + q.thay); } } dung('điện thoại, 3 tháng tới Tất cả: nhãn nào cũng thấy trọn, không khuất dưới chú thích', !kq.length, kq.join(' ; ') || undefined);
      await chiBao(p, 'vol'); await bam('[data-range="all"]'); await cho(400); let q = await soNhan(DO); await chiBao(p, 'vol'); await cho(300); dung('bật khối lượng, Tất cả: không nhãn nào lạc chỗ', q.thay >= 7 && !/thừa/.test(q.sai), JSON.stringify(q));   // ô thấp: hai nhãn S của 2026 chạm góc nhau nên không đếm nhãn ở đây
      await bam('#bLog'); await cho(400); q = await soNhan(DO); const lg = q.ok && q.thay === 8; await bam('#bLog'); await p.locator('[data-type=line]').tap(); await cho(400); q = await soNhan(DO); await p.locator('[data-type=candle]').tap(); await cho(400); dung('thang log, biểu đồ đường: cũng vậy', lg && q.ok && q.thay === 8, JSON.stringify(q));
      await bam('[data-range="6m"]'); await cho(400); const n = (await nhan()).find(x => x.ten === 'S'), R = await p.evaluate(() => { const r = document.querySelector('#chart').getBoundingClientRect(); return [r.left, r.top]; }); await p.touchscreen.tap(R[0] + n.x + 8, R[1] + n.y + 6); await cho(200); const t = await p.locator('#hint').innerText(), gon = await p.evaluate(() => { const r = document.querySelector('#hint').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }); await chup(p, '73-bam-nhan'); dung('chạm vào nhãn: kể lại lệnh, chữ nằm gọn trong màn hình', t === ke(DO[7]) && t === 'Bán 28/9/2026 ở 83.461, SL 87.963. TP1 29/10 ở 78.330, TP2 4/11 ở 76.043, TP3 8/11 ở 73.755. Cả lệnh lời 9,2%.' && gon, t);
      await cho(7300); const het = await p.locator('#hint').isVisible(); await p.touchscreen.tap(R[0] + 150, R[1] + 330); await cho(150); dung('7 giây sau thì chữ tự mất; chạm chỗ khác thì không hiện gì', !het && !(await p.locator('#hint').isVisible()));
      // hình vẽ nằm trọn trong 2023: không vẽ ra nữa nhưng vẫn còn trong máy; hình của 2024 và đường ngang thì vẫn vẽ
      const cam = (x0, x1) => p.locator('#chart').screenshot().then(b => p.evaluate(async ([anh, x0, x1]) => { const im = await createImageBitmap(await (await fetch('data:image/png;base64,' + anh)).blob()), cv = new OffscreenCanvas(im.width, im.height), g = cv.getContext('2d'); g.drawImage(im, 0, 0); const k = im.width / document.querySelector('#chart').getBoundingClientRect().width, H = Math.round(__bd.paneSize(0).height * k), hang = new Set(), X0 = Math.round(x0 * k), d = g.getImageData(X0, 0, Math.round((x1 - x0) * k), H); for (let i = 0; i < d.data.length; i += 4) if (d.data[i] > 225 && d.data[i + 1] > 90 && d.data[i + 1] < 170 && d.data[i + 2] < 60) hang.add(Math.floor(i / 4 / d.width / k)); return hang.size; }, [b.toString('base64'), x0, x1]));
      await bam('#bAn'); await cho(400); await hinh(-330, 20); const m23 = await cam(5, 200); await hinh(200, 270); const m24 = await cam(5, 250); await bam('#bAn'); await cho(400); dung('mũi tên vẽ ở 2023 không còn vẽ ra (chỉ thấy đường ngang), mũi tên 2024 vẫn thấy', m23 <= 4 && m24 >= 6, m23 + ' ' + m24);
      await chiBao(p, 'pk'); await bam('[data-range="all"]'); await cho(400); const t0 = (await nhan()).length, h0 = await cao(); await chiBao(p, 'pk'); await cho(300); dung('tắt, bật trong bảng Thông số; lúc tắt màn hẹp không giữ dòng mờ', t0 === 0 && h0 <= 98 && (await nhan()).length === 8, [t0, h0].join(' ')); dung('hình vẽ cũ còn đủ trong máy, kể cả hình của 2023', (await luuVe()) === 'a1,a2,a3', await luuVe());
      const N9 = (await nhan()).filter(x => x.ten === 'B')[0]; await p.evaluate(g => { const s = __bd.panes()[0].getSeries().find(s => s.seriesType() === 'Candlestick'), o = JSON.parse(localStorage.getItem('btcusdt-binance-chart:v1:draw')); o.items.push({ ...o.items[1], id: 'a4', a: { t: g[0], p: s.coordinateToPrice(g[2]) }, b: { t: g[1], p: s.coordinateToPrice(g[2]) } }); localStorage.setItem('btcusdt-binance-chart:v1:draw', JSON.stringify(o)); }, [giay('2024-07-01'), giay('2025-01-01'), N9.y]);
      await p.reload(); await xong(p); await cho(600); await bam('[data-range="all"]'); await cho(500); q = await soNhan(DO); const N10 = (await nhan()).filter(x => x.ten === 'B')[0]; await p.touchscreen.tap(R[0] + N10.x, R[1] + N10.y); await cho(250); dung('mũi tên vẽ ngang qua nhãn: nhãn nằm trên, bấm vào thì kể lệnh chứ không chọn mũi tên', q.ok && q.thay === 8 && (await p.locator('#hint').innerText()).startsWith('Mua 9/9/2024 ở 57.010') && !(await p.locator('.selbar').isVisible()), JSON.stringify(q));
      await bam('#bAn'); await cho(500); q = await soNhan(DO); await chup(p, '74-an-toan-bo'); dung('ẩn toàn bộ: vẫn thấy đủ nhãn', q.ok && q.thay === 8, JSON.stringify(q)); await bam('#bAn'); await cho(300);
      await p.setViewportSize({ width: 832, height: 384 }); await cho(900); await bam('[data-range="1y"]'); await cho(500); q = await soNhan(DO); await chup(p, '75-nam-ngang'); dung('điện thoại nằm ngang: nhãn vẫn đúng chỗ', q.ok && q.thay >= 3, JSON.stringify(q)); sach('nhóm 15, điện thoại', p); await c.close();
    };

    // phát lại: dòng Lệnh, bảng ATR và nhãn ở từng ngày, không lộ nến sau
    const phatLai = async () => {
      const { c, p, bam, dong, soNhan, nhan, phat, veGi } = await mo(), sai = [], keLai = [], saiB = [], MONG = {
        '2024-01-10': '', '2024-01-11': '▼ Chờ S | tuần còn xanh lá, chờ thêm 10 nến', '2024-01-12': '▼ S 42.789 | SL 46.841', '2024-01-13': '▼ Giữ S 42.789 | SL 46.841',
        '2024-01-18': '▼ Chạm TP1, chốt 20% | SL 46.841', '2024-01-22': '▼ Giữ S 42.789 | SL 46.841', '2024-01-23': '▼ Chạm TP2, chốt 50% | dời SL về 42.789', '2024-01-24': '▼ Giữ S 42.789 | SL 42.789', '2024-01-28': '▼ S về giá vào 42.789 | lời 5,3%', '2024-01-29': '',
        '2024-09-08': '▲ Chờ B | tuần còn đỏ, chờ thêm 10 nến', '2024-09-09': '▲ B 57.010 | SL 51.655', '2024-09-27': '▲ Chạm TP3, xong lệnh B | lời 12,1%', '2025-01-13': '▼ Chạm TP2, chốt 50% | dời SL về 100.181', '2025-05-20': '▼ Chờ S | tuần còn xanh lá, chờ thêm 9 nến', '2025-05-29': '▼ Thôi chờ S | tuần còn xanh lá, đã đủ 10 nến', '2025-05-30': '',
        '2026-07-03': '▲ Chờ B | tuần còn đỏ, chờ thêm 6 nến', '2026-07-04': '▲ B 63.115 | SL 58.600', '2026-08-19': '▲ Chạm TP3, xong lệnh B | lời 7,2%', '2026-09-27': '▼ Chờ S | tuần còn xanh lá, chờ thêm 6 nến', '2026-09-28': '▼ S 83.461 | SL 87.963', '2026-10-29': '▼ Chạm TP1, chốt 20% | SL 87.963', '2026-11-08': '▼ Chạm TP3, xong lệnh S | lời 9,2%' };
      for (const d in MONG) { await phat(d); const t = await dong(), h = await p.evaluate(() => document.querySelector('.lg').offsetHeight), q = await soNhan(DO.filter(e => e[0] <= d)); if (t !== MONG[d] || !q.ok || h > 114) sai.push([d, t, h, q.sai].join(' ')); if (d === '2024-09-09') await chup(p, '76-phat-lai');
        const e = DO.find(e => e[0] <= d && d <= e[4]), b = await bangATR(p), mb = e ? bangLenh(e, d) : bangKenh(d); if (b !== mb) saiB.push(`${d}: ${b} (đúng ra ${mb})`);
        if (d === '2024-01-22' || d === '2024-01-24') { const n = (await nhan())[0], R = await p.evaluate(() => { const r = document.querySelector('#chart').getBoundingClientRect(); return [r.left, r.top]; }); await p.touchscreen.tap(R[0] + n.x, R[1] + n.y); await cho(150); keLai.push(await p.locator('#hint').innerText()); } }
      dung('đang giữ lệnh mà bấm nhãn: chỉ kể tới ngày đó, chạm TP2 rồi thì nói SL đã về giá vào', keLai.join('|') === 'Bán 12/1/2024 ở 42.789, SL 46.841. TP1 18/1 ở 41.323. Đang giữ.|Bán 12/1/2024 ở 42.789, SL 46.841. TP1 18/1 ở 41.323, TP2 23/1 ở 38.846. Đang giữ, SL đã về giá vào.', keLai.join(' | '));
      dung('phát lại 24 ngày: chờ, vào, giữ, chạm từng TP, dời SL, về giá vào, thôi chờ đều đúng, chú thích không quá bảy hàng; nhãn chỉ có khi tới ngày đó', !sai.length, sai.join(' ; ') || undefined);
      dung('bảng ATR ở 24 ngày đó: đang giữ lệnh thì ghi đúng ba giá TP đã lấy ở nến vào lệnh, mốc chạm rồi có ✓ và mờ; không giữ lệnh thì ghi ±1, ±2, ±3 ATR của nến đang phát', !saiB.length && Object.keys(MONG).length === 24, saiB.join(' ; ') || undefined);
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
        quay('lệnh bán về giá vào sát ngày vào lệnh', 7, [83461, 83600, 75900, 76500, 1000], [76500, 84000, 76000, 83000, 1000], [1, 1], 2, '▼ Chạm TP2, chốt 70% | dời SL về 83.461', '▼ S về giá vào 83.461 | lời 5,7%')]);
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
        await bam('#rExit'); await cho(300); await bam('[data-range="all"]'); await cho(600); const ds = (await nhan()).map(x => x.ten).join(''); await chup(p, '84-tu-2022'); dung('hiện từ 1/9/2022 tới nay: đủ mười nhãn từ 2023, trước đó không có nhãn nào', ds === 'SSSBSBSSBS', ds); sach('nhóm 15, bỏ lệnh 2022', p); await c.close(); }
      { const { c, p, phat, dong } = await mo({}, { tu: '2022-01-01' }); await phat('2022-09-22'); await cho(200); const t = await dong(), r = await p.evaluate(() => { const r = [...document.querySelectorAll('.lg .lr')].find(x => x.firstChild.textContent === 'Lệnh'); return [r.offsetHeight, r.getBoundingClientRect().right <= innerWidth]; }); await chup(p, '85-bo-lenh-dien-thoai'); dung('trên điện thoại: chữ gọn trong một dòng', t === '▲ Bỏ B | cột tuần trên 0' && r[0] <= 20 && r[1], [t, r].join(' ')); sach('nhóm 15, bỏ lệnh, điện thoại', p); await c.close(); }
      // nến đang chạy ngày 11/8/2022: giá rớt còn 21.700 thì cột tuần xuống dưới 0, bỏ; giá lên lại 22.700 thì nhãn hiện ra. Nhãn nhạt có đường kênh ATR chạy phía sau nên không dò trên ảnh, soát chữ đã viết ra
      { const S11 = giay('2022-08-11'), r11 = hang('2022-08-11').slice(1), nen = g => [r11[0], r11[1], Math.min(r11[2], g - 50), g, 9], rot = nen(21700), len = nen(22700), { C, c, p, dong, soNhan } = await mo(LAP, { tu: '2022-01-01', now: giay('2022-08-11T12:00:00Z'), thay: { '2022-08-11': rot } }), kq = [], xem = async () => { const t = await dong(), n = await soNhan([]); kq.push([t, await p.evaluate(() => ['S?', 'B?'].filter(t => __chu.has(t)).join()), n.ok || n.sai].join(' ; ')); }, gia = async r => { await p.evaluate(() => __chu.clear()); C.thay[S11] = [S11, ...r]; await cho(4200); };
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
      dung('tám lệnh từ 2024 đều vào lúc giá cách vùng EMA 13 và 26 không quá 1 ATR (tính riêng)', xaDo.length === 8 && xaDo.every(x => x <= 1), xaDo.map(x => x.toFixed(2)).join(' '));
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
    // từ bản 2.6: trong ba dấu hiệu (cột sau ≤ nửa cột trước, đường MACD, Force Index 2 ngày) có hai là đủ. Từ 2024 lệnh nào cũng có sẵn nửa cột và đường MACD, nên cho app hiện từ 2021 và
    // coi như đang ở 1/12/2022. Số tính bằng chương trình Python viết riêng (kiem-hai-trong-ba-app.py): mua 18/7/2021 thiếu nửa cột, bán 14/8/2022 thiếu đường MACD, bốn lệnh kia đủ cả ba
    const luc = async () => {
      const CU = [
        ['2021-04-16', -1, 61425, 67668, '2021-04-18', [[55851, '2021-04-18'], [52988, '2021-04-18'], [50124, '2021-04-18']], '14,2'],
        ['2021-06-23', 1, 33649, 26543, '2021-07-26', [[40356, '2021-07-26'], [43648, '2021-07-26'], [46940, '2021-07-26']], '30,7'],
        ['2021-07-18', 1, 31767, 26910, '2021-07-26', [[35498, '2021-07-26'], [37360, '2021-07-26'], [39222, '2021-07-26']], '18,2'],
        ['2021-09-07', -1, 46864, 52175, '2021-10-01', [[44859, '2021-09-08'], [42018, '2021-09-21'], [39176]], '6,0'],
        ['2021-11-12', -1, 64156, 70218, '2021-12-03', [[58752, '2021-11-16'], [55646, '2021-11-19'], [52540, '2021-12-03']], '13,7'],
        ['2022-08-14', -1, 24294, 26639, '2022-08-26', [[22181, '2022-08-19'], [21151, '2022-08-19'], [20122, '2022-08-26']], '13,4']];
      const NAY = giay('2022-12-01T06:00:00Z'), v = hang('2021-07-16').slice(1);
      const du = async () => { const { c, p, bam, dong, nhan, phat } = await mo(LAP, { tu: '2021-01-01', now: NAY }); await bam('[data-range="all"]'); await cho(600); const ds = await nhan(), R = await p.evaluate(() => { const r = document.querySelector('#chart').getBoundingClientRect(); return [r.left, r.top]; }), loi = []; await chup(p, '89-ba-dau-hieu');
        for (const [i, n] of ds.entries()) { await p.mouse.move(R[0] + n.x, R[1] + n.y); await cho(600); await p.mouse.click(R[0] + n.x, R[1] + n.y); await cho(80); const t = await p.locator('#hint').innerText(); if (!CU[i] || t !== ke(CU[i])) loi.push(t); }
        dung('từ 2021 tới 2022: đủ sáu lệnh, có hai lệnh chỉ đạt hai trong ba dấu hiệu; bấm nhãn kể đúng giá vào, SL, TP, lời', ds.map(x => x.ten).join('') === 'SBBSSS' && !loi.length, [ds.map(x => x.ten).join(''), ...loi].join(' ; '));
        const sai = []; for (const [d, t] of [['2021-03-15', 'chưa có chỗ đủ luật'], ['2021-07-18', '▲ B 31.767 | SL 26.910'], ['2022-08-14', '▼ S 24.294 | SL 26.639']]) { await phat(d); await cho(200); const x = await dong(); if (x !== t) sai.push(d + ' ' + x); }
        dung('phát lại: 15/3/2021 chỉ có đường MACD thì không báo; 18/7/2021 và 14/8/2022 có thêm Force Index thì báo đúng ngày', !sai.length, sai.join(' ; ') || undefined); sach('nhóm 15, ba dấu hiệu', p); await c.close(); };
      // khối lượng của nến đáy 16/7/2021 gấp 20 lần: Force Index đáy sau sâu hơn đáy trước, hết phân kỳ, lệnh mua 18/7/2021 không còn; các lệnh khác y nguyên
      const nang = async () => { const { c, p, bam, nhan } = await mo(LAP, { tu: '2021-01-01', now: NAY, thay: { '2021-07-16': [...v.slice(0, 4), v[4] * 20] } }); await bam('[data-range="all"]'); await cho(600); const ds = (await nhan()).map(x => x.ten).join(''); dung('khối lượng đáy sau lớn gấp 20: Force Index hết phân kỳ, lệnh mua 18/7/2021 không còn', ds === 'SBSSS', ds); sach('nhóm 15, khối lượng lớn', p); await c.close(); };
      await Promise.all([du(), nang()]);
    };
    // từ bản 2.7: đủ mọi bước mà lúc vào kênh hẹp dưới 15% giá thì bỏ. Từ 2024 chưa có chỗ nào như vậy (lệnh hẹp nhất 16,4%), nên cắt râu 36 nến tới ngày 14/8/2025 (giá mở cửa, đóng cửa giữ nguyên) cho ATR nhỏ lại
    const hep = async () => {
      const catRau = (d, n, giu) => { const S = giay(d), o = {}; for (const r of rows) if (r[0] <= S && r[0] > S - n * DAY) { const a = Math.max(r[1], r[4]), b = Math.min(r[1], r[4]); o[new Date(r[0] * 1000).toISOString().slice(0, 10)] = [r[1], a + (r[2] - a) * giu, b - (b - r[3]) * giu, r[4], r[5]]; } return o; };
      // bề cao kênh so với giá đóng cửa của nến ngày d, tính riêng; thay: các nến đã sửa
      const rong = (d, thay = {}) => { const R = rows.filter(r => r[0] <= giay(d)).map(r => { const x = thay[new Date(r[0] * 1000).toISOString().slice(0, 10)]; return x ? [r[0], ...x] : r; }); return 6 * kenhDo(R).at(-1)[1] / R.at(-1)[4]; }, pt = x => (x * 100).toFixed(1).replace('.', ',');
      const that = DO.map(d => rong(d[0])); dung('tám lệnh từ 2024 đều vào lúc kênh rộng từ 15% giá (tính riêng)', that.length === 8 && that.every(x => x >= .15) && Math.min(...that) < .165, that.map(pt).join(' '));
      const nen = catRau('2025-08-14', 36, 0), h = rong('2025-08-14', nen), S14 = giay('2025-08-14'), con = DO.filter(e => e[0] !== '2025-08-14');
      const cu = async () => { const { c, p, bam, dong, soNhan, nhan, phat } = await mo(LAP, { thay: nen, now: giay('2025-08-20T06:00:00Z') }), sai = []; await bam('[data-range="all"]'); await cho(500); const q = await soNhan(DO.slice(0, 4)); if (!q.ok || q.thay !== 4) sai.push(JSON.stringify(q));
        for (const [d, t] of [['2025-08-13', 'chưa có chỗ đủ luật'], ['2025-08-14', `▼ Bỏ S | kênh ±3 ATR hẹp, ${pt(h)}% giá, cần từ 15%`], ['2025-08-15', 'chưa có chỗ đủ luật']]) { await phat(d); await cho(200); const x = await dong(), n = (await nhan()).length; if (!x.startsWith(t) || (d === '2025-08-14' && x !== t)) sai.push([d, x, n].join(' ')); if (d === '2025-08-14') { await chup(p, '90-kenh-hep'); const m = await soNhan(DO.slice(0, 4)); if (!m.ok) sai.push(m.sai); } }
        dung('kênh hẹp dưới 15% giá: dòng Lệnh nói bỏ và hẹp bao nhiêu, đúng một nến; không có nhãn, bốn lệnh trước vẫn đủ', h < .15 && !sai.length, pt(h) + ' ' + sai.join(' ; ')); sach('nhóm 15, kênh hẹp', p); await c.close(); };
      const dt = async () => { const { c, p, phat, dong } = await mo({}, { thay: nen, now: giay('2025-08-20T06:00:00Z') }); await phat('2025-08-14'); await cho(200); const t = await dong(), r = await p.evaluate(() => { const r = [...document.querySelectorAll('.lg .lr')].find(x => x.firstChild.textContent === 'Lệnh'); return [r.offsetHeight, r.getBoundingClientRect().right <= innerWidth, document.querySelector('.lg').offsetHeight]; }); await chup(p, '91-kenh-hep-dien-thoai'); dung('kênh hẹp, trên điện thoại: chữ gọn trong một dòng', t === '▼ Bỏ S | kênh hẹp' && r[0] <= 20 && r[1] && r[2] <= 114, [t, r].join(' ')); sach('nhóm 15, kênh hẹp, điện thoại', p); await c.close(); };
      // nến 14/8/2025 đang chạy, giá đóng cửa giữ nguyên: râu ngắn thì kênh còn hẹp, bỏ; râu dài ra đủ thì kênh rộng từ 15%, nhãn hiện
      const chayHep = async () => { const r14 = hang('2025-08-14').slice(1), nua = catRau('2025-08-14', 36, .8), dai = [r14[0], r14[1], r14[2], r14[3], r14[4]], ngan = [r14[0], Math.max(r14[0], r14[3]), Math.min(r14[0], r14[3]), r14[3], r14[4]], ra = x => rong('2025-08-14', { ...nua, '2025-08-14': x });
        let xa = dai, them = 0; while (ra(xa) < .15 && them < 40) xa = [dai[0], dai[1] + 500 * ++them, dai[2], dai[3], dai[4]];
        const { C, c, p, dong } = await mo(LAP, { now: giay('2025-08-14T12:00:00Z'), thay: { ...nua, '2025-08-14': ngan } }), chuS = () => p.evaluate(() => ['S?', 'B?'].filter(t => __chu.has(t)).join()), kq = []; await cho(200); kq.push([await dong(), await chuS()].join(' ; ')); await chup(p, '92-kenh-hep-dang-chay'); await p.evaluate(() => __chu.clear()); C.thay[S14] = [S14, ...xa]; await cho(4200); kq.push([await dong(), await chuS()].join(' ; '));
        const sl = slDo(rows.filter(r => r[0] < S14).map(r => { const x = nua[new Date(r[0] * 1000).toISOString().slice(0, 10)]; return x ? [r[0], ...x] : r; }).concat([[S14, ...xa]]), -1);
        dung('nến đang chạy: kênh còn hẹp thì ghi bỏ S?, râu dài ra cho kênh đủ 15% thì hiện nhãn S?', ra(ngan) < .15 && ra(xa) >= .15 && kq[0] === `▼ Bỏ S? | kênh ±3 ATR hẹp, ${pt(ra(ngan))}% giá, cần từ 15%, nếu đóng nến như lúc này ; ` && kq[1] === `▼ S nếu đóng nến như lúc này | SL ${sl} ; S?`, JSON.stringify([pt(ra(ngan)), pt(ra(xa)), them, sl, kq])); sach('nhóm 15, kênh hẹp lúc nến đang chạy', p); await c.close(); };
      await Promise.all([cu(), dt(), chayHep()]);
    };
    await phan(15, { laptop, dienThoai, phatLai, chay, nguoc, vung, luc, hep });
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
      const b0 = await bangATR(p), so3 = b0.match(/±3 (\S+) (\S+)/); await chiBao(p, 'tp'); const k0 = await kenh(); dung('tắt trong bảng Thông số: hết bảng, dòng Kênh về lại, cùng những số đó', (await bangATR(p)) === '' && k0.includes('+3 ' + so3[1]) && k0.includes('−3 ' + so3[2]), k0); await chup(p, '83-tat-bang');
      await p.reload(); await xong(p); await cho(500); const r1 = await bangATR(p); await doi('xau', '1d'); const r2 = await bangATR(p); await doi('btc', '1d'); dung('mở lại app vẫn tắt; bên vàng vẫn có bảng riêng', r1 === '' && /^ATR TP B TP S \| ±1 [\d.]+,\d /.test(r2) && (await bangATR(p)) === '', r2); await chiBao(p, 'tp'); dung('bật lại thì bảng về đúng chỗ', (await bangATR(p)) === b0 && !(await xem(p)).sai.length, await bangATR(p));
      // ẩn kênh ATR, chỉ còn bảng: số của kênh vẫn chỉnh được, bảng chạy theo
      await chiBao(p, 'atr'); const b1 = await bangATR(p); await p.tap('#bSet'); await cho(250); await p.tap('#pSet [data-g=tat] > summary'); await cho(350); await p.tap('#pSet [data-g=atr] .gs'); await cho(400); await p.locator('#p_c0').scrollIntoViewIfNeeded(); await chup(p, '86-thong-so-bang'); const chinh = await p.locator('#p_c1').isVisible() && await p.isChecked('#pSet [data-c=tp]') && !(await p.isChecked('#pSet [data-c=atr]')), gs = await p.locator('#pSet [data-g=atr] .gs').textContent(); await p.fill('#p_c1', '26'); await p.locator('#p_c1').blur(); await cho(700); const b2 = await bangATR(p); await p.tap('#pSet [data-c=tp]'); await cho(300); const tatO = await bangATR(p); await p.tap('#pReset'); await cho(400); await p.tap('#pClose'); await cho(200);
      dung('ẩn kênh ATR thì bảng vẫn còn, ô số của kênh vẫn chỉnh được và bảng đổi theo; bỏ tích trong Thông số thì mất bảng; Khôi phục mặc định thì về như cũ', b1 === b0 && chinh && tatO === '' && b2 !== b0 && /^ATR TP B TP S \| ±1 /.test(b2) && (await bangATR(p)) === b0 && (await dangBat(p)) === MAC, [chinh, gs, b2].join(' ; '));
      // chú thích thu gọn; giá đang chạy
      await p.locator('.lg .lr .lb').first().tap(); await cho(300); const g = await xem(p), dg = await p.evaluate(() => [...document.querySelector('.lg').querySelectorAll('.lr')].filter(r => r.offsetHeight).map(r => r.firstChild.textContent).join(' | ')); dung('thu gọn chú thích: còn dòng giá, Impulse và bảng', !g.sai.length && dg === 'BTCUSDT.P · 1D · Binance | Impulse', dg + ' ; ' + g.sai); await chup(p, '84-thu-gon-co-bang'); await p.locator('.lg .lr .lb').first().tap(); await cho(300);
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
      dung('tệp gốc: số hợp lệ, xếp theo ngày, không có thứ Bảy, Chủ nhật, đủ năm để chỉ báo khởi động', g.symbol === 'XAUUSD' && g.last_closed === g.rows[g.rows.length - 1][0] && g.rows[0][0] < ng('2016-01-01') && g.rows.every((r, i, a) => r.length === 6 && r[5] === 0 && r[2] >= Math.max(r[1], r[4]) && r[3] <= Math.min(r[1], r[4]) && r[3] > 900 && r[2] < 9000 && (!i || r[0] > a[i - 1][0] && r[0] - a[i - 1][0] <= 5 * DAY && Math.abs(r[1] / a[i - 1][4] - 1) < .04) && ![0, 6].includes(new Date(r[0] * 1000).getUTCDay())), g.rows.length + ' nến');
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
        dung(`${luc.slice(0, 16)} UTC: nến cuối là ${cuoi}, ${lai ? 'đang nghỉ, mở lại ' + lai : 'đang chạy'}`, z === ng(cuoi) && D.nghi === !!lai && D.chay === !lai && t.includes(vn(ng(cuoi))) && (lai ? /đang nghỉ/.test(t) && nhan.includes('Thị trường vàng đang nghỉ, mở cửa lại lúc ' + lai + '.') : /\d\d:\d\d:\d\d/.test(t) && !/nghỉ/.test(nhan)) && await p.locator('#upd.warn').count() === 0 && luuV.closed === dongCuoi, [t, luuV.closed === dongCuoi, nhan].join(' ; '));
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
      dung('chỉ hỏi OKX, không hỏi Binance giá vàng', C.goi.filter(x => x.sym !== 'BTCUSDT').every(x => x.cua === 'okx') && C.goi.some(x => x.cua === 'okx'));
      C.goi = []; await cho(7000); const g1 = C.goi.filter(x => x.cua === 'okx'); dung('các lượt sau: chừng 3 giây một lần, chỉ hỏi hai nến giờ cuối', g1.length >= 2 && g1.length <= 3 && g1.every(x => x.lim === 2 && x.from === Infinity), g1.map(x => x.lim).join(' '));
      const a = await giaDong(p); await danh(p); C.buoc = 7; dung('giá vàng tự chạy, không dựng lại biểu đồ', await cho1(p, g => document.querySelector('.lg .lr .cg').previousElementSibling.textContent !== g, a, 5000) && (await giaDong(p)) === so(nenVang(C, hom)[4]) && await conCu(p), a + ' → ' + await giaDong(p));
      // qua ngày: 6 giờ sáng Việt Nam. Đồng hồ máy đứng yên ở giờ cũ thì vẫn lấy đủ
      C.now = giay('2027-01-05T23:10Z'); C.buoc = 0; dung('qua ngày giao dịch mới thì tự có nến mới, kể cả lúc đồng hồ máy chạy sai', await cho1(p, d => document.querySelector('#updTx').textContent.includes(d), '06/01/2027', 6000), await tx(p));
      const D1 = await xemGia(); dung('nến hôm trước là số lúc đóng cửa', dungNen(C, D1.r.slice(-3)) && D1.t.slice(-2).join() === [hom, ng('2027-01-06')].join());
      // nút tải lại
      C.goi = []; await p.tap('#upd .xoay'); await cho(900); const g2 = C.goi.filter(x => x.cua === 'okx'), h = await p.locator('#hint').innerText(); dung('nút tải lại: lấy lại hẳn hai tuần gần nhất, có báo', /^Đã tải lại từ OKX lúc \d\d:\d\d:\d\d\.$/.test(h.trim()) && g2.length >= 4 && g2.some(x => x.cu && x.from < ng('2026-12-27')) && !(await conCu(p)), g2.length + ' lần hỏi; ' + h); dung('tải lại xong tệp gốc vẫn được giữ', laGoc((await xemGia()).r));
      // OKX bị chặn: dùng chỉ số vàng của Binance (chợ giả để cao hơn đúng 1%), nhân tỉ lệ xong phải ra đúng giá
      C.okx = 'chan'; C.goi = []; dung('OKX bị chặn: dùng số tạm, ghi rõ', await cho1(p, () => /giá tạm tính/.test(document.querySelector('#updTx').textContent), null, 9000) && await p.locator('#upd.warn').count() === 1 && /Chưa vào được OKX/.test(await p.getAttribute('#upd', 'title')), await tx(p));
      C.buoc = 3; const D2 = await xemGia(), m2 = nenVang(C, ng('2027-01-06')), z2 = D2.r[D2.r.length - 1]; dung('số tạm nhân tỉ lệ thì ra đúng giá', D2.tam && z2.slice(1, 5).every((x, i) => Math.abs(x / m2[i + 1] - 1) < 1e-5) && dungNen(C, D2.r.slice(-6, -1)), z2.join(' ') + ' so với ' + m2.join(' ')); await chup(p, '92-vang-so-tam');
      const l2 = await p.evaluate(() => { Nen.keep(); return JSON.parse(localStorage.getItem('trading-app:nen:v1:xauusd')); }); dung('số tạm không được tính là nến đã đóng', l2.src === 'tam' && l2.closed === hom);
      C.fapi = C.www = 'chan'; dung('cả hai nơi đều hỏng: báo chưa có giá mới, biểu đồ còn nguyên', await cho1(p, () => /chưa có giá mới/.test(document.querySelector('#updTx').textContent), null, 40000) && (await ngayCuoi(p)) === '06/01/2027', await tx(p));
      C.okx = C.fapi = C.www = 'ok'; C.buoc = 4; await p.tap('#upd .xoay'); dung('OKX vào lại được: về số thật', await cho1(p, () => /\d\d:\d\d:\d\d/.test(document.querySelector('#updTx').textContent) && !document.querySelector('#upd.warn'), null, 9000) && dungNen(C, (await xemGia()).r.slice(-8)), await tx(p));
      sach('nhóm 17, nguồn', p); await c.close();
      // OKX trả thiếu một giờ: không nhận, không vẽ nến sai
      { const { C, c, p, xemGia } = await mo(now, {}, {}, C => { C.lo = giay('2026-12-31T04:00Z'); }), t = await tx(p); C.lo = 0; await p.tap('#upd .xoay'); await cho(900); const D = await xemGia(); dung('OKX trả thiếu một nến giờ: không nhận, dùng số tạm; lần sau đủ thì về số thật', /tạm tính/.test(t) && !D.tam && dungNen(C, D.r.slice(-12)), t); await c.close(); }
      // ba tháng không mở app; sáu ngày cuối nằm trong máy, tệp gốc thì cũ
      { const xa = giay('2027-04-06T13:00Z'), t1 = Date.now(), { C, c, p, xemGia } = await mo(xa), t = await tx(p), xg = await cho1(p, () => /\d\d:\d\d:\d\d/.test(document.querySelector('#updTx').textContent), null, 15000), lau = Date.now() - t1, D = await xemGia(), ds = []; for (let d = goc.XAUUSD.last_closed; d < ng('2027-04-06');) ds.push(d = vSau(d)); const o = C.goi.filter(x => x.cua === 'okx'), nhip = o.filter(x => x.cu).map(x => x.luc), dong = Math.max(...nhip.map(x => nhip.filter(y => y >= x && y < x + 2000).length));
        dung('ba tháng không mở app: tự lấy đủ, mỗi 2 giây không quá 10 lần hỏi', D.t.slice(-ds.length).join() === ds.join() && dungNen(C, D.r.slice(-ds.length)) && xg && !D.tam && dong <= 10, `${ds.length} nến, ${o.length} lần hỏi, dày nhất ${dong}, ${lau} ms, lúc đầu: ${t}`);
        await p.evaluate(() => Nen.keep()); C.goi = []; await p.reload(); await xong(p); await cho(400); const o2 = C.goi.filter(x => x.cua === 'okx'); dung('mở lại sau đó: nến đã đóng nằm sẵn trong máy, chỉ hỏi vài chục giờ cuối', o2[0].lim <= 60 && !o2.some(x => x.cu), o2.map(x => x.lim).join(' ')); await c.close(); }
    };
    const ngayCuoi = async p => (await tx(p)).match(/\d\d\/\d\d\/\d{4}/)[0];

    // hình thầy đã vẽ trên vàng ở bản cũ (vàng cũ có nến cả thứ Bảy, Chủ nhật), hình vẽ sang bên phải nến cuối
    const hinh = async () => {
      const now = giay('2027-01-05T09:00Z'), g = goc.XAUUSD.rows, gia = s => g.find(r => r[0] === ng(s))[4], cu = [
        { id: 'a', type: 'arrow', pane: 'price', a: { t: ng('2026-11-21'), p: gia('2026-11-20') * .98 }, b: { t: ng('2026-12-06'), p: gia('2026-12-04') * 1.02 }, color: 'amber', w: 1 },   // thứ Bảy tới Chủ nhật
        { id: 'b', type: 'line', pane: 'm', a: { t: ng('2026-11-10'), p: 20 }, b: { t: ng('2026-12-13'), p: -10 }, color: 'red', w: 2 }, { id: 'c', type: 'hline', pane: 'price', a: { t: ng('2026-12-25'), p: 3700 }, b: { t: ng('2026-12-25'), p: 3700 }, color: 'blue', w: 1 }];
      const per = { tf: '1d', type: 'candle', show: { m: true, ml: false, rsi: true, vol: true, atr: false, dots: true, e13: false, imp: false, pk: true, tp: true }, p: { m: [12, 26, 9], rsi: 9, ob: 70, os: 30, atr: [26, 13], sl: [2, 26] }, o: { nen: true, side: 'both' }, log: true };
      const { C, c, p, bam, toa, xemGia, doi } = await mo(now, {}, { [K2]: JSON.stringify({ v: 2, def: 2, sym: 'xau', magnet: false, per: { btc: per, xau: per } }), [KD]: JSON.stringify({ items: cu }) });
      const doc = () => p.evaluate(k => JSON.parse(localStorage.getItem(k)).items, KD), hien = s => g.filter(r => r[0] >= T0 && r[0] < ng(s)).length;
      dung('lên bản mới: từng hình vẽ trên vàng còn nguyên', JSON.stringify(await doc()) === JSON.stringify(cu)); dung('khung, thông số, thang log đã chỉnh cho vàng giữ nguyên; khối lượng thì không còn', (await dangBat(p)) === 'dots m pk rsi tp' && (await soRSI(p)) === '9' && (await p.getAttribute('#bLog', 'aria-pressed')) === 'true', await dangBat(p));
      const k = await p.evaluate(k => JSON.parse(localStorage.getItem(k)).per.btc.show.vol, K2); dung('bên BTC khối lượng đang bật vẫn bật', k === true);
      // đầu mũi tên ở thứ Bảy, Chủ nhật: nằm giữa nến thứ Sáu và nến thứ Hai, chạm giữa hình thì chọn được
      const i0 = hien('2026-11-20') + 1 / 3, i1 = hien('2026-12-04') + 2 / 3, [x0, y0] = await toa(i0, cu[0].a.p), [x1, y1] = await toa(i1, cu[0].b.p); await chup(p, '93-hinh-cu-tren-vang'); await p.touchscreen.tap((x0 + x1) / 2, (y0 + y1) / 2); await cho(300); dung('mũi tên cũ nằm đúng chỗ, chạm vào thì chọn được', await p.locator('#selbar').isVisible(), [x0, y0, x1, y1].map(Math.round).join(' ')); await chup(p, '94-chon-hinh-cu'); await p.touchscreen.tap(60, 760); await cho(200);
      await doi('1w'); await doi('1M'); await doi('1d'); dung('qua lại các khung: hình không đổi', JSON.stringify(await doc()) === JSON.stringify(cu));
      // vẽ từ nến cuối sang phải bốn nến: đúng bốn ngày làm việc, có nến mới cũng không xê dịch
      const n = (await xemGia()).r.filter(r => r[0] >= T0).length - 1; await bam('[data-tool=line]'); const [xa, ya] = await toa(n - 6, 3650), [xb] = await toa(n + 4), keo = await keoVoi(c, p); await keo(xa, ya, xb, ya - 40); await cho(200); const d = (await doc()).pop(), dich = [1, 2, 3, 4].reduce(vSau, ng('2027-01-05'));
      dung('vẽ quá nến cuối bốn nến: bỏ qua thứ Bảy, Chủ nhật', d.type === 'line' && d.b.t === dich, dmy(d.b.t)); const o0 = (await toa(n + 4))[0] - (await toa(n - 6))[0]; C.now = giay('2027-01-08T15:00Z'); await p.clock.setSystemTime(C.now * 1000); await cho1(p, d => document.querySelector('#updTx').textContent.includes(d), '08/01/2027', 8000); await p.reload(); await xong(p); await cho(500);
      const ds = await p.evaluate(() => __bd.panes()[0].getSeries().find(s => s.seriesType() === 'Candlestick').data().map(x => x.time)); dung('ba ngày sau: đầu hình vẫn cách đuôi mười nến', ds.indexOf(ng('2027-01-08')) - ds.indexOf(d.a.t) === 9 && vSau(ng('2027-01-08')) === d.b.t && JSON.stringify((await doc()).slice(0, 3)) === JSON.stringify(cu), [dmy(d.a.t), dmy(d.b.t), Math.round(o0)].join(' '));
      await bam('#bClear'); await cho(100); await bam('#bClear'); await cho(200); await bam('#bUndo'); await cho(200); dung('Xóa tất cả rồi hoàn tác: đủ bốn hình', (await doc()).length === 4); sach('nhóm 17, hình', p); await c.close();
    };

    // những gì thấy trên màn hình
    const man = async () => {
      for (const [ten, o] of [['điện thoại S24 Plus', {}], ['điện thoại nhỏ', { viewport: { width: 344, height: 800 } }], ['laptop', LAP]]) {
        const { C, c, p, bam, doi, ngayTrenHinh, toa } = await mo(giay('2027-01-05T09:00Z'), o), hd = await p.locator('.lg .tt').first().textContent(), nut = await p.locator('[data-sym=xau]').textContent();
        dung(ten + ': ghi XAUUSD, nguồn OKX; không còn chữ XAUUSDT.P', hd === 'XAUUSD · 1D · OKX' && nut === 'AuVàngXAUUSD' && !(await p.evaluate(() => /XAUUSDT|PAXG/.test(document.body.innerHTML))), hd + ' ; ' + nut);
        dung(ten + ': dòng cập nhật, thanh trên vừa màn hình', await p.evaluate(() => { const e = document.querySelector('#updTx'); return e.scrollWidth <= e.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth; }));
        await bam('#bSet'); await cho(200); const cb = await p.evaluate(() => [...document.querySelectorAll('#pSet [data-c]')].filter(b => !b.closest('[data-g]').hidden).map(b => b.dataset.c).sort().join(' ')), ts = !(await p.evaluate(() => document.querySelector('#pSet [data-g=vol]').hidden)), gm = await p.locator('#pSet [data-o=year]').isVisible(); await chup(p, '95-thong-so-vang-' + ten.replace(/ /g, '-')); await bam('#pClose'); await cho(150);
        await bam('[data-sym=btc]'); await cho(1200); await bam('#bSet'); await cho(200); const ts2 = !(await p.evaluate(() => document.querySelector('#pSet [data-g=vol]').hidden)); await bam('#pClose'); await bam('[data-sym=xau]'); await cho(900); dung(ten + ': bên vàng không có mục khối lượng, bên BTC vẫn có', cb === 'atr dots e13 imp m ml rsi tp' && !ts && gm && ts2, [cb, ts, gm, ts2].join(' ; '));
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
      const { c, p, hinh, anhO, khac, R } = await mo(), keo = await keoVoi(c, p), chon = () => p.locator('#selbar').isVisible(), bo = async () => { await p.touchscreen.tap(100, 610); await cho(250); };   // bo: chạm chỗ trống ở ô MACD để thôi chọn
      const nut = await p.locator('[data-tool=rect]').boundingBox(), tren = await p.locator('[data-tool=hline]').boundingBox(); dung('có nút Ô chữ nhật ngay dưới nút đường ngang, đủ to để chạm', nut.width >= 30 && nut.height >= 30 && nut.y > tren.y && nut.y - tren.y < 40, `${nut.width} x ${nut.height}`);
      dung('cột nút bên trái không phải cuộn', await p.evaluate(() => { const r = document.querySelector('.rail'); return r.scrollHeight <= r.clientHeight; }));
      // hai lần chạm
      await p.tap('[data-tool=rect]'); const h1 = await p.locator('#hint').innerText(); await p.touchscreen.tap(140, 400); await cho(200); const h2 = await p.locator('#hint').innerText(); await p.touchscreen.tap(260, 480); await cho(300);
      let h = await hinh(); dung('chạm hai góc là có ô; mảnh nhất, màu cam; vẽ xong thì về con trỏ, ô đang được chọn', h.length === 1 && chu(h[0]) === 'rect amber 1' && await chon() && (await p.getAttribute('[data-tool=cursor]', 'aria-pressed')) === 'true' && /một góc rồi góc đối diện/.test(h1) && /góc đối diện/.test(h2), h1 + ' | ' + h2); await chup(p, '110-o-chu-nhat');
      await bo(); const thoi = !(await chon()), a1 = await anhO(); await p.touchscreen.tap(200, 400); await cho(250); await p.tap('#bDel'); await cho(200); const a0 = await anhO(), k1 = await khac(a0, a1); await p.tap('#bUndo'); await cho(200); dung('ô vẽ đúng chỗ hai góc vừa chạm, viền rõ, lòng ô tô rất nhạt', thoi && gan(k1.x + R[0], 140, 5) && gan(k1.x + k1.w + R[0], 260, 5) && gan(k1.y + R[1], 400) && gan(k1.y + k1.h + R[1], 480) && k1.nhat > k1.dam * 5, JSON.stringify(k1));
      // chọn: chạm viền thì chọn, chạm giữa lòng ô thì không (còn để kéo biểu đồ)
      await p.touchscreen.tap(200, 440); await cho(250); const c1 = await chon(); await p.touchscreen.tap(200, 400); await cho(250); const c2 = await chon(); dung('chạm giữa lòng ô: không chọn; chạm viền: chọn', !c1 && c2, c1 + ' ' + c2);
      await bo(); const t0 = await p.evaluate(() => document.querySelector('#bAuto').getAttribute('aria-pressed')); await keo(200, 440, 240, 440); await cho(200); dung('chưa chọn mà kéo trong lòng ô: biểu đồ chạy, ô không đổi', JSON.stringify(await hinh()) === JSON.stringify(h) && t0 === 'true' && (await p.getAttribute('#bAuto', 'aria-pressed')) === 'false'); await p.tap('#bAuto'); await cho(400);
      // đổi màu, nét khi đang chọn
      await p.touchscreen.tap(200, 400); await cho(250); await p.tap('#nets [data-w="3.5"]'); await p.tap('#selbar [data-color=teal]'); await cho(150); h = await hinh(); dung('đang chọn thì đổi được màu và độ dày nét', chu(h[0]) === 'rect teal 3.5', chu(h[0])); await chup(p, '111-o-chu-nhat-mau');
      // kéo từng góc, mỗi góc chỉ đổi đúng hai cạnh của nó
      const sai = [], goc = [['a', 140, 400], ['b', 260, 480], ['ab', 140, 480], ['ba', 260, 400]];
      for (const [ten, x, y] of goc) { const o = (await hinh())[0]; await keo(x, y, x + (x < 200 ? -30 : 30), y + (y < 440 ? -24 : 24)); const m = (await hinh())[0], T = ten === 'a' || ten === 'ab' ? 'a' : 'b', P = ten === 'a' || ten === 'ba' ? 'a' : 'b', kT = T === 'a' ? 'b' : 'a', kP = P === 'a' ? 'b' : 'a', trai = o.a.t < o.b.t ? 'a' : 'b';
        if (!(m[kT].t === o[kT].t && m[kP].p === o[kP].p && m[T].t !== o[T].t && m[P].p !== o[P].p && (m[T].t < o[T].t) === (T === trai) && Math.abs(m.a.p - m.b.p) > Math.abs(o.a.p - o.b.p))) sai.push(ten + ' ' + JSON.stringify([o.a, o.b, m.a, m.b])); await p.tap('#bUndo'); await cho(200); await p.touchscreen.tap(200, 400); await cho(250); }
      dung('kéo từng góc trong bốn góc: đúng hai cạnh của góc đó chạy theo, hai cạnh kia đứng yên', !sai.length, sai.join(' ; ') || undefined);
      const o = (await hinh())[0]; await keo(200, 440, 200, 500); const m = (await hinh())[0]; dung('đang chọn thì kéo lòng ô là dời cả ô', m.a.t === o.a.t && m.a.p < o.a.p && Math.abs((o.a.p - o.b.p) - (m.a.p - m.b.p)) < 1e-6 * o.a.p, [o.a.p, m.a.p].join(' → ')); await p.tap('#bUndo'); await cho(200); dung('hoàn tác', JSON.stringify((await hinh())[0]) === JSON.stringify(o));
      // kéo một phát; quá mỏng thì bỏ; ô kế tiếp lại mảnh nhất, màu cam; vẽ được ở ô MACD
      await bo(); await p.tap('[data-tool=rect]'); await keo(120, 360, 220, 361); await cho(200); const n1 = (await hinh()).length; await p.tap('[data-tool=rect]'); await keo(120, 330, 220, 370); h = await hinh(); dung('kéo một phát cũng được, ô mới lại mảnh nhất, màu cam; kéo ra ô dẹp lép thì bỏ', n1 === 1 && h.length === 2 && chu(h[1]) === 'rect amber 1', n1 + ' ' + h.map(chu).join(' | '));
      await bo(); const q = await p.evaluate(() => { const r = [...document.querySelectorAll('#chart tr')].filter(r => r.offsetHeight > 50)[1].getBoundingClientRect(); return [r.top, r.height]; }); await p.tap('[data-tool=rect]'); await keo(120, q[0] + q[1] * .35, 220, q[0] + q[1] * .8); h = await hinh(); dung('vẽ được ở ô MACD', h.length === 3 && h[2].pane === 'm', h[2] && h[2].pane);
      await p.tap('#bDel'); await cho(200); dung('xóa hình đang chọn', (await hinh()).length === 2); const truoc = JSON.stringify(await hinh()); await p.reload(); await xong(p); await cho(700); dung('mở lại app: ô còn nguyên màu, nét, chỗ', JSON.stringify(await hinh()) === truoc && chu((await hinh())[0]) === 'rect teal 3.5'); await p.tap('[data-tf="1w"]'); await cho(500); await chup(p, '112-o-chu-nhat-tuan'); sach('nhóm 18, điện thoại', p); await c.close();
    };
    const laptop = async () => {
      const { c, p, hinh, anhO, khac, R } = await mo(LAP), keo = async (x0, y0, x1, y1) => { await p.mouse.move(x0, y0); await p.mouse.down(); await p.mouse.move((x0 + x1) / 2, (y0 + y1) / 2, { steps: 4 }); await p.mouse.move(x1, y1, { steps: 4 }); await p.mouse.up(); await cho(150); };
      await p.click('[data-tool=rect]'); await keo(500, 200, 700, 300); let h = await hinh(); dung('laptop: kéo chuột là có ô', h.length === 1 && chu(h[0]) === 'rect amber 1' && h[0].a.t < h[0].b.t && h[0].a.p > h[0].b.p); await chup(p, '113-laptop-o-chu-nhat');
      await p.keyboard.press('Escape'); await p.mouse.move(1430, 850); await cho(200); const a1 = await anhO(); await p.click('#bUndo'); await p.mouse.move(1430, 850); await cho(200); const a0 = await anhO(), k = await khac(a0, a1); await p.click('[data-tool=rect]'); await keo(500, 200, 700, 300); await p.keyboard.press('Escape'); h = await hinh(); dung('laptop: ô nằm đúng chỗ kéo (nhích theo nến gần nhất)', gan(k.x + R[0], 500, 6) && gan(k.x + k.w + R[0], 700, 6) && gan(k.y + R[1], 200, 2) && gan(k.y + k.h + R[1], 300, 2), JSON.stringify(k));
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
          if (!/^[A-Za-z0-9+/]+=*$/.test(e.content) || e.content.length > 60000 || e.tags.length !== 1 || !/^[0-9a-f]{16}$/.test(e.tags[0][1]) || Math.abs(e.created_at - Date.now() / 1000) > 60) T.xau.push('gói lạ ' + JSON.stringify(e).slice(0, 200));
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
    const may1 = async (T, o = {}, kho = {}, url = '', truoc) => {
      const C = choGia(), [c, p] = await moi(C, { viewport: { width: 384, height: 832 }, ...o }); await noiTram(T, c); if (truoc) await c.addInitScript(truoc);
      await c.addInitScript(l => { if (location.protocol === 'about:') return; localStorage.setItem('trading-app:an-dong-cai', '1'); for (const k in l) if (localStorage.getItem(k) === null) localStorage.setItem(k, l[k]); }, kho);
      await p.goto(URL0 + url); await xong(p); await cho(700); return { C, c, p, T };
    };
    const rieng = (them = {}, p = {}) => JSON.stringify({ v: 2, def: 2, sym: 'btc', magnet: false, per: { btc: { tf: '1d', type: 'candle', show: { m: true, ml: false, rsi: true, vol: false, atr: true, dots: true, e13: true, imp: true, pk: true, tp: true, ...them }, p } } });
    const net = (id, a, b, them) => ({ id, type: 'line', pane: 'price', a: { t: giay(a[0]), p: a[1] }, b: { t: giay(b[0]), p: b[1] }, color: 'amber', w: 1, ...them });
    const hinh = (p, s = '') => p.evaluate(k => (JSON.parse(localStorage.getItem(k)) || { items: [] }).items, KD + s), ten = async (p, s) => (await hinh(p, s)).map(d => d.id).sort().join(' '), roi = (f, ms = 9000) => { const t = Date.now(); const thu = async () => { for (;;) { if (await f()) return true; if (Date.now() - t > ms) return false; await cho(120); } }; return thu(); };
    const chu = p => p.locator('#dbO').innerText().then(s => s.replace(/\s+/g, ' ')), nut = (p, s) => cham1(p, p.locator('#dbO button', { hasText: s }).first()), dong = async p => { await p.keyboard.press('Escape'); await cho(120); };
    const moDB = async p => { if (!(await p.locator('#pSet').isVisible())) await cham1(p, '#bSet'); await cho(150); if (!(await p.locator('#dbO').isVisible())) await cham1(p, '#pSet [data-g=db] > summary'); await cho(400); };
    const tao = async p => { await moDB(p); await nut(p, 'Tạo mã ghép'); await p.locator('.dbm').waitFor({ timeout: 8000 }); await cho(300); return (await p.locator('.dbm').innerText()).trim(); };
    const nhap = async (p, ma) => { await moDB(p); await nut(p, 'Nhập mã'); await p.fill('.dbf input', ma); await nut(p, 'Ghép'); };
    const ghepXong = p => roi(async () => /Đã ghép với/.test(await chu(p)), 12000);
    const giong = async (a, b) => { const l = async p => { const o = await p.evaluate(([k, d]) => [JSON.parse(localStorage.getItem(k)), ...['', ':xau'].map(s => (JSON.parse(localStorage.getItem(d + s)) || { items: [] }).items)], [K2, KD]); for (const s in o[0].per) { delete o[0].per[s].tf; delete o[0].per[s].o.lg; } return JSON.stringify([o[0].per, o[0].magnet, ...o.slice(1).map(x => x.map(d => JSON.stringify(d)).sort())]); }; return (await l(a)) === (await l(b)); };
    // laptop A tạo mã, điện thoại B nhập mã, xong thì đóng bảng ở cả hai máy
    const cap = async (T, khoA, khoB) => { const [A, B] = await Promise.all([may1(T, LAP, khoA), may1(T, {}, khoB)]), ma = await tao(A.p); await nhap(B.p, ma); const x = await ghepXong(B.p), y = await ghepXong(A.p); if (!x || !y) dung('ghép được hai máy', false, await chu(A.p) + ' | ' + await chu(B.p)); await dong(A.p); await dong(B.p); return [A, B, ma]; };
    const keoChuot = async (p, x0, y0, x1, y1) => { await p.mouse.move(x0, y0); await p.mouse.down(); await p.mouse.move((x0 + x1) / 2, (y0 + y1) / 2, { steps: 3 }); await p.mouse.move(x1, y1, { steps: 3 }); await p.mouse.up(); await cho(120); };
    const het = async (ten, T, ...M) => { dung(ten + ': máy chủ chỉ thấy gói đã khóa mã, đúng chữ ký, đúng khuôn', !T.xau.length, T.xau.slice(0, 3).join(' ; ') || undefined); for (const m of M) { sach(ten, m.p); await m.c.close(); } };

    // ghép bằng cách gõ mã; hai bên đều có sẵn hình, thông số khác nhau
    const ghep = async () => {
      const T = tram(), [A, B] = await Promise.all([
        may1(T, LAP, { [K2]: rieng({ vol: true }, { rsi: 21 }), [KD]: JSON.stringify({ items: [net('a1', ['2026-10-01', 80000], ['2026-11-01', 90000])] }) }),
        may1(T, {}, { [K2]: rieng({ rsi: false, dots: false }, { rsi: 9 }), [KD]: JSON.stringify({ items: [net('b1', ['2026-10-10', 70000], ['2026-11-10', 60000], { type: 'arrow', color: 'red', w: 3.5 }), { ...net('cu', ['2026-09-01', 1], ['2026-09-09', 2]), pane: 'f' }] }), [KD + ':xau']: JSON.stringify({ items: [net('v1', ['2026-10-01', 4000], ['2026-11-01', 4100])] }) })]);
      await moDB(A.p); dung('chưa bật: không nối máy chủ nào, dòng Đồng bộ ghi chưa bật', !T.noi.size && !T.goi.length && /tự đổi theo/.test(await chu(A.p))); await cham1(A.p, '#pSet [data-g=db] > summary'); await cho(200); dung('thu gọn lại: ghi chưa bật', (await A.p.locator('#pSet [data-g=db] .gs').innerText()) === 'chưa bật');
      const ma = await tao(A.p); await chup(A.p, '120-dong-bo-laptop-ma'); dung('tạo mã: 12 ký tự chia ba cụm, có mã QR, chữ không lẫn (không I, L, O, U)', /^[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/.test(ma) && await A.p.locator('.dbqr svg').isVisible() && await A.p.evaluate(() => { const r = document.querySelector('.dbqr svg').getBoundingClientRect(), q = document.querySelector('#pSet').getBoundingClientRect(); return r.width >= 180 && q.bottom <= innerHeight; }), ma);
      await moDB(B.p); await chup(B.p, '121-dong-bo-dien-thoai'); await nut(B.p, 'Nhập mã'); const sai = ma.slice(0, -1) + (ma.endsWith('7') ? '8' : '7'); await B.p.fill('.dbf input', sai); await nut(B.p, 'Ghép'); await cho(300); dung('gõ sai một ký tự: báo ngay, chữ đã gõ còn đó để sửa', /Mã chưa đúng/.test(await chu(B.p)) && (await B.p.inputValue('.dbf input')) === sai, await chu(B.p)); await chup(B.p, '122-ma-sai');
      await B.p.fill('.dbf input', ma.toLowerCase().replace(/-/g, ' ')); await nut(B.p, 'Ghép'); const x = await ghepXong(B.p), y = await ghepXong(A.p); await chup(B.p, '123-da-ghep'); await chup(A.p, '124-laptop-da-ghep'); dung('gõ mã chữ thường, cách rời cũng được; hai máy đều báo đã ghép, đúng tên máy kia', x && y && /Đã ghép với máy tính/.test(await chu(B.p)) && /Đã ghép với điện thoại/.test(await chu(A.p)), await chu(A.p) + ' | ' + await chu(B.p));
      await roi(async () => (await ten(A.p)) === 'a1 b1' && (await ten(A.p, ':xau')) === 'v1'); dung('hình vẽ hai bên gộp lại, cả BTC lẫn vàng; hình cũ đã ẩn vẫn nằm yên ở máy của nó', (await ten(A.p)) === 'a1 b1' && (await ten(B.p)) === 'a1 b1 cu' && (await ten(A.p, ':xau')) === 'v1' && (await ten(B.p, ':xau')) === 'v1', await ten(A.p) + ' | ' + await ten(B.p));
      dung('chỉ báo, thông số lấy theo máy tạo mã, thấy ngay trên biểu đồ', (await dangBat(B.p)) === 'atr dots e13 imp m pk rsi tp vol' && (await dangBat(A.p)) === (await dangBat(B.p)) && (await soRSI(B.p)) === '21' && (await soRSI(A.p)) === '21' && (await B.p.inputValue('#p_r0')) === '21', await dangBat(B.p) + ' ' + await soRSI(B.p));
      dung('bảng Thông số đang mở mà máy kia đổi: dòng nào bật lên trên, dòng nào tắt xuống nhóm', await B.p.evaluate(() => [...document.querySelectorAll('#mucBat > .psec')].filter(e => !e.hidden).map(e => e.dataset.g).join(' ')) === 'pk m rsi atr tp dots e13 imp vol year' && !(await B.p.locator('#pSet [data-g=tat]').isVisible()));
      await roi(async () => /Lần đồng bộ gần nhất: \d\d:\d\d/.test(await chu(B.p))); dung('có ghi giờ đồng bộ gần nhất; dòng thu gọn cũng ghi', /gần nhất: \d\d:\d\d\./.test(await chu(B.p)) && await (async () => { await cham1(B.p, '#pSet [data-g=db] > summary'); await cho(250); return /^đã ghép, \d\d:\d\d$/.test(await B.p.locator('#pSet [data-g=db] .gs').innerText()); })());
      await moDB(A.p); await nut(A.p, 'Hiện mã ghép'); await cho(400); dung('xem lại được mã để ghép thêm máy khác', (await A.p.locator('.dbm').innerText()).trim() === ma); const n = T.goi.length; await A.p.reload(); await B.p.reload(); await xong(A.p); await xong(B.p); await cho(7000); await moDB(A.p); dung('mở lại app: vẫn ghép; không sửa gì thì không gởi gì', /Đã ghép với điện thoại/.test(await chu(A.p)) && T.goi.length === n && await (async () => { await roi(async () => /gần nhất/.test(await chu(A.p))); return /gần nhất/.test(await chu(A.p)); })(), T.goi.length - n + ' gói ; ' + await chu(A.p));
      await het('nhóm 19, ghép', T, A, B);
    };

    // chỉnh bên này, bên kia đổi theo
    const chinh = async () => {
      const T = tram(), [A, B] = await cap(T), a = A.p, b = B.p, keo = await keoVoi(B.c, b), lau = []; const cung = async (viec, f) => { const t = Date.now(), ok = await roi(f); lau.push(Date.now() - t); dung(viec, ok); };
      await chiBao(b, 'rsi'); await cung('điện thoại tắt RSI: laptop mất ô RSI', async () => !/RSI/.test(await chuThich(a)) && (await dangBat(a)) === 'atr dots e13 imp m pk tp');
      await chiBao(a, 'rsi'); await chiBao(a, 'vol'); await cung('laptop bật RSI, khối lượng: điện thoại hiện theo', async () => (await dangBat(b)) === 'atr dots e13 imp m pk rsi tp vol' && /RSI/.test(await chuThich(b)) && /Khối lượng/.test(await chuThich(b))); await chiBao(a, 'vol');
      await a.click('#bSet'); await a.click('#pSet [data-g=rsi] .gs'); await cho(200); await a.fill('#p_r0', '10'); await a.fill('#p_r1', '80'); await cho(500); await a.click('#pClose'); await cung('laptop đổi số RSI: điện thoại đổi theo', async () => (await soRSI(b)) === '10' && await b.evaluate(k => JSON.parse(localStorage.getItem(k)).per.btc.p.ob === 80, K2));
      await a.click('[data-tool=rect]'); await keoChuot(a, 600, 200, 760, 300); const o = (await hinh(a))[0]; await cung('laptop vẽ ô chữ nhật: điện thoại có đúng ô đó', async () => JSON.stringify(await hinh(b)) === JSON.stringify([o])); await a.click('#selbar [data-color=red]'); await a.click('#nets [data-w="3.5"]'); await cung('laptop đổi màu, đổi nét: điện thoại đổi theo', async () => { const h = (await hinh(b))[0]; return h.color === 'red' && h.w === 3.5; }); await chup(b, '125-o-tu-laptop'); await a.keyboard.press('Escape');
      await b.tap('[data-tool=hline]'); await b.touchscreen.tap(200, 300); await cho(200); const n = (await hinh(b)).find(d => d.type === 'hline'); await cung('điện thoại kẻ đường ngang: laptop có', async () => (await hinh(a)).some(d => d.id === n.id)); await keo(200, 300, 200, 360); const n2 = (await hinh(b)).find(d => d.id === n.id); await cung('điện thoại dời đường ngang: laptop dời theo', async () => n2.a.p < n.a.p && JSON.stringify((await hinh(a)).find(d => d.id === n.id)) === JSON.stringify(n2));
      // hoàn tác ở máy này chỉ lùi việc của máy này
      await a.click('#bUndo'); await cho(200); const u = await hinh(a); dung('laptop hoàn tác: lùi việc đổi nét của laptop, đường ngang của điện thoại còn nguyên', u.length === 2 && u.find(d => d.id === o.id).w === 1 && JSON.stringify(u.find(d => d.id === n.id)) === JSON.stringify(n2), JSON.stringify(u.map(d => d.type + ' ' + d.color + ' ' + d.w))); await cung('điện thoại cũng về nét cũ', async () => (await hinh(b)).find(d => d.id === o.id).w === 1);
      await b.tap('#bDel'); await cho(150); await cung('điện thoại xóa đường ngang: laptop mất theo', async () => (await ten(a)) === o.id); await a.click('#bUndo'); await a.click('#bUndo'); await cho(200); dung('laptop hoàn tác tiếp: không làm sống lại hình máy kia đã xóa', !(await hinh(a)).some(d => d.id === n.id), await ten(a)); await cung('hai máy vẫn y như nhau', () => giong(a, b));
      await a.click('[data-tool=line]'); await keoChuot(a, 500, 250, 650, 300); await a.click('[data-tool=arrow]'); await keoChuot(a, 520, 350, 680, 320); await a.keyboard.press('Escape'); await cung('vẽ liền hai hình: điện thoại đủ cả', async () => (await hinh(b)).length === (await hinh(a)).length && (await hinh(b)).length >= 2);
      await b.tap('#bClear'); await cho(100); await b.tap('#bClear'); await cho(200); await cung('điện thoại xóa tất cả: laptop trống', async () => !(await hinh(a)).length); await b.tap('#bUndo'); await cung('điện thoại hoàn tác: laptop có lại', async () => (await hinh(a)).length >= 2 && await giong(a, b));
      await a.click('[data-type=line]'); await a.click('#bLog'); await a.click('#bMag'); await cung('kiểu biểu đồ đường, thang log, nam châm: đổi theo', async () => (await b.getAttribute('[data-type=line]', 'aria-pressed')) === 'true' && (await b.getAttribute('#bLog', 'aria-pressed')) === 'true' && (await b.getAttribute('#bMag', 'aria-pressed')) === 'true');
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
      await a.goto('about:blank'); await b.tap('#bClear'); await cho(100); await b.tap('#bClear'); await cho(100); await an(b, true); await cho(2500); dung('vừa sửa xong cất điện thoại ngay: vẫn kịp gởi, rồi thôi nối', T.noi.size === 0 && Object.values(T.kho).some(k => k.size === 2), T.noi.size); await a.goto(URL0); await xong(a); dung('laptop mở lại: hình đã xóa ở điện thoại không sống lại', await roi(async () => !(await hinh(a)).length)); await an(b, false); dung('mở điện thoại lên: nối lại ngay', await roi(async () => T.noi.size >= 8, 5000), T.noi.size);
      await het('nhóm 19, mất mạng', T, A, B);
    };

    // các đường ghép khác: đường dẫn trong mã QR, máy ảnh; mã không có ai; tắt đồng bộ
    const duong = async () => {
      const T = tram(), A = await may1(T, LAP), ma = await tao(A.p), B = await may1(T, {}, {}, '#ghep=' + ma); await cho(300);
      dung('mở app từ đường dẫn trong mã QR: hỏi lại, chưa ghép ngay; đường dẫn hết phần mã', /Ghép máy này với máy đang hiện mã/.test(await chu(B.p)) && (await chu(B.p)).includes(ma) && !(await B.p.evaluate(() => location.hash)) && !(await B.p.evaluate(k => localStorage.getItem(k), KB) || '').includes(ma.replace(/-/g, '')), await chu(B.p)); await chup(B.p, '127-hoi-ghep'); dung('chỉ mở phần đồng bộ, nhóm Đang tắt vẫn thu gọn', (await B.p.evaluate(() => [...document.querySelectorAll('#pSet details[open]')].map(d => d.dataset.g).join(' '))) === 'db'); await nut(B.p, 'Ghép'); dung('đồng ý thì ghép', await ghepXong(B.p) && await ghepXong(A.p)); await dong(B.p); await dong(A.p);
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
      const T = tram({ rac: true }), [A, B] = await cap(T), a = A.p, b = B.p; await b.tap('[data-tool=hline]'); await b.touchscreen.tap(200, 300); await cho(200); const n = (await hinh(b))[0]; dung('máy chủ gởi kèm tin rác: vẫn chạy', await roi(async () => (await hinh(a)).length === 1));
      const cdp = await B.c.newCDPSession(b), cham = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] }); await cham('touchStart', 200, 300); for (let i = 1; i <= 5; i++) { await cham('touchMove', 200, 300 + i * 6); await cho(16); } await chiBao(a, 'rsi'); await a.click('[data-tool=line]'); await keoChuot(a, 500, 250, 650, 300); await a.keyboard.press('Escape'); await cho(2200); const giua = await dangBat(b), hb = (await hinh(b)).length; for (let i = 6; i <= 10; i++) { await cham('touchMove', 200, 300 + i * 6); await cho(16); } await cham('touchEnd'); await cho(200);
      dung('tay đang kéo hình trên điện thoại: chưa đổi gì dưới tay, thả ra mới nhận', giua === MAC && hb === 1 && await roi(async () => !(await dangBat(b)).includes('rsi') && (await hinh(b)).length === 2 && (await hinh(b)).find(d => d.id === n.id).a.p < n.a.p && await giong(a, b)), giua + ' ' + hb);
      // laptop mở hai cửa sổ
      const a2 = await A.c.newPage(); a2.loi = []; a2.on('pageerror', e => a2.loi.push(String(e))); await a2.goto(URL0); await xong(a2); await cho(800); await a2.click('[data-tool=rect]'); await keoChuot(a2, 600, 200, 760, 300); await a2.keyboard.press('Escape'); const du = 3; dung('laptop mở hai cửa sổ: vẽ ở cửa sổ này, cửa sổ kia và điện thoại đều có', await roi(async () => (await a.evaluate(() => document.querySelector('#bClear').disabled)) === false && (await hinh(b)).length === du)); await a.click('[data-tool=line]'); await keoChuot(a, 520, 380, 700, 360); await a.keyboard.press('Escape'); dung('rồi vẽ ở cửa sổ kia: không đè mất hình của cửa sổ này', await roi(async () => (await hinh(b)).length === du + 1 && (await hinh(a)).length === du + 1), (await hinh(a)).length + ' ' + (await hinh(b)).length);
      await a2.click('[data-tool=arrow]'); await keoChuot(a2, 420, 380, 480, 330); await a2.keyboard.press('Escape'); await cho(200); await a.click('[data-tool=arrow]'); await keoChuot(a, 380, 380, 440, 330); await a.keyboard.press('Escape'); dung('hai cửa sổ vẽ sát nhau: đủ cả hai', await roi(async () => (await hinh(b)).length === du + 3 && (await hinh(a)).length === du + 3), (await hinh(a)).length + ' ' + (await hinh(b)).length); sach('nhóm 19, cửa sổ thứ hai', a2); await het('nhóm 19, chuyện khó', T, A, B);
    };
    await phan(19, { ghep, chinh, mang, duong, le, kho });
  };

  await Promise.all([nhom1, nhom2, nhom3, nhom4, nhom5, nhom6, nhom7, nhom8, nhom9, nhom10, nhom11, nhom12, nhom13, nhom14, nhom15, nhom16, nhom17, nhom18, nhom19].filter(f => !CHI.length || CHI.includes(f.name.slice(4))).map(f => f().catch(e => dung(f.name + ' chạy hết', false, e.message.split('\n')[0]))));
  await b.close(); may.close();
  console.log(hong ? `\n${hong} mục hỏng` : '\nĐạt hết');
  process.exit(hong ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
