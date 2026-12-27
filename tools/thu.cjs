// Thử app trên Chrome thật, cỡ màn hình Samsung S24 (360 x 780, cảm ứng).
// Chạy: NODE_PATH=$(npm root -g) node tools/thu.cjs [thư mục ảnh]
// Binance Futures được đóng giả (route) vì máy thử có thể không vào được; kho data.binance.vision và giá giao ngay ở nhóm 5 thì gọi thật.
// Mỗi nhóm có trình duyệt riêng, chợ giả riêng, chạy song song.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const DOCS = path.join(__dirname, '..', 'docs'), ANH = process.argv[2] || null, DAY = 86400;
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
const goc = { BTCUSDT: JSON.parse(fs.readFileSync(DOCS + '/data/btcusdt-1d.json')), XAUUSDT: JSON.parse(fs.readFileSync(DOCS + '/data/xauusdt-1d.json')) };
goc.XAUTUSDT = goc.XAUUSDT;
// fapi, www: hai cửa Futures; spot: giá giao ngay. ok: trả lời; chan: mã 451; dut: đứt mạng; treo: không trả lời; hong: trả về rác; that: gọi thật
const choGia = () => ({ now: Math.floor(Date.now() / 1000), buoc: 0, goi: [], fapi: 'ok', www: 'ok', spot: 'ok', tre: 0 });
function nen(C, sym, t) {
  const g = goc[sym].rows, i = (t - g[0][0]) / DAY;
  if (i < g.length) return g[i];
  const c0 = g[g.length - 1][4], k = i - g.length, o = c0 * (1 + 0.004 * k), chay = t + DAY > C.now;
  const c = chay ? o * (1.003 + 0.001 * C.buoc) : o * 1.012;
  return [t, o, Math.max(o, c) * 1.004, o * 0.996, c, chay ? 111 + C.buoc : 99999].map((x, j) => j ? +x.toFixed(2) : x);
}
async function traLoi(C, cua, route) {
  const u = new URL(route.request().url()), sym = u.searchParams.get('symbol'), from = +u.searchParams.get('startTime') / 1000, lim = +u.searchParams.get('limit'), kieu = C[cua];
  C.goi.push({ cua, sym, from, lim, luc: Date.now() });
  if (kieu === 'that') return route.continue();
  if (kieu === 'chan') return route.fulfill({ status: 451, headers: { 'access-control-allow-origin': '*' }, body: '{}' });
  if (kieu === 'dut') return route.abort('connectionfailed');
  if (kieu === 'treo') return;
  const out = [], he = cua === 'spot' ? 0.99 : 1;      // giá giao ngay giả thấp hơn đúng 1%
  for (let t = from; t <= C.now && out.length < lim; t += DAY) { const r = nen(C, sym, t); out.push([t * 1000, ...r.slice(1).map(x => String(x * he)), (t + DAY) * 1000 - 1]); }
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
    const p = await c.newPage(); p.loi = [];
    p.on('pageerror', e => p.loi.push(String(e)));
    return [c, p];
  };
  const chup = async (p, ten) => { if (ANH) await p.screenshot({ path: path.join(ANH, ten + '.png') }); };
  const tx = p => p.locator('#updTx').innerText();
  const luu = (p, s) => p.evaluate(k => JSON.parse(localStorage.getItem('trading-app:nen:v1:' + k)), s);
  const cho1 = (p, f, arg, ms = 9000) => p.waitForFunction(f, arg, { timeout: ms }).then(() => true, () => false);
  const xong = p => cho1(p, () => document.querySelector('#load').hidden && !document.querySelector('#upd').classList.contains('busy') && /\d\d:\d\d:\d\d|chưa có|tạm tính/.test(document.querySelector('#updTx').textContent), null, 20000);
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
  const dangBat = p => p.evaluate(() => [...document.querySelectorAll('#pInd [data-show][aria-checked=true]')].map(b => b.dataset.show).sort().join(' '));   // các chỉ báo đang bật
  const chuThich = p => p.evaluate(() => [...document.querySelectorAll('.lg .lr')].map(r => r.firstChild.textContent).join(' | '));                        // tên các dòng chú thích
  const MAC = 'atr dots m rsi';                                                                                                                         // mặc định: kênh ATR, chấm SL, MACD trung bình, RSI
  const sach = (ten, p) => dung(ten + ': không lỗi mã', p.loi.length === 0, p.loi.length ? p.loi.join(' | ') : undefined);

  /* 1. mở app, đổi mã, đổi khung, các bảng, vẽ bằng cảm ứng, phát lại */
  const nhom1 = async () => {
    const C = choGia(), [c, p] = await moi(C), hom = ngay(C.now);
    await p.goto(URL0); await xong(p); await cho(1500);
    dung('mở lần đầu: có nến hôm nay', (await tx(p)).includes(vn(C.now)), await tx(p));
    const s = await luu(p, 'btc');
    dung('giữ trong máy, hôm qua là nến đóng gần nhất', s.closed === hom - DAY && s.src === 'binance');
    dung('hỏi Binance từ đúng nến đã đóng gần nhất', C.goi[0].cua === 'fapi' && C.goi[0].from === goc.BTCUSDT.last_closed);
    dung('lấy cả vàng', !!(await luu(p, 'xau')));
    dung('mặc định chỉ hiện RSI, MACD, kênh ATR, chấm SL', (await dangBat(p)) === MAC, await dangBat(p));
    dung('không tràn ngang', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const nut = await p.locator('#upd .xoay').boundingBox(), dong = await p.locator('#updTx').evaluate(e => e.scrollWidth <= e.clientWidth + 1);
    dung('nút xoay tròn, đủ to để chạm, dòng cập nhật không bị cắt', nut.width === nut.height && nut.width >= 30 && nut.x + nut.width <= 360 && dong, `${nut.width} x ${nut.height}`);
    await chup(p, '1-btc');
    await p.tap('[data-sym=xau]'); await cho(900); await chup(p, '2-vang');
    dung('đổi sang vàng', (await p.locator('.lg .tt').first().innerText()).includes('XAUUSDT.P'));
    for (const tf of ['1w', '1M', '1d']) { await p.tap(`[data-tf="${tf}"]`); await cho(500); if (tf === '1w') await chup(p, '3-vang-tuan'); }
    await p.tap('[data-sym=btc]'); await cho(700);

    await p.tap('#bInd'); await cho(200); await chup(p, '4-chi-bao');
    dung('mở bảng Chỉ báo', await p.locator('#pInd').isVisible());
    await p.keyboard.press('Escape'); await cho(200);
    dung('đóng bảng bằng nút Quay lại (Esc)', !(await p.locator('#pInd').isVisible()));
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
    await p.tap('[data-tool=order]'); await p.touchscreen.tap(200, 250); await cho(200); await p.touchscreen.tap(200, 310); await cho(300);
    h = await hinh();
    dung('đặt lệnh Entry, SL', h.some(d => d.type === 'order'));
    await chup(p, '7-lenh');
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
    dung('fapi bị chặn: lấy số thật qua www.binance.com', (await luu(p, 'btc')).src === 'binance' && C.goi.some(g => g.cua === 'www') && !C.goi.some(g => g.cua === 'spot') && await p.locator('#upd.warn').count() === 0, await tx(p));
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
    dung('đủ ngày tới hôm nay, cả vàng', cuoi[0] === hom && x.rows[x.rows.length - 1][0] === hom && s.rows.every((r, i, a) => !i || r[0] - a[i - 1][0] === DAY), `BTC ${cuoi[4]}, vàng ${x.rows[x.rows.length - 1][4]}`);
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

  /* 7. mặc định chỉ hiện RSI, MACD, kênh ATR, chấm SL; máy đang bật thứ khác từ bản cũ thì được đưa về mặc định một lần */
  const nhom7 = async () => {
    const [c, p] = await moi(choGia()), cu = () => ({ tf: '1d', type: 'candle', show: { f: true, m: true, s: false, rsi: true, sma: true, vol: true, atr: true, dots: true, en: true }, p: { rsi: 10 }, o: {}, log: false });
    await c.addInitScript(o => { if (!localStorage.getItem('btcusdt-binance-chart:v2')) localStorage.setItem('btcusdt-binance-chart:v2', o); }, JSON.stringify({ v: 2, sym: 'btc', magnet: false, color: 'red', per: { btc: cu(), xau: cu() } }));
    await p.goto(URL0); await xong(p); await cho(300);
    dung('máy dùng bản cũ: về đúng bốn thứ mặc định', (await dangBat(p)) === MAC, await dangBat(p));
    dung('chú thích không còn Entry, SMA, khối lượng', (await chuThich(p)) === 'BTCUSDT.P · 1D · Binance | Kênh ATR | Chấm SL | MACD trung bình | RSI', await chuThich(p));
    dung('thông số cũ giữ nguyên', (await p.locator('[data-pv=rsi]').textContent()) === '10');
    await p.tap('[data-tf="1M"]'); await cho(300); dung('khung tháng: không có dòng Entry', !/Entry/.test(await chuThich(p)), await chuThich(p)); await p.tap('[data-tf="1d"]'); await cho(300);
    await p.tap('#bInd'); await p.tap('#pInd [data-show=sma]'); await cho(200); await p.keyboard.press('Escape');
    dung('bật SMA trong menu thì hiện', /SMA/.test(await chuThich(p)));
    await p.tap('[data-sym=xau]'); await cho(900); dung('vàng cũng về mặc định', (await dangBat(p)) === MAC, await dangBat(p)); await p.tap('[data-sym=btc]'); await cho(500);
    await p.reload(); await xong(p); await cho(300);
    dung('mở lại: SMA tự bật vẫn còn, không bị đưa về lần nữa', (await dangBat(p)) === MAC + ' sma', await dangBat(p));
    await p.locator('.lg .lr:has-text("SMA") .lb').first().tap(); await cho(300);
    dung('bấm con mắt của SMA: mất hẳn dòng', !/SMA/.test(await chuThich(p)));
    await p.locator('.lg .lr:has-text("Chấm SL") .lb').first().tap(); await cho(300);
    dung('bấm con mắt của chấm SL: còn dòng mờ để bật lại', /Chấm SL/.test(await chuThich(p)) && (await dangBat(p)) === 'atr m rsi');
    sach('nhóm 7', p); await c.close();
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

  await Promise.all([nhom1, nhom2, nhom3, nhom4, nhom5, nhom6, nhom7].map(f => f().catch(e => dung(f.name + ' chạy hết', false, e.message.split('\n')[0]))));
  await b.close(); may.close();
  console.log(hong ? `\n${hong} mục hỏng` : '\nĐạt hết');
  process.exit(hong ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
