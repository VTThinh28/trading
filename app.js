{
const LWC = window.LightweightCharts;
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Ubuntu, "Helvetica Neue", Arial, sans-serif';

/* ---------- dữ liệu và cài đặt ---------- */
const VN = 7 * 3600, DAY = 86400;
// Ba khung: ngày, tuần, tháng (bản 1.4 tới 2.2 có thêm 5 phút, 25 phút, 1 giờ; thầy bảo bỏ ngày 29/12/2026 vì chỉ đánh trên khung ngày).
// up: khung lớn hơn một bậc, màu Impulse của nó là dải ở đáy ô giá; sec của khung tháng là số trung bình, chỉ dùng để nội suy
const TFS = {
  '1d': { sec: 86400, name: 'ngày', short: '1D', up: '1w' },
  '1w': { sec: 604800, name: 'tuần', short: '1W', up: '1M' },
  '1M': { sec: 2629800, name: 'tháng', short: '1M', up: null }
};
// Bốn mã (tên gọi thầy đặt ngày 30/12/2026; LUNC thầy nhờ thêm tối hôm đó, từ 3.3): nến ngày lấy ở nen.js, app tự gộp nến tuần, nến tháng.
// tu: hiện từ ngày nào (0 giờ UTC), 0 là hiện hết. Thầy chỉ chơi hợp đồng nên BTCUSDT.P hiện từ ngày Binance mở hợp đồng (8/9/2019); nến trước đó
// trong tệp gốc là giá giao ngay, chỉ để chỉ báo khởi động (ghep). XAUUSDT.P có từ 11/12/2025. XAUUSD là vàng giao ngay, hiện đủ từ 5/2003, mỗi tuần năm nến.
// 1000LUNCUSDT.P: thầy dặn "chỉ trong tháng 12 về sau thôi" nên hiện từ 1/12/2026; nến cũ từ 9/9/2022 vẫn nằm trong tệp gốc để chỉ báo, nến tuần tính đúng.
// nguon: nơi có giá; tam: câu báo khi đang dùng số tạm; ld: số chữ số lẻ của các mức ở chú thích; unit: đơn vị khối lượng, mã không có khối lượng thì không ghi;
// kl: một đơn vị khối lượng trên sàn là bấy nhiêu đồng (1000LUNC); le: số chữ số lẻ của giá, không ghi là 2; luat: mã có lệnh phân kỳ MACD (đã đo trên giá cũ của chính mã đó); lai: xem hàm phanKy; ngan: tên ngắn trong Hướng dẫn;
// san: [số chữ số lẻ của số lượng một lệnh trên sàn, giá trị lệnh nhỏ nhất (USDT)], đọc ở exchangeInfo của Binance Futures ngày 30/12/2026, soát lại 31/12, sàn đổi thì sửa ở đây;
// mm: tỷ lệ ký quỹ duy trì, để tính giá thanh lý; lấy bậc cao hơn cỡ lệnh thường đánh cho chắc (bảng bậc của Binance Futures 31/12/2026: LUNC tới 50.000 USDT là 2,5%, BTC tới 12 triệu USDT là 1%)
const SYMS = {
  btc: { name: 'BTCUSDT.P', ngan: 'BTC', tu: 1567900800, ghep: true, luat: true, nguon: 'Binance', ld: 0, unit: 'BTC', san: [3, 50], mm: .01, tam: 'Chưa vào được Binance Futures, nến mới nhất tạm tính theo giá giao ngay của Binance.' },
  lunc: { name: '1000LUNCUSDT.P', ngan: 'LUNC', tu: 1796083200, luat: true, lai: true, nguon: 'Binance', ld: 5, le: 5, unit: 'LUNC', kl: 1000, san: [0, 5], mm: .025, tam: 'Chưa vào được Binance Futures, nến mới nhất tạm tính theo giá giao ngay của Binance.' },
  xaup: { name: 'XAUUSDT.P', tu: 0, nguon: 'Binance', ld: 1, unit: 'XAU', tam: 'Chưa vào được Binance Futures, nến mới nhất tạm tính theo giá vàng giao ngay của OKX.' },
  xau: { name: 'XAUUSD', tu: 0, nguon: 'OKX', ld: 1, tam: 'Chưa vào được OKX, nến mới nhất tạm tính theo chỉ số giá vàng của Binance.' }
};
const CH = [3, 2, 1, 0, -1, -2, -3];   // các mức của kênh ATR, tính bằng số lần ATR cách EMA
const ML = 3;   // đường MACD thường cao gấp chừng 3 lần cột (đo trên nến ngày, tuần của BTC và vàng): vẽ nhỏ lại bấy nhiêu lần để cột không bị ép dẹp, mức 0 vẫn chung
const COLORS = ['blue', 'red', 'amber', 'teal', 'ink'];
const GOC = { a: { t: 'a', p: 'a' }, b: { t: 'b', p: 'b' }, ab: { t: 'a', p: 'b' }, ba: { t: 'b', p: 'a' } };   // chỗ nắm của một hình: lấy ngày ở điểm nào, giá ở điểm nào; ab, ba là hai góc còn lại của ô chữ nhật
const NETS = [1, 2, 3.5, 5.5];   // độ to nhỏ của nét vẽ (px), từ bản 1.3
const NET_CU = 2;                // hình vẽ từ trước bản 1.3 không ghi nét, đều là 2
const PKEYS = ['price', 'm', 'fi', 'ad', 'rsi'];   // các ô vẽ được: giá, MACD, Force Index, A/D, RSI
const KINDS = ['line', 'arrow', 'hline', 'rect'];   // các loại hình vẽ: đường thẳng, mũi tên, đường ngang, ô chữ nhật (từ bản 2.8, thầy nhờ 30/12/2026)
// o: cách hiện RSI (nền giữa ngưỡng, tô vùng vượt ngưỡng, đường 50, đường trung bình, độ dày), dải đầu năm, nến tô màu theo Impulse (nen),
// màu của đường giá ở biểu đồ đường (mau, thầy nhờ 30/12/2026: mặc định đen, bấm vào đường thì đổi được)
// luoi: độ đậm của đường lưới, 0 là không vẽ, 25 như các bản trước, 100 là đậm nhất (thầy nhờ 30/12/2026, chỉnh ở Cài đặt)
// an: các mã đang tắt ở Cài đặt, mục Mã giao dịch (từ 3.0, thầy nhờ 30/12/2026): không có nút ở thanh trên; hình vẽ, chỉ báo của mã đó vẫn giữ nguyên
// atr: [độ dài EMA, độ dài ATR] của kênh; sl: [hệ số, độ dài ATR] của chấm SL
// (kênh EMA 26 ± 1, 2, 3 ATR 13 và chấm đỏ = đóng cửa nến trước + 2 ATR 26 đo lại từ chỉ báo Entry_SL_TP trên TradingView, 4/12/2026)
// show (người dùng chốt ngày 27 và 28/12/2026): hiện sẵn RSI, MACD, kênh ATR, chấm SL, EMA 13, Impulse; khối lượng và đường MACD (ml) ẩn sẵn.
// tp (từ 2.2, thầy nhờ 29/12/2026): bảng nhỏ góc trên bên phải ghi giá ở ±1, ±2, ±3 ATR để đặt TP.
// von (từ 3.4, thầy nhờ 30/12/2026): bảng nhập vốn ngay dưới bảng ATR; S.von là số vốn thầy gõ, S.nap (từ 3.5) là số tiền nạp vào sàn, đều tính bằng USDT, dùng chung cho mọi mã, 0 là chưa gõ
// Từ 2.3 (thầy bảo bỏ thứ không xài, 29/12/2026) không còn SMA, MACD nhanh, MACD chậm, Entry theo Elder, công cụ Lệnh; RSI và khối lượng thầy bảo giữ
// fi, ad (Force Index, A/D, từ 3.2, thầy nhờ 30/12/2026): mỗi thứ một ô riêng, hiện sẵn ở mã nào thì xem hienSan; p.fi là độ dài EMA của Force Index
const DEF = { sym: 'btc', tf: '1d', type: 'candle', show: { m: true, ml: false, fi: false, ad: false, rsi: true, vol: false, atr: true, dots: true, e13: true, imp: true, pk: true, tp: true, von: true }, p: { m: [12, 26, 9], fi: 2, rsi: 14, ob: 70, os: 30, atr: [26, 13], sl: [2, 26] }, o: { band: true, zone: false, mid: true, ma: 'none', maLen: 14, w: 1, year: true, side: 'short', lg: '', nen: true, mau: 'ink' }, log: false, magnet: false, luoi: 25, an: [], von: 0, nap: 0 };
// bút vẽ (thầy chốt 28/12/2026): cầm bút lên lúc nào cũng là nét mảnh nhất, màu cam; muốn khác thì chọn cho riêng hình đó, lần sau lại về như vậy
const BUT = { color: 'amber', w: 1 };
const SIDES = ['short', 'long', 'both'];
const EL = { f: 13, s: 26, mp: [12, 26, 9] };   // Elder: Impulse = EMA 13 và cột MACD 12·26·9 cùng chiều; EMA 26 là giữa kênh ATR
// Lệnh phân kỳ MACD: luật thầy chốt ngày 29/12/2026, chỉ BTC khung ngày, số cố định (không theo bảng Chỉ báo). xa: hai đỉnh (đáy) cột cách
// nhau mấy nến; ngang: giá đóng cửa chưa lập cực mới mà chỉ kém cực cũ không quá mấy ATR 13 thì cũng tính, miễn là đường MACD cũng phân kỳ (0 là không tính); cot: cột sau không quá mấy phần cột trước; can: cần mấy trong bốn dấu hiệu (cột sau không quá nua cột trước, đường MACD cũng phân kỳ,
// Force Index fi nến cũng phân kỳ, A/D cũng phân kỳ), có nến trùm ngoài thì khỏi cần; cho: chờ tối đa mấy nến; gan: giá cách vùng giữa EMA 13 và EMA 26 không quá mấy ATR 13;
// sl: mấy lần ATR 26; tp: các mốc chốt lời, mỗi mốc là [đường kênh thứ mấy (ATR 13), mấy phần trăm của lệnh]; ve: chạm mốc ở đường kênh này rồi thì dời SL về giá vào
const PK = { xa: [20, 40], ngang: .5, cot: .75, can: 2, nua: .5, fi: 2, cho: 10, gan: 1, kenh: .15, sl: 2, tp: [[1, 20], [2, 50], [3, 30]], ve: 2, atr: 13, atrSl: 26 };
const KEY = 'btcusdt-binance-chart:v1';    // bản lưu tới bản 18 (một bộ dùng chung cho các mã); hình vẽ vẫn lưu dưới khóa này
const KEY2 = 'btcusdt-binance-chart:v2';   // từ bản 19: { v: 2, def, sym, magnet, luoi, an, von, nap, per: { btc: {phần riêng}, lunc: …, xau: …, xaup: … } }
const DEFV = 2;   // đời của bộ mặc định DEF.show. Bản lưu có def nhỏ hơn thì các chỉ báo đang bật được đưa về mặc định mới một lần, thông số giữ nguyên
const clone = o => JSON.parse(JSON.stringify(o));
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const isInt = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;

function store(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
function fetchStore(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }

// Riêng từng mã (chốt ngày 6/12/2026: các mã chạy độc lập, chỉnh mã này thì mã kia không đổi theo): khung thời gian,
// kiểu nến hay đường, các ô và lớp đang bật, mọi thông số, cách hiện, màu đường giá, thang log. Dùng chung: mã đang xem, nam châm, đường lưới, các mã đang tắt, vốn, số tiền nạp.
const OWN = ['tf', 'type', 'show', 'p', 'o', 'log'];
const isObj = o => !!o && typeof o === 'object';
// các chỉ báo hiện sẵn của một mã. Force Index, A/D là dấu hiệu ở bước 3 của luật phân kỳ nên hiện sẵn ở mã có luật; hai mã vàng chưa có luật thì để tắt
const hienSan = sym => ({ ...DEF.show, fi: !!SYMS[sym].luat, ad: !!SYMS[sym].luat });
const CAN_KL = ['vol', 'fi', 'ad'];   // các chỉ báo tính bằng khối lượng: mã không có khối lượng (XAUUSD) thì không có
const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
// đọc phần riêng của mã sym từ một bản đã lưu; giá trị nào thiếu hoặc sai thì lấy mặc định
function ownOf(o, sym) {
  const s = {};
  for (const k of OWN) s[k] = clone(DEF[k]);
  s.show = hienSan(sym);
  if (!isObj(o)) return s;
  if (has(TFS, o.tf)) s.tf = o.tf;
  if (o.type === 'candle' || o.type === 'line') s.type = o.type;
  // nhớ các ô, các lớp đã bật cho lần mở sau
  if (isObj(o.show)) for (const k in DEF.show) if (typeof o.show[k] === 'boolean') s.show[k] = o.show[k];
  if (!SYMS[sym].unit) for (const k of CAN_KL) s.show[k] = false;
  if (isObj(o.p)) {
    if (Array.isArray(o.p.m) && validMacd(o.p.m)) s.p.m = o.p.m;
    if (isInt(o.p.fi, 1, 200)) s.p.fi = o.p.fi;
    if (isInt(o.p.rsi, 2, 200)) s.p.rsi = o.p.rsi;
    if (isInt(o.p.ob, 51, 99)) s.p.ob = o.p.ob;
    if (isInt(o.p.os, 1, 49)) s.p.os = o.p.os;
    if (Array.isArray(o.p.atr) && validAtr(o.p.atr)) s.p.atr = o.p.atr;
    if (Array.isArray(o.p.sl) && validSl(o.p.sl)) s.p.sl = o.p.sl;
  }
  if (isObj(o.o)) {
    for (const k of ['band', 'zone', 'mid', 'year', 'nen']) if (typeof o.o[k] === 'boolean') s.o[k] = o.o[k];
    if (o.o.lg === 'min' || o.o.lg === 'full') s.o.lg = o.o.lg;
    if (['none', 'sma', 'ema'].includes(o.o.ma)) s.o.ma = o.o.ma;
    if (isInt(o.o.maLen, 2, 200)) s.o.maLen = o.o.maLen;
    if ([1, 2, 3].includes(o.o.w)) s.o.w = o.o.w;
    if (SIDES.includes(o.o.side)) s.o.side = o.o.side;
    if (COLORS.includes(o.o.mau)) s.o.mau = o.o.mau;
  }
  if (typeof o.log === 'boolean') s.log = o.log;
  return clone(s);   // không dùng chung mảng với bản vừa đọc
}
// các mã đang tắt, đọc từ bản lưu: bỏ tên lạ; tắt hết thì để lại BTC, lúc nào cũng còn ít nhất một mã
function docAn(a) {
  const x = Object.keys(SYMS).filter(k => Array.isArray(a) && a.includes(k));
  return x.length < Object.keys(SYMS).length ? x : x.filter(k => k !== DEF.sym);
}
const laVon = x => typeof x === 'number' && x >= 0 && x <= 1e9;
// phần dùng chung cho mọi mã
const chungCua = o => ({ magnet: isObj(o) && typeof o.magnet === 'boolean' ? o.magnet : DEF.magnet, luoi: isObj(o) && isInt(o.luoi, 0, 100) ? o.luoi : DEF.luoi, an: docAn(isObj(o) ? o.an : null), von: isObj(o) && laVon(o.von) ? o.von : DEF.von, nap: isObj(o) && laVon(o.nap) ? o.nap : DEF.nap });
const PER = {};    // phần riêng của từng mã; phần của mã đang xem cũng chính là S.tf, S.type, S.show, S.p, S.o, S.log
const SEEN = {};   // phần riêng của từng mã như lần cuối trang này đọc hoặc ghi được vào bộ nhớ trình duyệt (chuỗi JSON)
function loadState() {
  let o = fetchStore(KEY2);
  const v2 = isObj(o) && isObj(o.per);
  if (!v2) o = fetchStore(KEY);   // chưa có bản lưu mới: bản lưu cũ là một bộ dùng chung, mã nào cũng khởi đầu từ bộ đó rồi tách riêng từ đây
  const ok = isObj(o);
  const old = !(ok && o.def >= DEFV);
  for (const k in SYMS) {
    // LUNC mới thêm ở 3.3, cùng luật với BTC: lần đầu lấy theo bộ thầy đang để ở BTC (ô nào bật, số nào, nến hay đường), khung 1D; từ đó về sau thì riêng
    PER[k] = ownOf(v2 ? o.per[k] || (k === 'lunc' && isObj(o.per.btc) ? { ...o.per.btc, tf: DEF.tf } : null) : ok ? o : null, k);
    if (old) PER[k].show = hienSan(k);
    if (v2 && isObj(o.per[k])) SEEN[k] = JSON.stringify(o.per[k]);
  }
  const s = { sym: ok && has(SYMS, o.sym) ? o.sym : DEF.sym, ...chungCua(o) };
  if (s.an.includes(s.sym)) s.sym = Object.keys(SYMS).find(k => !s.an.includes(k));
  for (const k of OWN) s[k] = PER[s.sym][k];
  return s;
}
function validMacd(a) { return a.length === 3 && isInt(a[0], 1, 400) && isInt(a[1], 2, 400) && isInt(a[2], 1, 400) && a[0] < a[1]; }
function isNum(x, a, b) { return typeof x === 'number' && isFinite(x) && x >= a && x <= b; }
function validAtr(a) { return a.length === 2 && isInt(a[0], 2, 400) && isInt(a[1], 1, 400); }
function validSl(a) { return a.length === 2 && isNum(a[0], 0.1, 10) && isInt(a[1], 1, 400); }
let S = loadState();
// Lưu: chỉ ghi đè phần của mã đang xem. Phần của mã khác, nếu một cửa sổ khác của trang vừa sửa (bản đang lưu khác với bản mà trang
// này đọc hoặc ghi lần cuối), thì nhận bản mới đó trước khi ghi, để hai cửa sổ mở hai mã cạnh nhau không ghi đè lên nhau.
function save() { ghiS(); DongBo.doi(); }
function ghiS() {
  const own = PER[S.sym];
  for (const k of OWN) own[k] = S[k];
  const o = fetchStore(KEY2);
  if (isObj(o) && isObj(o.per)) for (const k in SYMS) {
    if (k === S.sym || !isObj(o.per[k])) continue;
    const cur = JSON.stringify(o.per[k]);
    if (cur !== SEEN[k]) { PER[k] = ownOf(o.per[k], k); SEEN[k] = cur; }
  }
  if (store(KEY2, { v: 2, def: DEFV, sym: S.sym, magnet: S.magnet, luoi: S.luoi, an: S.an, von: S.von, nap: S.nap, per: PER })) for (const k in SYMS) SEEN[k] = JSON.stringify(PER[k]);
}

const SY = () => SYMS[S.sym];
const drawKey = sym => KEY + ':draw' + (sym === 'btc' ? '' : ':' + sym);   // hình vẽ lưu riêng từng mã (BTC giữ khóa cũ)
const maHinh = id => /^[\w-]{1,40}$/.test(id);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
// một hình đọc từ bản lưu hay từ máy kia: sai số liệu thì null; màu, nét lạ thì về mặc định
const docMotHinh = (id, d) => !isObj(d) || !isObj(d.a) || !isObj(d.b) || ![d.a.t, d.a.p, d.b.t, d.b.p].every(isFinite) || !KINDS.includes(d.type) || !PKEYS.includes(d.pane || 'price') ? null
  : { id, type: d.type, pane: d.pane || 'price', a: { t: +d.a.t, p: +d.a.p }, b: { t: +d.b.t, p: +d.b.p }, color: COLORS.includes(d.color) ? d.color : 'blue', w: NETS.includes(d.w) ? d.w : NET_CU };
// cat: hình không còn chỗ hiện từ bản 2.3 (vẽ ở ô MACD nhanh, MACD chậm, hộp lệnh của công cụ Lệnh): không vẽ ra, không xóa, cất y nguyên trong bản lưu
function docHinh(sym) {
  const o = fetchStore(drawKey(sym)), ds = [], cat = [];
  for (const d of o && Array.isArray(o.items) ? o.items : []) {
    if (!isObj(d) || !isObj(d.a) || !isObj(d.b) || ![d.a.t, d.a.p, d.b.t, d.b.p].every(isFinite)) continue;   // hỏng
    const x = docMotHinh(maHinh(String(d.id)) ? String(d.id) : uid(), d);
    if (x) ds.push(x); else cat.push(d);
  }
  return { sym, ds, cat };
}
let cat = [], hinhCua = '';   // hinhCua: các hình đang giữ trong drawings là của mã nào
function loadDrawings() { const o = docHinh(S.sym); cat = o.cat; hinhCua = o.sym; return o.ds; }
let drawings = loadDrawings();
const ghiHinh = (sym, ds, cat) => store(drawKey(sym), { items: cat.concat(ds) });
const saveDrawings = () => { ghiHinh(S.sym, drawings, cat); DongBo.doi(); };

/* ---------- định dạng số và giờ (kiểu Việt Nam) ---------- */
const NF = {};
const nf = d => NF[d] || (NF[d] = new Intl.NumberFormat('vi-VN', { minimumFractionDigits: d, maximumFractionDigits: d }));
const fmt = (x, d = 2) => (x < 0 ? '−' : '') + nf(d).format(Math.abs(x));
const fmtP = x => fmt(x, SY().le || 2);   // giá: LUNC có năm chữ số lẻ, các mã kia hai
const fmtI = x => fmt(x, SY().le ? SY().le + 1 : Math.abs(x) >= 100 ? 1 : 2);   // MACD của mã giá nhỏ thì thêm một chữ số lẻ nữa, kẻo cột nào cũng ghi 0,00
const fmtK = x => fmt(x, Math.abs(x - Math.round(x)) < 1e-9 ? 0 : Math.abs(x * 10 - Math.round(x * 10)) < 1e-9 ? 1 : 2);   // hệ số, số R: 2 → "2", 2,5 → "2,5"
const fmtL = x => x === x ? fmt(x, SY().ld) : '–';   // các mức giá ở chú thích: BTC tròn đơn vị, vàng 1 chữ số lẻ, LUNC 5
const fmtLv = x => x > 0 ? fmtL(x) : '–';   // mức kênh từ 0 trở xuống không có nghĩa: ghi gạch
const HEP = matchMedia('(max-width:640px), (max-height:480px)'), narrow = () => HEP.matches;   // điện thoại, hoặc cửa sổ thấp (điện thoại xoay ngang)
const lgMin = () => S.o.lg === 'min';   // chú thích ô giá: mở đủ, trừ khi đã bấm nút thu gọn
const pct = (x, d = 2) => (x > 0 ? '+' : x < 0 ? '−' : '') + nf(d).format(Math.abs(x * 100)) + '%';
const WD = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const pad = n => String(n).padStart(2, '0');
function dt(sec) { const d = new Date(sec * 1000); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), H: d.getUTCHours(), M: d.getUTCMinutes(), w: d.getUTCDay() }; }
const dmy = s => { const p = dt(s); return `${p.d}/${p.m}/${p.y}`; };
const hm = s => { const p = dt(s); return `${pad(p.H)}:${pad(p.M)}`; };
const hms = s => `${hm(s)}:${pad(Math.floor(s) % 60)}`;
const iso = s => { const p = dt(s); return `${p.y}-${pad(p.m)}-${pad(p.d)}`; };
function barLabel(t) {
  const p = dt(t);
  return S.tf === '1M' ? `Tháng ${p.m}/${p.y}` : S.tf === '1w' ? `Tuần từ ${pad(p.d)}/${pad(p.m)}/${p.y}` : `${WD[p.w]} ${pad(p.d)}/${pad(p.m)}/${p.y}`;
}
const weekStart = t => t - ((Math.floor(t / DAY) + 3) % 7) * DAY;   // thứ Hai 00:00 UTC (1/1/1970 là thứ Năm)
const monthStart = t => { const d = new Date(t * 1000); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) / 1000; };
const dayStart = t => Math.floor(t / DAY) * DAY;
const KY = { '1d': dayStart, '1w': weekStart, '1M': monthStart };   // khung → giờ mở của nến chứa lúc t (giờ UTC, như Binance)
const barEnd = (t, tf) => { if (tf !== '1M') return t + TFS[tf].sec; const d = new Date(t * 1000); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1) / 1000; };   // giờ đóng của nến mở lúc t
function tickLabel(time, type) {
  const p = dt(time);
  if (type === 0) return String(p.y);
  if (type === 1) return `Thg ${p.m}`;
  return `${p.d}/${p.m}`;
}
function tickDec(ps) {   // số chữ số lẻ của các vạch trên trục giá
  const { le } = SY(), st = ps.length > 1 ? Math.abs(ps[1] - ps[0]) : 0;
  if (!le) return !st || st >= 1 ? 0 : st >= 0.1 ? 1 : 2;
  let d = st ? 0 : le;   // mã giá nhỏ: vừa đủ để hai vạch không ghi trùng nhau
  while (d < le + 1 && Math.abs(st * 10 ** d - Math.round(st * 10 ** d)) > 1e-6 * st * 10 ** d) d++;
  return d;
}
// trục giá: phần dưới của ô giá dành cho cột khối lượng nên vạch chia có thể xuống dưới 0 (khung tuần, tháng); giá không âm, nên bỏ trống các nhãn đó
// hai hàm vì mỗi mã một số chữ số lẻ; đổi mã thì biểu đồ được dựng lại nên lúc đó mới gọi
const F_PRICE = () => ({ type: 'custom', minMove: 1 / 10 ** (SY().le || 2), formatter: fmtP, tickmarksFormatter: ps => { const d = tickDec(ps); return ps.map(p => p < 0 ? '' : fmt(p, d)); } });
const F_IND = () => ({ type: 'custom', minMove: 1 / 10 ** (SY().le ? SY().le + 1 : 2), formatter: fmtI, tickmarksFormatter: ps => { const d = tickDec(ps); return ps.map(p => fmt(p, d)); } });
const F_RSI = { type: 'custom', minMove: 0.01, formatter: p => fmt(p, 2), tickmarksFormatter: ps => ps.map(p => fmt(p, 0)) };

// Force Index, A/D là số rất lớn (giá nhân khối lượng): viết gọn, tr là triệu. Trục giá thì mọi vạch chung một đơn vị, đủ chữ số lẻ để hai vạch không ghi trùng nhau
const donVi = x => x >= 1e9 ? [1e9, ' tỷ'] : x >= 1e6 ? [1e6, ' tr'] : [1, ''];
const fmtG = x => { const [c, u] = donVi(Math.abs(x)), y = Math.abs(x / c); return fmt(x / c, !u || y >= 100 ? 0 : y >= 10 ? 1 : 2) + u; };
const F_GON = { type: 'custom', minMove: 1, formatter: fmtG, tickmarksFormatter: ps => {
  const [c, u] = donVi(Math.max(...ps.map(Math.abs))), st = ps.length > 1 ? Math.abs(ps[1] - ps[0]) / c : 1;
  let d = 0; while (u && d < 4 && Math.abs(st * 10 ** d - Math.round(st * 10 ** d)) > 1e-6) d++;
  const r = ps.map(p => p ? fmt(p / c, d) + u : '0');
  return r.length > 1 && r.every(x => x === r[0]) ? r.map(() => '') : r;   // chỉ có một nến (LUNC khung 1M lúc mới có tháng 12): các vạch ra cùng một số thì bỏ trống
} };

/* ---------- chỉ báo ---------- */
function ema(src, n) {
  const N = src.length, out = new Float64Array(N).fill(NaN), k = 2 / (n + 1);
  let prev = NaN, sum = 0, cnt = 0;
  for (let i = 0; i < N; i++) {
    const x = src[i];
    if (x !== x) continue;
    if (prev !== prev) { sum += x; if (++cnt === n) { prev = sum / n; out[i] = prev; } }
    else { prev = x * k + prev * (1 - k); out[i] = prev; }
  }
  return out;
}
function smaSkip(src, n) {   // SMA bỏ qua đoạn chưa có số (dùng cho đường trung bình của RSI)
  const N = src.length, out = new Float64Array(N).fill(NaN);
  let s = 0, c = 0;
  for (let i = 0; i < N; i++) {
    const x = src[i];
    if (x !== x) { s = 0; c = 0; continue; }
    s += x; c++;
    if (c > n) s -= src[i - n];
    if (c >= n) out[i] = s / n;
  }
  return out;
}
function rsi(c, n) {
  const N = c.length, out = new Float64Array(N).fill(NaN);
  if (N <= n) return out;
  let g = 0, l = 0;
  for (let i = 1; i <= n; i++) { const d = c[i] - c[i - 1]; if (d > 0) g += d; else l -= d; }
  g /= n; l /= n;
  out[n] = l === 0 ? 100 : 100 - 100 / (1 + g / l);
  for (let i = n + 1; i < N; i++) {
    const d = c[i] - c[i - 1];
    g = (g * (n - 1) + (d > 0 ? d : 0)) / n;
    l = (l * (n - 1) + (d < 0 ? -d : 0)) / n;
    out[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l);
  }
  return out;
}
function atrW(D, n) {   // ATR như ta.atr của TradingView: biên độ thật (TR) làm trơn kiểu Wilder (RMA), mở đầu bằng trung bình n nến
  const N = D.N, out = new Float64Array(N).fill(NaN);
  let prev = NaN, sum = 0;
  for (let i = 0; i < N; i++) {
    const tr = i === 0 ? D.h[0] - D.l[0] : Math.max(D.h[i] - D.l[i], Math.abs(D.h[i] - D.c[i - 1]), Math.abs(D.l[i] - D.c[i - 1]));
    if (i < n) { sum += tr; if (i === n - 1) { prev = sum / n; out[i] = prev; } }
    else { prev = (prev * (n - 1) + tr) / n; out[i] = prev; }
  }
  return out;
}
// Impulse của Elder (Step by Step Trading tr. 41–44): 1 (xanh) khi EMA 13 và cột MACD 12·26·9 cùng tăng, −1 (đỏ) khi cùng giảm,
// 0 (xanh dương) khi hai thứ ngược nhau; 2 khi chưa đủ số liệu. Impulse chỉ cấm: đỏ cấm mua, xanh cấm bán.
function impulseArr(c) {
  const e = ema(c, EL.f), h = macd(c, EL.mp).h, N = c.length, out = new Int8Array(N).fill(2);
  for (let j = 1; j < N; j++) { const de = e[j] - e[j - 1], dh = h[j] - h[j - 1]; if (de === de && dh === dh) out[j] = de > 0 && dh > 0 ? 1 : de < 0 && dh < 0 ? -1 : 0; }
  return out;
}
// Impulse khung lớn ở từng nến của khung đang xem: màu của nến khung lớn đã đóng gần nhất trước kỳ chứa nến đó (không nhìn trước tương lai);
// 2 khi chưa đủ số liệu, hoặc khung đang xem không có khung lớn (tháng)
function impulseUp(D, tf) {
  const up = TFS[tf].up, out = new Int8Array(D.N).fill(2);
  if (!up) return out;
  const H = getD(S.sym, up), hs = KY[up], h = impulseArr(H.c);
  let p = -1;
  for (let j = 0; j < D.N; j++) {
    const s0 = hs(D.t[j]);
    while (p + 1 < H.N && H.t[p + 1] < s0) p++;
    if (p >= 0) out[j] = h[p];
  }
  return out;
}
/* Lệnh phân kỳ MACD (luật thầy chốt ngày 29/12/2026; ngày 30/12/2026 thêm hai đỉnh (đáy) ngang nhau ở bước 1, Force Index, A/D, nến trùm ngoài ở bước 3, Impulse ngày ở bước 5, thêm bước 6, 7, 8), tính trên mọi nến ngày đang có;
   ch: 1 mua, −1 bán. Ở nến t chỉ dùng số liệu tới nến t.
   1. Cột MACD 12·26·9: đáy hC của đợt đang chạy nông hơn đáy hA của một đợt cùng phía trước đó, cách 20 tới 40 nến (hai đợt khác nhau nên ở giữa cột
      đã qua mức 0), mà giá đóng cửa C thấp nhất kể từ đợt trước (bán thì lấy đối xứng). Đáy hA sâu ít nhất 9 phần 10 đáy sâu nhất của đợt đó.
      Hai đáy ngang nhau cũng tính: C cao hơn đáy cũ không quá nửa ATR 13, và đường MACD ở đợt sau phải nông hơn đợt trước (Entries & Exits Study
      Guide, hình 6.90, tr. 81, 152, 153: hai đỉnh ngang nhau mà đường MACD cùng phân kỳ; nửa ATR là số đo trên BTC, Elder không cho con số). Thầy
      chọn thêm 30/12/2026. Chỗ có cực mới thì luôn được xét trước.
   2. Cột hC không quá 3 phần 4 cột hA (bộ số máy quét phân kỳ của Elder, tài liệu 2013). 3. Có ít nhất hai trong bốn dấu hiệu dau: cột hC không quá nửa
      cột hA; đường MACD ở đợt sau cũng nông hơn đợt trước; Force Index 2 nến quanh đáy sau (từ C − 3 tới t) cũng nông hơn quanh đáy trước (A ± 3); A/D
      (The New Trading for a Living tr. 127) ở đợt sau cũng cao hơn đợt trước. Hoặc có nến trùm ngoài từ C − 1 tới t thì khỏi cần dấu hiệu nào: râu trên
      cao hơn, râu dưới thấp hơn nến trước, đóng cửa theo chiều lệnh (outside reversal, lệnh của William Doane, sách Entries & Exits chương 12). Thầy chọn thêm hai điều này ngày 30/12/2026.
   4. Nến t đóng cửa mà cột vừa ngắn lại (đáy cột, đáy giá không quá 4 nến trước) thì đủ phân kỳ. Vào ở giá đóng cửa nến i: nến đầu tiên, tính từ t, mà
      bước 5 và bước 7 cùng cho. Chưa cho thì chờ, tối đa 10 nến; trong lúc chờ mà cột dài hơn cả cột trước thì bỏ.
   5. Impulse không cấm, đỏ thì chưa mua, xanh lá thì chưa bán: của nến ngày i, và của nến TUẦN ĐANG CHẠY tính với giá đóng cửa của nến i.
   6. Lúc vào mà cột MACD của chính nến tuần đó đã sang phía kia mức 0 (mua: từ 0 trở lên, bán: từ 0 trở xuống) thì bỏ, không vào: bốn mùa của
      Elder (The New Trading for a Living tr. 138–140), mua ở mùa xuân, bán ở mùa thu.
   7. Giá ở trong hoặc gần vùng giá trị: giá đóng cửa cách vùng giữa EMA 13 và EMA 26 không quá 1 ATR 13 (Elder, Step by Step Trading tr. 50).
   8. Lúc vào mà kênh hẹp thì bỏ, không vào: từ đường −3 ATR tới đường +3 ATR của nến i (6 ATR 13) phải rộng từ 15% giá đóng cửa (Elder, Come Into My
      Trading Room tr. 99–100: tín hiệu đẹp tới đâu cũng phải đo bề cao kênh trước; ông không cho con số, 15% là số đo trên BTC từ 2012).
   9. SL cách giá vào 2 ATR 26 (đúng chỗ chấm SL của nến kế tiếp). 10. Chốt 20%, 50%, 30% ở EMA 26 ± 1, 2, 3 ATR 13, ba giá lấy một lần ở nến vào lệnh
      rồi để yên. Chạm TP2 thì từ nến sau SL về giá vào. Nến chạm cả SL lẫn mốc chốt thì tính là SL. Mốc nằm sai phía giá vào thì bỏ, phần của nó dồn cho mốc sau.
   Mười bước này đo trên BTC (từ 8/2017). Từ 3.3 dùng cho cả 1000LUNCUSDT.P: từ nến đầu tiên 9/9/2022 tới lúc thêm vào app có ba lệnh, lời cả ba, và lệnh mua 29/12/2026.
   lai (chỉ LUNC, đúng cách đã đo các coin): đang chờ mà cột hay giá lập đỉnh (đáy) mới, cũng đủ bước 1 tới 4, thì bỏ chỗ cũ, chờ lại 10 nến từ chỗ mới; đã vào rồi thì đỉnh
   (đáy) mới cách chỗ đó không quá 4 nến không tính là lệnh khác. BTC giữ y cách cũ: một đỉnh (đáy) giá đã xét thì các đỉnh (đáy) trong 4 nến sau đó bỏ qua. Trên BTC hai cách ra cùng các lệnh.
   ds: từng chỗ đủ phân kỳ từ ngày app hiện { ch, A, C (nến của giá), hA, hC (nến của cột), kF, kA (hai nến của Force Index, của A/D), dau (bốn dấu hiệu ở bước 3), trum nến trùm ngoài, t, i vào, E, S, tp: [{ k đường kênh, p phần trăm, g giá, j nến chạm }],
   x kết thúc, X giá ra của phần cuối, out (TP, SL, hòa vốn), bo nến thôi chờ, nguoc: thôi vì bước 6, hep: thôi vì bước 8, là bề cao kênh so với giá }, −1 là chưa có;
   lv[j]: ở nến j đang nói tới chỗ thứ mấy (−1: không có); tu[j], hw[j]: Impulse, cột MACD của nến tuần đang chạy; im[j]: Impulse của nến ngày;
   vi(ch, j): vì sao nến j chưa cho vào: 1 Impulse tuần cấm, 2 Impulse ngày cấm, 3 giá còn xa vùng giá trị; 0 là cho. */
