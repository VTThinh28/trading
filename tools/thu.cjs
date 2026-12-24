// Thử app trên Chrome thật, cỡ màn hình Samsung S24 (360 x 780, cảm ứng).
// Chạy: NODE_PATH=$(npm root -g) node tools/thu.cjs [thư mục ảnh]
// Binance được đóng giả (route) vì máy thử có thể không vào được Binance; phần dự phòng thì gọi kho data.binance.vision thật.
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

// nến giả nhưng nhất quán: nến đã đóng cố định theo ngày; nến đang chạy có giá đóng riêng
const goc = { BTCUSDT: JSON.parse(fs.readFileSync(DOCS + '/data/btcusdt-1d.json')), XAUUSDT: JSON.parse(fs.readFileSync(DOCS + '/data/xauusdt-1d.json')) };
let NOW = Math.floor(Date.now() / 1000), kieu = 'ok', goi = [];
function nen(sym, t) {
  const g = goc[sym].rows, i = (t - g[0][0]) / DAY;
  if (i < g.length) return g[i];
  const c0 = g[g.length - 1][4], k = i - g.length, o = c0 * (1 + 0.004 * k), cuoi = o * 1.012, chay = t + DAY > NOW;
  const c = chay ? o * 1.003 : cuoi;
  return [t, o, Math.max(o, c) * 1.004, o * 0.996, c, chay ? 111 : 99999].map((x, j) => j ? +x.toFixed(2) : x);
}
async function gia(route) {
  const u = new URL(route.request().url()), sym = u.searchParams.get('symbol'), from = +u.searchParams.get('startTime') / 1000, lim = +u.searchParams.get('limit');
  goi.push({ sym, from, lim, kieu });
  if (kieu === 'chan') return route.fulfill({ status: 451, headers: { 'access-control-allow-origin': '*' }, body: '{}' });
  if (kieu === 'dut') return route.abort('connectionfailed');
  if (kieu === 'hong') return route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: '[[1,"x"]]' });
  const out = [];
  for (let t = from; t <= NOW && out.length < lim; t += DAY) { const r = nen(sym, t); out.push([t * 1000, ...r.slice(1).map(String), (t + DAY) * 1000 - 1]); }
  return route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: JSON.stringify(out) });
}
(async () => {
  await new Promise(r => may.listen(0, '127.0.0.1', r));
  const URL0 = `http://localhost:${may.address().port}/trading/`;
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined });
  const moi = async (o = {}) => {
    const c = await b.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'vi-VN', timezoneId: 'Asia/Ho_Chi_Minh', userAgent: 'Mozilla/5.0 (Linux; Android 16; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Mobile Safari/537.36', ...o });
    await c.route('https://fapi.binance.com/**', gia);
    const p = await c.newPage(); p.loi = [];
    p.on('pageerror', e => p.loi.push(String(e)));
    return [c, p];
  };
  const chup = async (p, ten) => { if (ANH) await p.screenshot({ path: path.join(ANH, ten + '.png') }); };
  const tx = p => p.locator('#updTx').innerText();
  const luu = (p, s) => p.evaluate(k => JSON.parse(localStorage.getItem('trading-app:nen:v1:' + k)), s);
  const xong = p => p.waitForFunction(() => document.querySelector('#load').hidden && !document.querySelector('#upd').classList.contains('busy') && document.querySelector('#updTx').textContent);
  const vn = t => { const d = new Date(t * 1000); return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`; };

  // 1. mở lần đầu, Binance trả lời
  let [c, p] = await moi();
  await p.goto(URL0); await xong(p); await cho(1500);
  dung('mở lần đầu: có nến hôm nay', (await tx(p)).includes(vn(NOW)), await tx(p));
  let s = await luu(p, 'btc');
  dung('giữ trong máy, hôm qua là nến đóng gần nhất', s.closed === Math.floor(NOW / DAY) * DAY - DAY && s.src === 'binance');
  dung('hỏi Binance từ đúng nến đã đóng gần nhất', goi[0].from === goc.BTCUSDT.last_closed, JSON.stringify(goi[0]));
  dung('lấy cả vàng', !!(await luu(p, 'xau')));
  dung('không tràn ngang', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await chup(p, '1-btc');
  await p.tap('[data-sym=xau]'); await cho(900); await xong(p); await chup(p, '2-vang');
  dung('đổi sang vàng', (await p.locator('.lg .tt').first().innerText()).includes('XAUUSDT.P'));
  for (const tf of ['1w', '1M', '1d']) { await p.tap(`[data-tf="${tf}"]`); await cho(500); if (tf === '1w') await chup(p, '3-vang-tuan'); }
  await p.tap('[data-sym=btc]'); await cho(700);

  // 2. bảng bật lên, nút Quay lại
  await p.tap('#bInd'); await cho(200); await chup(p, '4-chi-bao');
  dung('mở bảng Chỉ báo', await p.locator('#pInd').isVisible());
  await p.keyboard.press('Escape'); await cho(200);
  dung('đóng bảng bằng nút Quay lại (Esc)', !(await p.locator('#pInd').isVisible()));
  await p.tap('#bSet'); await cho(250); await chup(p, '5-thong-so');
  dung('bảng Thông số vừa màn hình', await p.evaluate(() => { const r = document.querySelector('#pSet').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; }));
  await p.tap('#pClose'); await p.tap('#bHelp'); await cho(250); await chup(p, '6-huong-dan'); await p.tap('#hClose');

  // 3. vẽ bằng cảm ứng: chạm đầu chỉ chọn, chọn rồi mới kéo
  const cdp = await c.newCDPSession(p);
  const keo = async (x0, y0, x1, y1) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] });
    for (let i = 1; i <= 8; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * i / 8, y: y0 + (y1 - y0) * i / 8 }] }); await cho(16); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await cho(200);
  };
  const hinh = () => p.evaluate(() => JSON.parse(localStorage.getItem('btcusdt-binance-chart:v1:draw') || '{"items":[]}').items);
  await p.tap('[data-tool=hline]'); await p.touchscreen.tap(180, 230); await cho(200);
  let h = await hinh();
  dung('kẻ đường ngang', h.length === 1 && h[0].type === 'hline');
  const g0 = h[0].a.p;
  await p.touchscreen.tap(120, 330); await cho(200);                 // bỏ chọn
  await keo(200, 230, 200, 290);
  dung('kéo khi chưa chọn: hình đứng yên', (await hinh())[0].a.p === g0);
  await p.touchscreen.tap(200, 230); await cho(250);
  dung('chạm thì chọn hình', await p.locator('#selbar').isVisible());
  await keo(200, 230, 200, 280);
  dung('đã chọn thì kéo được', (await hinh())[0].a.p < g0);
  await p.tap('#bUndo'); await cho(150);
  dung('hoàn tác', (await hinh())[0].a.p === g0);
  await p.tap('[data-tool=order]'); await p.touchscreen.tap(200, 240); await cho(200); await p.touchscreen.tap(200, 300); await cho(300);
  h = await hinh();
  dung('đặt lệnh Entry, SL', h.some(d => d.type === 'order'));
  await chup(p, '7-lenh');
  await p.tap('#bClear'); await cho(100); await p.tap('#bClear'); await cho(200);
  dung('xóa hết phải bấm hai lần', (await hinh()).length === 0);

  // 4. kéo biểu đồ rồi lấy giá mới: đoạn đang xem không nhảy; phát lại vẫn chạy
  await keo(150, 260, 290, 262);
  dung('kéo biểu đồ: chữ auto tắt', (await p.getAttribute('#bAuto', 'aria-pressed')) === 'false');
  goi = []; await p.tap('#upd'); await cho(600); await xong(p);
  dung('bấm dòng cập nhật thì lấy lại', goi.length === 1 && (await p.locator('#hint').innerText()).includes('Đã lấy giá mới'));
  dung('đang kéo tay thì giữ đoạn đang xem', (await p.getAttribute('#bAuto', 'aria-pressed')) === 'false');
  await p.tap('#bAuto'); await cho(300);
  await p.tap('#bReplay'); await cho(200); await p.tap('#rGo'); await cho(300); await p.tap('#rFwd'); await cho(200); await chup(p, '8-phat-lai');
  dung('phát lại', (await p.locator('#rInfo').innerText()).includes('Đóng'));
  await p.tap('#rExit'); await cho(300);
  dung('không lỗi mã', p.loi.length === 0, p.loi.join(' | '));

  // 5. mất mạng: mở lại vẫn xem được
  await p.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 15000 });
  kieu = 'dut'; await c.setOffline(true); await p.reload(); await xong(p); await cho(500);
  dung('mất mạng vẫn mở được, có cảnh báo', (await tx(p)).includes('chưa có giá mới'), await tx(p));
  dung('mất mạng vẫn còn nến lần trước', (await tx(p)).includes(vn(NOW)));
  await chup(p, '9-mat-mang');
  kieu = 'ok'; await c.setOffline(false); await p.waitForFunction(() => document.querySelector('#updTx').textContent.includes('lúc'), null, { timeout: 9000 }).catch(() => {});
  dung('có mạng lại thì tự lấy', (await tx(p)).includes('lúc'), await p.getAttribute('#upd', 'title') + ' ' + JSON.stringify(goi.slice(-2)));

  // 6. ba ngày sau mở lại: nến hôm trước đang chạy phải thay bằng số lúc đóng
  const cu = await luu(p, 'btc'); NOW += 3 * DAY;
  await p.clock.install({ time: NOW * 1000 }); await p.reload(); await xong(p); await cho(800);
  s = await luu(p, 'btc');
  const t0 = Math.floor((NOW - 3 * DAY) / DAY) * DAY, dong = s.rows.find(r => r[0] === t0), chay = cu.rows.find(r => r[0] === t0);
  dung('ba ngày sau: đủ ngày, liền nhau', s.rows.every((r, i, a) => !i || r[0] - a[i - 1][0] === DAY) && s.closed === t0 + 2 * DAY, (await tx(p)));
  dung('nến lúc trước còn đang chạy nay là số lúc đóng', dong[5] === 99999 && chay[5] === 111);
  dung('không lỗi mã (2)', p.loi.length === 0, p.loi.join(' | '));
  await c.close(); NOW -= 3 * DAY;

  // 7. Binance bị chặn: lấy từ kho thật
  kieu = 'chan'; [c, p] = await moi();
  await p.goto(URL0); await xong(p); await cho(500);
  console.log('       kho dự phòng (gọi thật): ' + await tx(p));
  s = await luu(p, 'btc');
  dung('Binance bị chặn: lấy được từ kho thật', !!s && s.src === 'kho', s && vn(s.closed));
  await c.close();

  // 8. số liệu hỏng thì không nhận
  kieu = 'hong'; [c, p] = await moi(); await c.route('https://data.binance.vision/**', r => r.abort());
  await p.goto(URL0); await xong(p); await cho(300);
  dung('số liệu hỏng: không nhận, vẫn mở được', (await luu(p, 'btc')) === null && (await tx(p)).includes('chưa có giá mới'), await tx(p));
  await c.close();

  // 9. chế độ tối, xoay ngang
  kieu = 'ok'; [c, p] = await moi({ colorScheme: 'dark' });
  await p.goto(URL0); await xong(p); await cho(600); await chup(p, '10-toi');
  await p.setViewportSize({ width: 780, height: 360 }); await cho(600); await chup(p, '11-ngang');
  dung('không lỗi mã (3)', p.loi.length === 0, p.loi.join(' | '));
  await b.close(); may.close();
  console.log(hong ? `\n${hong} mục hỏng` : '\nĐạt hết');
  process.exit(hong ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