function phanKy(D, sym = S.sym, tuNgay = SYMS[sym].tu) {   // D: nến ngày của mã sym (mã có luat trong SYMS); chỉ kể các chỗ đủ phân kỳ từ ngày tuNgay
  const N = D.N, c = D.c, M = macd(c, EL.mp), e13 = ema(c, EL.f), e26 = ema(c, EL.s), im = impulseArr(c), aK = atrW(D, PK.atr), aS = atrW(D, PK.atrSl), ds = [];
  const F = forceIndex(D, PK.fi), AD = accDist(D), { lai } = SYMS[sym];
  const thap = (f, a, b) => { let k = Math.max(0, a); for (let q = k + 1; q <= b; q++) if (f(q) < f(k)) k = q; return k; };   // nến có số thấp nhất, bằng nhau thì lấy nến trước
  const W = getD(sym, '1w'), w13 = ema(W.c, EL.f), wa = ema(W.c, EL.mp[0]), wb = ema(W.c, EL.mp[1]), wm = macd(W.c, EL.mp), tu = new Int8Array(N).fill(2), hw = new Float64Array(N).fill(NaN), tiep = (e, x, n) => e + 2 / (n + 1) * (x - e);
  for (let j = 0, p = -1; j < N; j++) {   // p: nến tuần đã đóng gần nhất trước tuần chứa nến j
    const s0 = weekStart(D.t[j]);
    while (p + 1 < W.N && W.t[p + 1] < s0) p++;
    if (p < 0 || wm.h[p] !== wm.h[p] || w13[p] !== w13[p]) continue;
    const m = tiep(wa[p], c[j], EL.mp[0]) - tiep(wb[p], c[j], EL.mp[1]), h = m - tiep(wm.s[p], m, EL.mp[2]), de = c[j] - w13[p], dh = h - wm.h[p];
    tu[j] = de > 0 && dh > 0 ? 1 : de < 0 && dh < 0 ? -1 : 0; hw[j] = h;
  }
  const xa = j => Math.max(Math.min(e13[j], e26[j]) - c[j], c[j] - Math.max(e13[j], e26[j]), 0) / aK[j];   // giá đóng cửa cách vùng giá trị mấy ATR 13, nằm trong thì 0
  const vi = (ch, j) => tu[j] === -ch || tu[j] === 2 ? 1 : im[j] === -ch ? 2 : xa(j) > PK.gan ? 3 : 0;
  for (const ch of [1, -1]) {
    const h = j => ch * M.h[j], g = j => ch * c[j], m = j => ch * M.m[j], f = j => ch * F[j], q = j => ch * AD[j], dot = [];   // bán thì đổi dấu, đỉnh thành đáy; dot: các đợt cột dưới 0 đã xong
    const da = new Set();   // lai: các chỗ (đáy cột, đáy giá) đã nhận
    for (let t = 60, s = -1, cu = -99, cn = -99; t < N; t++) {
      if (s < 0 && h(t - 1) < 0) { s = t - 1; while (s > 0 && h(s - 1) < 0) s--; }
      if (s >= 0 && h(t - 1) >= 0) { dot.push({ a: s, b: t - 2, k: thap(h, s, t - 2) }); s = -1; }
      if (s < 0 || !(h(t) > h(t - 1))) continue;
      const hC = thap(h, s, t - 1), C = thap(g, hC - 3, t);
      if (t - hC > 4 || t - C > 4 || !lai && C - cu <= 4) continue;
      let hA = -1, d = null;
      const tim = ngang => {   // ngang = 0: giá phải lập cực mới; khác 0: giá chỉ ngang cực cũ, kém không quá chừng đó ATR 13, và đường MACD phải cùng phân kỳ
        for (let z = dot.length - 1; z >= 0 && hC - dot[z].b <= PK.xa[1]; z--) {
          const r = dot[z], G = thap(g, r.a - 3, C);
          if (ngang ? g(C) - g(G) > ngang * aK[C] || !(m(thap(m, s, t)) > m(thap(m, r.a, r.b + 1))) : G !== C) continue;
          for (let k = Math.max(40, r.a); k <= r.b; k++) {
            if (hC - k < PK.xa[0] || hC - k > PK.xa[1] || h(k) > .9 * h(r.k) || thap(h, k - 3, k + 3) !== k || !(h(hC) > h(k))) continue;
            if (hA < 0 || h(k) < h(hA)) { hA = k; d = r; }
          }
        }
        return hA >= 0;
      };
      if (tim(0)) cu = C;
      else if (PK.ngang && (lai || C - cn > 4) && tim(PK.ngang)) cn = C;   // nhớ riêng chỗ ngang nhau, nên chỗ có cực mới đến sau không bao giờ bị nó chặn mất
      else continue;
      if (D.t[t] < tuNgay || h(hC) / h(hA) > PK.cot) continue;
      const A = thap(g, hA - 3, hA + 3), kF = [thap(f, A - 3, Math.min(d.b, A + 3)), thap(f, C - 3, t)], kA = [thap(q, d.a, d.b + 1), thap(q, s, t)];   // đỉnh (đáy) trước và sau ở Force Index, ở A/D
      const dau = [h(hC) / h(hA) <= PK.nua, m(thap(m, s, t)) > m(thap(m, d.a, d.b + 1)), f(kF[1]) > f(kF[0]), q(kA[1]) > q(kA[0])];
      let trum = -1;
      for (let j = C - 1; j <= t && trum < 0; j++) if (D.h[j] > D.h[j - 1] && D.l[j] < D.l[j - 1] && ch * (c[j] - D.o[j]) > 0) trum = j;
      if (trum < 0 && dau.filter(x => x).length < PK.can) continue;
      if (lai) { const z = hC + ' ' + C; if (da.has(z)) continue; da.add(z); }
      ds.push({ ch, A, C, hA, hC, kF, kA, dau, trum, t, i: -1, E: NaN, S: NaN, tp: [], x: -1, X: NaN, out: '', bo: -1 });
    }
  }
  ds.sort((a, b) => a.t - b.t);
  const lv = new Int32Array(N).fill(-1);
  ds.forEach((e, k) => {
    const { ch, t } = e, truoc = ds.filter((f, q) => q < k && f.ch === ch && f.i >= 0), moi = lai ? ds.find((f, q) => q > k && f.ch === ch) : null;
    if (lai && truoc.some(f => e.C - f.C <= 4)) e.bo = t;
    for (let j = t; j < N && e.i < 0 && e.bo < 0; j++) {
      if (j > t + PK.cho || (j > t && ch * M.h[j] < ch * M.h[e.hA]) || moi && j >= moi.t) e.bo = j;
      else if (!vi(ch, j)) {
        const rong = 6 * aK[j] / c[j];
        if (!(ch * hw[j] < 0)) { e.bo = j; e.nguoc = true; } else if (rong < PK.kenh) { e.bo = j; e.hep = rong; }   // bước 6, bước 8
        else if (truoc.some(f => f.i === j)) e.bo = j;   // chỗ trước đã vào đúng nến này rồi thì thôi, một nến một lệnh
        else e.i = j;
      }
    }
    if (e.i >= 0) {
      const { i } = e, E = e.E = c[i];
      let p = 0, z = 0, s = e.S = E - ch * PK.sl * aS[i];   // s: SL đang dùng; z: mốc kế tiếp
      for (const [k, q] of PK.tp) { const g = e26[i] + ch * k * aK[i]; p += q; if (ch * (g - E) > 0) { e.tp.push({ k, p, g, j: -1 }); p = 0; } }
      for (let j = i + 1; j < N && e.x < 0; j++) {
        if (ch > 0 ? D.l[j] <= s : D.h[j] >= s) { e.x = j; e.out = s === e.S ? 'SL' : 'hòa vốn'; e.X = ch > 0 ? Math.min(D.o[j], s) : Math.max(D.o[j], s); break; }
        for (; z < e.tp.length && (ch > 0 ? D.h[j] >= e.tp[z].g : D.l[j] <= e.tp[z].g); z++) { e.tp[z].j = j; if (e.tp[z].k >= PK.ve) s = E; }
        if (z && z === e.tp.length) { e.x = j; e.out = 'TP'; e.X = e.tp[z - 1].g; }
      }
    }
    for (let j = t, z = e.x >= 0 ? e.x : e.nguoc || e.hep ? e.bo : e.bo >= 0 ? e.bo - 1 : N - 1; j <= z; j++) lv[j] = k;
  });
  return { ds, lv, tu, im, vi };
}
// Luật phân kỳ và hai ô Force Index, A/D trên biểu đồ dùng chung hai công thức này.
// Force Index: mức giá đổi so với nến trước × khối lượng, rồi lấy EMA n nến. A/D: cộng dồn (đóng − mở) / (cao − thấp) × khối lượng (công thức của
// Larry Williams, Dr. Alexander Elder dùng; chỉ báo A/D của TradingView tính kiểu khác nên hình có khi khác)
function forceIndex(D, n) { return ema(Float64Array.from(D.c, (x, j) => j ? (x - D.c[j - 1]) * D.v[j] : 0), n); }
function accDist(D) { const r = new Float64Array(D.N); for (let j = 0, x = 0; j < D.N; j++) r[j] = x += D.h[j] > D.l[j] ? (D.c[j] - D.o[j]) / (D.h[j] - D.l[j]) * D.v[j] : 0; return r; }
function macd(c, p) {
  const a = ema(c, p[0]), b = ema(c, p[1]), N = c.length, m = new Float64Array(N), h = new Float64Array(N);
  for (let i = 0; i < N; i++) m[i] = a[i] - b[i];
  const s = ema(m, p[2]);
  for (let i = 0; i < N; i++) h[i] = m[i] - s[i];
  return { m, s, h };
}

/* ---------- tải dữ liệu nến ---------- */
// RAW[mã]: nến ngày đang có (nen.js: tệp gốc + phần giữ trong máy + phần mới lấy);
// DS['mã:khung']: nến của một khung (tuần, tháng gộp từ nến ngày), start = nến đầu tiên được hiện
const RAW = {}, PENDING = {}, DS = {};
function setLoad(txt) { $('#load').hidden = false; $('#loadTx').textContent = txt; }
const newD = N => ({ N, t: new Float64Array(N), o: new Float64Array(N), h: new Float64Array(N), l: new Float64Array(N), c: new Float64Array(N), v: new Float64Array(N), start: 0 });
function loadSym(sym) {
  if (RAW[sym]) return Promise.resolve(RAW[sym]);
  if (PENDING[sym]) return PENDING[sym];
  PENDING[sym] = Nen.load(sym).then(D => RAW[sym] || (RAW[sym] = D));
  PENDING[sym].catch(() => { delete PENDING[sym]; });
  return PENDING[sym];
}
// chờ có nến của một mã. Trả về 1: có; 0: không lấy được; −1: trong lúc chờ đã bấm qua chỗ khác nên thôi
let xin = 0;
async function ready(sym) {
  const me = ++xin, hide = () => { if (V) $('#load').hidden = true; };
  hide();
  if (RAW[sym]) return 1;
  const t = setTimeout(() => { if (me === xin) setLoad(`Đang mở biểu đồ ${SYMS[sym].name}…`); }, 120);
  let ok = 0;
  try { await loadSym(sym); ok = 1; }
  catch (e) { if (me === xin) flash(`Không mở được biểu đồ ${SYMS[sym].name}: ${why(e, sym)}.`, true); }
  clearTimeout(t);
  if (me !== xin) return -1;
  hide();
  return ok;
}
function getD(sym, tf) {   // gọi sau khi loadSym đã xong
  const key = sym + ':' + tf;
  if (DS[key]) return DS[key];
  const R0 = RAW[sym];
  let D = R0, dau = 0;   // dau: nến ngày đầu tiên được hiện
  while (dau < R0.N - 1 && R0.t[dau] < SYMS[sym].tu) dau++;
  if (tf === '1d') D.start = dau;
  else {   // gộp nến ngày: tuần mở thứ Hai, tháng mở ngày 1, khớp nến 1w, 1M của Binance (hai hợp đồng), của XAUUSD trên TradingView
    const ks = KY[tf], n = R0.N, idx = [];
    for (let i = 0; i < n; i++) if (!i || ks(R0.t[i]) !== ks(R0.t[i - 1])) idx.push(i);
    D = newD(idx.length);
    for (let b = 0; b < idx.length; b++) {
      const z = b + 1 < idx.length ? idx[b + 1] : n;
      let a = idx[b], hi = -Infinity, lo = Infinity, vol = 0;
      D.t[b] = ks(R0.t[a]);
      if (a <= dau && dau < z) { D.start = b; if (SYMS[sym].ghep) a = dau; }   // BTC: tuần, tháng đầu tiên được hiện chỉ gộp từ ngày mở hợp đồng, như trên Binance (giá đóng cửa vẫn vậy nên không đổi chỉ báo). LUNC: đủ cả tuần
      for (let i = a; i < z; i++) { if (R0.h[i] > hi) hi = R0.h[i]; if (R0.l[i] < lo) lo = R0.l[i]; vol += R0.v[i]; }
      D.o[b] = R0.o[a]; D.h[b] = hi; D.l[b] = lo; D.c[b] = R0.c[z - 1]; D.v[b] = vol;
    }
  }
  DS[key] = D;
  return D;
}
/* ---------- giá mới: chạy liên tục khi đang mở app ---------- */
const NHIP = 3000;                      // lấy xong một lượt thì 3 giây sau lấy lượt kế tiếp; hỏng thì giãn dần, tối đa 30 giây
const FAIL = {}, OK_AT = {};            // từng mã: lý do lỗi của lượt gần nhất, lúc lấy được gần nhất (ms)
let loop = 0, loopT = 0, failN = 0, spin = 0;   // loop: vòng đang chạy (mở vòng mới thì vòng cũ tự thôi); spin: số lượt đang làm chữ Update nhấp nháy
async function live(byHand) {           // lấy ngay giá của mã đang xem rồi cứ thế lặp lại; app bị che thì thôi, hiện lại thì chạy tiếp
  const me = ++loop, sym = S.sym;
  clearTimeout(loopT);
  if (!V || document.hidden) return;
  await refresh(sym, byHand);
  if (me !== loop || document.hidden) return;
  xemMaKhac();
  failN = FAIL[sym] ? failN + 1 : 0;
  loopT = setTimeout(live, !failN && RAW[sym].nghi ? 30e3 : Math.min(30e3, NHIP * 2 ** failN));   // vàng đang nghỉ thì nửa phút mới hỏi lại một lần
}
// Bảng nhập vốn báo cả lệnh vào được của mã có luật khác đang hiện ở thanh trên, nên giá của mã đó cũng phải mới: 10 phút lấy một lần, qua ngày mới (7 giờ sáng) thì lấy ngay, hỏng thì một phút sau thử lại
const HOI_AT = {};   // từng mã: lúc hỏi giá gần nhất (ms)
function xemMaKhac() {
  const t = Date.now();
  if (S.show.von) for (const k of dsMa()) if (k !== S.sym && SYMS[k].luat && RAW[k] && (t - (HOI_AT[k] || 0) > (FAIL[k] ? 60e3 : 600e3) || dayStart(t / 1000) > dayStart((HOI_AT[k] || 0) / 1000))) refresh(k);
}
const why = (e, sym) => !e ? 'lỗi mạng' : e.name === 'AbortError' ? 'mạng chậm' : e.name === 'TypeError' ? 'không nối được tới ' + SYMS[sym].nguon : e.message || 'lỗi mạng';
const nghiTx = () => { const s = Nen.moLai() + VN; return `Thị trường vàng đang nghỉ, mở cửa lại lúc ${hm(s)} ${WD[dt(s).w]} ${dmy(s)}.`; };
async function refresh(sym, byHand) {
  HOI_AT[sym] = Date.now();
  // chữ Update nhấp nháy khi bấm tay, khi lấy lượt đầu, hoặc khi mạng chậm quá 1,5 giây; các lượt đều đặn thì lấy lặng lẽ
  let on = false;
  const turn = () => { if (!on && sym === S.sym) { on = true; spin++; setUpd(); } }, t0 = performance.now();
  if (byHand || !OK_AT[sym]) turn();
  const slow = setTimeout(turn, 1500);
  try {
    const D = RAW[sym] = await Nen.update(sym, byHand);
    FAIL[sym] = D.live ? '' : 'mới có nến đã đóng';
    if (D.live) OK_AT[sym] = Date.now();
    if (sym === S.sym) applyNew(byHand); else { dropDS(sym); veVon(); }
    if (byHand) flash(!D.live ? 'Chưa lấy được giá đang chạy, mới có nến đã đóng.' : D.tam ? SYMS[sym].tam : `Đã tải lại từ ${SYMS[sym].nguon} lúc ${hms(D.asOf + VN)}.${D.nghi ? ' ' + nghiTx() : ''}`, true);
  } catch (e) {
    FAIL[sym] = why(e, sym);
    veVon();   // không có giá mới mà đã qua 7 giờ sáng thì lệnh đang ghi ở bảng nhập vốn hết hạn
    if (byHand) flash('Chưa lấy được giá mới: ' + FAIL[sym] + '.', true);
  }
  clearTimeout(slow);
  if (on) setTimeout(() => { spin--; setUpd(); }, byHand ? Math.max(0, 800 - (performance.now() - t0)) : 0);   // bấm tay thì nhấp nháy ít nhất một nhịp cho thấy
  setUpd();
}
function dropDS(sym) { for (const k in DS) if (k.startsWith(sym + ':')) delete DS[k]; }
// so hai bộ nến: 2 là giống hệt, 1 là chỉ khác từ nến cuối trở đi (giá đang chạy, có nến mới), 0 là khác nhiều hơn (nến đã đóng được sửa)
function same(A, B) {
  const n = A.N - 1;
  if (B.N <= n || A.start !== B.start || A.t[n] !== B.t[n]) return 0;
  const eq = i => A.t[i] === B.t[i] && A.o[i] === B.o[i] && A.h[i] === B.h[i] && A.l[i] === B.l[i] && A.c[i] === B.c[i] && A.v[i] === B.v[i];
  for (let i = 0; i < n; i++) if (!eq(i)) return 0;
  return B.N === A.N && eq(n) ? 2 : 1;
}
let newT = 0;
function applyNew(again) {   // đưa nến mới lấy lên biểu đồ; again (bấm chữ Update): dựng lại cả biểu đồ
  clearTimeout(newT);
  if (!V) return;
  dropDS(S.sym);
  const D = getD(S.sym, S.tf), k = again ? 0 : same(V.D, D);
  if (k === 2) return;
  if (k === 1 && D.N === V.D.N) { lastBar(); return; }
  if (R.on || R.picking || draft || drag || ptrDown) { newT = setTimeout(applyNew, 1500, again); return; }   // đang vẽ, đang kéo hay đang phát lại thì chờ xong mới thêm nến, mới dựng lại
  if (k === 1 && D.N - V.D.N < 50) { lastBar(); if (timeAuto) goDefault(); return; }   // lâu mới mở lại, thêm nhiều nến một lúc thì dựng lại nhanh hơn
  V = makeView();
  build(!timeAuto || !priceAuto());   // đang phóng to, kéo tay thì giữ đúng đoạn đang xem
  syncPk();
}
function lastBar() {   // chỉ nến cuối đổi giá, hoặc có thêm nến mới: vẽ lại từ nến cuối cũ trở đi, không dựng lại nên không nháy, không mất chỗ đang xem
  const wide = fmtP(V.D.c[V.D.N - 1]).length, n0 = V.n, all = shown() === n0;   // đang phát lại thì nến cuối chưa hiện
  V = makeView();
  if (all) { for (const { s, k } of SER) for (let i = n0 - 1; i < V.n; i++) s.update(V.arr[k][i]); updLastPL(); }
  updLegends(crossI); syncReplay(); syncPk();
  if (fmtP(V.D.c[V.D.N - 1]).length !== wide) remeasureAxes(timeAuto);   // giá thêm hoặc bớt một chữ số: đo lại bề rộng trục giá
}
// Chữ "Update 30/12/26" ở góc trên (thầy đặt 30/12/2026, thay cho nút tròn xoay): ngày của nến mới nhất, bấm vào là tải lại biểu đồ, đang tải thì nhấp nháy.
// Giá cũ, giá tạm tính, vàng đang nghỉ thì có thêm lời báo. Giờ lấy giá: Hướng dẫn, mục Chú ý; laptop thì rê vào chữ cũng thấy
function setUpd() {
  const sym = S.sym, R0 = RAW[sym], el = $('#upd');
  el.classList.toggle('busy', spin > 0);
  el.hidden = !R0;
  if (!R0) return;
  const last = R0.t[R0.N - 1], p = dt(last), a = R0.asOf, s = a + VN;
  const bad = !!FAIL[sym] && Date.now() - (OK_AT[sym] || 0) > 15e3, tam = R0.tam && R0.live;   // rớt mạng vài giây thì chưa báo
  el.classList.toggle('warn', bad || tam);
  const ngay = mk('b', '', `${pad(p.d)}/${pad(p.m)}`), bao = (lop, dai, ngan) => { const x = mk('span', lop, ' · '); x.append(mk('span', 'lf', dai), mk('span', 'sf', ngan)); return [x]; };
  ngay.append(mk('span', 'nam', '/' + pad(p.y % 100)));   // màn hẹp mà có lời báo thì cất năm cho đủ chỗ (app.css)
  el.replaceChildren('Update ', ngay, ...bad ? bao('late', 'chưa có giá mới', 'giá cũ') : tam ? bao('late', 'giá tạm tính', 'tạm tính') : R0.nghi ? bao('nghi', 'đang nghỉ', 'nghỉ') : []);
  el.title = `${SY().name}: nến mới nhất là ${dmy(last)}${R0.forming ? ' (đang chạy)' : ' (đã đóng)'}${a ? `, giá lúc ${hms(s)} ngày ${dmy(s)} giờ Việt Nam` : ''}. ${bad ? 'Chưa lấy được giá mới: ' + FAIL[sym] + '. ' : (tam ? SY().tam + ' ' : '') + (R0.nghi ? nghiTx() + ' ' : '')}Bấm để tải lại biểu đồ.`;
  $('#helpAsOf').textContent = a ? `${hms(s)} ngày ${dmy(s)}` : 'chưa có';
}

/* ---------- màu lấy từ CSS để hợp chế độ sáng/tối ---------- */
const probe = document.createElement('i');
probe.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;visibility:hidden';
document.body.appendChild(probe);
const C = {};
function cv(n) { probe.style.color = `var(--${n})`; return getComputedStyle(probe).color; }
function rgba(c, a) { const m = c.match(/[\d.]+/g); return m && m.length >= 3 ? `rgba(${m[0]},${m[1]},${m[2]},${a})` : c; }
function readColors() {
  for (const k of ['bg', 'ink', 'mute', 'line', 'grid', 'acc', 'up', 'down', 'cup', 'cdn', 'edge', 'rsi', 'rsima', 'hup', 'hdn', 'amber', 'dblue', 'xlab', 'yband', 'chu', 'chd', 'che', 'e13', 'iup', 'idn', 'ib', 'ml', 'fi', 'ad']) C[k] = cv(k);
  C.hUp = C.hup; C.hUpL = rgba(C.hup, .4); C.hDn = C.hdn; C.hDnL = rgba(C.hdn, .4);
  C.vUp = rgba(C.up, .35); C.vDn = rgba(C.down, .35);
  C.im = { 1: C.iup, 0: C.ib, '-1': C.idn };   // ba màu của Impulse
  C.dw = { blue: C.dblue, red: C.down, amber: C.amber, teal: C.up, ink: C.ink };
}
// màu đường lưới theo độ đậm S.luoi. Trộn sẵn với màu nền chứ không để trong suốt, kẻo chỗ hai đường cắt nhau đậm hơn
function luoi() {
  const so = c => c.match(/[\d.]+/g).map(Number), a = so(C.bg), b = so(C.grid), l = S.luoi / 100, x = l * (.16 + .44 * l);
  const g = { visible: l > 0, color: `rgb(${[0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * x)).join(',')})` };
  return { vertLines: g, horzLines: g };
}

/* ---------- dữ liệu hiển thị cho khung đang chọn ---------- */
let V = null;
function makeView() {
  const D = getD(S.sym, S.tf), st = D.start, n = D.N - st;
  const raw = { m: macd(D.c, S.p.m), rsi: rsi(D.c, S.p.rsi), e13: ema(D.c, EL.f), imp: impulseArr(D.c), big: impulseUp(D, S.tf) };
  if (S.o.ma !== 'none') raw.rsima = S.o.ma === 'ema' ? ema(raw.rsi, S.o.maLen) : smaSkip(raw.rsi, S.o.maLen);
  const T = D.t.slice(st), arr = {};
  const line = a => { const r = new Array(n); for (let i = 0; i < n; i++) { const v = a[st + i]; r[i] = v === v ? { time: T[i], value: v } : { time: T[i] }; } return r; };
  arr.candles = new Array(n); arr.close = new Array(n); arr.vol = new Array(n);
  const toNen = S.show.imp && S.o.nen;   // nến tô màu theo Impulse như trong sách: nến tăng lõi rỗng, nến giảm lõi đặc
  for (let i = 0; i < n; i++) {
    const j = st + i;
    const b = arr.candles[i] = { time: T[i], open: D.o[j], high: D.h[j], low: D.l[j], close: D.c[j] };
    if (toNen && raw.imp[j] !== 2) { b.borderColor = b.wickColor = C.im[raw.imp[j]]; b.color = D.c[j] >= D.o[j] ? C.cup : b.wickColor; }
    arr.close[i] = { time: T[i], value: D.c[j] };
    arr.vol[i] = { time: T[i], value: D.v[j], color: D.c[j] >= D.o[j] ? C.vUp : C.vDn };
  }
  arr.e13 = line(raw.e13); arr.rsi = line(raw.rsi);
  if (SY().unit) { arr.fi = line(raw.fi = forceIndex(D, S.p.fi)); arr.ad = line(raw.ad = accDist(D)); }
  // kênh ATR: EMA ± 1, 2, 3 ATR; chấm SL của nến j tính từ nến j − 1 (biết trước khi nến j mở, không nhìn trước tương lai)
  const N = D.N, ce = ema(D.c, S.p.atr[0]), ca = atrW(D, S.p.atr[1]), da = atrW(D, S.p.sl[1]), K = S.p.sl[0];
  const dotS = new Float64Array(N).fill(NaN), dotL = new Float64Array(N).fill(NaN);
  for (let j = 1; j < N; j++) { const a = da[j - 1]; if (a === a) { dotS[j] = D.c[j - 1] + K * a; const lo = D.c[j - 1] - K * a; if (lo > 0) dotL[j] = lo; } }
  Object.assign(raw, { ce, ca, dotS, dotL });
  // mức kênh từ 0 trở xuống thì không vẽ (khung tháng: 3 ATR có lúc lớn hơn cả EMA), vì giá không thể tới đó
  for (const k of CH) { const r = new Float64Array(N); for (let j = 0; j < N; j++) { const x = ce[j] + k * ca[j]; r[j] = x > 0 ? x : NaN; } arr['ch' + k] = line(r); }
  arr.dotS = line(dotS); arr.dotL = line(dotL);
  raw.pk = SY().luat && S.tf === '1d' ? phanKy(D) : null;   // lệnh phân kỳ: chỉ mã có luật, khung ngày
  if (raw.rsima) arr.rsima = line(raw.rsima);
  // nến đầu năm: khung tuần là nến có ngày 1/1 nằm trong; khung ngày, tháng là nến đầu tiên của năm mới (vàng nghỉ ngày 1/1 nên thường là ngày 2/1)
  const years = [], nam = t => dt(t).y;
  for (let i = 0; i < n; i++) if (S.tf === '1w' ? nam(T[i] - 1) !== nam(barEnd(T[i], '1w') - 1) : st + i > 0 && nam(D.t[st + i - 1]) !== nam(T[i])) years.push(i);
  // cột MACD: đậm là dài hơn cột trước, nhạt là ngắn hơn cột trước
  const { h } = raw.m, hs = arr.mh = new Array(n);
  for (let i = 0; i < n; i++) {
    const j = st + i, v = h[j], pv = h[j - 1];
    hs[i] = v === v ? { time: T[i], value: v, color: v >= 0 ? (v >= pv || pv !== pv ? C.hUp : C.hUpL) : (v < pv || pv !== pv ? C.hDn : C.hDnL) } : { time: T[i] };
  }
  arr.ml = line(raw.m.m.map(x => x / ML));
  return { D, n, st, times: T, arr, raw, years };
}

/* ---------- chuyển đổi thời gian/giá sang toạ độ ---------- */
// Chỗ trống trước nến đầu, sau nến cuối thì đếm theo độ dài một nến; khung ngày của XAUUSD không có thứ Bảy, Chủ nhật nên từ thứ Sáu tới thứ Hai cũng
// chỉ là một nến, để hình vẽ sang bên phải nến cuối đứng yên khi có nến mới
const tuan5 = () => S.sym === 'xau' && S.tf === '1d';
const raSo = t => { const d = t / DAY + 3, w = Math.floor(d / 7), r = d - 7 * w; return 5 * w + (r < 4 ? r : 4 + (r - 4) / 3); };       // lúc t → ngày làm việc thứ mấy
const raLuc = x => { const w = Math.floor(x / 5), r = x - 5 * w; return (7 * w + (r < 4 ? r : 4 + (r - 4) * 3) - 3) * DAY; };             // ngược lại
const cach = (a, b) => tuan5() ? raSo(b) - raSo(a) : (b - a) / TFS[S.tf].sec;   // từ lúc a tới lúc b là mấy nến
const them = (a, k) => tuan5() ? raLuc(raSo(a) + k) : a + k * TFS[S.tf].sec;     // k nến sau lúc a
function tToL(t) {
  const T = V.times, n = T.length;
  if (t <= T[0]) return cach(T[0], t);
  if (t >= T[n - 1]) return n - 1 + cach(T[n - 1], t);
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (T[mid] <= t) lo = mid; else hi = mid; }
  return lo + (t - T[lo]) / (T[hi] - T[lo]);
}
function lToT(l) {
  const T = V.times, n = T.length;
  if (l <= 0) return them(T[0], l);
  if (l >= n - 1) return them(T[n - 1], l - (n - 1));
  const i = Math.floor(l), f = l - i;
  return T[i] + f * (T[i + 1] - T[i]);
}
function lOfX(x) {
  const ts = chart.timeScale(), a = ts.logicalToCoordinate(0), b = ts.logicalToCoordinate(1);
  if (a == null || b == null || b === a) return null;
  return (x - a) / (b - a);
}
// Thư viện chỉ đổi được chỉ số nguyên sang toạ độ (số lẻ trả về 0), nên tự nội suy:
// nến cách đều nhau, x(l) = x(0) + l × khoảng cách nến. Cần khi xem hình vẽ ở khung 1D trên khung 1W.
function xOfL(l) {
  const ts = chart.timeScale(), a = ts.logicalToCoordinate(0), b = ts.logicalToCoordinate(1);
  return a == null || b == null ? null : a + l * (b - a);
}
// Mỗi ô (pane) vẽ được có một chuỗi làm mốc toạ độ: ô giá dùng nến/đường giá, ô MACD dùng cột histogram, ô RSI dùng đường RSI
const paneBy = key => PANES.find(P => P.key === key) || null;
function xy(pt, key) {
  const P = paneBy(key);
  if (!P) return null;
  const x = xOfL(tToL(pt.t)), y = P.s.priceToCoordinate(pt.p);
  return x == null || y == null ? null : { x, y };
}
function paneLocal(e, key) {   // toạ độ con trỏ trong một ô cho trước
  const P = paneBy(key), pane = P && chart && chart.panes()[P.idx], el = pane && pane.getHTMLElement();
  if (!el) return null;
  const r = el.getBoundingClientRect(), sz = chart.paneSize(P.idx);
  return { key, x: e.clientX - r.left, y: e.clientY - r.top, w: sz.width, h: sz.height };
}
function paneAt(e) {   // ô đang nằm dưới con trỏ (chỉ tính vùng vẽ, không tính trục giá)
  if (!chart) return null;
  for (const P of PANES) {
    const L = paneLocal(e, P.key);
    if (L && L.x >= 0 && L.x <= L.w && L.y >= 0 && L.y <= L.h) return L;
  }
  return null;
}
function inPlot(e) {
  const r = $('#chart').getBoundingClientRect(), sz = chart.paneSize(0);
  const x = e.clientX - r.left;
  return x >= 0 && x <= sz.width && e.clientY >= r.top && e.clientY <= r.bottom - chart.timeScale().height();
}
const shown = () => R.on ? R.n : V.n;
function snapValues(key, j) {   // các mức nam châm bám vào ở nến j
  const D = V.D;
  if (key === 'price') return [D.o[j], D.h[j], D.l[j], D.c[j]];
  if (key === 'rsi') return [V.raw.rsi[j], V.raw.rsima ? V.raw.rsima[j] : NaN];
  if (key === 'fi') return [V.raw.fi[j], 0];
  if (key === 'ad') return [V.raw.ad[j]];
  return [V.raw.m.h[j], 0, S.show.ml ? V.raw.m.m[j] / ML : NaN];
}
function toPoint(key, x, y) {
  const P = paneBy(key), l = lOfX(x);
  if (!P || l == null) return null;
  const li = Math.round(l);
  let p = P.s.coordinateToPrice(y);
  if (p == null) return null;
  if (S.magnet && li >= 0 && li < shown()) {
    let best = p, bd = Infinity;
    for (const q of snapValues(key, V.st + li)) { if (q !== q) continue; const yy = P.s.priceToCoordinate(q); if (yy != null && Math.abs(yy - y) < bd) { bd = Math.abs(yy - y); best = q; } }
    p = best;
  }
  return { t: lToT(li), p: +p };
}

/* ---------- lớp vẽ hình (mỗi ô một lớp, gắn vào chuỗi mốc của ô đó) ---------- */
let tool = 'cursor', draft = null, downAt = null, drag = null, sel = null;
let daVe = false, xongVe = null;   // từ lúc cầm bút này đã vẽ được hình nào chưa; lúc và chỗ vừa vẽ xong hình cuối
let hist = [];
let pickX = null, pickDown = null;
class DrawLayer {
  constructor(key) { this.key = key; this.v = [{ zOrder: () => 'top', renderer: () => ({ draw: t => t.useMediaCoordinateSpace(s => paintDrawings(s.context, s.mediaSize, key)) }) }]; }
  attached(p) { this.req = p.requestUpdate; }
  detached() { this.req = null; }
  paneViews() { return this.v; }
  hitTest(x, y) {
    if (tool !== 'cursor' || R.picking || !V) return null;
    const h = hitTest(this.key, x, y);
    if (h) return { externalId: h.id, zOrder: 'top', cursorStyle: h.part === 'body' ? 'move' : 'grab' };
    return this.key === 'price' && !AN && trenDuong(x, y) ? { externalId: 'gia', zOrder: 'normal', cursorStyle: 'pointer' } : null;
  }
  timeAxisViews() { return this.key === 'price' ? guideAxis() : NOAX; }
}
const NOAX = [];
class PickLayer {
  constructor(main) { this.main = main; this.v = [{ zOrder: () => 'top', renderer: () => ({ draw: t => t.useMediaCoordinateSpace(s => paintPick(s.context, s.mediaSize, this.main)) }) }]; }
  attached(p) { this.req = p.requestUpdate; }
  detached() { this.req = null; }
  paneViews() { return this.v; }
}
class RsiLayer {   // nền tím nhạt giữa hai ngưỡng, và tô màu phần RSI vượt ngưỡng (như TradingView)
  constructor(series) { this.v = [{ zOrder: () => 'bottom', renderer: () => ({ draw: t => t.useMediaCoordinateSpace(s => paintRsi(s.context, s.mediaSize, series)) }) }]; }
  paneViews() { return this.v; }
}
function paintRsi(ctx, size, series) {
  if (!V || !chart) return;
  const yOb = series.priceToCoordinate(S.p.ob), yOs = series.priceToCoordinate(S.p.os);
  if (yOb == null || yOs == null) return;
  if (S.o.band) { ctx.fillStyle = rgba(C.rsi, .08); ctx.fillRect(0, Math.min(yOb, yOs), size.width, Math.abs(yOs - yOb)); }
  if (!S.o.zone) return;
  const ts = chart.timeScale(), r = ts.getVisibleLogicalRange(), n = shown();
  if (!r) return;
  const pts = [];
  for (let i = Math.max(0, Math.floor(r.from) - 1), e = Math.min(n - 1, Math.ceil(r.to) + 1); i <= e; i++) {
    const v = V.raw.rsi[V.st + i];
    if (v !== v) continue;
    const x = ts.logicalToCoordinate(i), y = series.priceToCoordinate(v);
    if (x != null && y != null) pts.push(x, y);
  }
  if (pts.length < 4) return;
  const y100 = series.priceToCoordinate(100), y0 = series.priceToCoordinate(0);
  const zone = (yLev, yEnd, col, above) => {   // vùng giữa đường RSI và ngưỡng, chỉ giữ phần vượt ngưỡng
    ctx.save();
    ctx.beginPath();
    if (above) ctx.rect(0, 0, size.width, yLev); else ctx.rect(0, yLev, size.width, size.height - yLev);
    ctx.clip();
    ctx.beginPath(); ctx.moveTo(pts[0], yLev);
    for (let k = 0; k < pts.length; k += 2) ctx.lineTo(pts[k], pts[k + 1]);
    ctx.lineTo(pts[pts.length - 2], yLev); ctx.closePath();
    const g = ctx.createLinearGradient(0, yLev, 0, yEnd);
    g.addColorStop(0, rgba(col, .08)); g.addColorStop(1, rgba(col, .55));
    ctx.fillStyle = g; ctx.fill();
    ctx.restore();
  };
  zone(yOb, y100 == null ? 0 : y100, C.up, true);
  zone(yOs, y0 == null ? size.height : y0, C.down, false);
}
class YearLayer {   // dải màu dọc đánh dấu nến đầu năm, vẽ dưới nến ở mọi ô
  constructor() { this.v = [{ zOrder: () => 'bottom', renderer: () => ({ draw: t => t.useMediaCoordinateSpace(s => paintYears(s.context, s.mediaSize)) }) }]; }
  paneViews() { return this.v; }
}
function paintYears(ctx, size) {
  if (!S.o.year || !V || !chart || !V.years.length) return;
  const ts = chart.timeScale(), n = shown(), a = ts.logicalToCoordinate(0), b = ts.logicalToCoordinate(1);
  // bề ngang vệt: bằng một nến, ít nhất 5px; xem mấy chục năm một lúc thì mảnh lại, không quá một phần năm khoảng cách giữa hai vệt
  const nen = a == null || b == null ? 0 : Math.abs(b - a), Y = V.years, cachNam = Y.length > 1 ? (Y[Y.length - 1] - Y[0]) / (Y.length - 1) * nen : Infinity;
  const w = Math.max(nen, Math.min(5, Math.max(1.5, cachNam / 5)));
  ctx.fillStyle = C.yband;
  for (const i of V.years) {
    if (i >= n) break;
    const x = ts.logicalToCoordinate(i);
    if (x == null || x < -w || x > size.width + w) continue;
    ctx.fillRect(Math.round(x - w / 2), 0, Math.max(1, Math.round(w)), size.height);
  }
}
/* ---------- Impulse: dải màu ở đáy ô giá ---------- */
const IM_TEN = { 1: 'xanh lá', 0: 'xanh dương', '-1': 'đỏ', 2: '–' };
// một khung đỏ là đủ cấm mua, một khung xanh lá là đủ cấm bán khống (The New Trading for a Living tr. 178–182)
function impCam(a) {
  const mua = a.includes(-1), ban = a.includes(1);
  return mua && ban ? 'đứng ngoài' : mua ? 'cấm mua' : ban ? 'cấm bán khống' : a.includes(2) ? '' : 'không cấm';
}
// các dải từ dưới lên: khung lớn; khung đang xem thì chỉ khi màu của nó chưa nằm sẵn trên nến
const impDai = () => !S.show.imp ? [] : [['big', TFS[S.tf].up], ['imp', S.type === 'line' || !S.o.nen ? S.tf : null]].filter(d => d[1]);
class ImpLayer {
  constructor() { this.v = [{ zOrder: () => 'normal', renderer: () => ({ draw: t => t.useMediaCoordinateSpace(s => paintImp(s.context, s.mediaSize)) }) }]; }
  paneViews() { return this.v; }
}
function paintImp(ctx, size) {
  const R0 = V && chart ? impDai() : [], x0 = R0.length ? xOfL(0) : null;
  if (x0 == null) return;
  const w = xOfL(1) - x0, i0 = Math.max(0, Math.floor(-x0 / w)), i1 = Math.min(shown() - 1, Math.ceil((size.width - x0) / w));
  R0.forEach(([k, tf], d) => {
    const a = V.raw[k], y = size.height - 6 - d * 12;
    for (let i = i0, z; i <= i1; i = z) {   // các nến liền nhau cùng màu thì vẽ một đoạn
      const m = a[V.st + i];
      for (z = i + 1; z <= i1 && a[V.st + z] === m; z++);
      if (m !== 2) { ctx.fillStyle = C.im[m]; ctx.fillRect(x0 + (i - .5) * w, y, (z - i) * w, 5); }
    }
    ctx.font = '600 9.5px ' + FONT;
    const t = TFS[tf].short, tw = ctx.measureText(t).width + 6;
    ctx.fillStyle = C.bg; ctx.fillRect(0, y - 4, tw, 10);
    ctx.fillStyle = C.mute; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillText(t, 3, y + 1.5);
  });
}
/* ---------- Lệnh phân kỳ MACD: nét đứt màu cam nối hai đỉnh (hai đáy) ở ô giá, ô MACD, và ở ô Force Index, ô A/D khi chỉ báo đó cũng phân kỳ; nhãn B (mua), S (bán); dòng Lệnh ở chú thích ---------- */
const coPk = () => !!V && S.show.pk && !!V.raw.pk;
const pkBo = (e, j) => e.bo >= 0 && e.bo <= j;   // tới nến j thì đã thôi chờ, không vào lệnh
const pkTam = e => V.D.forming && e.i === V.D.N - 1;   // vào ở nến đang chạy: chưa đóng nến nên chưa chắc
const pkCham = (e, j) => e.tp.filter(m => m.j >= 0 && m.j <= j);   // các mốc chốt đã chạm tính tới nến j
const pkSL = (e, j) => pkCham(e, j).some(m => m.k >= PK.ve) ? e.E : e.S;   // SL phải để từ sau nến j
let pkO = [];   // các nhãn đang thấy { e, x, y, w, d phía, t chữ, col màu }, để biết bấm trúng nhãn nào
// Thứ che ở ô giá: [các dòng chú thích che tới x nào, tới y nào, bảng ATR và bảng nhập vốn che từ x nào, tới y nào]; chỉ đo lúc không trỏ nến nào, để trục giá khỏi nhảy theo chữ
const TRONG = [0, 0, Infinity, 0];
let lgO = TRONG;
function lgDo() {
  const g = $('#wrap').getBoundingClientRect(), o = [...TRONG];
  for (const x of LG[0].el.children) {
    const r = x.getBoundingClientRect(), p = Math.round(r.right - g.left), d = Math.round(r.bottom - g.top);
    if (!r.height) continue;
    if (x.tagName === 'TABLE' || x === VON.el) { o[2] = Math.min(o[2], Math.round(r.left - g.left)); o[3] = Math.max(o[3], d); } else { o[0] = Math.max(o[0], p); o[1] = Math.max(o[1], d); }
  }
  return o;
}
function lgSoat() {   // chú thích, bảng ATR vừa cao lên hay thấp xuống: báo thư viện tính lại trục giá, để nhãn và nến mới không nằm khuất dưới đó
  if (!cs || !LG[0] || !(coPk() || S.show.tp || S.show.von) || crossI != null) return;
  const o = lgDo();
  if (o[1] === lgO[1] && o[3] === lgO[3]) return;
  const A = V.arr[S.type === 'line' ? 'close' : 'candles'];
  cs.update(A[shown() - 1]);
}
const pkGia = (j, tren) => S.type === 'line' ? V.D.c[j] : tren ? V.D.h[j] : V.D.l[j];   // nhãn bám đỉnh, đáy nến; biểu đồ đường thì bám giá đóng cửa
const leGia = () => ({ top: .08, bottom: S.show.vol ? .2 : .06 });   // phần để trống ở trên, ở dưới ô giá
class PkLayer {
  constructor(key) {
    const lop = (z, f) => ({ zOrder: () => z, renderer: () => ({ draw: t => t.useMediaCoordinateSpace(s => f(s.context, s.mediaSize, key)) }) });
    this.key = key; this.v = key === 'price' ? [lop('normal', paintPk), lop('top', paintPkNhan)] : [lop('normal', paintPk)];
  }
  paneViews() { return this.v; }
  autoscaleInfo(a, b) {   // trục giá nới vừa đủ để nhãn nằm gọn trong ô, không khuất dưới chú thích, không đè dải Impulse, và nến mới không khuất dưới bảng ATR
    const x0 = this.key === 'price' && LG[0] ? xOfL(0) : null;
    if (x0 == null) return null;
    const { height: H } = chart.paneSize(0), w = xOfL(1) - x0, M = leGia(), T = M.top * H, B = M.bottom * H, h1 = H - T - B - 1, nhan = [];
    if (crossI == null) lgO = lgDo();
    const i0 = Math.max(0, a), i1 = Math.min(b, shown() - 1), f = S.log ? Math.log : x => x;
    const them = (j, tren, cao) => { const i = j - V.st; if (i >= i0 && i <= i1) nhan.push({ p: f(pkGia(j, tren)), tren, cao, max: S.show.von ? .72 : .46, t0: Math.max(1, x0 + i * w - 22 < lgO[0] ? lgO[1] + 2 : 0, x0 + i * w + 22 > lgO[2] ? lgO[3] + 2 : 0) }); };
    const truoc = {};   // nhãn cùng phía ngay trước: sát nhau quá thì nhãn sau được dời ra xa nến hơn (paintPkNhan), nên chừa thêm chỗ
    if (coPk()) for (const e of V.raw.pk.ds) {
      if (e.i >= 0) { const u = truoc[e.ch], b = u && (e.i - u.i) * w < 20 ? u.b + 1 : 0; truoc[e.ch] = { i: e.i, b }; them(e.i, e.ch < 0, 9 + PILL_H + b * (PILL_H + 1)); }
      if (e.out === 'SL') them(e.x, e.ch < 0, (w >= 3 ? 22 + PILL_H / 2 : 11) + ((e.x - e.i) * w < 20 + PK_SL ? 9 + PILL_H : 0));
    }
    let cao = -Infinity;   // nến cao nhất trong những nến nằm sau bảng ATR, bảng nhập vốn
    for (let i = Math.max(i0, Math.ceil((lgO[2] - x0) / w - .5)); i <= i1; i++) cao = Math.max(cao, f(pkGia(V.st + i, true)));
    if (cao > -Infinity) nhan.push({ p: cao, tren: true, cao: 3, max: S.show.von ? .66 : .36, t0: lgO[3] });
    if (!nhan.length || h1 < 40) return null;
    let lo = Infinity, hi = -Infinity;   // khoảng giá của mọi thứ đang vẽ ở ô giá
    for (const k of GIA) for (let i = i0, A = V.arr[k]; i <= i1; i++) { const q = A[i], u = q.high || q.value, v = q.low || q.value; if (u > hi) hi = u; if (v < lo) lo = v; }
    lo = f(lo); hi = f(hi);
    for (let l = 0; l < 2; l++) for (const { p, tren, cao, t0, max } of nhan) {   // đầu trên của nhãn không cao hơn t0, đầu dưới không thấp hơn dải Impulse; ô thấp quá thì thôi, đừng ép nến dẹp lép
      const r = Math.min(max, (t0 + (tren ? cao : -4) - T) / h1), z = tren ? 0 : Math.min(.35, (impDai().length * 12 + 1 + cao - B) / h1);
      if (r > 0) hi = Math.max(hi, (p - r * lo) / (1 - r));
      if (z > 0) lo = Math.min(lo, (p - z * hi) / (1 - z));
    }
    return { priceRange: { minValue: S.log ? Math.exp(lo) : lo, maxValue: S.log ? Math.exp(hi) : hi } };
  }
  hitTest(x, y) { return this.key === 'price' && tool === 'cursor' && !R.picking && pkTrung(x, y) ? { externalId: 'pk', zOrder: 'top', cursorStyle: 'pointer' } : null; }
}
const PK_SL = 14;   // nửa bề ngang của chữ SL ở nến chạm SL
const pkTrung = (x, y, d = 5 * TOUCH) => {   // nhãn nằm dưới ngón tay; trúng mấy nhãn thì lấy nhãn gần nhất
  const xa = q => Math.hypot(x - q.x, y - q.y);
  return pkO.filter(q => Math.abs(x - q.x) <= q.w / 2 + d && Math.abs(y - q.y) <= PILL_H / 2 + d).sort((a, b) => xa(a) - xa(b))[0];
};
function paintPk(ctx, size, key) {
  const Q = chart && coPk() ? paneBy(key) : null, x0 = Q ? xOfL(0) : null;
  if (x0 == null || (key === 'm' && S.p.m.join() !== EL.mp.join()) || (key === 'fi' && S.p.fi !== PK.fi)) return;   // ô MACD, ô Force Index đang đặt số khác thì hình không phải hình của luật
  const w = xOfL(1) - x0, a = key === 'price' ? V.D.c : key === 'm' ? V.raw.m.h : V.raw[key], j = V.st + shown() - 1, trai = x0 - w / 2;
  ctx.lineWidth = 1.5; ctx.setLineDash([5, 3]); ctx.strokeStyle = C.amber;   // mua hay bán đều màu cam (thầy dặn 29/12/2026)
  for (const e of V.raw.pk.ds) {
    if (e.t > j || pkBo(e, j)) continue;
    if ((key === 'fi' && !e.dau[2]) || (key === 'ad' && !e.dau[3])) continue;   // chỉ báo đó không phân kỳ thì không có đường
    const [u, v] = { price: [e.A, e.C], m: [e.hA, e.hC], fi: e.kF, ad: e.kA }[key], xv = x0 + (v - V.st) * w, yv = Q.s.priceToCoordinate(a[v]);
    let xu = x0 + (u - V.st) * w, yu = Q.s.priceToCoordinate(a[u]);
    if (yu == null || yv == null || xv < 0 || xu > size.width) continue;
    if (xu < trai) { yu += (yv - yu) * (trai - xu) / (xv - xu); xu = trai; }   // đầu trước nằm ở nến không hiện nữa: chỉ vẽ từ nến đầu tiên
    ctx.beginPath(); ctx.moveTo(xu, yu); ctx.lineTo(xv, yv); ctx.stroke();
  }
  ctx.setLineDash([]);
}
const pkBS = e => e.ch > 0 ? 'B' : 'S';   // chữ mua, bán ở nhãn, bảng ATR, dòng Lệnh viết tắt là B, S (thầy dặn 29/12/2026); câu kể lại lệnh thì vẫn viết đủ chữ
function paintPkNhan(ctx, size) {   // nhãn B, S có mũi nhọn chỉ vào nến vào lệnh (nến đang chạy thì nhạt, có dấu hỏi); chấm SL ở nến chạm SL. Chấm số 1, 2, 3 ở nến chạm TP thầy bảo bỏ 29/12/2026: xem ở bảng ATR
  pkO = [];
  const x0 = chart && coPk() ? xOfL(0) : null;
  if (x0 == null) return;
  const w = xOfL(1) - x0, j = V.st + shown() - 1, xOf = k => x0 + (k - V.st) * w, thay = x => x > -20 && x < size.width + 20;
  const yOf = (k, tren) => cs.priceToCoordinate(pkGia(k, tren));
  const vao = V.raw.pk.ds.filter(e => e.i >= 0 && e.i <= j);
  ctx.font = PILL_FONT;
  for (const e of vao) {   // xếp chỗ và vẽ mũi nhọn trước, chữ vẽ sau cùng để không bị vạch nối nào đè lên
    const x = xOf(e.i), y = thay(x) ? yOf(e.i, e.ch < 0) : null, d = e.ch;   // mua: nhãn dưới nến
    if (y == null) continue;
    const t = pkBS(e) + (pkTam(e) ? '?' : ''), y1 = y + d * 4, col = e.ch > 0 ? C.up : C.down, r = ctx.measureText(t).width + 12, xn = clamp(x, r / 2 + 1, size.width - r / 2 - 1);
    let yn = y1 + d * (5 + PILL_H / 2);
    // xem một đoạn dài thì các nhãn sát nhau: nhãn sau đè lên nhãn trước thì dời ra xa nến hơn, có vạch nối, để chữ nào cũng đọc được
    for (let q; (q = pkO.find(q => q.d === d && Math.abs(q.x - xn) < (q.w + r) / 2 && Math.abs(q.y - yn) < PILL_H));) yn = q.y + d * (PILL_H + 1);
    ctx.globalAlpha = pkTam(e) ? .6 : 1;
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x, y1); ctx.lineTo(x - 5, y1 + d * 6); ctx.lineTo(x + 5, y1 + d * 6); ctx.closePath(); ctx.fill();
    if (Math.abs(yn - y1) > 5 + PILL_H) ctx.fillRect(x - .75, Math.min(y1, yn), 1.5, Math.abs(yn - y1));
    pkO.push({ e, x: xn, y: yn, w: r, d, t, col });
  }
  for (const { e, x, y, t, col } of pkO) { ctx.globalAlpha = pkTam(e) ? .6 : 1; pill(ctx, t, x, y, col, '#ffffff', 'center'); }
  ctx.globalAlpha = 1;
  for (const e of vao) {
    if (e.out !== 'SL') continue;
    const x = xOf(e.x), tren = e.ch < 0, d = tren ? -1 : 1;
    let y = e.x <= j && thay(x) ? yOf(e.x, tren) : null;
    if (y == null) continue;
    const chu = w >= 3, q = pkO.find(q => q.e === e);   // nến mảnh quá thì chỉ còn chấm, không chữ
    if (q && q.d === d && Math.abs(x - q.x) < q.w / 2 + (chu ? PK_SL : 4) && Math.abs(y + d * (chu ? 17 : 7) - q.y) < (chu ? 14 : 4) + PILL_H / 2) y = q.y + d * PILL_H / 2;   // chạm SL ngay sau khi vào: chấm nằm ngoài nhãn của chính lệnh đó, khỏi đè nhau
    if (chu) pill(ctx, 'SL', x, y + d * 21, rgba(C.bg, .8), C.down, 'center');
    ctx.fillStyle = C.down; ctx.beginPath(); ctx.arc(x, y + d * 7, 3.5, 0, Math.PI * 2); ctx.fill();
  }
}
const pkLoi = e => {   // lời (lỗ) của cả lệnh, cộng từng phần đã chốt, tính theo phần trăm giá vào, chưa trừ phí
  let con = 100, x = 0;
  for (const m of e.tp) if (m.j >= 0) { con -= m.p; x += m.p * (m.g - e.E); }
  return e.ch * (x + con * (e.X - e.E)) / 100 / e.E;
};
function pkKe(e) {   // bấm vào nhãn B, S: kể lại lệnh đó
  const D = V.D, j = V.st + shown() - 1, l = pkLoi(e), ngay = k => { const p = dt(D.t[k]); return `${p.d}/${p.m}`; };
  let dau = `${e.ch > 0 ? 'Mua' : 'Bán'} ${dmy(D.t[e.i])} ở ${fmtL(e.E)}, SL ${fmtL(e.S)}.`;
  if (pkTam(e)) return dau + ' Nến chưa đóng, chưa chắc.';
  const tp = pkCham(e, j).map(m => `TP${m.k} ${ngay(m.j)} ở ${fmtL(m.g)}`);
  if (tp.length) dau += ` ${tp.join(', ')}.`;
  if (e.x < 0 || e.x > j) return dau + (pkSL(e, j) === e.S ? ' Đang giữ.' : ' Đang giữ, SL đã về giá vào.');
  if (e.out !== 'TP') dau += ` ${e.out === 'SL' ? 'Chạm SL' : 'Phần còn lại về giá vào'} ${ngay(e.x)}.`;
  return `${dau} Cả lệnh ${l > 0 ? 'lời' : 'lỗ'} ${fmt(Math.abs(l * 100), 1)}%.`;
}
// Lúc không có lệnh: chỗ bấm để biểu đồ chạy tới lệnh gần nhất (30/12/2026 thầy không thấy phân kỳ đâu, tưởng app ẩn đi). Nút làm một lần, sau đó chỉ thay chữ:
// chú thích được viết lại liên tục, đúng lúc đang bấm mà nút bị thay thì mất cú bấm đó
function pkGan() {
  const b = mk('button', 'lk'), ten = mk('span'), lai = mk('span', 'x'), o = { b, ten, lai, i: -1 };
  b.type = 'button'; b.append(mk('span', 'sf', 'Phân kỳ: '), mk('span', 'lf', 'gần nhất: '), ten, lai);   // màn đứng hẹp: ngắn để nằm vừa bên trái bảng ATR
  b.addEventListener('click', () => { if (o.i >= 0) { boMoc(); hienNen(o.i - V.st); } });
  return o;
}
let pkDong = null;   // lệnh đang ghi ở dòng Lệnh
function pkNoi(j, b, s, t, gan) {   // dòng Lệnh ở nến j: vào, đang giữ, vừa xong, đang chờ, hay chưa có gì
  const { ds, lv, tu, im, vi } = V.raw.pk, D = V.D, e = lv[j] < 0 ? null : ds[lv[j]], chay = D.forming && j === D.N - 1;
  const so = (nhan, x, cls) => [mk('span', 'k', nhan + '\u00a0'), mk('em', cls, fmtL(x))];   // dấu cách không ngắt: xuống dòng thì nhãn đi cùng số
  t.replaceChildren(); pkDong = e;
  b.className = e ? e.ch > 0 ? 'pos' : 'neg' : '';
  const g = e ? null : ds.filter(q => q.x >= 0 && q.x < j).pop();
  b.parentNode.classList.toggle('trong', !e && !g);   // chưa có gì thì màn hẹp cất dòng này cho đỡ che nến
  b.parentNode.classList.toggle('gan', !!g);
  gan.b.hidden = !g; gan.i = g ? g.i : -1;
  s.className = e ? '' : 'x';
  if (!e) {
    b.textContent = '';
    s.replaceChildren(mk('span', 'k', 'chưa có chỗ đủ luật' + (g ? ' · ' : '')));
    if (g) { const l = pkLoi(g); gan.ten.textContent = `${pkBS(g)} ${dmy(D.t[g.i])}`; gan.lai.textContent = `, ${l > 0 ? 'lời' : 'lỗ'} ${fmt(Math.abs(l * 100), 1)}%`; }
    return;
  }
  const mui = e.ch > 0 ? '▲ ' : '▼ ', ten = pkBS(e);
  if ((e.nguoc || e.hep) && j === e.bo) {   // bỏ vì bước 6 hay bước 8: nói lý do ở đúng nến đó rồi thôi
    const k = mk('span', 'k'), x = s => mk('span', 'x', s);
    b.textContent = mui + 'Bỏ ' + ten + (chay ? '?' : '');   // dấu hỏi như ở nhãn: nến chưa đóng, chưa chắc
    if (e.nguoc) k.append('cột ', x('MACD '), 'tuần ', x('đã '), `${e.ch > 0 ? 'trên' : 'dưới'} 0`);
    else k.append('kênh ', x('±3 ATR '), 'hẹp', x(`, ${fmt(e.hep * 100, 1)}% giá, cần từ ${PK.kenh * 100}%`));
    k.append(x(chay ? ', nếu đóng nến như lúc này' : ''));
    s.replaceChildren(k);
    return;
  }
  if (e.i < 0 || j < e.i) {
    const con = e.t + PK.cho - j + (chay ? 1 : 0);   // nến đang chạy thì còn tính cả nó
    b.textContent = con ? mui + 'Chờ ' + ten : mui + 'Thôi chờ ' + ten;
    const k = mk('span', 'k'), x = s => mk('span', 'x', s), v = vi(e.ch, j);   // chữ mang lớp x thì màn hẹp cất đi cho vừa một dòng
    const ly = v === 3 ? ['giá còn xa ', x('vùng '), 'EMA', x(' 13 và 26')] : [x('nến '), v === 2 ? `ngày còn ${IM_TEN[im[j]]}` : `tuần còn ${IM_TEN[tu[j]]}`];
    if (chay && j === e.t) { const s = x('; '); s.append(...ly); k.append('nếu đóng nến như lúc này', s); } else k.append(...ly, con ? `, chờ thêm ${con} nến` : `, đã đủ ${PK.cho} nến`);
    s.replaceChildren(k);
    return;
  }
  const cham = pkCham(e, j), moi = cham.filter(m => m.j === j), sl = pkSL(e, j);   // moi: mốc vừa chạm ở nến này
  if (!S.show.tp && j !== e.x && !(chay && j === e.i)) t.append(...e.tp.slice(cham.length).flatMap(m => [' ', ...so('TP' + m.k, m.g, 'c-chu')]));   // các mốc còn chờ (bảng ATR đang hiện thì đã ghi ở đó); màn hẹp thì xuống dòng thành một cụm
  if (j === e.i) {
    b.textContent = mui + (chay ? `${ten} nếu đóng nến như lúc này` : `${ten} ${fmtL(e.E)}`);
    s.replaceChildren(...so('SL', e.S, 'c-chd'));
  } else if (j === e.x) {
    const l = pkLoi(e);
    b.textContent = mui + (e.out === 'TP' ? `Chạm TP${moi.at(-1).k}, xong lệnh ${ten}` : `${ten} ${e.out === 'SL' ? 'chạm SL' : 'về giá vào'} ${fmtL(e.X)}`);
    s.replaceChildren(mk('em', l > 0 ? 'pos' : 'neg', `${l > 0 ? 'lời' : 'lỗ'} ${fmt(Math.abs(l * 100), 1)}%`));
  } else if (moi.length) {
    b.textContent = `${mui}Chạm TP${moi.at(-1).k}, chốt ${moi.reduce((x, m) => x + m.p, 0)}%`;
    s.replaceChildren(...so(moi.some(m => m.k >= PK.ve) ? 'dời SL về' : 'SL', sl, 'c-chd'));
  } else {
    b.textContent = `${mui}Giữ ${ten} ${fmtL(e.E)}`;
    s.replaceChildren(...so('SL', sl, 'c-chd'));
  }
}
// Bảng ATR ở góc trên bên phải ô giá, để đặt TP: giá ở ±1, ±2, ±3 ATR của nến j. Đang giữ lệnh phân kỳ thì ghi ba giá đã lấy ở nến vào lệnh (để yên,
// không chạy theo kênh) kèm phần trăm của từng TP, mốc nào chạm rồi thì mờ đi, có dấu ✓. o: các ô của bảng, [dòng][cột]
function bangNoi(j, o) {
  const { ce, ca, pk } = V.raw, q = coPk() && pk.lv[j] >= 0 ? pk.ds[pk.lv[j]] : null, e = q && q.i >= 0 && q.i <= j && !pkTam(q) ? q : null;
  const ghi = (r, ...x) => x.forEach(([chu, lop], c) => { o[r][c].textContent = chu; o[r][c].className = lop || ''; }), ngay = e && dt(V.D.t[e.i]);
  ghi(0, ['ATR'], [e ? `TP ${pkBS(e)} ${ngay.d}/${ngay.m}` : 'TP B', e && e.ch < 0 ? 'c-chd' : 'c-chu'], ['TP S', 'c-chd']);   // tô màu như nhãn B, S (thầy nhờ 30/12/2026)
  o[0][1].colSpan = e ? 2 : 1; o[0][2].hidden = !!e;
  for (const k of [1, 2, 3]) {
    const m = e && e.tp.find(m => m.k === k), cham = !!m && m.j >= 0 && m.j <= j;
    if (e) ghi(k, [(e.ch > 0 ? '+' : '−') + k], [m ? fmtLv(m.g) : '–', e.ch > 0 ? 'c-chu' : 'c-chd'], [cham ? '✓' : m ? m.p + '%' : '']);
    else ghi(k, ['±' + k], [fmtLv(ce[j] + k * ca[j]), 'c-chu'], [fmtLv(ce[j] - k * ca[j]), 'c-chd']);
    o[k][0].parentNode.classList.toggle('roi', cham);
  }
}
function syncPk() {   // Hướng dẫn: kết quả của luật trên khung ngày của mã đang xem, đang xem khung nào cũng vậy (xem vàng thì mục này cất đi)
  const el = $('#helpPk'), co = V && SY().luat && RAW[S.sym];
  if ($('#pHelp').hidden) return;
  el.hidden = !co;
  if (!co) return;
  // LUNC chỉ hiện từ 1/12/2026 nhưng đếm từ nến đầu tiên 9/9/2022; BTC thì nến trước ngày app hiện là giá giao ngay nên không đếm
  const D = getD(S.sym, '1d'), dau = SY().ghep ? D.start : 0;
  const a = (dau === D.start && V.raw.pk || phanKy(D, S.sym, D.t[dau])).ds.filter(e => e.i >= 0 && e.i < (D.forming ? D.N - 1 : D.N)), z = a.filter(e => e.x >= 0), loi = z.filter(e => pkLoi(e) > 0).length;
  // thầy dặn 30/12/2026, 22g56: mở đầu là "Kết quả giao dịch tính từ", ghi rõ các lệnh đó ở khung nào, tô màu khác các mục khác (app.css)
  el.replaceChildren(mk('b', '', `Kết quả giao dịch tính từ ${dmy(D.t[dau])} tới ${dmy(D.t[D.N - 1])}: ${z.length} lệnh đã xong trên khung 1D (nến ngày), ${loi} lời, ${z.length - loi} lỗ${a.length > z.length ? `, còn ${a.length - z.length} lệnh đang giữ` : ''}.`),
    ' Đây là số trên giá cũ, lệnh còn ít, không có nghĩa là lần sau cũng lời.' + (dau < D.start ? ` Biểu đồ chỉ hiện từ ${dmy(D.t[D.start])} nên không thấy các lệnh trước đó.` : ''));
}

/* ---------- bảng nhập vốn ngay dưới bảng ATR (từ 3.4, thầy nhờ 30/12/2026): gõ vốn bằng USDT, app tính rủi ro theo Dr. Elder rồi ghi Entry, SL, ba TP, số lượng.
   Từ 3.5 (thầy nhờ 31/12/2026): không có lệnh thì chỉ còn đúng một dòng "Hiện tại không có lệnh giao dịch", có lệnh mới bày đủ; lệnh vào được tới 48 giờ kể từ lúc nến tín hiệu đóng và
   Entry là giá đang chạy; ô Nạp Binance để biết đòn bẩy; nút Mở lệnh để xác nhận đã vào rồi, từ đó bảng theo dõi lệnh ấy. App chỉ ghi lại, không đặt lệnh trên sàn ---------- */
// RUI: chạm SL thì cả lệnh không lỗ quá 2% vốn, tính cả phí (quy tắc 2%); THANG: lỗ trong tháng cộng rủi ro của các lệnh đang giữ mà tới 6% vốn thì nghỉ tới hết
// tháng (quy tắc 6%); cả hai ở Come Into My Trading Room tr. 228–235. PHI: phí một lần khớp trên Binance Futures, 0,05% là mức cao (lệnh thị trường), tính cho cả lúc vào lẫn lúc ra
// HAN: lệnh còn vào được trong mấy ngày kể từ lúc nến tín hiệu đóng (đo 31/12/2026 trên nến ngày của altcoin: trễ tới 48 giờ, vào ở giá lúc đó, SL và TP giữ nguyên thì không kém; 72 giờ thì kém)
// BAY, XA: đòn bẩy nhiều nhất BAY lần, và giá thanh lý lúc ký quỹ Cô lập phải cách giá vào ít nhất XA lần quãng từ giá vào tới SL. Hai số này app tự đặt cho an toàn, sách chỉ dặn tránh đòn bẩy cao
const RUI = .02, THANG = .06, PHI = .0005, HAN = 2, BAY = 10, XA = 1.5;
/* Các lệnh đã bấm Mở lệnh, cất riêng một khóa: { 'lunc.b1798502400': { S, tp: [[đường kênh thứ mấy, phần trăm, giá], …], g giá vào, n số lượng (0 là không ghi), l lúc bấm, x lúc đóng (0 là đang giữ) } }.
   Tên lệnh gồm mã, b (mua) hay s (bán), giờ mở của nến tín hiệu, nên hai máy gọi giống nhau. SL, TP chép lại lúc bấm rồi để yên. l, x tính bằng giây */
const KLENH = 'trading-app:lenh:v1', tenLenh = (sym, e, D) => `${sym}.${e.ch > 0 ? 'b' : 's'}${D.t[e.i]}`;
const chLenh = ma => ma.split('.')[1][0] === 'b' ? 1 : -1, ngayLenh = ma => Number(ma.split('.')[1].slice(1));   // mua hay bán; giờ mở của nến tín hiệu
function docMotLenh(ma, r) {   // một lệnh đọc từ bản lưu hay từ máy kia: sai số liệu thì null
  const m = /^(\w+)\.[bs]\d{9,10}$/.exec(ma), so = x => typeof x === 'number' && x > 0 && x < 1e12, giay = x => Number.isSafeInteger(x) && x >= 0;
  if (!m || !has(SYMS, m[1]) || !SYMS[m[1]].luat || !isObj(r) || !so(r.S) || !so(r.g) || !(r.n === 0 || so(r.n)) || !giay(r.l) || !giay(r.x) || !Array.isArray(r.tp) || !r.tp.length) return null;
  const ch = chLenh(ma), dung = r.tp.every((t, i) => Array.isArray(t) && t.length === 3 && t.every(so) && ch * (t[2] - (i ? r.tp[i - 1][2] : r.g)) > 0);
  return dung && ch * (r.g - r.S) > 0 ? { S: r.S, tp: r.tp.map(t => t.slice()), g: r.g, n: r.n, l: r.l, x: r.x } : null;
}
function docLenh() { const o = fetchStore(KLENH), r = {}; if (isObj(o)) for (const k in o) { const v = docMotLenh(k, o[k]); if (v) r[k] = v; } return r; }
let LENH = docLenh();
function ghiLenh(ma, r) {   // r null là bỏ hẳn. Đọc lại trước khi ghi, vì cửa sổ khác của app trên máy này có khi vừa ghi
  LENH = docLenh();
  if (r) LENH[ma] = r; else delete LENH[ma];
  store(KLENH, LENH); DongBo.doi(); veVon();
}
// Theo lệnh r đã mở, trên nến ngày D, tới nến j, cùng cách tính với phanKy: nến chạm cả SL lẫn TP thì tính là SL, chạm TP2 thì từ nến sau SL về giá vào thật. Lúc bấm Mở lệnh giá chưa chạm
// SL, chưa chạm TP nào, nên nến của chính ngày đó mà có chạm thì là chạm sau khi đã vào. Trả về cùng dạng với một lệnh của phanKy
function theoLenh(r, ch, D, j) {
  let i = j, z = 0, s = r.S;
  while (i > 0 && D.t[i] > r.l) i--;
  const o = { ch, i, E: r.g, S: r.S, tp: r.tp.map(([k, p, g]) => ({ k, p, g, j: -1 })), x: -1, X: NaN, out: '' };
  for (let q = i; q <= j && o.x < 0; q++) {
    if (ch > 0 ? D.l[q] <= s : D.h[q] >= s) { o.x = q; o.out = s === r.S ? 'SL' : 'hòa vốn'; o.X = q === i ? s : ch > 0 ? Math.min(D.o[q], s) : Math.max(D.o[q], s); break; }
    for (; z < o.tp.length && (ch > 0 ? D.h[q] >= o.tp[z].g : D.l[q] <= o.tp[z].g); z++) { o.tp[z].j = q; if (o.tp[z].k >= PK.ve) s = r.g; }
    if (z === o.tp.length) { o.x = q; o.out = 'TP'; o.X = o.tp[z - 1].g; }
  }
  return o;
}
const motLenh = (ch, E, g) => ch * (g - E) - PHI * (E + g);   // lời (âm là lỗ) của một đơn vị vào ở E, ra ở g, đã trừ phí hai lần khớp
const laiLenh = (o, Q, P) => o.tp.reduce((x, m, i) => x + Q[i] * motLenh(o.ch, o.E, m.j >= 0 ? m.g : P), 0);   // cả lệnh: phần đã chạm TP tính ở TP đó, phần còn lại tính ở giá P; Q: số lượng chia cho từng TP
const chiaTP = (tp, n) => { let cong = 0, da = 0; return tp.map(m => { const den = Math.round(n * (cong += m.p) / 100), q = den - da; da = den; return q; }); };   // làm tròn cộng dồn, nên các phần cộng lại đúng bằng cả lệnh

// "1000", "1.000", "1,000", "1.234,5", "1,234.5" → số. Có cả chấm lẫn phẩy thì dấu sau cùng là dấu lẻ; một dấu lặp lại thì là dấu ngăn hàng nghìn. Chỉ có một dấu mà đúng ba chữ số theo sau ("3.958")
// thì hiểu cách nào cũng được: lấy dấu ngăn hàng nghìn, trừ khi biết trước số đó cỡ bao nhiêu (gan: giá đang chạy, số lượng app tính) mà đọc thành số lẻ lại gần hơn
function docSo(s, gan) {
  s = s.replace(/[^\d.,]/g, '');
  const i = Math.max(s.lastIndexOf('.'), s.lastIndexOf(',')), le = s.slice(i + 1), tron = Number(s.replace(/[.,]/g, '')), co = i < 0 ? tron : Number(s.slice(0, i).replace(/[.,]/g, '') + '.' + le);
  if (s.includes('.') && s.includes(',')) return co;
  if (i >= 0 && s.split(s[i]).length > 2) return tron;
  return le.length === 3 && /^[1-9]\d{0,2}$/.test(s.slice(0, Math.max(0, i))) && !(gan > 0 && Math.abs(Math.log(co / gan)) < Math.abs(Math.log(tron / gan))) ? tron : co;
}
const docVon = s => { const x = docSo(s); return laVon(x) ? Math.round(x * 100) / 100 : 0; };
// o, n: ô gõ vốn, ô gõ số tiền nạp vào sàn; g, k: ô giá vào, ô số lượng lúc xác nhận. Bốn ô làm một lần, nằm yên đó dù bảng vẽ lại, để đang gõ không mất chữ
// cu: nội dung đang hiện; mo: { tên lệnh: thầy đã bấm mở hay cất các con số }; hen: vừa gõ, chờ lưu; hoi: đang hỏi lại { ma, viec: 'mo' hay 'dong', e, P, kl, loi };
// vua: việc vừa làm, còn hoàn tác được { ma, r bản cũ, chu, den }; luc: lúc bấm nút gần nhất
const VON = { el: mk('div', 'von'), o: mk('input'), n: mk('input'), g: mk('input'), k: mk('input'), cu: '', mo: {}, hen: 0, hoi: null, vua: null, vuaT: 0, luc: -1e4 };
for (const [i, ten, goi] of [[VON.o, 'Vốn giao dịch, tính bằng USDT', 'nhập vốn'], [VON.n, 'Số tiền nạp vào Binance, tính bằng USDT', 'số tiền'], [VON.g, 'Giá vào', ''], [VON.k, 'Số lượng', 'để trống']]) {
  Object.assign(i, { type: 'text', inputMode: 'decimal', enterKeyHint: 'done', autocomplete: 'off', spellcheck: false, maxLength: 16, placeholder: goi });
  i.setAttribute('aria-label', ten);
}
VON.el.setAttribute('role', 'group'); VON.el.setAttribute('aria-label', 'Bảng nhập vốn');
const vonO = () => { for (const [k, o] of [['von', VON.o], ['nap', VON.n]]) o.value = !S[k] ? '' : document.activeElement === o ? String(S[k]).replace('.', ',') : fmtK(S[k]); };   // đang gõ thì số trơn, gõ xong thì có dấu chấm hàng nghìn
function luuVon() { if (VON.hen) { clearTimeout(VON.hen); VON.hen = 0; save(); } }
/* Cỡ của lệnh e nếu vào ở giá P: số lượng làm tròn xuống theo bước của sàn. Giá đang chạy mà gần SL hơn giá tín hiệu thì vẫn không lấy nhiều hơn số lượng ở giá tín hiệu, kẻo SL sát quá thì
   lệnh phình to. Tính trên đúng các giá ghi ở bảng, để thầy bấm máy tính lại cũng ra như vậy. Có ghi số tiền nạp thì lệnh còn phải vừa số tiền đó ở đòn bẩy cao nhất được phép.
   tp: ba mốc chốt lời như ghi ở bảng; n: số lượng; q: chia cho từng TP; du: đủ lệnh nhỏ nhất của sàn; bay: đòn bẩy thấp nhất đủ tiền vào lệnh, max: cao nhất được phép; ky: tiền sàn giữ, kể cả phí; nhac: câu nhắc */
function coLenh(e, { ld, mm, san: [le, toi] }, P) {
  const tr = x => Number(x.toFixed(ld)), b = 10 ** -le, E = tr(P), s = tr(e.S), it = Math.max(1, Math.ceil(toi / E / b - 1e-9)), lo = -Math.min(motLenh(e.ch, E, s), motLenh(e.ch, tr(e.E), s));
  let max = 1; while (max < BAY && e.ch * (E - E * (1 - e.ch / (max + 1)) / (1 - e.ch * mm)) >= XA * Math.abs(E - s)) max++;   // giá thanh lý ở đòn bẩy L, ký quỹ Cô lập: E × (1 ∓ 1/L) / (1 ∓ mm)
  const ky = L => E * (1 / L + 2 * PHI) * b, du2 = Math.floor(S.von * RUI / lo / b + 1e-9), vua = S.nap ? Math.floor(S.nap / ky(max) + 1e-9) : Infinity, n = Math.min(du2, vua), du = n >= it;
  let bay = 1; while (bay < max && n * ky(bay) > (S.nap || Math.max(S.von, n * ky(max))) + 1e-9) bay++;
  const len = x => fmt(Math.ceil(x), 0), nhac = !S.von || (du && n === du2) ? '' : du2 < it ? `Cần vốn từ ${len(it * b * lo / RUI)} USDT mới đủ lệnh nhỏ nhất`
    : du ? `Nạp từ ${len(du2 * ky(max))} USDT mới đủ cỡ lệnh 2%` : `Cần nạp từ ${len(it * ky(max))} USDT mới đủ lệnh nhỏ nhất`;
  return { E, S: s, tp: e.tp.map(m => ({ k: m.k, p: m.p, g: tr(m.g), j: -1 })), n: n * b, q: chiaTP(e.tp, n).map(x => x * b), du, bay, max, ky: n * ky(bay), nhac };
}
// Mã sym lúc này (đang phát lại thì là lúc đang phát tới), luôn xét trên nến ngày dù đang xem khung nào. vao: lệnh vào được, nến tín hiệu đóng chưa quá 48 giờ, giá chưa chạm TP1 hay SL,
// thầy cũng chưa bấm Mở lệnh; j: nến đang chạy, dong: nến đóng gần nhất; cu: nến đang có đã cũ (chưa lấy được giá) nên chưa biết. null: mã chưa có luật, hay chưa có nến
const PKC = {};   // lệnh phân kỳ của mã khác, hay của khung 1D lúc đang xem 1W, 1M: có nến mới thì tính lại
function lenhMa(sym) {
  if (!SYMS[sym].luat || !RAW[sym]) return null;
  const D = getD(sym, '1d'), xem = sym === S.sym, phat = xem && R.on;
  if (!(xem && V.D === D && V.raw.pk) && (PKC[sym] || {}).D !== D) PKC[sym] = { D, pk: phanKy(D, sym) };
  const { ds } = xem && V.D === D && V.raw.pk || PKC[sym].pk;
  let j = D.N - 1;
  if (phat) { const den = barEnd(V.times[shown() - 1], S.tf); while (j && D.t[j] >= den) j--; }
  const dong = D.forming && j === D.N - 1 ? j - 1 : j, r = { D, j, dong, vao: null, cu: !phat && Date.now() / 1000 >= D.t[dong] + 2 * DAY };
  for (const e of ds) if (e.i >= 0 && e.i <= dong && e.i > dong - HAN && !(e.x >= 0 && e.x <= j) && !pkCham(e, j).length && (phat || !has(LENH, tenLenh(sym, e, D)))) r.vao = e;
  return r;
}
function veCham() {   // chấm nhỏ ở góc tên mã trên thanh trên: mã đó đang có lệnh vào được, xanh là B, đỏ là S
  for (const b of $$('.head [data-sym]')) {
    const x = S.show.von && !R.on ? lenhMa(b.dataset.sym) : null, co = x && x.vao && !x.cu ? pkBS(x.vao) : '';
    if ((b.dataset.lenh || '') === co) continue;
    b.dataset.lenh = co;
    b.title = (b.dataset.goc ||= b.title) + (co ? `. Đang có lệnh ${co} vào được.` : '');
  }
}
// Vẽ lại tại chỗ: phần tử nào cùng loại thẻ thì giữ, chỉ thay chữ. Giá chạy ba giây một lần: nút hay ô gõ mà bị thay đúng lúc đang bấm, đang gõ là mất cú bấm, mất chữ
function va(cha, ds) {   // ds: từng con là [thẻ, lớp, chữ hay danh sách con, { thuộc tính }], một chữ trơn, hay một phần tử làm sẵn (bốn ô gõ)
  ds = ds.filter(x => x != null && x !== '' && x !== false);
  ds.forEach((d, i) => {
    let e = cha.childNodes[i];
    if (d instanceof Node) { if (e !== d) cha.insertBefore(d, e || null); return; }
    if (typeof d === 'string') { if (!e || e.nodeType !== 3) cha.insertBefore(document.createTextNode(d), e || null); else if (e.data !== d) e.data = d; return; }
    const [the, lop = '', con, tt = {}] = d;
    if (!e || e.localName !== the) { const m = mk(the); cha.insertBefore(m, e || null); e = m; }
    if (e.className !== lop) e.className = lop;
    for (const a of [...e.attributes]) if (a.name !== 'class' && !has(tt, a.name)) e.removeAttribute(a.name);
    for (const k in tt) if (e.getAttribute(k) !== tt[k]) e.setAttribute(k, tt[k]);
    va(e, Array.isArray(con) ? con : [con]);
  });
  while (cha.childNodes.length > ds.length) cha.lastChild.remove();
}
const tien = x => { const a = Math.abs(x); return fmt(x, a >= 100 ? 0 : a >= 10 ? 1 : 2); };
const nutVon = (chu, v, ma, lop = '') => ['button', 'nv' + lop, chu, { type: 'button', 'data-v': v, 'data-ma': ma }];
// Lưới số của một lệnh: tên, Entry, SL, các TP, mỗi thứ một cột gồm giá, số lượng, tiền đã trừ phí. Không có số lượng thì chỉ còn giá. Q: số lượng từng TP; mốc chạm rồi (m.j) thì mờ
function luoiVon(ch, ngay, E, sl, n, tp, Q) {
  const sy = SY(), con = tp.reduce((x, m, i) => m.j >= 0 ? x : x + Q[i], 0), usd = (q, g) => { const x = q * motLenh(ch, E, g); return (x > 0 ? '+' : '') + tien(x); }, o = (k, t) => !n ? [] : k ? [fmt(k, sy.san[0]), t] : ['–', '–'];
  const cot = [[pkBS({ ch }), 'Giá', ...n ? [(sy.kl || '') + sy.unit, 'USDT'] : []], ['Entry', fmtL(E), ...o(n, tien(n * E))], ['SL', fmtL(sl), ...o(con, usd(con, sl))], ...tp.map((m, i) => [`TP${m.k} ${m.p}%`, fmtL(m.g), ...o(Q[i], usd(Q[i], m.g))])];
  return ['div', 'vl' + (n ? '' : ' it'), cot.map((c, i) => ['div', 'vh' + (i > 2 && tp[i - 3].j >= 0 ? ' roi' : ''), c.map((x, k) => ['span', !i ? k ? '' : ch > 0 ? 'c-chu' : 'c-chd' : i > 1 && k === 3 && x !== '–' ? x[0] === '+' ? 'pos' : 'neg' : '',
    !i && !k ? [x, ['i', 'rong', ' ' + ngay]] : !i && k === 2 ? [['i', 'hep', 'KL'], ['i', 'rong', x]] : x, { role: k ? 'cell' : 'rowheader' }]), { role: 'row' }]), { role: 'table', 'aria-label': `Lệnh ${pkBS({ ch })} ${ngay}` }];
}
function veVon() {
  if (!V) return;
  veCham();
  if (!S.show.von) return;
  const { hoi: h0 } = VON, hoi = VON.hoi = R.on || !h0 || (h0.viec === 'mo' ? has(LENH, h0.ma) : !LENH[h0.ma] || LENH[h0.ma].x) ? null : h0;   // máy kia, cửa sổ kia vừa mở hay đóng đúng lệnh đang hỏi: thôi hỏi
  const sy = SY(), q = lenhMa(S.sym), { D, j } = q || {}, P = q ? D.c[j] : NaN, gon = R.on && narrow(), ks = [];   // gon: phát lại trên điện thoại thì ô giá còn thấp, bấm mới mở các con số ra
  const nm = t => { const p = dt(t); return `${p.d}/${p.m}`; }, so = x => ['em', '', S.von ? tien(x) : '–'], muc = (lop, ...con) => ['span', 'vr' + lop, con];
  // ks: mỗi lệnh một khối { k tên, tren: các hàng trên câu báo, cau: câu báo, lop, nut: các nút, nhac: câu nhắc dưới câu báo, duoi: lưới số, tin: giờ mở của nến tín hiệu }
  if (VON.vua && !R.on && VON.vua.ma.startsWith(S.sym + '.') && Date.now() < VON.vua.den) ks.push({ k: 'vua', cau: [VON.vua.chu], nut: [nutVon('Hoàn tác', 'lai', VON.vua.ma)] });
  const dangMo = hoi && hoi.viec === 'mo' ? hoi : null, e = dangMo ? dangMo.e : q && !q.cu ? q.vao : null;
  if (e) {
    const ma = dangMo ? dangMo.ma : tenLenh(S.sym, e, D), tin = ngayLenh(ma), c = coLenh(e, sy, dangMo ? dangMo.P : P);   // đang hỏi thì các con số đứng yên ở giá lúc bấm
    ks.push({ k: ma, tin, lop: e.ch > 0 ? ' c-chu' : ' c-chd', cau: [`Có lệnh ${pkBS(e)}, vào được tới 7:00 ${nm(tin + (1 + HAN) * DAY)}`], nut: R.on ? [] : [nutVon('Mở lệnh', 'mo', ma, ' fill')],
      tren: [['div', 'vd', [['label', '', [['span', 'vn0', 'Vốn'], VON.o, ['span', 'dv', 'USDT']]], muc('', 'Rủi ro 2% ', so(S.von * RUI)), muc(' x', 'Cả tháng 6% ', so(S.von * THANG))]],
        ['div', 'vd', [['label', '', [['span', 'vn0', 'Nạp Binance'], VON.n, ['span', 'dv x', 'USDT']]], muc('', 'Đòn bẩy ', ['em', '', c.bay + 'x'], ...S.nap && c.du ? [' Cô lập', ['span', 'x', `, ký quỹ ${fmt(Math.ceil(c.ky), 0)}`]] : c.max > c.bay ? [`, tối đa ${c.max}x`] : [])]]],
      nhac: c.nhac, duoi: [luoiVon(e.ch, nm(tin), c.E, c.S, c.du ? c.n : 0, c.tp, c.q)] });
  }
  if (q && q.cu) ks.push({ k: 'cho', cau: ['Đang chờ giá mới…'], nut: [] });
  if (q && !R.on) for (const ma of Object.keys(LENH).filter(k => k.startsWith(S.sym + '.') && !LENH[k].x).sort((a, b) => LENH[b].l - LENH[a].l)) {
    const r = LENH[ma], ch = chLenh(ma), o = theoLenh(r, ch, D, j), ngay = nm(r.l + VN), ten = `${pkBS(o)} ${ngay}`, le = sy.san[0], Q = r.n ? chiaTP(o.tp, Math.round(r.n * 10 ** le)).map(x => x * 10 ** -le) : o.tp.map(m => m.p / 100 / o.E);
    const l = laiLenh(o, Q, o.x < 0 ? P : o.X), lai = ['em', l < 0 ? 'neg' : 'pos', (l < 0 ? 'lỗ ' : 'lời ') + (r.n ? tien(Math.abs(l)) + ' USDT' : fmt(Math.abs(l) * 100, 1) + '%')];
    if (o.x >= 0) ks.push({ k: ma, cau: [`Lệnh ${ten} ${o.out === 'SL' ? 'chạm SL' : o.out === 'TP' ? 'chạm TP' + o.tp.at(-1).k : 'về giá vào'} ${nm(D.t[o.x])}, `, lai], nut: [nutVon('Cất', 'cat', ma)] });
    else ks.push({ k: ma, tin: ngayLenh(ma), giu: true, cau: [`Đang giữ ${pkBS(o)} từ ${ngay}, `, lai], nut: [nutVon('Đóng lệnh', 'dong', ma)],
      duoi: [luoiVon(ch, ngay, o.E, pkSL(o, j), r.n, o.tp, Q), pkSL(o, j) === o.E && ['p', 'vn', `Đã chạm TP${PK.ve}: dời SL về giá vào`]] });
  }
  if (!ks.length) ks.push({ k: 'khong', cau: ['Hiện tại không có lệnh giao dịch'], nut: [] });
  // khối nào đang bày số: mặc định khối đầu; có từ hai lệnh, đang giữ lệnh, hay đang phát lại trên điện thoại thì bấm vào câu báo để mở, cất
  const so1 = ks.filter(x => x.duoi);
  for (const x of ks) {
    const hd = hoi && hoi.ma === x.k, mo = !!x.duoi && (VON.mo[x.k] ?? (!gon && x === so1[0])), chu = 'vc' + (x.lop || '');
    const dau = x.duoi && !hd && (gon || x.giu || so1.length > 1) ? ['button', chu + ' vm', x.cau, { type: 'button', 'data-v': 'gon', 'data-ma': x.k, 'aria-expanded': String(mo) }] : ['span', chu, x.cau];
    const giua = !hd ? [['div', 'vt', [dau, ...x.nut, mo && x.nhac && ['p', 'vn', x.nhac]]]] : hoi.viec === 'dong' ? [['div', 'vt', [['span', chu, `Đóng lệnh ${pkBS({ ch: chLenh(x.k) })} ${nm(LENH[x.k].l + VN)}?`], ['span', 'vp', [nutVon('Đã đóng', 'roi', x.k, ' fill'), nutVon('Chưa vào', 'chua', x.k), nutVon('Thôi', 'thoi', x.k)]]]]]
      : [['div', 'vt vf', [['label', '', [`Đã ${hoi.e.ch > 0 ? 'mua' : 'bán khống'} giá`, VON.g]], ['label', '', ['KL', VON.k]], ['span', 'vp', [nutVon('Đúng', 'dung', x.k, ' fill'), nutVon('Thôi', 'thoi', x.k)]]]], hoi.loi && ['p', 'vn loi', hoi.loi]];
    x.mo = mo; x.con = [...mo && x.tren || [], ...giua, ...mo ? x.duoi : []].filter(Boolean);
  }
  if (VON.el.parentNode) VON.el.parentNode.classList.toggle('tr', !!pkDong && pkDong.i >= 0 && ks.some(x => x.mo && x.tin === D.t[pkDong.i]));   // tr: dòng Lệnh trùng lệnh đang bày số, điện thoại khỏi ghi SL, TP hai lần
  const moi = JSON.stringify([S.sym, ks.map(x => [x.k, x.con])]);
  if (moi === VON.cu) return;
  VON.cu = moi;
  // mỗi lệnh một khối, nhận ra theo tên: khối nào hết thì bỏ trước, nên các khối còn lại không phải dời chỗ, ô đang gõ không mất con trỏ
  const { el } = VON, cu = new Map([...el.children].map(x => [x.dataset.k, x]));
  for (const [k, x] of cu) if (!ks.some(y => y.k === k)) x.remove();
  ks.forEach((x, i) => { let g = cu.get(x.k); if (!g) { g = mk('div', 'vg'); g.dataset.k = x.k; } if (el.children[i] !== g) el.insertBefore(g, el.children[i] || null); va(g, x.con); });
  lgSoat();   // bảng vừa cao lên hay thấp xuống: nến nằm sau nó phải tránh ra
}
// Các nút trong bảng. Mở lệnh, Đóng lệnh thì hỏi lại trước; đóng, bỏ, cất rồi vẫn hoàn tác được
const hoiVon = h => { VON.hoi = { ...h, loi: '' }; veVon(); const t = VON.el.querySelector('[data-v=thoi]'); if (t) t.focus({ preventScroll: true }); };
function doiLenh(ma, r, chu) {
  if (!LENH[ma]) { VIEC.thoi(); return; }
  VON.vua = { ma, r: LENH[ma], chu: `${chu} ${pkBS({ ch: chLenh(ma) })} ${(p => `${p.d}/${p.m}`)(dt(LENH[ma].l + VN))}`, den: Date.now() + 15e3 };
  clearTimeout(VON.vuaT); VON.vuaT = setTimeout(veVon, 15100);
  VON.hoi = null; ghiLenh(ma, r);
}
const VIEC = {
  gon(ma, b) { VON.mo[ma] = b.getAttribute('aria-expanded') !== 'true'; veVon(); },
  mo(ma) {
    const q = lenhMa(S.sym), e = q && !q.cu && !R.on && q.vao;
    if (!e || tenLenh(S.sym, e, q.D) !== ma) { veVon(); return; }   // vừa hết hạn đúng lúc bấm
    const P = q.D.c[q.j], c = coLenh(e, SY(), P);
    VON.g.value = fmtL(c.E); VON.k.value = c.du ? fmt(c.n, SY().san[0]) : '';
    hoiVon({ ma, viec: 'mo', e, P, kl: c.du ? c.n : 0 });
  },
  dung(ma) {
    if (!VON.hoi) return;
    const { e, P, kl } = VON.hoi, c = coLenh(e, SY(), P), chu = VON.k.value.trim(), g = docSo(VON.g.value, P), n = chu ? Number(docSo(chu, kl).toFixed(SY().san[0])) : 0;
    const r = docMotLenh(ma, { S: c.S, tp: c.tp.map(m => [m.k, m.p, m.g]), g, n, l: Math.floor(Date.now() / 1000), x: 0 });   // SL, TP ghi đúng số ở bảng, vì thầy đặt trên sàn theo số đó
    if (!r || (chu && !n)) { VON.hoi.loi = chu && !n ? 'KL chưa đúng' : `Giá phải ở giữa SL và TP${e.tp[0].k}`; veVon(); (chu && !n ? VON.k : VON.g).focus(); return; }
    VON.hoi = VON.vua = null; delete VON.mo[ma]; ghiLenh(ma, r);
    flash('Đã ghi lệnh. App chỉ theo dõi, không đặt lệnh trên Binance.', true, 5000);
  },
  dong(ma) { hoiVon({ ma, viec: 'dong' }); },
  roi(ma) { doiLenh(ma, { ...LENH[ma], x: Math.floor(Date.now() / 1000) }, 'Đã đóng lệnh'); },
  chua(ma) { doiLenh(ma, null, 'Đã bỏ lệnh'); },
  cat(ma) { doiLenh(ma, { ...LENH[ma], x: Math.floor(Date.now() / 1000) }, 'Đã cất lệnh'); },
  thoi() { VON.hoi = null; veVon(); },
  lai(ma) { const v = VON.vua; VON.vua = null; if (v && v.ma === ma) ghiLenh(ma, v.r); else veVon(); }
};
let layers = [];
const redraw = () => { for (const L of layers) if (L.req) L.req(); };

const PILL_FONT = '600 11.5px ' + FONT, PILL_H = 19;
function pill(ctx, text, x, y, bg, fg, align) {
  ctx.font = PILL_FONT;
  const w = ctx.measureText(text).width + 12, h = PILL_H;
  const x0 = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x;
  ctx.fillStyle = bg;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x0, y - h / 2, w, h, 3); else ctx.rect(x0, y - h / 2, w, h);
  ctx.fill();
  ctx.fillStyle = fg; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  ctx.fillText(text, x0 + 6, y + 0.5);
}
function knob(ctx, x, y, col) { ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fillStyle = C.bg; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = col; ctx.stroke(); }
const headLen = (w, len) => Math.min(9 + 3 * w, len * 0.6);   // đầu mũi tên to theo nét (nét 2 thì dài 15)
const barsLabel = d => Math.abs(Math.round(tToL(d.b.t) - tToL(d.a.t))).toLocaleString('vi-VN') + ' nến';
function midLabel(ctx, text, A, B, col, size, lw) {   // nhãn ở giữa thân hình, đẩy lệch sang một bên để không đè lên nét vẽ
  ctx.font = PILL_FONT;
  const w = ctx.measureText(text).width + 12, h = PILL_H, len = Math.hypot(B.x - A.x, B.y - A.y);
  let nx = 0, ny = -1;
  if (len > 1) {
    nx = -(B.y - A.y) / len; ny = (B.x - A.x) / len;
    if (ny > 0 || (ny === 0 && nx > 0)) { nx = -nx; ny = -ny; }   // luôn đẩy lên trên (hoặc sang trái nếu thẳng đứng)
  }
  const off = Math.abs(nx) * w / 2 + Math.abs(ny) * h / 2 + 3 + lw / 2;
  const cx = (A.x + B.x) / 2 + nx * off, cy = (A.y + B.y) / 2 + ny * off;
  if (cx < -w || cx > size.width + w || cy < -h || cy > size.height + h) return;
  pill(ctx, text, clamp(cx, w / 2 + 2, size.width - w / 2 - 2), clamp(cy, h / 2 + 1, size.height - h / 2 - 1), col, C.bg, 'center');
}
function segInBox(A, B, x0, y0, x1, y1) {   // phần của đoạn AB nằm trong hình chữ nhật: [t0, t1] theo tham số 0..1, hoặc null nếu không chạm
  const dx = B.x - A.x, dy = B.y - A.y;
  let t0 = 0, t1 = 1;
  for (const [p, q] of [[-dx, A.x - x0], [dx, x1 - A.x], [-dy, A.y - y0], [dy, y1 - A.y]]) {
    if (p === 0) { if (q < 0) return null; continue; }
    const r = q / p;
    if (p < 0) { if (r > t1) return null; if (r > t0) t0 = r; } else { if (r < t0) return null; if (r < t1) t1 = r; }
  }
  return [t0, t1];
}
// Nhãn số nến của mũi tên nằm ở ĐUÔI (điểm đầu A), chốt ngày 18/12/2026: nhãn ở giữa thân che mất nến và cột MACD.
// Ưu tiên nối dài phía sau đuôi; sát mép ô không đủ chỗ thì đặt ngay dưới hoặc ngay trên đuôi, cuối cùng là cạnh đoạn đầu của mũi tên.
// Đuôi đã trượt ra ngoài khung nhìn thì nhãn theo chỗ mũi tên bắt đầu hiện ra. Nhãn không đè lên thân, đầu mũi tên và nút chọn ở đuôi.
function tailLabel(ctx, text, A, B, col, size, lw) {
  const vis = segInBox(A, B, 0, 0, size.width, size.height);
  if (!vis) return;
  ctx.font = PILL_FONT;
  const w = ctx.measureText(text).width + 12, h = PILL_H, len = Math.hypot(B.x - A.x, B.y - A.y);
  const ux = len > 1 ? (B.x - A.x) / len : 1, uy = len > 1 ? (B.y - A.y) / len : 0;
  let nx = -uy, ny = ux;
  if (ny > 0 || (ny === 0 && nx > 0)) { nx = -nx; ny = -ny; }   // phía trên đường (hoặc bên trái nếu thẳng đứng)
  const S = { x: A.x + (B.x - A.x) * vis[0], y: A.y + (B.y - A.y) * vis[0] };   // chỗ mũi tên bắt đầu hiện trong ô
  const along = (Math.abs(ux) * w + Math.abs(uy) * h) / 2, side = Math.abs(nx) * w / 2 + Math.abs(ny) * h / 2 + 4 + lw / 2, g = 2 + lw / 2;
  const hl = headLen(lw, len), wv = hl * 0.45;
  const H1 = { x: B.x - ux * hl - uy * wv, y: B.y - uy * hl + ux * wv }, H2 = { x: B.x - ux * hl + uy * wv, y: B.y - uy * hl - ux * wv };
  const vy = uy < 0 ? 1 : -1;   // mũi tên đi lên thì nhãn thử nằm dưới đuôi trước, đi xuống thì nằm trên
  const cand = [
    [S.x - ux * (along + 8), S.y - uy * (along + 8)],                              // nối dài phía sau đuôi
    [S.x, S.y + vy * (h / 2 + 8)], [S.x, S.y - vy * (h / 2 + 8)],                  // ngay dưới hoặc ngay trên đuôi
    [S.x + ux * (along + 6) + nx * side, S.y + uy * (along + 6) + ny * side],      // cạnh đoạn đầu của mũi tên
    [S.x + ux * (along + 6) - nx * side, S.y + uy * (along + 6) - ny * side]
  ].map(([x, y]) => [clamp(x, w / 2 + 2, size.width - w / 2 - 2), clamp(y, h / 2 + 1, size.height - h / 2 - 1)]);
  const clear = ([x, y]) => {
    const x0 = x - w / 2 - g, y0 = y - h / 2 - g, x1 = x + w / 2 + g, y1 = y + h / 2 + g;
    if (segInBox(S, B, x0, y0, x1, y1) || segInBox(B, H1, x0, y0, x1, y1) || segInBox(B, H2, x0, y0, x1, y1)) return false;
    return Math.hypot(Math.max(x0 + g - A.x, 0, A.x - x1 + g), Math.max(y0 + g - A.y, 0, A.y - y1 + g)) >= 6.5;   // chừa nút chọn tròn ở đuôi (bán kính 6)
  };
  const c = cand.find(clear) || cand[0];
  pill(ctx, text, c[0], c[1], col, C.bg, 'center');
}
function onChartClick(p) {   // bấm vào nhãn B, S: kể lại lệnh đó; bấm vào đường giá: đổi màu đường. Bấm đâu trên biểu đồ thì vạch của ngày đã chọn cũng mất
  boMoc();
  if (AN || tool !== 'cursor' || R.picking || drag || !p || !p.point || p.logical == null || (p.paneIndex || 0) !== 0) return;
  const { x, y } = p.point, q = coPk() && pkTrung(x, y);
  if (q) flash(pkKe(q.e), false, 7000);
  else if (!sel && !hitTest('price', x, y) && trenDuong(x, y)) chonDuong(true);
}
// Biểu đồ đường: bấm vào đường giá thì đường đậm lên và hiện thanh màu, đổi màu cho riêng mã đang xem (thầy nhờ 30/12/2026)
let chonGia = false;
function chonDuong(on) {
  if (chonGia === on) return;
  chonGia = on;
  if (cs && S.type === 'line') cs.applyOptions({ lineWidth: on ? 3 : 2 });
  syncRail();
}
function trenDuong(x, y) {   // chỗ này trong ô giá có nằm trên đường giá không, vùng bắt rộng như khi bắt hình vẽ
  const x0 = S.type === 'line' && V && cs ? xOfL(0) : null, w = x0 == null ? 0 : xOfL(1) - x0, d = 6 * TOUCH, A = V && V.arr.close;
  if (!(w > 0)) return false;
  const i1 = Math.min(shown() - 1, Math.ceil((x + d - x0) / w));
  let p = null;
  for (let i = Math.max(0, Math.floor((x - d - x0) / w)); i <= i1; i++) {
    const q = { x: x0 + i * w, y: cs.priceToCoordinate(A[i].value) };
    if (q.y == null) return false;
    if (segDist({ x, y }, p || q, q) <= d) return true;
    p = q;
  }
  return false;
}
const colOf = d => C.dw[d.color] || C.dblue;
/* Đường dóng: đang vẽ hoặc đang kéo đường thẳng, mũi tên thì mỗi đầu có một đường nét đứt dọc chạy qua mọi ô, đúng giữa nến ở đầu đó,
   để so với nến, MACD, RSI cùng ngày. Đầu đang theo tay (on) thì rõ và có nhãn ngày ở trục thời gian, đầu đứng yên thì mờ.
   Không vẽ, không kéo gì thì là vạch ở nến của ngày vừa chọn trên lịch (nếu có). */
function guides() {
  const d = draft || (drag && (drag.moved || drag.touch) ? byId(drag.id) : null);
  if (!V || !chart) return [];
  if (!d || d.type === 'hline') return mocI < 0 ? [] : [{ l: mocI, x: xOfL(mocI), on: true, col: C.acc }].filter(g => g.x != null);
  const part = draft ? 'b' : drag.part, one = d.a.t === d.b.t;
  return (one ? ['b'] : ['a', 'b']).map(k => { const l = tToL(d[k].t); return { l, x: xOfL(l), on: one || part === 'body' || GOC[part].t === k, col: colOf(d) }; }).filter(g => g.x != null);
}
function paintGuides(ctx, size) {
  ctx.save();
  ctx.lineWidth = 1.25; ctx.setLineDash([5, 4]);
  for (const g of guides()) { ctx.strokeStyle = g.on ? g.col : rgba(g.col, .45); ctx.beginPath(); ctx.moveTo(g.x, 0); ctx.lineTo(g.x, size.height); ctx.stroke(); }
  ctx.restore();
}
function guideAxis() {
  const G = guides().filter(g => g.on);
  if (G.length > 1) {   // dời cả hình: hai nhãn sẽ đè nhau (thư viện đẩy nhãn vào trong mép trục) thì chỉ ghi ngày ở điểm cuối
    const hw = S.tf === '1w' ? 68 : 54, W = chart.timeScale().width(), [a, b] = G.map(g => clamp(g.x, hw, W - hw));
    if (Math.abs(a - b) < 2 * hw) G.shift();
  }
  return G.map(g => ({ coordinate: () => g.x, text: () => barLabel(lToT(Math.floor(g.l + 1e-6))), textColor: () => '#ffffff', backColor: () => C.xlab }));
}
function paintDrawings(ctx, size, key) {
  if (!V || !chart) return;
  const P = paneBy(key);
  if (!P) return;
  paintGuides(ctx, size);
  const all = (draft ? drawings.concat([draft]) : drawings).filter(d => d.pane === key && (d === draft || !khuat(d)));
  for (const d of all) {
    const col = colOf(d), on = d.id === sel || d === draft || sapXoa.has(d.id), nut = on && (tool === 'cursor' || d.id !== sel || sapXoa.has(d.id));   // đang cầm bút thì hình vừa vẽ không có nút nắm: chạm vào đâu cũng là vẽ hình mới
    ctx.save();
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = d.w + (on ? .5 : 0); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (d.type === 'hline') {
      const y = P.s.priceToCoordinate(d.a.p);
      if (y != null) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(size.width, y); ctx.stroke();
        pill(ctx, P.f(d.a.p), size.width - 4, y, col, C.bg, 'right');
        if (nut) knob(ctx, size.width / 2, y, col);
      }
    } else {
      const A = xy(d.a, key), B = xy(d.b, key);
      if (A && B && d.type === 'rect') {
        const x = Math.min(A.x, B.x), y = Math.min(A.y, B.y), w = Math.abs(B.x - A.x), h = Math.abs(B.y - A.y);
        ctx.lineJoin = 'miter';
        ctx.globalAlpha = .1; ctx.fillRect(x, y, w, h); ctx.globalAlpha = 1;   // nền rất nhạt, nến bên trong vẫn rõ
        ctx.strokeRect(x, y, w, h);
        if (nut) for (const k in GOC) knob(ctx, xy(d[GOC[k].t], key).x, xy(d[GOC[k].p], key).y, col);
      } else if (A && B) {
        const len = Math.hypot(B.x - A.x, B.y - A.y);
        if (d.type === 'arrow' && len > 1) {
          const ux = (B.x - A.x) / len, uy = (B.y - A.y) / len, hl = headLen(d.w, len), wv = hl * 0.45;
          ctx.lineWidth = Math.min(ctx.lineWidth, hl / 2);   // mũi tên quá ngắn: thân vẫn nhỏ hơn đầu
          ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x - ux * hl * 0.8, B.y - uy * hl * 0.8); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(B.x, B.y); ctx.lineTo(B.x - ux * hl - uy * wv, B.y - uy * hl + ux * wv); ctx.lineTo(B.x - ux * hl + uy * wv, B.y - uy * hl - ux * wv); ctx.closePath(); ctx.fill();
          tailLabel(ctx, barsLabel(d), A, B, col, size, d.w);
        } else {
          ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke();
          if (on && len > 30) midLabel(ctx, barsLabel(d), A, B, col, size, d.w);
        }
        if (nut) { knob(ctx, A.x, A.y, col); knob(ctx, B.x, B.y, col); }
      }
    }
    ctx.restore();
  }
}
function paintPick(ctx, size, main) {
  if (!R.picking || pickX == null) return;
  ctx.save();
  ctx.fillStyle = rgba(C.acc, .08);
  ctx.fillRect(pickX, 0, size.width - pickX, size.height);
  ctx.strokeStyle = C.acc; ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]);
  ctx.beginPath(); ctx.moveTo(pickX + 0.5, 0); ctx.lineTo(pickX + 0.5, size.height); ctx.stroke();
  ctx.setLineDash([]);
  if (main) pill(ctx, 'Phát lại từ đây', pickX + (pickX > size.width - 130 ? -6 : 6), size.height - 16, C.acc, '#ffffff', pickX > size.width - 130 ? 'right' : 'left');
  ctx.restore();
}
function segDist(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, L = dx * dx + dy * dy;
  const t = L ? clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / L, 0, 1) : 0;
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}
const CHAM = matchMedia('(pointer:coarse)').matches;   // màn cảm ứng: điện thoại, máy tính bảng
const TOUCH = CHAM ? 2 : 1;   // đầu ngón tay to hơn mũi chuột: vùng bắt hình rộng gấp đôi
function hitTest(key, x, y) {
  const P = { x, y }, S0 = paneBy(key);
  if (!S0) return null;
  const nhan = key === 'price' && coPk() && pkTrung(x, y, 0);   // bấm đúng lên nhãn B, S thì là bấm nhãn, trừ hình đang chọn
  for (let i = drawings.length - 1; i >= 0; i--) {
    const d = drawings[i];
    if (d.pane !== key || khuat(d) || (nhan && d.id !== sel)) continue;
    if (d.type === 'hline') { const yy = S0.s.priceToCoordinate(d.a.p); if (yy != null && Math.abs(yy - y) <= 6 * TOUCH + d.w / 2 - 1) return { id: d.id, part: 'body' }; continue; }
    const A = xy(d.a, key), B = xy(d.b, key);
    if (!A || !B) continue;
    if (d.type === 'rect') {   // ô chữ nhật: bốn góc để kéo rộng hẹp, cạnh để chọn và dời; lòng ô chỉ bắt khi ô đang được chọn, để còn kéo biểu đồ, bấm nhãn ở trong ô
      const k = Object.keys(GOC).find(k => Math.hypot(xy(d[GOC[k].t], key).x - x, xy(d[GOC[k].p], key).y - y) <= 9 * TOUCH), q = 6 * TOUCH + d.w / 2 - 1;
      if (k) return { id: d.id, part: k };
      const [x0, x1] = [A.x, B.x].sort((m, n) => m - n), [y0, y1] = [A.y, B.y].sort((m, n) => m - n), ngoai = x < x0 - q || x > x1 + q || y < y0 - q || y > y1 + q, trong = x > x0 + q && x < x1 - q && y > y0 + q && y < y1 - q;
      if (!ngoai && (!trong || d.id === sel)) return { id: d.id, part: 'body' };
      continue;
    }
    if (Math.hypot(A.x - x, A.y - y) <= 9 * TOUCH) return { id: d.id, part: 'a' };
    if (Math.hypot(B.x - x, B.y - y) <= 9 * TOUCH) return { id: d.id, part: 'b' };
    if (segDist(P, A, B) <= 6 * TOUCH + d.w / 2 - 1) return { id: d.id, part: 'body' };
  }
  return null;
}
const byId = id => drawings.find(d => d.id === id);
const khuat = d => d.type !== 'hline' && d.a.t < SY().tu && d.b.t < SY().tu;   // nằm trọn trong những năm app không hiện: vẫn lưu, chỉ không vẽ ra
function pushHist(snap) { hist.push(snap || JSON.stringify(drawings)); if (hist.length > 100) hist.shift(); }
function commit() {
  const d = draft;
  draft = null; downAt = null;
  if (!d) return;
  if (d.type !== 'hline') { const A = xy(d.a, d.pane), B = xy(d.b, d.pane), x = A && B ? Math.abs(A.x - B.x) : 0, y = A && B ? Math.abs(A.y - B.y) : 0; if (d.type === 'rect' ? x < 3 || y < 3 : Math.hypot(x, y) < 3) { syncRail(); hint(); redraw(); return; } }
  // vẽ xong vẫn cầm bút đó để vẽ tiếp (thầy dặn 30/12/2026), muốn thôi thì bấm con trỏ hay bấm lại nút; hình vừa vẽ được chọn sẵn để đổi màu, đổi nét; bút về nét mảnh nhất, màu cam
  pushHist(); drawings.push(d); sel = d.id; but = { ...BUT }; daVe = true; saveDrawings(); syncRail(); hint(); redraw();
}
function undo() { if (!hist.length) return; unflash(); drawings = JSON.parse(hist.pop()); sel = null; draft = null; saveDrawings(); syncRail(); redraw(); }
function delSel() { if (!sel) return; pushHist(); drawings = drawings.filter(d => d.id !== sel); sel = null; saveDrawings(); syncRail(); redraw(); }
/* Thùng rác (thầy nhờ 30/12/2026): hai mục, xóa các hình mới vẽ hay xóa tất cả hình của mã đang xem. Mục nào cũng hỏi lại, xóa rồi vẫn Hoàn tác được.
   Hình mới vẽ: các hình của lượt vẽ gần nhất, hình này cách hình kia không quá một giờ. Lúc vẽ nằm sẵn trong tên hình (uid). */
const lucVe = d => { const t = parseInt(d.id.slice(0, 8), 36); return t > 16e11 && t < Date.now() + 864e5 ? t : 0; };
function hinhMoi() {
  const a = drawings.map((d, i) => ({ d, i, t: lucVe(d) })).sort((p, q) => q.t - p.t || q.i - p.i);
  let n = Math.min(1, a.length);
  while (n < a.length && a[n].t && a[n - 1].t - a[n].t <= 36e5) n++;
  return a.slice(0, n).map(x => x.d);
}
let sapXoa = new Set();   // các hình đang chờ gật đầu để xóa: hiện nút tròn ở các đầu, cho thấy là hình nào
function veXoa(hoi) {   // hoi: 'moi', 'het' là đang hỏi lại; không có thì là hai mục chọn
  const o = $('#pXoa'), moi = hinhMoi(), ds = hoi === 'moi' ? moi : hoi ? drawings : [], ten = SY().name, luc = performance.now();
  sapXoa = new Set(ds.map(d => d.id));
  o.textContent = '';
  if (!hoi) {
    const muc = (chu, nho, viec) => { const b = mk('button', 'xd'); b.type = 'button'; b.append(mk('b', '', chu), mk('span', '', nho)); b.addEventListener('click', viec); return b; }, t = moi.length && lucVe(moi[0]);
    o.append(muc('Xóa hình mới vẽ', `${moi.length} hình${t ? ', vẽ lúc ' + dbGio(t) : ''}`, () => veXoa('moi')), muc('Xóa tất cả hình vẽ', `${drawings.length} hình của ${ten}, từ trước tới nay`, () => veXoa('het')));
  } else {
    const nut = (chu, lop, viec) => { const b = mk('button', 'tb' + lop, chu); b.type = 'button'; b.addEventListener('click', viec); return b; }, hang = mk('div', 'dbn'), thoi = nut('Thôi', '', closePops);
    // mới hiện câu hỏi thì chưa nhận bấm Xóa, kẻo bấm đúp ở mục chọn thành ra xóa luôn
    hang.append(nut('Xóa', ' do', () => { if (performance.now() - luc > 400) xoaHinh(new Set(sapXoa)); }), thoi);
    o.append(mk('p', '', hoi === 'moi' ? `Xóa ${ds.length} hình mới vẽ của ${ten}?` : `Xóa tất cả ${ds.length} hình vẽ của ${ten}, từ trước tới nay?`), hang);
    thoi.focus();
  }
  redraw();
}
function xoaHinh(ids) {
  closePops();
  const n = drawings.length;
  pushHist(); drawings = drawings.filter(d => !ids.has(d.id)); sel = null; saveDrawings(); syncRail(); redraw();
  flash(`Đã xóa ${n - drawings.length} hình. Bấm Hoàn tác nếu lỡ tay.`);
}

/* ---------- biểu đồ ---------- */
let chart = null, cs = null, GIA = [], SER = [], LG = [], PANES = [], pickLayers = [], lastPL = null;
const RSI_RANGE = () => ({ priceRange: { minValue: 0, maxValue: 100 } });
// bấm đúp trục giá: thư viện tự đưa trục đó về tự co giãn; bấm đúp trục thời gian: trang tự xử lý (về khung mặc định)
const DBL = { time: false, price: true };
function lockChart(on) {
  if (!chart) return;
  chart.applyOptions(on
    ? { handleScroll: { mouseWheel: true, pressedMouseMove: false, horzTouchDrag: false, vertTouchDrag: false }, handleScale: { mouseWheel: true, pinch: false, axisPressedMouseMove: true, axisDoubleClickReset: DBL } }
    : { handleScroll: { mouseWheel: true, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: false }, handleScale: { mouseWheel: true, pinch: true, axisPressedMouseMove: true, axisDoubleClickReset: DBL } });
  $('#wrap').classList.toggle('locked', on);
}

/* ---------- nút auto: đưa biểu đồ về dạng mặc định như TradingView ---------- */
let defRange = null;      // null: khung lúc mở trang; hoặc khoảng vừa bấm ở thanh dưới ('3m', '6m', 'ytd', '1y', '2y', 'all')
let timeAuto = true;      // trục thời gian chưa bị phóng to, thu nhỏ hay kéo bằng tay kể từ lần về mặc định gần nhất
let zoomed = false;       // đã phóng to, thu nhỏ (nến rộng, hẹp khác lúc mặc định); chỉ kéo đi chỗ khác thì vẫn là false
let ptrDown = false, userAt = -1e9, progN = 0, lastTS = null;
function afterFrames(n, fn) { const tick = () => (--n > 0 ? requestAnimationFrame(tick) : fn()); requestAnimationFrame(tick); }
// trang tự đặt khung (không phải người dùng kéo). Thư viện áp khung ở lần vẽ kế tiếp, nên đánh dấu trong vài khung hình
function setLR(r) { progN++; afterFrames(4, () => { progN--; }); chart.timeScale().setVisibleLogicalRange(r); }
// đặt khung mặc định; đặt lại lần nữa khi trục giá đã đo lại bề rộng (trục giá rộng, hẹp đi làm lệch khung chừng nửa nến)
function goDefault() {
  const go = () => setLR(defLR());
  zoomed = false;
  go(); afterFrames(3, () => { if (chart && V && timeAuto) go(); });
}
function priceAuto() {
  if (!chart) return true;
  return chart.panes().every((p, i) => { try { return chart.priceScale('right', i).options().autoScale !== false; } catch (e) { return true; } });
}
function autoPrice() { if (chart) chart.panes().forEach((p, i) => { try { chart.priceScale('right', i).applyOptions({ autoScale: true }); } catch (e) {} }); }
// Thư viện chỉ đo lại bề rộng trục giá khi vẽ lại toàn bộ biểu đồ, nên trục vừa về tự co giãn có thể giữ bề rộng lúc đang kéo giãn
// (rộng hơn vài px, khung thời gian lệch chừng một nến). Khi khoảng giá đã co giãn xong thì áp lại tuỳ chọn để trục đo lại;
// reframe: thao tác vừa đưa khung thời gian về mặc định, nên đặt lại khung theo bề rộng mới. Phải đặt trong cùng lượt vẽ với bề rộng mới:
// để chậm vài khung hình thì ô rộng ra lộ thêm nửa nến, khoảng giá đổi, trục lại nở ra như cũ (hình lệch 2px so với lúc mở app).
function remeasureAxes(reframe) {
  afterFrames(2, () => {
    if (!chart) return;
    chart.panes().forEach((p, i) => { if (paneAuto(i)) try { chart.priceScale('right', i).applyOptions({ autoScale: true }); } catch (e) {} });
    if (V && reframe && timeAuto) goDefault();
    afterFrames(2, syncAuto);
  });
}
function syncAuto() { $('#bAuto').setAttribute('aria-pressed', String(!!chart && timeAuto && priceAuto())); syncPaneBtns(); }

/* nút của từng ô.
   "auto" (góc dưới trục giá của ô): hiện khi trục giá của ô bị kéo giãn, riêng ô giá thì cả khi biểu đồ bị phóng to, thu nhỏ. Bấm thì lấy lại
   hình dạng như cũ mà vẫn ở đoạn đang xem.
   "»" về hiện tại (trong khung nến, góc dưới bên phải, như TradingView): hiện khi khung thời gian bị kéo về đoạn cũ, phóng to hay thu nhỏ. Bấm
   thì cả biểu đồ về y như lúc mở app, ở nến mới nhất, kể cả khi trước đó đã bấm Tất cả hay 2 năm (nút auto ở thanh dưới thì giữ khoảng đã bấm).
   Hai nút ở hai chỗ khác nhau, đừng để nút này chiếm chỗ nút kia (bản 1.6, 1.7 bị vậy, thầy phải nhắc). */
const NOW_ICON = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.4 5L6.4 8l-3 3M7.6 2.9L12.7 8l-5.1 5.1"/></svg>';
const RST_ICON = '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M2.7 7.2A4.4 4.4 0 1 0 4.1 3.9"/><path d="M2.3 1.9v2.8h2.8"/></svg>';
function paneAuto(i) { try { return chart.priceScale('right', i).options().autoScale !== false; } catch (e) { return true; } }
const paneName = P => ({ price: 'ô giá', m: 'ô MACD', fi: 'ô Force Index', ad: 'ô A/D', rsi: 'ô RSI' })[P.key];
function resetPane(i) {
  if (!chart || !V) return;
  boDau();
  try { chart.priceScale('right', i).applyOptions({ autoScale: true }); } catch (e) {}
  const re = i === 0 && zoomed;
  if (re) unzoom();
  remeasureAxes(re && timeAuto);
  syncAuto();
}
// lấy lại độ rộng nến mặc định, giữ nguyên đoạn đang xem (điểm giữa màn hình đứng yên); đoạn đó đã tới nến mới nhất thì về luôn dạng mặc định
function unzoom() {
  const r = chart.timeScale().getVisibleLogicalRange(), d = defLR(), dai = d.to - d.from, last = shown() - 1;
  zoomed = false;
  const from = r ? Math.max(-2, (r.from + r.to - dai) / 2) : d.from;
  if (!r || r.to >= last || from + dai >= last) { timeAuto = true; goDefault(); return; }
  const c = chart, go = () => setLR({ from, to: from + dai });
  go(); afterFrames(3, () => { if (chart === c && V && !timeAuto && !zoomed && !ptrDown) go(); });   // đặt lại khi trục giá đã đo xong bề rộng, như goDefault
}
function syncPaneBtns() {
  const box = $('#rsts'), keep = [];
  if (chart && V) {
    const ps = chart.panes(), wr = $('#wrap').getBoundingClientRect(), phai = Math.max(0, $('#chart').getBoundingClientRect().right - wr.right);
    const nut = (id, lop, trong, bam) => {
      let b = box.querySelector(`[data-pane="${id}"]`);
      if (!b) {
        b = document.createElement('button');
        b.type = 'button'; b.className = lop; b.dataset.pane = id; b.innerHTML = trong;
        b.addEventListener('click', bam);
        box.append(b);
      }
      keep.push(b);
      return b;
    };
    for (let i = 0; i < ps.length && i < PANES.length; i++) {
      const el = ps[i].getHTMLElement();
      if (!el) continue;
      const r = el.getBoundingClientRect(), P = PANES[i], cho = (b, cao, x) => { b.style.right = x + 'px'; b.style.top = Math.max(r.top - wr.top + 2, r.bottom - wr.top - cao) + 'px'; };
      if (i === 0 && !timeAuto) {
        const b = nut('now', 'rst now', NOW_ICON, () => { defRange = null; applyAuto(); });
        b.title = R.on ? 'Về nến đang phát' : 'Về nến mới nhất, như lúc mở app';
        b.setAttribute('aria-label', 'Về hiện tại: ' + b.title.toLowerCase());
        // 46px: chừa dải Impulse ở đáy ô giá. Đầu của mũi tên, đường đang chọn nằm ngay dưới nút thì nút nhích lên, để còn nắm kéo được đầu đó
        const d = sel && byId(sel), S = chart.paneSize(0), dau = d && d.pane === 'price' && (d.type === 'arrow' || d.type === 'line') ? [xy(d.a, 'price'), xy(d.b, 'price')].filter(Boolean) : [];
        let cao = 46;
        while (cao < 180 && dau.some(q => q.x > S.width - 56 && q.y > S.height - cao - 18 && q.y < S.height - cao + 46)) cao += 44;
        cho(b, cao, phai + trucGia() + 10);
      }
      if (paneAuto(i) && !(i === 0 && zoomed)) continue;
      const b = nut(String(i), 'rst', RST_ICON + '<span>auto</span>', () => resetPane(i));
      b.title = i === 0 ? 'Lấy lại hình dạng như cũ, vẫn ở đoạn đang xem' : `Đưa trục của ${paneName(P)} về tự co giãn vừa ô`;
      b.setAttribute('aria-label', 'Tự co giãn: ' + paneName(P));
      cho(b, 26, Math.max(2, phai + 4));
    }
  }
  for (const b of [...box.children]) if (!keep.includes(b)) b.remove();
}
function trucGia() { try { return chart.priceScale('right', 0).width(); } catch (e) { return 60; } }
function applyAuto() {
  if (!chart || !V) return;
  boDau(); boMoc();
  autoPrice(); goDefault(); timeAuto = true; syncAuto(); remeasureAxes(true);
}
// khung thời gian đổi: chỉ tính là người dùng phóng to, thu nhỏ hay kéo khi độ rộng nến hoặc vị trí nến cuối đổi lúc tay đang thao tác
// trên biểu đồ (đổi cỡ cửa sổ hay trục giá rộng ra không làm hai số này đổi)
function onLR() {
  if (!chart) return;
  xetMoc();
  const ts = chart.timeScale(), cur = { bs: ts.options().barSpacing, ro: ts.scrollPosition() }, prev = lastTS;
  lastTS = cur;
  if (progN > 0 || !timeAuto && zoomed || !prev || !(ptrDown || performance.now() - userAt < 400)) return;
  const z = Math.abs(cur.bs - prev.bs) > 1e-6 * Math.max(1, prev.bs);
  if (z || timeAuto && Math.abs(cur.ro - prev.ro) > 0.01) { timeAuto = false; if (z) zoomed = true; syncAuto(); }
}
function build(keep, anchor) {
  const ts0 = chart && chart.timeScale();
  const range = keep && ts0 ? ts0.getVisibleLogicalRange() : null;
  if (chart) { chart.remove(); chart = null; }
  lastPL = null; chonGia = false;
  // attributionLogo: thầy bảo bỏ biểu tượng TradingView ở góc biểu đồ (30/12/2026). Giấy phép của thư viện đòi ghi tên và đường dẫn tới
  // tradingview.com ở một chỗ trong app: nằm ở Hướng dẫn, mục Chú ý, đừng bỏ
  chart = LWC.createChart($('#chart'), {
    autoSize: true,
    layout: { background: { type: LWC.ColorType.Solid, color: C.bg }, textColor: C.ink, fontFamily: FONT, fontSize: 12, attributionLogo: false, panes: { separatorColor: C.line, separatorHoverColor: rgba(C.acc, .18), enableResize: true } },
    grid: luoi(),
    crosshair: { mode: LWC.CrosshairMode.Normal, vertLine: { color: C.mute, style: LWC.LineStyle.LargeDashed, width: 1, labelBackgroundColor: C.xlab }, horzLine: { color: C.mute, style: LWC.LineStyle.LargeDashed, width: 1, labelBackgroundColor: C.xlab } },
    rightPriceScale: { borderColor: C.line },
    timeScale: { borderColor: C.line, timeVisible: false, secondsVisible: false, rightOffset: 6, barSpacing: 8, minBarSpacing: 0.02, tickMarkFormatter: tickLabel },
    localization: { locale: 'vi-VN', timeFormatter: barLabel },
    handleScroll: { vertTouchDrag: false }
  });
  SER = [];
  if (S.show.atr) {
    // như TradingView: ±3 ATR rõ nhất, ±2 và ±1 nhạt dần, EMA tím; bản 12 vẽ mảnh hơn cho nến nổi bật, dễ đọc
    const base = { priceFormat: F_PRICE(), priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false };
    const look = { 3: [C.chu, 1, .85], 2: [C.chu, 1, .5], 1: [C.chu, 1, .28], 0: [C.che, 2, .8], '-1': [C.chd, 1, .28], '-2': [C.chd, 1, .5], '-3': [C.chd, 1, .85] };
    for (const k of CH) { const [col, w, al] = look[k]; SER.push({ s: chart.addSeries(LWC.LineSeries, { ...base, color: al < 1 ? rgba(col, al) : col, lineWidth: w }, 0), k: 'ch' + k }); }
  }
  if (S.show.e13) SER.push({ s: chart.addSeries(LWC.LineSeries, { color: C.e13, lineWidth: 1, priceFormat: F_PRICE(), priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false }, 0), k: 'e13' });
  const dot = { priceFormat: F_PRICE(), priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, lineVisible: false, pointMarkersVisible: true, pointMarkersRadius: 1.6 };
  if (S.show.dots) {
    if (S.o.side !== 'long') SER.push({ s: chart.addSeries(LWC.LineSeries, { ...dot, color: rgba(C.chd, .6) }, 0), k: 'dotS' });
    if (S.o.side !== 'short') SER.push({ s: chart.addSeries(LWC.LineSeries, { ...dot, color: rgba(C.chu, .7) }, 0), k: 'dotL' });
  }
  if (S.type === 'line') {
    cs = chart.addSeries(LWC.LineSeries, { color: C.dw[S.o.mau], lineWidth: 2, priceFormat: F_PRICE(), priceLineStyle: LWC.LineStyle.Dotted, crosshairMarkerRadius: 4 }, 0);
    SER.push({ s: cs, k: 'close' });
  } else {
    // nến tăng: viền đen, lõi trắng; nến giảm: viền đen, lõi đen (chế độ tối thì đảo sáng tối để còn nhìn thấy)
    cs = chart.addSeries(LWC.CandlestickSeries, { upColor: C.cup, downColor: C.cdn, borderVisible: true, borderUpColor: C.edge, borderDownColor: C.edge, wickUpColor: C.edge, wickDownColor: C.edge, priceFormat: F_PRICE(), lastValueVisible: false, priceLineVisible: false }, 0);
    SER.push({ s: cs, k: 'candles' });
  }
  // Lưu ý: applyOptions trên trục 'right' của một ô cũng ghi vào tùy chọn chung của biểu đồ, nên ô tạo sau sẽ thừa hưởng.
  // Vì vậy mỗi ô MACD, RSI bên dưới phải tự đặt lại mode thường, kẻo thang log của ô giá lan sang (lỗi có tới bản 18).
  const PM = leGia();
  cs.priceScale().applyOptions({ mode: S.log ? LWC.PriceScaleMode.Logarithmic : LWC.PriceScaleMode.Normal, scaleMargins: PM });
  if (S.show.vol) {
    const v = chart.addSeries(LWC.HistogramSeries, { priceScaleId: 'vol', priceFormat: { type: 'volume' }, lastValueVisible: false, priceLineVisible: false }, 0);
    chart.priceScale('vol', 0).applyOptions({ scaleMargins: { top: 0.82, bottom: impDai().length * .03 }, visible: false });   // chừa chỗ cho dải Impulse
    SER.push({ s: v, k: 'vol' });
  }
  GIA = SER.map(x => x.k).filter(k => k !== 'vol');
  PANES = [{ key: 'price', s: cs, f: fmtP }];
  let pi = 0;
  if (S.show.m) {
    pi++;
    const h = chart.addSeries(LWC.HistogramSeries, { priceFormat: F_IND(), lastValueVisible: true, priceLineVisible: false }, pi);
    h.priceScale().applyOptions({ mode: LWC.PriceScaleMode.Normal, scaleMargins: PM });
    h.createPriceLine({ price: 0, color: rgba(C.mute, .5), lineWidth: 1, lineStyle: LWC.LineStyle.Dotted, axisLabelVisible: false });
    SER.push({ s: h, k: 'mh' });
    if (S.show.ml) SER.push({ s: chart.addSeries(LWC.LineSeries, { color: C.ml, lineWidth: 1, priceFormat: F_IND(), priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false }, pi), k: 'ml' });
    PANES.push({ key: 'm', s: h, f: fmtI });
  }
  for (const k of ['fi', 'ad']) if (S.show[k] && V.arr[k]) {   // Force Index có mức 0; A/D cộng dồn từ nến đầu tiên nên con số to nhỏ không nói gì, chỉ xem chiều lên xuống
    pi++;
    const s = chart.addSeries(LWC.LineSeries, { color: C[k], lineWidth: 1, priceFormat: F_GON, priceLineVisible: false, lastValueVisible: true, crosshairMarkerVisible: false }, pi);
    s.priceScale().applyOptions({ mode: LWC.PriceScaleMode.Normal, scaleMargins: { top: .22, bottom: .08 }, entireTextOnly: true });   // chừa chỗ ở trên cho dòng chú thích; số nào ở sát mép ô mà không đủ chỗ thì thôi ghi
    if (k === 'fi') s.createPriceLine({ price: 0, color: rgba(C.mute, .5), lineWidth: 1, lineStyle: LWC.LineStyle.Dotted, axisLabelVisible: false });
    SER.push({ s, k });
    PANES.push({ key: k, s, f: fmtG });
  }
  if (S.show.rsi) {
    pi++;
    const r = chart.addSeries(LWC.LineSeries, { color: C.rsi, lineWidth: S.o.w, priceFormat: F_RSI, priceLineVisible: false, lastValueVisible: true, crosshairMarkerVisible: false, autoscaleInfoProvider: RSI_RANGE }, pi);
    r.priceScale().applyOptions({ mode: LWC.PriceScaleMode.Normal, scaleMargins: { top: 0.1, bottom: 0.1 }, entireTextOnly: false });
    r.createPriceLine({ price: S.p.ob, color: C.mute, lineWidth: 1, lineStyle: LWC.LineStyle.Dashed, axisLabelVisible: false });
    r.createPriceLine({ price: S.p.os, color: C.mute, lineWidth: 1, lineStyle: LWC.LineStyle.Dashed, axisLabelVisible: false });
    if (S.o.mid) r.createPriceLine({ price: 50, color: rgba(C.mute, .45), lineWidth: 1, lineStyle: LWC.LineStyle.Dotted, axisLabelVisible: false });
    r.attachPrimitive(new RsiLayer(r));
    SER.push({ s: r, k: 'rsi' });
    if (S.o.ma !== 'none' && V.arr.rsima) {
      const m = chart.addSeries(LWC.LineSeries, { color: C.rsima, lineWidth: 1, priceFormat: F_RSI, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, autoscaleInfoProvider: RSI_RANGE }, pi);
      SER.push({ s: m, k: 'rsima' });
    }
    PANES.push({ key: 'rsi', s: r, f: x => fmt(x, 2) });
  }
  PANES.forEach((P, i) => { P.idx = i; });
  const ps = chart.panes();
  ps[0].setStretchFactor(pi === 0 ? 1 : Math.max(3, pi * 1.5));
  for (let i = 1; i < ps.length; i++) ps[i].setStretchFactor(1);
  setAll(shown());
  layers = PANES.map(P => { const L = new DrawLayer(P.key); P.s.attachPrimitive(L); return L; });
  for (const P of PANES) if (P.key === 'price' ? coPk() || S.show.tp || S.show.von : P.key !== 'rsi' && coPk()) P.s.attachPrimitive(new PkLayer(P.key));   // sau lớp hình vẽ: nhãn B, S nằm trên nhãn số nến của mũi tên
  pickLayers = ps.map((p, i) => { const L = new PickLayer(i === 0); p.attachPrimitive(L); p.attachPrimitive(new YearLayer()); return L; });
  ps[0].attachPrimitive(new ImpLayer());
  // hình đang vẽ, đang kéo hoặc đang chọn nằm ở ô vừa bị ẩn thì bỏ
  drag = null;
  if (draft && !paneBy(draft.pane)) { draft = null; downAt = null; }
  if (sel && !paneBy((byId(sel) || {}).pane)) sel = null;
  const ts = chart.timeScale();
  lastTS = null;
  if (range) setLR(range);
  else if (anchor && anchor.lr) {   // quay lại mã đã xem: đặt lại đúng đoạn cũ; đặt lần nữa khi trục giá đã đo xong bề rộng (như goDefault)
    const c = chart, lr = anchor.lr;
    setLR(lr); afterFrames(3, () => { if (chart === c && V && !timeAuto && !ptrDown) setLR(lr); });
  } else if (anchor && anchor.tR != null) {
    const last = shown() - 1;
    let r = Math.min(tToL(anchor.tR), last), l = tToL(anchor.tL), span = r - l;
    if (!(span >= 12 && span <= 2500)) { span = Math.min(defaultBars(), last + 1); l = r - span; }
    const d = defLR();
    if (!timeAuto) zoomed = Math.abs(r + 6 - l - (d.to - d.from)) > 2;   // giữ đúng những ngày đang xem thì ở khung mới nến có thể dày, thưa khác thường
    if (r < 12) { timeAuto = true; goDefault(); } else setLR({ from: l, to: r + 6 });   // khung mới có quá ít nến tới chỗ đang xem (khung tháng): về mặc định
  } else goDefault();
  chart.subscribeCrosshairMove(onCross);
  chart.subscribeClick(onChartClick);
  ts.subscribeSizeChange(placeLegends);
  ts.subscribeVisibleLogicalRangeChange(onLR);
  makeLegends(PANES);
  crossI = null; mocI = -1;
  updLegends(null); xetMoc();
  lockChart(tool !== 'cursor');
  syncRail();
  syncAuto();
  requestAnimationFrame(() => requestAnimationFrame(placeLegends));
}
function defaultBars() { const w = ($('#chart').clientWidth || 900) - 70; return Math.max(60, Math.floor(w / 7)); }
// khung mặc định: như lúc mở app, hoặc khoảng vừa bấm ở thanh dưới
function defLR() {
  const n = shown(), kind = defRange;
  if (!kind) return { from: n - Math.min(defaultBars(), n + 2), to: n - 1 + 6 };
  if (kind === 'all') return { from: -n * 0.012 - 2, to: n - 1 + n * 0.012 + 4 };
  const last = V.times[n - 1], d = dt(last), back = { '3m': 3, '6m': 6, '1y': 12, '2y': 24 }[kind];
  const t0 = kind === 'ytd' ? Date.UTC(d.y, 0, 1) / 1000 : Date.UTC(d.y, d.m - 1 - back, d.d) / 1000;
  const from = Math.max(-1, tToL(t0) - 0.5);
  return { from, to: n - 1 + Math.max(3, (n - 1 - from) * 0.03) };
}
// nút khoảng thời gian ở thanh dưới: đổi khung và lấy khung đó làm mặc định cho nút auto
function setRange(kind) {
  if (!chart || !V) return;
  defRange = kind;
  applyAuto();
}
function setAll(n) {
  for (const { s, k } of SER) { const a = V.arr[k]; s.setData(n >= a.length ? a : a.slice(0, n)); }
  updLastPL();
}
function updLastPL() {   // nhãn giá cuối: xanh nếu nến cuối tăng, đỏ nếu giảm
  if (!cs || !V || S.type !== 'candle') return;
  const n = shown(), j = V.st + n - 1, D = V.D, col = D.c[j] >= D.o[j] ? C.up : C.down;
  const o = { price: D.c[j], color: col, lineWidth: 1, lineStyle: LWC.LineStyle.Dotted, lineVisible: true, axisLabelVisible: true, axisLabelColor: col, axisLabelTextColor: '#ffffff', title: '' };
  if (lastPL) lastPL.applyOptions(o); else lastPL = cs.createPriceLine(o);
}
let crossI = null;   // nến đang trỏ (null: không trỏ nến nào, chú thích ghi nến cuối)
// Đưa chuột lên chính dòng Lệnh thì dòng đó thôi chạy theo nến nằm dưới chuột: có vậy mới tới được chỗ bấm "gần nhất", không thì vừa tới nơi nó đã đổi chữ hay biến mất.
// meLenh: mép phải của dòng lúc chưa trỏ nến nào, là chỗ thầy nhìn thấy rồi đưa chuột tới. chuot: chỗ chuột đứng lần cuối (biểu đồ tự chạy, chuột đứng yên thì lần báo đó không kèm chỗ)
let oLenh = false, meLenh = 0, chuot = null;
function onCross(p) {
  const i = p && p.point && p.logical != null ? Math.round(p.logical) : null, d = !CHAM && i != null && LG[0] && LG[0].dong, q = d && d.getBoundingClientRect(), e = chuot = p && p.sourceEvent || chuot;
  if (q && crossI == null) meLenh = q.right;
  oLenh = !!(q && e) && e.clientY >= q.top && e.clientY < q.bottom && e.clientX >= q.left && e.clientX <= Math.max(meLenh, q.right);
  crossI = i;
  $('#wrap').classList.toggle('giu', CHAM && crossI != null);   // đang ẩn toàn bộ mà chạm giữ một nến: hiện số của nến đó
  updLegends(crossI);
}

/* ---------- chú thích từng ô ---------- */
const ICON = {
  gear: '<svg class="i" viewBox="0 0 20 20"><path d="M3 5h8M15 5h2M3 10h2M9 10h8M3 15h10"/><circle cx="13" cy="5" r="2"/><circle cx="7" cy="10" r="2"/><circle cx="15" cy="15" r="2"/></svg>',
  x: '<svg class="i" viewBox="0 0 20 20"><path d="M5.5 5.5l9 9M14.5 5.5l-9 9"/></svg>',
  eye: '<svg class="i" viewBox="0 0 20 20"><path d="M2 10Q10 2 18 10Q10 18 2 10z"/><circle cx="10" cy="10" r="2.6"/></svg>',
  eyeOff: '<svg class="i" viewBox="0 0 20 20"><path d="M2 10Q10 2 18 10Q10 18 2 10z"/><circle cx="10" cy="10" r="2.6"/><path d="M4 16.5L16 3.5"/></svg>',
  up: '<svg class="i" viewBox="0 0 20 20"><path d="M5.5 12.5L10 8l4.5 4.5"/></svg>',
  down: '<svg class="i" viewBox="0 0 20 20"><path d="M5.5 8L10 12.5 14.5 8"/></svg>'
};
function mk(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
function kv(row, label, cls) { const s = mk('span', cls || ''); s.append(mk('span', 'k', label + ' ')); const v = mk('em'); s.append(v); row.append(s); return v; }
function lbtn(title, icon, fn) { const b = mk('button', 'lb'); b.type = 'button'; b.title = title; b.setAttribute('aria-label', title); b.innerHTML = ICON[icon]; b.addEventListener('click', fn); return b; }
const gearBtn = k => { const b = lbtn('Chỉnh số', 'gear', e => openPop('pSet', e.currentTarget, k)); b.classList.add('gr'); return b; };   // mở bảng Chỉ báo ngay chỗ số của lớp đó
const hideBtn = (k, name) => lbtn('Ẩn ' + name, 'x', () => setShow(k, false));
// nút con mắt: bấm để ẩn, bấm lần nữa để hiện
const eyeBtn = (k, name) => lbtn((S.show[k] ? 'Ẩn ' : 'Hiện ') + name, S.show[k] ? 'eye' : 'eyeOff', () => setShow(k, !S.show[k]));
const lgGia = mk('div', 'lg');   // chú thích ô giá: dựng lại biểu đồ vẫn là phần tử này, bảng nhập vốn nằm yên trong đó, để đang gõ vốn thì không mất con trỏ, bàn phím điện thoại không cụp xuống
function makeLegends(panes) {
  const box = $('#lgs');
  for (const e of [...box.children]) if (e !== lgGia) e.remove();
  for (const e of [...lgGia.children]) if (e !== VON.el) e.remove();
  LG = [];
  for (let pi = 0; pi < panes.length; pi++) {
    const key = panes[pi].key, el = key === 'price' ? lgGia : mk('div', 'lg');
    let upd, dong = null;
    if (key === 'price') {
      const r1 = mk('div', 'lr dau'), tt = mk('span', 'tt');
      el.className = 'lg' + (S.show.tp ? ' cb' : '') + (S.show.von ? ' cv' : '');   // cb: có bảng ATR, cv: có bảng nhập vốn
      if (!S.show.von) VON.el.remove(); else if (VON.el.parentNode !== el) el.prepend(VON.el);
      tt.append(mk('span', '', SY().name), mk('span', '', ` · ${TFS[S.tf].short}`), mk('span', S.show.tp ? 'x' : '', ' · ' + SY().nguon));   // màn đứng hẹp có bảng ATR: thiếu chỗ thì phần tên khung tự cất đi
      r1.append(tt);
      let bT = null;
      if (S.show.tp) {   // bảng ATR đứng đầu để nằm ở góc phải, các dòng chú thích tự chạy quanh nó
        const t = mk('table', 'bt');
        bT = [0, 1, 2, 3].map(r => { const tr = mk('tr'), o = [0, 1, 2].map(c => mk(r && c ? 'td' : 'th')); tr.append(...o); t.append(tr); return o; });
        el.prepend(t);
      }
      // nút thu gọn (ngay sau tên mã, trước các con số để không bị đẩy xuống dòng): chỉ giữ dòng giá, dòng Lệnh, dòng Impulse,
      // ẩn các dòng kênh, EMA 13, chấm SL, khối lượng cho thoáng biểu đồ. App nhớ theo lần bấm gần nhất.
      const min = lgMin();
      r1.append(lbtn(min ? 'Mở đủ các dòng chú thích' : 'Thu gọn chú thích', min ? 'down' : 'up', () => {
        S.o.lg = lgMin() ? 'full' : 'min'; save(); makeLegends(PANES); updLegends(null); requestAnimationFrame(placeLegends);
      }));
      const o = kv(r1, 'Mở', 'x'), h = kv(r1, 'Cao', 'x'), l = kv(r1, 'Thấp', 'x'), c = kv(r1, 'Đóng'), chg = mk('em'), dvE = mk('span', S.show.tp ? 'x' : ''), pcE = mk('span');
      chg.append(dvE, pcE);   // màn hẹp có bảng ATR thì chỉ còn phần trăm thay đổi cho vừa một dòng
      c.previousSibling.classList.add('x');   // màn hẹp chỉ còn giá đóng cửa nên bỏ chữ "Đóng" cho giá và mức thay đổi nằm trên một dòng
      const cg = mk('span', 'cg'); cg.append(chg); c.parentNode.append(' ', cg);
      if (min) el.classList.add('min');
      el.append(r1);
      // các lớp vẽ trên ô giá (Impulse, kênh ATR, EMA 13, chấm SL, khối lượng): nút con mắt ẩn, hiện như TradingView. Lớp hiện sẵn
      // đang ẩn thì vẫn giữ dòng chú thích (chữ mờ, không có số) để bấm con mắt hiện lại; lớp vốn ẩn sẵn thì tắt là mất luôn dòng
      const ov = (k, name, label, pv, gear, cls) => {
        if (!S.show[k] && !DEF.show[k]) return null;
        const r = mk('div', 'lr' + (cls ? ' ' + cls : '') + (S.show[k] ? '' : ' off'));
        r.append(typeof label === 'string' ? mk('span', '', label) : label);
        if (pv) r.append(mk('span', 'pv x', pv));
        r.append(eyeBtn(k, name));
        if (gear) r.append(gearBtn(k));
        el.append(r);
        return S.show[k] ? r : null;
      };
      let r;
      // Lệnh phân kỳ (chỉ mã có luật, khung ngày) đứng ngay dưới dòng giá
      let pB = null, pS = null, pT = null, pG = null;
      if (V.raw.pk) {
        if ((r = ov('pk', 'lệnh phân kỳ', 'Lệnh', '', false, 'keep pk'))) { pB = mk('b'); pS = mk('span'); pT = mk('span'); pG = pkGan(); r.append(pB, pS, pT, pG.b); dong = r; }
        else el.lastChild.classList.add('trong');   // đang ẩn: màn hẹp khỏi giữ dòng mờ, bật lại trong bảng Chỉ báo
      } else if (SY().luat && S.show.pk) {   // khung 1W, 1M: nói rõ phân kỳ nằm ở khung nào, bấm là qua (30/12/2026 thầy đang ở 1W, tưởng app ẩn phân kỳ đi)
        const r = mk('div', 'lr keep'), b = mk('button', 'lk');
        b.type = 'button'; b.append('Phân kỳ', mk('span', 'x', ' MACD'), ': ', mk('span', 'x', 'xem '), 'ở khung 1D');
        b.addEventListener('click', () => { boMoc(); setTF('1d'); const e = coPk() && V.raw.pk.ds.filter(q => q.i >= 0 && q.i - V.st < shown()).pop(); if (e) hienNen(e.i - V.st, true); });
        r.append(b); el.append(r);
      }
      // Impulse khung lớn rồi khung đang xem, và hai màu đó cấm gì
      let iC = null, iV = null, e13 = null;
      if ((r = ov('imp', 'Impulse', 'Impulse', '', false, 'keep'))) {
        iC = [];
        for (const [k, tf] of [['big', TFS[S.tf].up], ['imp', S.tf]]) {
          if (!tf) continue;
          const o1 = mk('span', 'imc'), sq = mk('i'), ten = mk('span', 'x');
          o1.append(mk('span', 'k', TFS[tf].short), sq, ten); r.append(o1); iC.push({ k, sq, ten });
        }
        iV = mk('b'); r.append(iV);
      }
      let ch = null, dS = null, dL = null;
      const tenK = mk('span', '', 'Kênh'); tenK.append(mk('span', 'x', ' ATR'));
      if ((r = ov('atr', 'kênh ATR', tenK, S.p.atr.join(' '), true, S.show.tp ? 'kenh' : ''))) {
        ch = {};
        for (const k of S.show.tp ? [0] : CH) {   // có bảng ATR thì sáu mức kia ghi ở đó
          const x = k === 1 || k === 2 || k === -1 || k === -2 ? ' x' : '';   // màn hẹp: chỉ giữ +3, EMA, −3
          ch[k] = kv(r, k ? (k > 0 ? '+' : '−') + Math.abs(k) : 'EMA', x.trim());   // nhãn và số thành một cặp: xuống dòng thì đi cả cặp
          if (!k) ch[k].previousSibling.append(mk('span', 'x', S.p.atr[0] + ' '));
          ch[k].className = k > 0 ? 'c-chu' : k < 0 ? 'c-chd' : 'c-che';
        }
        ch.a = kv(r, 'ATR', 'x');
      }
      if ((r = ov('e13', 'EMA 13', 'EMA 13', '', false))) { e13 = mk('em', 'c-e13'); r.append(e13); }
      if ((r = ov('dots', 'chấm SL', 'Chấm SL', `${fmtK(S.p.sl[0])} ATR ${S.p.sl[1]}`, true))) {
        if (S.o.side !== 'long') { r.append(mk('span', 'k' + (S.o.side === 'both' ? '' : ' x'), 'lệnh bán')); dS = mk('em', 'c-chd'); r.append(dS); }
        if (S.o.side !== 'short') { r.append(mk('span', 'k' + (S.o.side === 'both' ? '' : ' x'), 'lệnh mua')); dL = mk('em', 'c-chu'); r.append(dL); }
      }
      let v = null;
      if ((r = ov('vol', 'khối lượng', 'Khối lượng'))) { v = mk('em'); r.append(v); }
      const { kl } = SY(), unit = ' ' + SY().unit;
      upd = j => {
        const D = V.D, cls = D.c[j] >= D.o[j] ? 'pos' : 'neg';
        for (const [e, x] of [[o, D.o[j]], [h, D.h[j]], [l, D.l[j]], [c, D.c[j]]]) { e.textContent = fmtP(x); e.className = cls; }
        const pc = j > 0 ? D.c[j - 1] : D.o[j], dv = D.c[j] - pc;
        dvE.textContent = `${dv >= 0 ? '+' : '−'}${fmtP(Math.abs(dv))} `; pcE.textContent = `(${pct(dv / pc)})`; chg.className = dv >= 0 ? 'pos' : 'neg';
        if (v) { v.textContent = D.v[j] ? (kl ? fmtG(D.v[j] * kl) : fmt(D.v[j], 0)) + unit : '–'; v.className = cls; }
        if (ch) { const e = V.raw.ce[j], a = V.raw.ca[j]; for (const k in ch) ch[k].textContent = k === 'a' ? fmtL(a) : e === e && a === a ? fmtLv(e + k * a) : '–'; }
        if (bT) bangNoi(j, bT);
        if (pB) pkNoi(oLenh ? V.st + nenNghi() : j, pB, pS, pT, pG);
        if (iC) {
          for (const x of iC) { const m = V.raw[x.k][j]; x.sq.style.background = m === 2 ? 'transparent' : C.im[m]; x.ten.textContent = IM_TEN[m]; }
          iV.textContent = impCam(iC.map(x => V.raw[x.k][j]));
        }
        if (e13) e13.textContent = fmtL(V.raw.e13[j]);
        if (dS) dS.textContent = fmtL(V.raw.dotS[j]);
        if (dL) dL.textContent = fmtL(V.raw.dotL[j]);
      };
    } else if (key === 'rsi') {
      const r1 = mk('div', 'lr');
      r1.append(mk('span', '', 'RSI'), mk('span', 'pv', String(S.p.rsi)));
      const v = mk('em', 'c-rsi'), z = mk('span', 'pv');
      r1.append(gearBtn('rsi'), hideBtn('rsi', 'RSI'), v);
      let mv = null;
      if (V.raw.rsima) { r1.append(mk('span', 'k', `${S.o.ma.toUpperCase()} ${S.o.maLen}`)); mv = mk('em', 'c-rsima'); r1.append(mv); }
      r1.append(z);
      el.append(r1);
      upd = j => {
        const x = V.raw.rsi[j];
        v.textContent = x === x ? fmt(x, 2) : '–';
        z.textContent = x >= S.p.ob ? 'quá mua' : x <= S.p.os ? 'quá bán' : '';
        if (mv) { const y = V.raw.rsima[j]; mv.textContent = y === y ? fmt(y, 2) : '–'; }
      };
    } else if (key === 'fi' || key === 'ad') {
      const r1 = mk('div', 'lr'), v = mk('em', 'c-' + key), ten = key === 'fi' ? 'Force Index' : 'A/D';
      r1.append(mk('span', '', ten));
      if (key === 'fi') r1.append(mk('span', 'pv', String(S.p.fi)), gearBtn('fi'));
      r1.append(hideBtn(key, ten), v);
      el.append(r1);
      upd = j => { const x = V.raw[key][j]; v.textContent = x === x ? fmtG(x) : '–'; };
    } else {
      const r1 = mk('div', 'lr'), hv = mk('em');
      r1.append(mk('span', '', 'MACD'), mk('span', 'pv', S.p.m.join(' ')), gearBtn('m'), hideBtn('m', 'MACD'), hv);
      let lv = null;
      if (S.show.ml) { r1.append(mk('span', 'k x', 'đường')); lv = mk('em', 'c-ml'); r1.append(lv); }   // số thật, không phải số đã thu nhỏ để vẽ
      el.append(r1);
      upd = j => {
        const x = V.raw.m.h[j], y = V.raw.m.m[j];
        hv.textContent = x === x ? fmtI(x) : '–'; hv.style.color = x >= 0 ? C.hUp : C.hDn;
        if (lv) lv.textContent = y === y ? fmtI(y) : '–';
      };
    }
    if (el.parentNode !== box) box.append(el);
    LG.push({ el, upd, dong });
  }
}
const nenNghi = () => mocI >= 0 && mocI < shown() ? mocI : shown() - 1;   // không trỏ nến nào: số của ngày vừa chọn trên lịch, không có thì số của nến cuối
function updLegends(i) {
  if (!V) return;
  const j = V.st + (i == null ? nenNghi() : i < 0 || i >= shown() ? shown() - 1 : i);
  for (const L of LG) L.upd(j);
  veVon();
  lgSoat();
}
function placeLegends() {
  if (!chart) return;
  const wr = $('#wrap').getBoundingClientRect(), ps = chart.panes(), tops = [];
  for (let i = 0; i < ps.length; i++) { const el = ps[i].getHTMLElement(); tops.push(el ? el.getBoundingClientRect().top - wr.top : null); }
  // bề rộng chú thích theo bề rộng thật của ô (trục giá rộng hẹp tùy mã, tùy màn hình), để nền mờ của chú thích không lấn sang số trên trục giá
  const pw = chart.timeScale().width(), mw = pw > 0 ? Math.max(140, pw - 9) + 'px' : '';
  LG.forEach((L, i) => { if (tops[i] != null) L.el.style.top = (tops[i] + 4) + 'px'; L.el.style.maxWidth = mw; });
  syncPaneBtns();
  lgSoat();
}

/* ---------- phát lại ---------- */
const R = { on: false, picking: false, n: 0, playing: false, timer: 0, speed: 2 };
function showRbar() {
  const any = R.on || R.picking;
  $('#rbar').hidden = !any;
  $('#rbPick').hidden = !R.picking;
  $('#rbPlay').hidden = !R.on || R.picking;
  $('#bReplay').setAttribute('aria-pressed', String(any));
}
function startPick() {
  stopPlay();
  setTool('cursor');
  R.picking = true; pickX = null;
  const di = $('#rDate');
  di.min = iso(V.times[0]); di.max = iso(V.times[V.n - 1]);
  if (!(di.value >= di.min && di.value <= di.max)) di.value = iso(R.on ? V.times[R.n - 1] : V.times[Math.max(0, V.n - 120)]);
  showRbar(); hint(); redraw();
}
function cancelPick() { R.picking = false; pickX = null; pickDown = null; showRbar(); hint(); redraw(); }
function startReplay(n) {
  R.picking = false; pickX = null; pickDown = null; boMoc();
  R.on = true; R.n = clamp(n, 1, V.n);
  setAll(R.n);
  const w = visWidth();
  setLR({ from: R.n - 1 - w * 0.8, to: R.n - 1 + w * 0.2 });
  showRbar(); hint(); syncReplay(); redraw(); updLegends(null);
}
function visWidth() { const r = chart.timeScale().getVisibleLogicalRange(); return r ? clamp(r.to - r.from, 40, 600) : 200; }
function stepF() {
  if (!R.on || R.n >= V.n) { stopPlay(); syncReplay(); return false; }
  for (const { s, k } of SER) s.update(V.arr[k][R.n]);
  R.n++; boMoc();
  updLastPL(); syncReplay(); updLegends(null);
  return true;
}
function stepB() {
  if (!R.on || R.n <= 1) return;
  for (const { s } of SER) s.pop(1);
  R.n--; boMoc();
  updLastPL(); syncReplay(); updLegends(null);
}
function play() {
  if (!R.on || R.n >= V.n) return;
  R.playing = true;
  clearInterval(R.timer);
  R.timer = setInterval(() => { if (!stepF()) stopPlay(); }, 1000 / R.speed);
  syncReplay();
}
function stopPlay() { clearInterval(R.timer); R.timer = 0; if (R.playing) { R.playing = false; syncReplay(); } }
function exitReplay() {
  stopPlay(); boMoc();
  R.on = false; R.picking = false; pickX = null; pickDown = null;
  setAll(V.n);
  if (timeAuto) goDefault();     // đang ở chế độ auto thì thoát phát lại là về khung mặc định (nến mới nhất)
  showRbar(); hint(); redraw(); updLegends(null);
}
function syncReplay() {
  if (!R.on || !V) return;
  const j = V.st + R.n - 1, end = R.n >= V.n;
  $('#rPlayTx').textContent = R.playing ? 'Dừng' : 'Phát';
  $('#rPlayIc').innerHTML = R.playing ? '<path d="M6 4.5h2.6v11H6zM11.4 4.5H14v11h-2.6z" fill="currentColor"/>' : '<path d="M6 4l10 6-10 6z" fill="currentColor"/>';
  $('#rPlay').disabled = end && !R.playing;
  $('#rFwd').disabled = end;
  $('#rBack').disabled = R.n <= 1;
  const pos = $('#rPos');
  pos.max = V.n; pos.value = R.n;
  $('#rInfo').textContent = `${barLabel(V.D.t[j])} · Đóng ${fmtP(V.D.c[j])} · nến ${R.n.toLocaleString('vi-VN')}/${V.n.toLocaleString('vi-VN')}${end ? ' · đã tới nến mới nhất' : ''}`;
}
let jumpRaf = 0;
function jumpTo(n) {
  cancelAnimationFrame(jumpRaf);
  jumpRaf = requestAnimationFrame(() => {
    stopPlay(); boMoc();
    const w = visWidth();
    R.n = clamp(n, 1, V.n);
    setAll(R.n);
    setLR({ from: R.n - 1 - w * 0.8, to: R.n - 1 + w * 0.2 });
    syncReplay(); updLegends(null);
  });
}

/* ---------- chọn ngày: lịch ở thanh dưới, bấm ngày nào thì biểu đồ chạy tới nến của ngày đó (thầy nhờ 29/12/2026) ---------- */
// Ngày trên lịch là số giây lúc 0 giờ UTC của ngày đó. moc: ngày đang đánh dấu, nến của nó có vạch đứt dọc qua mọi ô cho tới lần bấm kế tiếp vào
// biểu đồ. mocI: nến đó là nến thứ mấy của khung đang xem; −1: không có vạch, hoặc nến đó đang ngoài màn hình
let moc = null, mocI = -1, thang = 0;   // thang: tháng đang mở trên lịch (ngày 1)
const homNay = () => dayStart(Date.now() / 1000 + VN);
const nenNgay = d => clamp(Math.floor(tToL(d) + 1e-6), 0, V.n - 1);   // nến chứa ngày đó; lịch chỉ mở từ nến ngày đầu tiên nên khung nào cũng có
function xetMoc() {   // gọi khi đặt vạch, bỏ vạch, khi đoạn đang xem đổi
  let i = moc == null || !chart || !V ? -1 : nenNgay(moc);
  if (i >= 0) { const r = chart.timeScale().getVisibleLogicalRange(); if (i >= shown() || !r || i < r.from - .5 || i > r.to + .5) i = -1; }
  if (i === mocI) return;
  mocI = i;
  redraw();
  if (crossI == null) updLegends(null);
}
function boMoc() { if (moc != null) { moc = null; xetMoc(); } }
// Đưa nến thứ i vào giữa màn hình, giữ độ rộng nến đang xem.
// Nến đang quá mảnh (xem 1 năm, Tất cả trên điện thoại) hoặc vừa đổi khung (moi) thì lấy độ rộng như lúc mở app. Ngày gần nến cuối, nến đầu
// thì không để trống quá mép; ngày gần đây quá thì đó cũng chính là khung mặc định.
function toiNen(i, moi) {
  const r = moi ? null : chart.timeScale().getVisibleLogicalRange();
  let q = defLR(), w = r ? r.to - r.from : q.to - q.from;
  const manh = ($('#chart').clientWidth - 70) / w < 2;
  if (manh) { defRange = null; q = defLR(); w = q.to - q.from; }
  if (manh || !r) zoomed = false;
  const from = Math.max(Math.min(-2, q.from), Math.min(q.to, i + w * .5) - w);
  autoPrice();   // trục giá đang bị kéo giãn thì nến ở đoạn khác có khi nằm ngoài ô
  timeAuto = Math.abs(from - q.from) < 1 && Math.abs(from + w - q.to) < 1;
  if (timeAuto) goDefault();
  else {
    const c = chart, m = moc, go = () => setLR({ from, to: from + w });
    go(); afterFrames(3, () => { if (chart === c && V && moc === m && !timeAuto && !ptrDown) go(); });   // đặt lại khi trục giá đã đo xong bề rộng, như goDefault
  }
  remeasureAxes(timeAuto);
}
// nến thứ i đang nằm ngoài màn hình hay sát mép thì đưa vào giữa, đang thấy rồi thì để yên. moi: vừa đổi khung; đợi khung mới vẽ xong mới xem được
// là có thấy hay không, và nến quá mảnh (đang giữ đúng những ngày xem ở khung lớn) thì cũng lấy độ rộng như lúc mở app
function hienNen(i, moi) {
  const c = chart;
  afterFrames(moi ? 4 : 1, () => {
    if (chart !== c || !V || i < 0 || i >= shown()) return;
    const x = xOfL(i), w = chart.timeScale().width();
    if (x == null || x < 24 || x > w - 24 || (moi && xOfL(1) - xOfL(0) < 3)) { toiNen(i, moi); syncAuto(); }
  });
}
function toiNgay(d) {
  closePops();
  if (!chart || !V) return;
  const i = nenNgay(d);
  boDau();
  if (R.on && i >= R.n) { jumpTo(i + 1); return; }   // đang phát lại, chọn ngày chưa phát tới: phát lại tới ngày đó
  if (d >= dayStart(V.times[V.n - 1])) { defRange = null; applyAuto(); return; }   // hôm nay: như nút »
  moc = d;
  toiNen(i); xetMoc(); redraw(); syncAuto();
}
function veLich(t) {   // vẽ tháng chứa ngày t; lịch mở từ nến ngày đầu tiên được hiện tới hôm nay
  const D1 = getD(S.sym, '1d'), a = D1.t[D1.start], z = Math.max(homNay(), dayStart(V.times[V.n - 1])), nay = homNay(), sn = $('#nNam'), st = $('#nThang'), box = $('#nO');
  thang = clamp(monthStart(t), monthStart(a), monthStart(z));
  const p = dt(thang), dau = m => Date.UTC(p.y, m - 1, 1) / 1000;   // ngày 1 của tháng m
  sn.replaceChildren(); st.replaceChildren(); box.replaceChildren();
  for (let y = dt(a).y; y <= dt(z).y; y++) sn.append(new Option(y, y));
  for (let m = 1; m <= 12; m++) { const o = new Option('Tháng ' + m, m); o.disabled = dau(m + 1) <= a || dau(m) > z; st.append(o); }
  sn.value = p.y; st.value = p.m;
  $('#nTruoc').disabled = thang <= a; $('#nSau').disabled = dau(p.m + 1) > z;
  for (let i = 0, d = weekStart(thang); i < 42; i++, d += DAY) {   // luôn đủ sáu hàng để bảng không cao thấp khi đổi tháng
    const q = dt(d), b = mk('button', '', q.d);
    b.type = 'button'; b.dataset.d = d; b.disabled = d < a || d > z || !Nen.coNen(S.sym, d);   // XAUUSD: thứ Bảy, Chủ nhật, ngày lễ không có nến
    b.setAttribute('aria-label', `${WD[q.w]} ${q.d}/${q.m}/${q.y}`);
    b.setAttribute('aria-pressed', String(d === moc));
    if (d === nay) b.setAttribute('aria-current', 'date');
    if (q.m !== p.m) b.style.visibility = 'hidden';
    box.append(b);
  }
}
function moLich() {   // mở lịch ở tháng của ngày đang đánh dấu; không có thì tháng ở giữa đoạn đang xem, đang thấy nến cuối thì tháng của nến cuối
  const last = shown() - 1, r = chart.timeScale().getVisibleLogicalRange();
  veLich(mocI >= 0 ? moc : V.times[r && r.to < last ? clamp(Math.round((r.from + r.to) / 2), 0, last) : last]);
}

/* ---------- đổi khung, đổi mã, kiểu biểu đồ, chỉ báo ---------- */
function setTF(tf) {
  if (!V || !TFS[tf]) return;
  ready(S.sym);                    // đang chờ mở mã kia mà bấm khung của mã này: thôi chờ
  if (tf === S.tf) return;
  const ts = chart.timeScale(), r = ts.getVisibleLogicalRange(), wasAuto = timeAuto && priceAuto();
  let anchor = null;
  if (r) anchor = { tL: lToT(clamp(r.from, 0, shown() - 1)), tR: lToT(clamp(r.to, 0, shown() - 1)) };
  const cut = R.on ? V.times[R.n] ?? barEnd(V.times[R.n - 1], S.tf) : null;   // đang phát lại: giữ đúng thời điểm đang phát tới (lúc nến kế tiếp mở)
  const giu = mocI >= 0;   // đang thấy vạch của ngày đã chọn: khung mới cũng đứng ở ngày đó
  stopPlay();
  draft = null; downAt = null;
  S.tf = tf; syncTop(); save();
  V = makeView();
  if (R.on) {
    let n = 0;
    while (n < V.n && barEnd(V.times[n], tf) <= cut) n++;
    R.n = Math.max(1, n);
  }
  if (R.picking) pickX = null;
  build(false, wasAuto ? null : anchor);   // đang auto thì khung mới cũng về mặc định; đã phóng to, kéo tay thì giữ đúng đoạn đang xem
  if (giu) {
    const i = nenNgay(moc);
    if (i < shown()) { toiNen(i, true); xetMoc(); } else applyAuto();
  }
  syncReplay(); syncPk();
}
// Đổi mã. Các mã độc lập: cất phần riêng của mã cũ (khung, kiểu, chỉ báo, thông số, thang log) cùng đoạn đang xem,
// rồi lấy phần riêng của mã mới ra dùng. Thoát phát lại, nạp hình vẽ của mã mới.
const VIEW = {};   // đoạn đang xem của từng mã trong lần mở trang này (không lưu qua lần tải lại); chưa có thì là khung mặc định
function snapView() {
  const r = chart && !timeAuto ? chart.timeScale().getVisibleLogicalRange() : null;
  return { defRange, zoomed, moc, lr: r ? { from: r.from, to: r.to } : null };
}
async function setSym(sym) {
  if (!V || !has(SYMS, sym)) return;
  if (sym === S.sym) { ready(sym); return; }   // bấm lại mã đang xem: thôi chờ mã vừa bấm lỡ
  stopPlay();
  if (await ready(sym) < 1 || S.an.includes(sym)) return;   // mã vừa bị tắt trong lúc chờ thì thôi
  flushParams();                 // số vừa gõ trong bảng Chỉ báo còn chờ áp dụng là của mã cũ
  VIEW[S.sym] = snapView();
  R.on = false; R.picking = false; pickX = null; pickDown = null; showRbar();
  draft = null; downAt = null; drag = null; sel = null; hist = []; VON.hoi = null; VON.mo = {};
  save();                        // cất phần của mã cũ; đồng thời nhận bản mới nhất của mã sắp mở nếu một cửa sổ khác vừa sửa
  S.sym = sym;
  for (const k of OWN) S[k] = PER[sym][k];
  drawings = loadDrawings();
  save();
  const v = VIEW[sym] || { defRange: null, lr: null };
  defRange = v.defRange; timeAuto = !v.lr; zoomed = !!v.zoomed; moc = v.moc ?? null;
  setTool('cursor');
  syncTop(); setUpd();
  if (!$('#pSet').hidden) fillParams();
  V = makeView();
  build(false, v.lr ? v : null);   // quay lại mã đã xem thì về đúng đoạn đang xem lúc rời đi; lần đầu thì khung mặc định
  syncPk();
  live();
}
// Mã giao dịch (từ 3.0): vừa tắt, bật một mã ở Cài đặt, ở máy kia, hay ở cửa sổ khác của app. Đang xem đúng mã vừa tắt thì qua mã đầu tiên còn hiện
const dsMa = () => Object.keys(SYMS).filter(k => !S.an.includes(k));
const tenGon = k => SYMS[k].name.replace(/^1000(.+)USDT\.P$/, '$1');   // 1000LUNCUSDT.P → LUNC, như trên nút lúc màn hẹp
function theoMa() {
  syncTop();
  if (!V) return;   // chưa mở xong: boot gọi lại
  if (S.an.includes(S.sym)) setSym(dsMa()[0]); else { napMa(); veVon(); }
}
function napMa() { for (const k of dsMa()) if (k !== S.sym) loadSym(k).then(() => { if (!OK_AT[k]) refresh(k); }).catch(() => {}); }   // mở sẵn các mã còn lại để đổi mã không phải chờ
function veLuoi() {   // đường lưới trên biểu đồ, cùng thanh kéo, hai nút và số ở Cài đặt
  if (chart) chart.applyOptions({ grid: luoi() });
  $('#cLuoi').value = S.luoi; $('#luoiSo').textContent = S.luoi + '%';
  $('#luoiTru').disabled = S.luoi <= 0; $('#luoiCong').disabled = S.luoi >= 100;
}
// bật, tắt một ô hay một lớp vẽ; màu Impulse nằm sẵn trong số liệu của nến nên phải tính lại phần hiển thị rồi mới dựng lại
function setShow(k, on) { S.show[k] = on; if (k === 'ml' && on) S.show.m = true; save(); syncTop(); if (!V) return; if (k === 'imp') V = makeView(); build(true); }
function rebuildView() { V = makeView(); build(true); syncReplay(); syncPk(); }

function syncTop() {
  $$('[data-tf]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tf === S.tf)));
  $$('[data-type]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.type === S.type)));
  $('#pSet [data-g="pk"]').hidden = !SY().luat;
  for (const k of CAN_KL) $(`#pSet [data-g="${k}"]`).hidden = !SY().unit;
  $$('#pSet [data-c]').forEach(c => { c.checked = !!S.show[c.dataset.c]; });
  $$('#pSet [data-o]').forEach(c => { c.checked = !!S.o[c.dataset.o]; });
  syncMuc();
  $('#bLog').setAttribute('aria-pressed', String(S.log));
  $$('[data-sym]').forEach(b => { const k = b.dataset.sym; b.hidden = S.an.includes(k) && k !== S.sym; b.setAttribute('aria-pressed', String(k === S.sym)); });
  $('.head').classList.toggle('bon', $$('.head [data-sym]').filter(b => !b.hidden).length > 3);   // đủ bốn mã: màn hẹp thì cất hình tròn ở đầu tên cho vừa một hàng (app.css)
  $$('[data-ma]').forEach(c => { c.checked = !S.an.includes(c.dataset.ma); c.disabled = c.checked && dsMa().length === 1; });   // mã cuối cùng thì không tắt được
  // các mã độc lập: bảng Chỉ báo ghi rõ đang là của mã nào
  const me = SY().name, khac = dsMa().filter(k => k !== S.sym).map(k => SYMS[k].name), other = khac.length > 2 ? 'các mã kia' : khac.join(', ');
  $('#setHd').textContent = 'Chỉ báo của ' + me;
  $('#setNote').textContent = khac.length > 2 ? 'mỗi mã một bộ riêng' : other && `${other} có bộ riêng`;
  $('#pReset').title = `Đưa chỉ báo và các số của ${me} về mặc định${other && `; ${other} giữ nguyên`}`;
  // Hướng dẫn: phương pháp chỉ có ở mã có luật (BTC, LUNC), xem vàng thì cất mục đó, cất luôn các câu nhắc tới nó (thầy dặn 30/12/2026). Tên mã trong mục đó theo mã đang xem
  $$('#pHelp .cbtc').forEach(e => { e.hidden = !SY().luat; if (e.hidden && e.open) e.open = false; });
  if (SY().luat) $$('#pHelp [data-ten]').forEach(e => { e.textContent = SY()[e.dataset.ten]; });
}
function syncRail() {
  $('.app').classList.toggle('cam', KINDS.includes(tool));   // đang cầm bút vẽ
  $$('[data-tool]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tool === tool)));
  $('#bMag').setAttribute('aria-pressed', String(S.magnet));
  $('#bUndo').disabled = !hist.length;
  $('#bClear').disabled = !drawings.length;
  const d = sel && byId(sel), mau = d ? d.color : chonGia ? S.o.mau : '';   // thanh màu: của hình đang chọn, hay của đường giá vừa bấm
  const bar = !!mau && !draft && !(drag && drag.moved);   // đang vẽ, đang kéo thì cất thanh màu cho khỏi che nến
  $('#selbar').hidden = !bar;
  $('#selbar').setAttribute('aria-label', d ? 'Hình đang chọn' : 'Màu đường giá');
  $('#bDel').hidden = $('#selbar .vsep').hidden = !d;
  $$('#selbar [data-color]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.color === mau)));
  $('#hint').classList.toggle('low', bar);
  // nhóm nút độ to nhỏ của nét ở cuối dãy công cụ vẽ: hiện khi đang cầm bút hoặc khi chọn một hình. Điện thoại đang cất hàng công cụ vẽ mà chạm vào
  // một hình thì nhóm này nằm trong thanh màu, để vẫn đổi được nét
  const nets = $('#nets'), sb = $('#selbar'), cho = DUNG.matches && !veMo ? sb : $('#ve');
  if (nets.parentNode !== cho) cho.insertBefore(nets, cho === sb ? sb.querySelector('.vsep') : null);
  nets.hidden = !d && !KINDS.includes(tool);
  $$('#nets [data-w]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.w) === (d ? d.w : but.w))));
  syncPaneBtns();   // chọn, bỏ chọn hình: nút » né đầu của hình đang chọn
}
let but = { ...BUT };
// điện thoại đứng: công cụ vẽ là một hàng ngay trên thanh dưới, bấm nút cây bút mới hiện; cất đi thì bỏ bút. Màn rộng thì công cụ vẽ luôn nằm sẵn ở thanh dưới
const DUNG = matchMedia('(max-width:640px)');
let veMo = false;
function moVe(on) {
  veMo = on;
  $('.app').classList.toggle('vb', on);
  $('#bVe').setAttribute('aria-expanded', String(on));
  if (!on && tool !== 'cursor') setTool('cursor'); else syncRail();
}
function setTool(t) {
  tool = t; daVe = false; xongVe = null;
  if (t !== 'cursor') { sel = null; chonDuong(false); but = { ...BUT }; if (R.picking) cancelPick(); }
  draft = null; downAt = null;
  lockChart(t !== 'cursor');
  syncRail(); hint(); redraw();
}
let flashT = 0, flashMsg = '';
function flash(msg, end, ms = 3200) {   // end: hiện ở cuối biểu đồ, cho khỏi che dòng giá ở đầu
  flashMsg = msg; clearTimeout(flashT); $('#hint').classList.toggle('end', !!end); hint();
  flashT = setTimeout(unflash, ms);
}
function unflash() { clearTimeout(flashT); flashMsg = ''; $('#hint').classList.remove('end'); hint(); }
function hint() {
  const el = $('#hint');
  let t = flashMsg;
  if (!t && draft && downAt) { el.hidden = true; return; }   // tay đang giữ trên biểu đồ: không che nến
  // đã đặt điểm đầu thì nhắc đặt điểm cuối; lời chỉ cách vẽ chỉ hiện tới khi vẽ xong hình đầu tiên, sau đó cất cho khỏi che nến
  if (!t && draft) t = { line: 'Bấm để đặt điểm cuối.', arrow: 'Bấm để đặt đầu mũi tên.', rect: 'Bấm để đặt góc đối diện.' }[tool] + ' Bấm lại nút vẽ để hủy.';
  if (!t && !daVe) t = {
    line: 'Đường thẳng: bấm điểm đầu rồi điểm cuối, hoặc kéo.', arrow: 'Mũi tên: bấm điểm đầu rồi điểm cuối, hoặc kéo. Nét to, nhỏ chọn ở thanh dưới.',
    hline: 'Đường ngang: bấm vào mức cần kẻ, trên giá hay ở các ô chỉ báo.', rect: 'Ô chữ nhật: bấm một góc rồi góc đối diện, hoặc kéo. Nét to, nhỏ chọn ở thanh dưới.'
  }[tool] || '';
  if (!t && R.picking) t = 'Bấm vào nến muốn bắt đầu phát lại.';
  el.textContent = t;
  el.hidden = !t;
}

/* ---------- bảng bật lên: chỉ báo, cài đặt, thùng rác, hướng dẫn ---------- */
let popA = null, popW = null;
function openPop(id, anchor, muc) {   // muc: bảng mở sẵn dòng này
  const pop = $('#' + id), again = !pop.hidden && popA === anchor;
  closePops();
  if (again) return;
  if (id === 'pSet') { fillParams(); xepMuc(muc); }
  if (id === 'pCai') { veLuoi(); $$('#pCai details').forEach(d => { d.open = d.dataset.g === muc; }); dbVe(true); }
  if (id === 'pXoa') { if (!drawings.length) return; veXoa(); }
  if (id === 'pNgay') { if (!chart || !V) return; moLich(); }
  pop.hidden = false;
  if (id === 'pHelp') syncPk();
  pop.style.maxHeight = '';
  pop.scrollTop = 0;
  const r = anchor.getBoundingClientRect();   // bảng nằm dưới nút; nút ở thanh dưới (lịch, thùng rác) thì bảng nằm trên nút
  let x = r.left, y = r.bottom + 6;
  // bảng dài hơn chỗ trống phía dưới: giữ bảng dưới thanh công cụ và cuộn bên trong, không che nút vừa bấm
  const room = innerHeight - 8 - y;
  if (pop.offsetHeight > room && room >= Math.min(420, innerHeight * 0.6)) pop.style.maxHeight = room + 'px';
  const pw = pop.offsetWidth, ph = pop.offsetHeight;
  if (y + ph > innerHeight - 7) y = r.top - ph - 6;   // chừa 1px: offsetHeight làm tròn, nút thì có khi nằm ở số lẻ (đang hiện dòng mời cài)
  y = clamp(y, 8, Math.max(8, innerHeight - ph - 8));
  pop.style.left = clamp(x, 8, Math.max(8, innerWidth - pw - 8)) + 'px';
  pop.style.top = y + 'px';
  pop.style.maxHeight = innerHeight - 8 - y + 'px';   // mở thêm mục thì bảng dài ra tới đáy màn hình rồi cuộn bên trong
  if (muc) pop.querySelector(`[data-g="${muc}"]`).scrollIntoView({ block: 'nearest' });
  popA = anchor;
  if (anchor.hasAttribute('aria-expanded')) anchor.setAttribute('aria-expanded', 'true');
  if (window.CloseWatcher) { popW = new CloseWatcher(); popW.onclose = () => { popW = null; closePops(); }; }   // nút Quay lại của Android đóng bảng thay vì thoát app
}
function closePops() {
  if (popW) { const w = popW; popW = null; w.onclose = null; w.destroy(); }
  $$('.pop').forEach(p => { p.hidden = true; });
  dbThoiQuet(); dbMan = ''; dbLoi = '';
  if (sapXoa.size) { sapXoa = new Set(); redraw(); }
  if (popA && popA.hasAttribute('aria-expanded')) popA.setAttribute('aria-expanded', 'false');
  popA = null;
}
/* Bảng Chỉ báo (tới bản 2.8 tên là Thông số, thầy đổi tên 30/12/2026; gộp luôn menu fx): mỗi chỉ báo một dòng. Bấm tên thì bật, tắt; dòng nào có số để chỉnh thì bấm
   phần còn lại của dòng để mở ra, lúc thu gọn dòng đó ghi các số đang đặt. Thứ đang tắt nằm chung một nhóm ở cuối, số của nó cất đi; vừa bật, tắt
   thì dòng vẫn đứng yên chỗ cũ, lần mở bảng sau mới xếp lại. Mở bảng ra thì mọi dòng đều thu gọn cho ngắn.
   Bảng Cài đặt (từ 2.9, thầy nhờ): những thứ chung cho cả app, không thuộc mã nào: mã giao dịch (từ 3.0), đường lưới, đồng bộ hai máy.
   Hướng dẫn: lúc đầu chỉ có các đề mục, bấm đề mục nào thì mở đề mục đó. */
const liet = (...a) => a.filter(Boolean).join(', ');
const DONG = [...$$('#mucBat > .psec')];   // các dòng chỉ báo, theo thứ tự gốc
const tenDong = e => e.querySelector('h4,.h4').textContent;
const batO = k => k === 'year' ? S.o.year : S.show[k];
// Kênh ATR đang ẩn mà bảng ATR đang bật thì số của kênh vẫn được dùng, nên vẫn mở ra chỉnh được
const canO = k => k === 'db' || k === 'ma' || k === 'tat' || batO(k) || (S.show.tp && k === 'atr');
const GHI = {   // dòng tóm tắt khi thu gọn
  m: () => liet(S.p.m.join(' '), S.show.ml && 'có đường MACD'),
  fi: () => `EMA ${S.p.fi}`,
  rsi: () => `${S.p.rsi}, ngưỡng ${S.p.ob} và ${S.p.os}`,
  atr: () => `EMA ${S.p.atr[0]}, ATR ${S.p.atr[1]}`,
  dots: () => `${fmtK(S.p.sl[0])} ATR ${S.p.sl[1]}, ${{ short: 'lệnh bán', long: 'lệnh mua', both: 'cả hai' }[S.o.side]}`,
  imp: () => S.o.nen ? 'tô màu nến' : 'dải ở đáy ô giá',
  tat: () => DONG.filter(e => !e.hidden && !batO(e.dataset.g)).map(tenDong).join(', '),
  ma: () => S.an.length ? dsMa().map(tenGon).join(', ') : 'cả bốn mã',
  db: () => dbGhi()
};
const mucs = () => $$('#pSet details[data-g],#pCai details[data-g]');
function xepDong() {   // dòng đang bật lên trên, dòng đang tắt xuống nhóm Đang tắt
  for (const e of DONG) $(batO(e.dataset.g) ? '#mucBat' : '#mucTat').append(e);
  $('#pSet [data-g="tat"]').hidden = ![...$('#mucTat').children].some(e => !e.hidden);
  syncMuc();
}
function xepMuc(muc) {
  const tat = DONG.some(e => e.dataset.g === muc && !batO(muc));   // mục cần mở đang nằm trong nhóm Đang tắt
  for (const d of $$('#pSet details[data-g]')) d.open = d.dataset.g === muc || (tat && d.dataset.g === 'tat');
  xepDong();
}
function syncMuc() {
  for (const d of mucs()) {
    const k = d.dataset.g, co = canO(k);
    if (!co) d.open = false;
    d.classList.toggle('khoa', !co);
    d.querySelector('.gs').textContent = d.open || !co ? '' : GHI[k]();
  }
  for (const id of ['pSet', 'pHelp']) $(`#${id} .gaph`).textContent = $(`#${id} details[open]`) ? 'Thu gọn hết' : 'Mở hết';
}
// bấm vào dòng đầu của một mục. Trên tên của một chỉ báo, hay bất kỳ đâu trên dòng của chỉ báo đang tắt: bật, tắt. Chỗ khác: mở ra, thu gọn
function bamMuc(e, t) {
  const d = t.parentNode, o = t.querySelector('.bat');
  if (o && e.target === o) return;   // bấm trúng ô tích: trình duyệt tự đổi ô tích, không mở mục
  if (o && (e.target.closest('label') || !canO(d.dataset.g))) { e.preventDefault(); o.click(); return; }
  if (d.open) { if (d.dataset.g) xepSo(); return; }   // details đổi trạng thái ngay sau cú bấm này
  setTimeout(() => {   // mở mục ở gần đáy bảng: cuộn lên cho thấy phần vừa mở, dòng đầu của mục vẫn trong tầm mắt
    const box = d.closest('.pop'), q = box.getBoundingClientRect(), r = d.getBoundingClientRect(), hd = box.querySelector('.hhead');
    const len = Math.min(r.bottom - q.bottom + 10, r.top - q.top - (hd ? hd.offsetHeight : 4));
    if (len > 0) box.scrollBy({ top: len, behavior: 'smooth' });
  }, 30);
}
function gonHet(pop) {
  const mo = !pop.querySelector('details[open]');
  for (const d of pop.querySelectorAll('details')) d.open = mo && !d.hidden && (!d.dataset.g || canO(d.dataset.g));
  if (!mo && pop.id === 'pSet') xepSo();
  pop.scrollTop = 0;
  syncMuc();
}
// cất các ô số đi thì áp dụng ngay số vừa gõ; số gõ sai thì trả lại số đang dùng, kẻo dòng báo lỗi nói tới một ô không thấy
function xepSo() { flushParams(); if ($('#pErr').textContent) fillParams(); }

const PIN = ['p_m0', 'p_m1', 'p_m2'];
function fillParams() {
  PIN.forEach((id, i) => { $('#' + id).value = S.p.m[i]; });
  $('#p_f0').value = S.p.fi;
  $('#p_r0').value = S.p.rsi; $('#p_r1').value = S.p.ob; $('#p_r2').value = S.p.os;
  $('#p_c0').value = S.p.atr[0]; $('#p_c1').value = S.p.atr[1]; $('#p_d0').value = S.p.sl[0]; $('#p_d1').value = S.p.sl[1];
  $('#p_side').value = S.o.side;
  $('#p_ma').value = S.o.ma; $('#p_maLen').value = S.o.maLen; $('#p_w').value = String(S.o.w);
  $('#p_maLen').disabled = S.o.ma === 'none';
  syncTop();
  $('#pErr').textContent = '';
}
function readOpts() {
  const o = { ...S.o, ma: $('#p_ma').value, maLen: Number($('#p_maLen').value), w: Number($('#p_w').value), side: $('#p_side').value };
  if (!SIDES.includes(o.side)) o.side = 'short';
  $$('#pSet [data-o]').forEach(c => { o[c.dataset.o] = c.checked; });
  if (!['none', 'sma', 'ema'].includes(o.ma)) o.ma = 'none';
  if (![1, 2, 3].includes(o.w)) o.w = 1;
  if (!isInt(o.maLen, 2, 200)) { if (o.ma !== 'none') return [null, 'Đường trung bình của RSI: độ dài từ 2 đến 200.']; o.maLen = S.o.maLen; }
  return [o, ''];
}
function readParams() {
  const n = id => Number($('#' + id).value);
  const p = { m: PIN.map(n), fi: n('p_f0'), rsi: n('p_r0'), ob: n('p_r1'), os: n('p_r2'), atr: [n('p_c0'), n('p_c1')], sl: [n('p_d0'), n('p_d1')] };
  if (!validMacd(p.m)) return [null, 'MACD: cần số nguyên dương, số đầu nhỏ hơn số thứ hai.'];
  if (!isInt(p.fi, 1, 200)) return [null, 'Force Index: độ dài từ 1 đến 200.'];
  if (!isInt(p.rsi, 2, 200)) return [null, 'RSI: độ dài từ 2 đến 200.'];
  if (!isInt(p.ob, 51, 99) || !isInt(p.os, 1, 49)) return [null, 'RSI: ngưỡng quá mua 51–99, quá bán 1–49.'];
  if (!validAtr(p.atr)) return [null, 'Kênh ATR: EMA từ 2 đến 400, ATR từ 1 đến 400 (số nguyên).'];
  if (!validSl(p.sl)) return [null, 'Chấm SL: hệ số từ 0,1 đến 10, ATR từ 1 đến 400.'];
  return [p, ''];
}
let paramT = 0;
function onParam(e) {
  const el = e.target;
  if (el.dataset.c) {   // hiện/ẩn một ô hay một đường: áp dụng ngay
    if (!el.checked) xepSo();
    setShow(el.dataset.c, el.checked);
    return;
  }
  if (el.id === 'p_ma') $('#p_maLen').disabled = el.value === 'none';
  clearTimeout(paramT);
  paramT = setTimeout(applyParams, el.type === 'number' ? 350 : 0);
}
function applyParams() {
  paramT = 0;
  const [p, e1] = readParams(), [o, e2] = readOpts();
  $('#pErr').textContent = e1 || e2;
  let ch = false;
  if (p && JSON.stringify(p) !== JSON.stringify(S.p)) { S.p = p; ch = true; }
  if (o && JSON.stringify(o) !== JSON.stringify(S.o)) { S.o = o; ch = true; }
  if (!ch) return;
  save(); syncTop(); if (V) rebuildView();
}
// số vừa gõ còn chờ áp dụng (chờ 350 ms cho gõ xong) thì áp dụng ngay cho mã đang xem, trước khi đổi sang mã kia
function flushParams() { if (paramT) { clearTimeout(paramT); applyParams(); } }

/* ---------- ẩn toàn bộ ---------- */
// AN: đang cất hết các thanh, chỉ còn biểu đồ. Điện thoại thì vào luôn toàn màn hình của máy, thoát toàn màn hình (nút Quay lại) là hiện lại
// các thanh. Máy tính chỉ cất các thanh, cửa sổ giữ nguyên.
let AN = false;
function datAn(on) {
  if (AN === on) return;
  AN = on;
  unflash();
  if (on) {   // cất cả bảng đang mở, bút đang cầm, hình đang chọn
    closePops();
    if (R.picking) cancelPick();
    sel = null; chonDuong(false); setTool('cursor'); boDau();
    const k = 'trading-app:nhac-an', n = Number(fetchStore(k)) || 0;   // hai lần đầu nhắc chỗ bấm để hiện lại
    if (n < 2) { store(k, n + 1); flash('Bấm nút mờ ở góc dưới bên phải để hiện lại.', true); }
  }
  $('.app').classList.toggle('an', on);
  const b = $('#bAn'), t = on ? 'Hiện lại các nút' : 'Ẩn toàn bộ, chỉ còn biểu đồ';
  b.setAttribute('aria-pressed', String(on)); b.title = t; b.setAttribute('aria-label', t);
  if (CHAM) toanMan(on);
}
async function toanMan(on) {   // máy không cho vào toàn màn hình thì thôi, các thanh vẫn cất
  try {
    if (on) await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    else if (document.fullscreenElement) await document.exitFullscreen();
  } catch (e) {}
}
function onToanMan() {   // vừa vào hay vừa thoát toàn màn hình
  if (!CHAM) return;
  if (!document.fullscreenElement) datAn(false);
  else if (!AN) toanMan(false);   // bấm ẩn rồi hiện lại nhanh hơn lúc máy kịp vào toàn màn hình
}

/* ---------- con trỏ, chuột và cảm ứng ---------- */
// kéo tới nến nào thì chú thích các ô ghi số của nến đó; nhấc tay (t = null) thì về nến cuối
function legendAt(t) {
  const i = t == null ? null : Math.round(tToL(t));
  if (i !== crossI) { crossI = i; updLegends(i); }
}
// bắt đầu vẽ, kéo thì cất dấu thập (đang theo chuột, hoặc còn lại từ lần giữ tay trước), chỉ để đường dóng. Với cảm ứng phải báo là
// con trỏ đã rời ô thì thư viện mới thôi dò nến, kẻo lần vuốt sau nó dời dấu thập thay vì kéo biểu đồ
function dropCross(e) { if (e.pointerType !== 'mouse') boDau(); else chart.clearCrosshairPosition(); }
function boDau() { if (!chart) return; $$('#chart canvas').forEach(c => c.dispatchEvent(new MouseEvent('mouseleave'))); chart.clearCrosshairPosition(); }
// ngón tay khác chạm vào lúc đang vẽ, đang kéo thì bỏ qua, để mũi tên không nhảy
const otherPtr = e => { const q = draft ? downAt : drag; return !!q && e.pointerId !== q.ptr; };
function onDown(e) {
  if (!chart || !V || $('#load').hidden === false || otherPtr(e)) return;
  if (e.target.closest && e.target.closest('.selbar, .lg button, .lg label, .rst')) return;
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  if (AN) return;   // đang ẩn toàn bộ: chỉ để nhìn, chạm vào hình vẽ không chọn, không kéo
  chonDuong(false);
  if (R.picking) { if (inPlot(e)) pickDown = { x: e.clientX, y: e.clientY }; return; }
  if (tool !== 'cursor') {
    // điểm đầu đặt ở ô nào thì cả hình nằm ở ô đó (giá, MACD hoặc RSI); điểm cuối bị giữ trong ô ấy
    const L = draft ? paneLocal(e, draft.pane) : paneAt(e);
    if (!L) return;
    const pt = toPoint(L.key, clamp(L.x, 0, L.w), clamp(L.y, 0, L.h));
    if (!pt) return;
    e.preventDefault();
    if (!draft) {
      if (xongVe && performance.now() - xongVe.t < 350 && Math.hypot(e.clientX - xongVe.x, e.clientY - xongVe.y) < 8) return;   // bấm đúp lúc vẽ xong: cú thứ hai không mở thêm hình mới
      boMoc();
      draft = { id: uid(), type: tool, pane: L.key, a: pt, b: { t: pt.t, p: pt.p }, ...but };
      if (tool === 'hline') { xong(e); return; }
      sel = null; syncRail();   // hình vẽ lúc nãy thôi được chọn, thanh màu cất đi cho khỏi che nến
      downAt = { x: e.clientX, y: e.clientY, ptr: e.pointerId };
    } else { draft.b = pt; downAt = { ptr: e.pointerId, end: true }; }   // bấm điểm cuối: còn giữ tay thì còn xê được theo đường dóng, nhấc tay mới chốt
    dropCross(e); legendAt(pt.t); hint(); redraw();
    return;
  }
  const L = paneAt(e);
  if (!L) return;
  const h = hitTest(L.key, L.x, L.y);
  if (h && e.pointerType === 'touch' && h.id !== sel) { tapSel = { id: h.id, x: e.clientX, y: e.clientY }; return; }
  if (h) {
    e.preventDefault();
    sel = h.id;
    const d = byId(h.id);
    drag = { id: h.id, key: L.key, part: h.part, x0: L.x, y0: L.y, orig: clone(d), moved: false, snap: JSON.stringify(drawings), ptr: e.pointerId, touch: e.pointerType === 'touch' };
    dropCross(e);
    if (h.part !== 'body') legendAt(d[GOC[h.part].t].t);
    lockChart(true); syncRail(); redraw();
  } else if (sel) { sel = null; syncRail(); redraw(); }
}
function onMove(e) {
  if (!chart || !V || otherPtr(e)) return;
  if (R.picking) {
    const L = paneLocal(e, 'price'), nx = L && inPlot(e) ? L.x : null;
    if (nx !== pickX) { pickX = nx; redraw(); }
    return;
  }
  if (draft) {
    const L = paneLocal(e, draft.pane);
    if (!L) return;
    const pt = toPoint(L.key, clamp(L.x, 0, L.w), clamp(L.y, 0, L.h));
    if (pt) { draft.b = pt; legendAt(pt.t); redraw(); }
    return;
  }
  if (drag) {
    const L = paneLocal(e, drag.key), d = byId(drag.id), P = paneBy(drag.key);
    if (!L || !d || !P) return;
    const dx = L.x - drag.x0, dy = L.y - drag.y0;
    if (!drag.moved && Math.hypot(dx, dy) < 3) return;
    if (!drag.moved) { drag.moved = true; syncRail(); }
    if (drag.part !== 'body') {   // kéo một đầu, hay một góc của ô chữ nhật: ngày theo điểm này, giá theo điểm kia
      const pt = toPoint(L.key, clamp(L.x, 0, L.w), clamp(L.y, 0, L.h)), g = GOC[drag.part];
      if (pt) { d[g.t] = { ...d[g.t], t: pt.t }; d[g.p] = { ...d[g.p], p: pt.p }; legendAt(pt.t); }
    }
    else {
      const l0 = lOfX(drag.x0), l1 = lOfX(L.x), dl = l0 == null || l1 == null ? 0 : Math.round(l1 - l0);
      for (const k of ['a', 'b']) {
        const o = drag.orig[k], y0 = P.s.priceToCoordinate(o.p), np = y0 == null ? null : P.s.coordinateToPrice(y0 + dy);
        d[k] = { t: d.type === 'hline' ? o.t : lToT(tToL(o.t) + dl), p: np == null ? o.p : +np };
      }
    }
    redraw();
  }
}
function xong(e) { commit(); xongVe = { t: performance.now(), x: e.clientX, y: e.clientY }; }
let tapSel = null;   // cảm ứng: chạm lần đầu chỉ chọn hình; hình đã chọn mới kéo được, để kéo biểu đồ không làm xê hình vẽ
function endDrag() {
  if (drag.moved) { pushHist(drag.snap); saveDrawings(); }
  drag = null;
  legendAt(null); lockChart(tool !== 'cursor'); syncRail(); redraw();
}
function onCancel(e) {   // hệ thống cắt ngang (vuốt mép màn hình, kéo thanh thông báo): giữ hình ở chỗ đang thấy
  if (otherPtr(e)) return;
  tapSel = null; pickDown = null;
  if (draft && downAt) { downAt = null; legendAt(null); hint(); }
  else if (drag) endDrag();
}
function onUp(e) {
  if (otherPtr(e)) return;
  if (tapSel) {
    const T = tapSel; tapSel = null;
    if (Math.hypot(e.clientX - T.x, e.clientY - T.y) < 8 && byId(T.id)) { sel = T.id; syncRail(); redraw(); }
  }
  if (R.picking && pickDown) {
    const moved = Math.hypot(e.clientX - pickDown.x, e.clientY - pickDown.y);
    pickDown = null;
    if (moved < 6) { const L = paneLocal(e, 'price'), l = L ? lOfX(L.x) : null; if (l != null) startReplay(clamp(Math.round(l), 0, V.n - 1) + 1); }
    return;
  }
  if (draft && downAt) {
    const done = downAt.end || Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 6;
    downAt = null; legendAt(null);
    if (done) xong(e); else hint();
    return;
  }
  if (drag) endDrag();
  requestAnimationFrame(placeLegends);
}
function onKey(e) {
  const tag = e.target && e.target.tagName;
  if (e.key === 'Escape' && popA) { closePops(); return; }
  if (e.key === 'Escape' && AN) { datAn(false); return; }
  if (e.key === 'Escape' && VON.hoi) { VIEC.thoi(); return; }
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
  if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyR') { e.preventDefault(); applyAuto(); return; }
  if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyG') { e.preventDefault(); if (!AN) openPop('pNgay', $('#bNgay')); return; }
  if (R.on && !R.picking) {
    if (e.key === ' ' && tag !== 'BUTTON') { e.preventDefault(); R.playing ? stopPlay() : play(); return; }
    if (e.key === 'ArrowRight') { e.preventDefault(); stopPlay(); stepF(); return; }
    if (e.key === 'ArrowLeft') { e.preventDefault(); stopPlay(); stepB(); return; }
  }
  if (e.key === 'Escape') {
    if (draft) { draft = null; downAt = null; hint(); redraw(); }
    else if (R.picking) cancelPick();
    else if (tool !== 'cursor') setTool('cursor');
    else if (sel) { sel = null; syncRail(); redraw(); }
    else if (chonGia) chonDuong(false);
    else boMoc();
    return;
  }
  if ((e.key === 'Delete' || e.key === 'Backspace') && sel) { e.preventDefault(); delSel(); return; }
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); }
}

/* ---------- gắn nút bấm ---------- */
function bind() {
  $$('[data-tf]').forEach(b => b.addEventListener('click', () => setTF(b.dataset.tf)));
  $$('[data-sym]').forEach(b => b.addEventListener('click', () => setSym(b.dataset.sym)));
  $$('[data-type]').forEach(b => b.addEventListener('click', () => { if (S.type === b.dataset.type) return; S.type = b.dataset.type; save(); syncTop(); if (V) { build(true); syncReplay(); } }));
  $$('[data-range]').forEach(b => b.addEventListener('click', () => setRange(b.dataset.range)));
  $('#bLog').addEventListener('click', () => { S.log = !S.log; save(); syncTop(); if (cs) cs.priceScale().applyOptions({ mode: S.log ? LWC.PriceScaleMode.Logarithmic : LWC.PriceScaleMode.Normal }); });
  $('#bAuto').addEventListener('click', applyAuto);
  $('#bNgay').addEventListener('click', e => openPop('pNgay', e.currentTarget));
  $('#nTruoc').addEventListener('click', () => veLich(thang - DAY));
  $('#nSau').addEventListener('click', () => veLich(thang + 31 * DAY));   // ngày 1 cộng 31 ngày luôn rơi vào tháng sau
  for (const id of ['#nThang', '#nNam']) $(id).addEventListener('change', () => veLich(Date.UTC($('#nNam').value, $('#nThang').value - 1, 1) / 1000));
  $('#nO').addEventListener('click', e => { const b = e.target.closest('button'); if (b) toiNgay(Number(b.dataset.d)); });
  $('#nNay').addEventListener('click', () => toiNgay(homNay()));
  $('#bAn').addEventListener('click', () => datAn(!AN));
  document.addEventListener('fullscreenchange', onToanMan);
  $('#upd').addEventListener('click', () => live(true));
  document.addEventListener('visibilitychange', () => { live(); if (document.hidden) { Nen.keep(); luuVon(); } });   // app bị che: vòng lấy giá dừng, giữ số mới nhất vào máy
  window.addEventListener('online', () => live());
  const chEl = $('#chart');
  chEl.addEventListener('pointerdown', () => { ptrDown = true; userAt = performance.now(); }, true);
  chEl.addEventListener('wheel', () => { userAt = performance.now(); }, { capture: true, passive: true });
  const ptrUp = () => { if (!ptrDown) return; ptrDown = false; userAt = performance.now(); requestAnimationFrame(syncAuto); };   // kéo trục giá xong thì trục đó thôi tự co giãn
  window.addEventListener('pointerup', ptrUp, true);
  window.addEventListener('pointercancel', ptrUp, true);
  chEl.addEventListener('dblclick', e => {
    if (!chart || !V) return;
    const rc = chEl.getBoundingClientRect(), ts = chart.timeScale();
    const onTime = e.clientY >= rc.bottom - ts.height() - 1 && e.clientX - rc.left <= ts.width();
    if (onTime) { boMoc(); goDefault(); timeAuto = true; }   // bấm đúp trục thời gian
    requestAnimationFrame(syncAuto);
    remeasureAxes(onTime);   // bấm đúp trục giá: thư viện tự đưa trục về tự co giãn, đo lại bề rộng trục
  });
  $('#bSet').addEventListener('click', e => openPop('pSet', e.currentTarget));
  $('#bCai').addEventListener('click', e => openPop('pCai', e.currentTarget));
  $('#bHelp').addEventListener('click', e => openPop('pHelp', e.currentTarget));
  for (const id of ['pSet', 'pCai', 'pHelp']) {
    const pop = $('#' + id), gap = pop.querySelector('.gaph');
    pop.addEventListener('click', e => { const t = e.target.closest('summary'); if (t) bamMuc(e, t); });
    pop.addEventListener('toggle', syncMuc, true);
    if (gap) gap.addEventListener('click', () => gonHet(pop));
  }
  for (const id of ['#pClose', '#cClose', '#hClose']) $(id).addEventListener('click', closePops);
  $('#cLuoi').addEventListener('input', e => { S.luoi = clamp(Math.round(e.target.value), 0, 100); veLuoi(); });   // kéo tới đâu lưới đổi tới đó, buông tay mới lưu
  $('#cLuoi').addEventListener('change', save);
  for (const [id, d] of [['#luoiTru', -5], ['#luoiCong', 5]]) $(id).addEventListener('click', () => { S.luoi = clamp(S.luoi + d, 0, 100); veLuoi(); save(); });
  $$('[data-ma]').forEach(c => c.addEventListener('change', () => { S.an = docAn([...S.an.filter(k => k !== c.dataset.ma), ...c.checked ? [] : [c.dataset.ma]]); save(); theoMa(); }));
  // ô vốn, ô số tiền nạp: gõ tới đâu tính tới đó, ngừng tay hơn nửa giây hay gõ xong thì lưu; Enter là xong, Esc là trả lại số cũ
  for (const [k, o] of [['von', VON.o], ['nap', VON.n]]) {
    let cu = 0;
    o.addEventListener('focus', () => { cu = S[k]; vonO(); });
    o.addEventListener('input', () => { S[k] = docVon(o.value); veVon(); clearTimeout(VON.hen); VON.hen = setTimeout(luuVon, 600); });
    o.addEventListener('blur', () => { luuVon(); vonO(); });
    o.addEventListener('keydown', e => { if (e.key === 'Escape' && S[k] !== cu) { S[k] = cu; veVon(); clearTimeout(VON.hen); VON.hen = setTimeout(luuVon); } });
  }
  for (const o of [VON.o, VON.n, VON.g, VON.k]) {
    let vua = false;   // vừa chạm vào ô, chưa gõ gì: bôi hết số cũ để gõ là thay luôn (trình duyệt đặt con trỏ sau lúc chạm nên phải bôi lại ở click)
    o.addEventListener('focus', () => { vua = true; o.select(); });
    o.addEventListener('click', () => { if (vua) o.select(); vua = false; });
    o.addEventListener('input', () => { vua = false; });
    o.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === 'Escape') { e.stopPropagation(); o.blur(); }
      if (e.key === 'Escape' && (o === VON.g || o === VON.k)) VIEC.thoi();
    });
  }
  // bấm đúp thì chỉ tính một lần: nút vừa bấm đã đổi thành nút khác, cú thứ hai không được trúng nút mới
  VON.el.addEventListener('click', e => { const b = e.target.closest('button[data-v]'), t = performance.now(); if (!b || t - VON.luc < 500) return; VON.luc = t; VIEC[b.dataset.v](b.dataset.ma, b); });
  vonO();
  HEP.addEventListener('change', veVon);
  // cửa sổ khác của app trên máy này vừa đổi phần dùng chung: theo luôn, kẻo lần lưu sau ở đây ghi đè lại số cũ
  window.addEventListener('storage', e => { const o = e.key === KEY2 && fetchStore(KEY2); if (isObj(o)) { Object.assign(S, chungCua(o), has(o, 'von') && !VON.hen ? null : { von: S.von }, has(o, 'nap') && !VON.hen ? null : { nap: S.nap }); veLuoi(); syncRail(); vonO(); theoMa(); } });
  window.addEventListener('storage', e => { if (e.key === KLENH) { LENH = docLenh(); veVon(); } });   // cửa sổ kia vừa mở, vừa đóng một lệnh
  $('#pReset').addEventListener('click', () => { S.p = clone(DEF.p); S.o = clone(DEF.o); S.show = hienSan(S.sym); save(); fillParams(); syncTop(); if (V) rebuildView(); });
  $$('#pSet input, #pSet select').forEach(i => i.addEventListener(i.type === 'number' ? 'input' : 'change', onParam));
  document.addEventListener('pointerdown', e => {
    const a = document.activeElement; if (a && a.tagName === 'INPUT' && VON.el.contains(a) && !VON.el.contains(e.target)) a.blur();   // gõ xong chạm vào biểu đồ là xong, bàn phím cụp xuống
    const open = $$('.pop').find(p => !p.hidden);
    if (open && !open.contains(e.target) && !(popA && popA.contains(e.target))) closePops();
  });
  $('#bReplay').addEventListener('click', () => { if (!V) return; if (R.on) exitReplay(); else if (R.picking) cancelPick(); else startPick(); });
  $('#rCancel').addEventListener('click', () => { cancelPick(); if (R.on) showRbar(); });
  $('#rGo').addEventListener('click', () => {
    const v = $('#rDate').value;
    if (!v) return;
    const [y, m, d] = v.split('-').map(Number), t0 = Date.UTC(y, m - 1, d) / 1000;
    let n = 0;
    while (n < V.n && V.times[n] <= t0) n++;
    startReplay(Math.max(1, n));
  });
  $('#rPlay').addEventListener('click', () => { R.playing ? stopPlay() : play(); });
  $('#rFwd').addEventListener('click', () => { stopPlay(); stepF(); });
  $('#rBack').addEventListener('click', () => { stopPlay(); stepB(); });
  $('#rSpeed').addEventListener('change', e => { R.speed = Number(e.target.value) || 2; if (R.playing) play(); });
  $('#rPos').addEventListener('input', e => jumpTo(Number(e.target.value)));
  $('#rRepick').addEventListener('click', startPick);
  $('#rExit').addEventListener('click', exitReplay);
  $$('[data-tool]').forEach(b => b.addEventListener('click', () => setTool(b.dataset.tool === tool && tool !== 'cursor' ? 'cursor' : b.dataset.tool)));
  // đổi màu (color) hay nét (w) của hình đang chọn; vừa bấm vào đường giá thì là màu của đường giá; chưa chọn gì thì đổi bút đang cầm, chỉ cho hình sắp vẽ
  const style = (k, v) => {
    const d = sel && byId(sel);
    if (d) { if (d[k] !== v) { pushHist(); d[k] = v; saveDrawings(); redraw(); } }
    else if (chonGia && k === 'color') { if (S.o.mau !== v) { S.o.mau = v; save(); cs.applyOptions({ color: C.dw[v] }); } }
    else but[k] = v;
    syncRail();
  };
  $$('#selbar [data-color]').forEach(b => b.addEventListener('click', () => style('color', b.dataset.color)));
  $$('#nets [data-w]').forEach(b => b.addEventListener('click', () => style('w', Number(b.dataset.w))));
  $('#bVe').addEventListener('click', () => moVe(!veMo));
  DUNG.addEventListener('change', syncRail);   // xoay máy: nhóm nút nét vẽ về đúng chỗ của màn đứng, màn ngang
  $('#bDel').addEventListener('click', delSel);
  $('#bMag').addEventListener('click', () => { S.magnet = !S.magnet; save(); syncRail(); });
  $('#bUndo').addEventListener('click', undo);
  $('#bClear').addEventListener('click', e => openPop('pXoa', e.currentTarget));
  const wrap = $('#wrap');
  wrap.addEventListener('pointerdown', onDown, true);
  window.addEventListener('pointermove', onMove, true);
  window.addEventListener('pointerup', onUp, true);
  window.addEventListener('pointercancel', onCancel, true);
  // đang vẽ, đang kéo thì thư viện biểu đồ không nhận cú chạm này, kẻo giữ tay lâu nó hiện thêm dấu thập và để lại sau khi nhấc tay
  wrap.addEventListener('touchstart', e => { if (draft || drag) e.stopPropagation(); }, { capture: true, passive: true });
  document.addEventListener('keydown', onKey);
  // biểu đồ rộng ra, hẹp lại (xoay màn hình, ẩn các thanh, đổi cỡ cửa sổ): đang ở dạng mặc định thì xếp lại cho vừa bề rộng mới; đang thấy
  // vạch của ngày đã chọn mà nến đó bị đẩy ra ngoài màn hình thì đưa lại vào giữa
  let rong = 0;
  new ResizeObserver(() => {
    const thay = mocI >= 0;
    requestAnimationFrame(() => {
      const w = wrap.clientWidth;
      if (rong && w !== rong && chart && V) {
        if (timeAuto && !R.on) { goDefault(); remeasureAxes(true); }
        else if (thay) afterFrames(3, () => { if (chart && V && moc != null && mocI < 0) toiNen(nenNgay(moc)); });
      }
      rong = w;
      placeLegends();
    });
  }).observe(wrap);
  window.addEventListener('resize', () => { if (popA) closePops(); });
  const reTheme = () => { const before = C.bg + C.ink; readColors(); if (V && C.bg + C.ink !== before) { V = makeView(); build(true); syncReplay(); } };
  const mq = matchMedia('(prefers-color-scheme: dark)');
  if (mq.addEventListener) mq.addEventListener('change', reTheme);
  new MutationObserver(reTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class', 'style'] });
}

/* ---------- đồng bộ điện thoại, laptop (đường truyền ở dong-bo.js) ---------- */
// Đồng bộ: hình vẽ, bật tắt chỉ báo, thông số, nến hay đường, màu đường giá, thang log, nam châm, đường lưới, vốn, số tiền nạp, mã nào đang tắt, các lệnh đã mở. Mỗi máy một kiểu: mã và khung đang xem, mức phóng to, chú thích thu gọn, ẩn toàn bộ.
const hinhGon = d => ({ type: d.type, pane: d.pane, a: { t: d.a.t, p: d.a.p }, b: { t: d.b.t, p: d.b.p }, color: d.color, w: d.w });
function dbLay() {   // trạng thái app thành các khóa: mag, luoi, von, nap, btc.hien, btc.type, btc.show.rsi, btc.p.atr, btc.o.side, btc.d.<tên hình>, btc.l.<tên lệnh>, xau.…
  const o = { mag: S.magnet, luoi: S.luoi, von: S.von, nap: S.nap };
  for (const s in SYMS) {
    const q = s === S.sym ? S : PER[s];
    o[s + '.hien'] = !S.an.includes(s); o[s + '.type'] = q.type; o[s + '.log'] = q.log;
    for (const n of ['show', 'p', 'o']) for (const k in DEF[n]) if (k !== 'lg') o[`${s}.${n}.${k}`] = q[n][k];
    for (const d of s === hinhCua ? drawings : docHinh(s).ds) o[`${s}.d.${d.id}`] = hinhGon(d);
  }
  for (const k in LENH) o[k.replace('.', '.l.')] = LENH[k];
  return o;
}
const dbCho = new Set();   // các khóa máy kia vừa đổi, chờ đưa vào app
let dbHen = 0;
function dbNhan(ks) { for (const k of ks) dbCho.add(k); dbAp(); }
function dbAp() {
  clearTimeout(dbHen);
  if (!dbCho.size) return;
  if (draft || drag || ptrDown || paramT || VON.hen) { dbHen = setTimeout(dbAp, 300); return; }   // tay đang vẽ, đang kéo, đang gõ số: xong đã
  const truoc = JSON.stringify(OWN.map(k => S[k])), per = {}, hinh = {}, hien = {}, lenh = {};
  for (const k of dbCho) {
    const v = DongBo.lay(k), [s, n, ...c] = k.split('.'), t = c.join('.');
    if (v === undefined) continue;
    if (k === 'mag') { if (typeof v === 'boolean') S.magnet = v; continue; }
    if (k === 'luoi') { if (isInt(v, 0, 100)) { S.luoi = v; veLuoi(); } continue; }
    if (k === 'von' || k === 'nap') { if (laVon(v)) { S[k] = v; vonO(); veVon(); } continue; }
    if (n === 'hien') { if (typeof v === 'boolean') hien[s] = v; continue; }
    if (n === 'd') { (hinh[s] ||= {})[t] = v; continue; }
    if (n === 'l') { lenh[`${s}.${t}`] = v; continue; }
    if (!per[s]) { per[s] = {}; for (const x of OWN) per[s][x] = clone((s === S.sym ? S : PER[s])[x]); }
    if (n === 'type' || n === 'log') per[s][n] = v; else if (has(DEF[n], t) && t !== 'lg') per[s][n][t] = v;
  }
  dbCho.clear();
  S.an = Object.keys(SYMS).filter(s => has(hien, s) ? !hien[s] : S.an.includes(s));
  for (const s in per) { PER[s] = ownOf(per[s], s); if (s === S.sym) for (const k of OWN) S[k] = PER[s][k]; }
  ghiS();
  for (const s in hinh) {
    const m = hinh[s], g = s === hinhCua ? { ds: drawings, cat } : docHinh(s);
    const vao = ds => {   // hình máy kia sửa thì thay, xóa thì bỏ, thêm thì thêm vào cuối
      const co = new Set(ds.map(d => d.id));
      return ds.map(d => !has(m, d.id) ? d : m[d.id] === null ? null : docMotHinh(d.id, m[d.id]) || d).concat(Object.keys(m).filter(id => !co.has(id)).map(id => docMotHinh(id, m[id]))).filter(Boolean);
    };
    const ds = vao(g.ds);
    ghiHinh(s, ds, g.cat);
    if (s !== hinhCua) continue;
    drawings = ds;
    hist = hist.map(h => JSON.stringify(vao(JSON.parse(h))));   // Hoàn tác chỉ lùi việc làm ở máy này, không đụng hình máy kia vừa vẽ
    if (sel && !byId(sel)) sel = null;
  }
  if (Object.keys(lenh).length) {   // lệnh máy kia vừa mở, vừa đóng, vừa bỏ
    LENH = docLenh();
    for (const k in lenh) { const r = lenh[k] && docMotLenh(k, lenh[k]); if (r) LENH[k] = r; else if (lenh[k] === null) delete LENH[k]; }
    store(KLENH, LENH); veVon();
  }
  DongBo.soatApp(dbLay());
  if (docAn(S.an).length < S.an.length) { S.an = docAn(S.an); save(); }   // hai máy mỗi máy tắt một ít, gộp lại thành tắt hết: để lại BTC, báo cho máy kia luôn
  syncTop(); syncRail();
  if (!$('#pXoa').hidden) { if (drawings.length) veXoa(); else closePops(); }   // đang mở thùng rác mà máy kia vừa vẽ, vừa xóa: đếm lại
  if (!$('#pSet').hidden) { const a = document.activeElement, g = a && a.type === 'number' && a.closest('#pSet') ? a.value : null; fillParams(); if (g != null) a.value = g; xepDong(); }   // ô đang gõ thì giữ nguyên
  if (!V) return;
  if (JSON.stringify(OWN.map(k => S[k])) !== truoc) rebuildView(); else redraw();
  if (Object.keys(hien).length) theoMa();
}
// phần "Đồng bộ điện thoại, laptop" trong bảng Cài đặt
let dbMan = '', dbLoi = '', dbMaHoi = '', dbVeRoi = '', dbCam = null;   // dbMan: màn đang hiện ('' theo tình trạng, 'nhap' gõ mã, 'quet' máy ảnh, 'hoi' hỏi trước khi ghép từ đường dẫn, 'ma' hiện lại mã, 'tat' hỏi trước khi tắt)
const dbGio = ms => { const x = dt(ms / 1000 + VN), n = dt(Date.now() / 1000 + VN); return (x.d === n.d && x.m === n.m && x.y === n.y ? '' : `${x.d}/${x.m} `) + `${pad(x.H)}:${pad(x.M)}`; };
const dbVoi = t => t.ban.length > 1 ? `${t.ban.length} máy khác` : t.ban[0];
function dbGhi() {
  const t = DongBo.tt();
  if (t.tim) return 'đang ghép…';
  if (!t.ma) return 'chưa bật';
  if (!t.ban.length) return 'chờ máy kia';
  return navigator.onLine === false ? 'không có mạng' : t.noi ? `đã ghép${t.lan ? ', ' + dbGio(t.lan) : ''}` : 'đang nối…';
}
const dbNoi = async () => { const { default: ve } = await import('./lib/qr-0.7.3.js'); return ve; };
async function dbQR(o, ma) {
  const ve = await dbNoi(), m = ve(`${location.origin}${location.pathname.replace(/index\.html$/, '')}#ghep=${DongBo.ghiMa(ma)}`, 'raw', { ecc: 'medium', border: 2 }), n = m.length;
  let p = '';
  m.forEach((r, y) => r.forEach((x, i) => { if (x) p += `M${i} ${y}h1v1h-1z`; }));
  o.innerHTML = `<svg viewBox="0 0 ${n} ${n}" role="img" aria-label="Mã QR để ghép máy" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n}v${n}H0z"/><path fill="#000" d="${p}"/></svg>`;
}
function dbVe(ep) {
  syncMuc();
  const t = DongBo.tt(), hinh = JSON.stringify([dbMan, dbLoi, dbMaHoi, t.tim, t.ma, t.ban, dbMan ? 0 : [t.noi > 0, t.cho, t.lan && dbGio(t.lan), navigator.onLine]]);
  if (!ep && hinh === dbVeRoi) return;
  dbVeRoi = hinh;
  const o = $('#dbO'), nut = (chu, viec, day) => { const b = mk('button', 'tb' + (day ? ' fill' : ''), chu); b.type = 'button'; b.addEventListener('click', viec); return b; };
  const hang = (...b) => { const d = mk('div', 'dbn'); d.append(...b); return d; }, chu = (s, c) => mk('p', c || '', s);
  const den = (m, l = '') => () => { dbThoiQuet(); dbMan = m; dbLoi = l; dbVe(); };
  const maQR = () => { const q = mk('div', 'dbqr'), d = mk('div', 'dbm', DongBo.ghiMa(t.ma)); dbQR(q, t.ma).catch(() => q.remove()); return [q, d]; };
  o.textContent = '';
  if (dbMan === 'quet') {
    const v = mk('video', 'dbv'); v.muted = true; v.playsInline = true;
    o.append(v, chu('Đưa mã QR trên máy kia vào khung.'), hang(nut('Gõ mã', den('nhap')), nut('Thôi', den(''))));
    dbQuet(v);
  } else if (t.tim) o.append(chu('Đang tìm máy kia…'), hang(nut('Thôi', () => DongBo.thoiGhep())));
  else if (dbMan === 'nhap') {
    const f = mk('form', 'dbf'), i = mk('input');
    Object.assign(i, { type: 'text', maxLength: 40, autocomplete: 'off', spellcheck: false, placeholder: 'K7QD-93MF-XW2T' });
    i.setAttribute('autocapitalize', 'characters'); i.setAttribute('aria-label', 'Mã ghép 12 ký tự hiện trên máy kia');
    f.append(i, nut('Ghép', () => {}, true), nut('Thôi', den('')));
    f.children[1].type = 'submit';
    if (dbLoi) i.value = dbMaHoi;   // mã gõ sai: để lại cho sửa
    f.addEventListener('submit', e => { e.preventDefault(); dbGhep(i.value); });
    o.append(chu('Gõ mã 12 ký tự đang hiện trên máy kia:'), f);
    if (dbLoi) o.append(chu(dbLoi, 'perr'));
    i.focus();
  } else if (dbMan === 'hoi') {
    const c = chu('Ghép máy này với máy đang hiện mã ');
    c.append(mk('b', 'nb', DongBo.ghiMa(dbMaHoi)), '?');
    o.append(c, hang(nut('Ghép', () => dbGhep(dbMaHoi), true), nut('Thôi', den(''))));
  } else if (dbMan === 'tat') o.append(chu('Tắt thì hai máy thôi đổi theo nhau. Hình vẽ, chỉ báo đang có vẫn còn đủ ở từng máy.'), hang(nut('Tắt đồng bộ', () => { dbMan = ''; DongBo.tat(); dbVe(); }, true), nut('Thôi', den(''))));
  else if (!t.ma) {
    // nhanh nhất là laptop hiện mã, điện thoại quét: mỗi máy đưa nút của mình lên đầu
    const dt = DongBo.TEN === 'điện thoại', quet = !!window.BarcodeDetector && !!navigator.mediaDevices, taoMa = d => nut('Tạo mã ghép', () => DongBo.tao().catch(e => { dbLoi = 'Máy này chưa tạo được mã (' + e.message + ').'; dbVe(); }), d);
    o.append(chu('Ghép điện thoại với laptop: hình vẽ, chỉ báo, cài đặt chỉnh ở máy nào thì máy kia tự đổi theo. ' + (dt ? 'Trên laptop vào mục này bấm Tạo mã ghép, rồi ' + (quet ? 'quét mã ở đây.' : 'nhập mã ở đây.') : 'Bấm Tạo mã ghép, rồi trên điện thoại vào mục này quét mã đó.')));
    o.append(hang(...dt ? [quet && nut('Quét mã', den('quet'), true), nut('Nhập mã', den('nhap'), !quet), taoMa()].filter(Boolean) : [taoMa(true), quet && nut('Quét mã', den('quet')), nut('Nhập mã', den('nhap'))].filter(Boolean)));
    if (dbLoi) o.append(chu(dbLoi, 'perr'));
  } else if (!t.ban.length) o.append(...maQR(), chu('Ở máy kia mở app này, vào Cài đặt, mục Đồng bộ, rồi quét mã hoặc nhập mã trên. Hình vẽ hai máy gộp lại; chỉ báo, cài đặt lấy theo máy này.'), hang(nut('Hủy mã này', () => DongBo.tat())));
  else {
    if (dbMan === 'ma') o.append(...maQR());
    o.append(chu(`Đã ghép với ${dbVoi(t)}. Hình vẽ, chỉ báo, cài đặt chỉnh ở máy nào thì máy kia đổi theo.`));
    o.append(chu(!t.noi ? 'Chưa nối được máy chủ. Cái gì chỉnh ở đây sẽ được gởi khi có mạng.' : t.cho || !t.lan ? 'Đang gởi…' : `Lần đồng bộ gần nhất: ${dbGio(t.lan)}.`, 'note'));
    o.append(hang(dbMan === 'ma' ? nut('Cất mã', den('')) : nut('Hiện mã ghép', den('ma')), nut('Tắt đồng bộ', den('tat'))));
  }
}
async function dbGhep(ma) {
  dbThoiQuet();
  const la = dbMan;
  dbMaHoi = ma;
  if (!DongBo.docMa(ma)) { dbMan = 'nhap'; dbLoi = 'Mã chưa đúng, soát lại 12 ký tự.'; dbVe(); return; }
  dbMan = ''; dbLoi = '';
  const p = DongBo.ghep(ma);
  dbVe();
  const l = await p.catch(e => 'Chưa ghép được (' + e.message + ').');
  if (l && l !== 'Đã thôi ghép.') { dbMan = la === 'nhap' ? 'nhap' : ''; dbLoi = l; }
  dbVe();
}
function dbThoiQuet() { const c = dbCam; dbCam = null; if (c && c.s) c.s.getTracks().forEach(t => t.stop()); }
async function dbQuet(v) {
  const c = dbCam = { s: null };
  try {
    c.s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
    if (dbCam !== c) { c.s.getTracks().forEach(t => t.stop()); return; }
    v.srcObject = c.s; await v.play();
    const b = new BarcodeDetector({ formats: ['qr_code'] });
    while (dbCam === c) {
      const k = v.readyState > 1 ? await b.detect(v) : [], ma = k.map(x => DongBo.docMa(x.rawValue)).find(Boolean);
      if (dbCam !== c) return;
      if (ma) { dbGhep(ma); return; }
      await new Promise(r => setTimeout(r, 150));
    }
  } catch (e) {
    if (dbCam !== c) return;
    dbThoiQuet(); dbMan = 'nhap'; dbLoi = 'Chưa dùng được máy ảnh, gõ mã cũng được.'; dbVe();
  }
}
// mở app từ đường dẫn trong mã QR (quét bằng ứng dụng máy ảnh của điện thoại): hỏi lại rồi mới ghép
function dbDuongDan() {
  if (!/[#&]ghep=/i.test(location.hash)) return;
  const ma = DongBo.docMa(location.hash);
  history.replaceState(null, '', location.pathname + location.search);
  if (!DongBo.DUOC || (ma && ma === DongBo.tt().ma)) return;
  closePops(); openPop('pCai', $('#bCai'), 'db');
  dbMan = ma ? 'hoi' : 'nhap'; dbMaHoi = ma; dbLoi = ma ? '' : 'Mã trong đường dẫn chưa đúng, gõ lại mã trên máy kia.';
  dbVe();
}

/* ---------- khởi động ---------- */
async function boot() {
  try { localStorage.removeItem('trading-app:thu-gon'); } catch (e) { /* bị chặn: thôi */ }   // từ bản 2.8 bảng Chỉ báo luôn mở ra ở dạng thu gọn, không cần nhớ nữa
  $('#pCai [data-g="db"]').hidden = !DongBo.DUOC;
  DongBo.batDau({ lay: dbLay, nhan: dbNhan, tt: dbVe });
  bind(); syncTop(); syncRail(); hint();
  if (!LWC) { setLoad('Không mở được phần vẽ biểu đồ. Kiểm tra mạng rồi mở lại app.'); return; }
  readColors();
  try { await loadSym(S.sym); }
  catch (e) { setLoad('Không mở được dữ liệu nến (' + e.message + '). Kiểm tra mạng rồi mở lại app.'); return; }
  V = makeView();
  $('#load').hidden = true;
  build(false);
  setUpd(); syncPk();
  live();
  dbDuongDan(); window.addEventListener('hashchange', dbDuongDan);
  if (S.an.includes(S.sym)) theoMa();   // máy kia vừa tắt mã này trong lúc app đang mở
  setTimeout(napMa, 900);
}
boot();
}
