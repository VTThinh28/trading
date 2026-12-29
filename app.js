{
const LWC = window.LightweightCharts;
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Ubuntu, "Helvetica Neue", Arial, sans-serif';

/* ---------- dữ liệu và cài đặt ---------- */
const START = 1704067200;          // 1/1/2024 00:00 UTC (thầy bảo bỏ năm 2023 ngày 29/12/2026): khung ngày, tuần, tháng hiện từ đây; nến trước đó chỉ để chỉ báo khởi động
const VN = 7 * 3600, DAY = 86400;
// Sáu khung là những khung Dr. Elder hay dùng, từng cặp cách nhau chừng 5 lần: tháng và tuần, tuần và ngày, ngày và giờ, 25 phút và 5 phút.
// tu: gộp từ loại nến nào của nen.js; up: khung lớn trong cặp, dùng để chọn chiều lệnh của Entry theo Elder; sec của khung tháng là số trung
// bình, chỉ dùng để nội suy; ngay (chỉ khung nhỏ hơn ngày): hiện từ mấy ngày trước, phần lấy dư phía trước để chỉ báo khởi động
const TFS = {
  '5m': { sec: 300, name: '5 phút', short: '5p', up: '25m', tu: '5m', ngay: 10 },
  '25m': { sec: 1500, name: '25 phút', short: '25p', up: null, tu: '5m', ngay: 18 },
  '1h': { sec: 3600, name: '1 giờ', short: '1H', up: '1d', tu: '1h', ngay: 120 },
  '1d': { sec: 86400, name: 'ngày', short: '1D', up: '1w', tu: '1d' },
  '1w': { sec: 604800, name: 'tuần', short: '1W', up: '1M', tu: '1d' },
  '1M': { sec: 2629800, name: 'tháng', short: '1M', up: null, tu: '1d' }
};
const nho = tf => !!TFS[tf].ngay;       // khung nhỏ hơn ngày
const lech = () => nho(S.tf) ? VN : 0;  // nến ngày, tuần, tháng ghi theo ngày UTC như Binance; nến nhỏ ghi giờ Việt Nam
const EN_TF = Object.values(TFS).filter(T => T.up).map(T => T.short).join(', ');   // các khung có Entry
// nến lấy ở nen.js (ngày, 1 giờ, 5 phút); app tự gộp nến 25 phút, tuần, tháng. inv: nghịch đảo bước giá; ld: số chữ số lẻ của các mức ở chú thích;
// od: số chữ số lẻ của giá trên nhãn lệnh; unit: đơn vị khối lượng
const SYMS = {
  btc: { name: 'BTCUSDT.P', label: 'BTC', inv: 10, ld: 0, od: 1, unit: 'BTC' },
  xau: { name: 'XAUUSDT.P', label: 'vàng', inv: 100, ld: 1, od: 2, unit: 'XAU' }
};
const MK = ['f', 'm', 's'];
const CH = [3, 2, 1, 0, -1, -2, -3];   // các mức của kênh ATR, tính bằng số lần ATR cách EMA
const MNAME = { f: 'MACD nhanh', m: 'MACD trung bình', s: 'MACD chậm' };
const ML = 3;   // đường MACD thường cao gấp chừng 3 lần cột (đo trên nến ngày, tuần của BTC và vàng): vẽ nhỏ lại bấy nhiêu lần để cột không bị ép dẹp, mức 0 vẫn chung
const COLORS = ['blue', 'red', 'amber', 'teal', 'ink'];
const NETS = [1, 2, 3.5, 5.5];   // độ to nhỏ của nét vẽ (px), từ bản 1.3
const NET_CU = 2;                // hình vẽ từ trước bản 1.3 không ghi nét, đều là 2
const PKEYS = ['price', 'f', 'm', 's', 'rsi'];   // các ô vẽ được: giá, ba bộ MACD, RSI
// o: cách hiện RSI (nền giữa ngưỡng, tô vùng vượt ngưỡng, đường 50, đường trung bình, độ dày), dải đầu năm, nến tô màu theo Impulse (nen)
// atr: [độ dài EMA, độ dài ATR] của kênh; sl: [hệ số, độ dài ATR] của chấm SL, cũng là khoảng SL của Entry theo Elder;
// en: [TP ở đường kênh ±mấy ATR, lời gấp mấy lần lỗ] của Entry theo Elder; risk: số USDT chịu mất mỗi lệnh; rr: TP cách Entry bao nhiêu lần rủi ro
// (kênh EMA 26 ± 1, 2, 3 ATR 13 và chấm đỏ = đóng cửa nến trước + 2 ATR 26 đo lại từ chỉ báo Entry_SL_TP trên TradingView, 4/12/2026)
// show (người dùng chốt ngày 27 và 28/12/2026): chỉ hiện RSI, MACD trung bình, kênh ATR, chấm SL, EMA 13, Impulse; Entry, SMA, khối lượng, hai bộ MACD kia
// và đường MACD (ml) ẩn sẵn. tp (từ 2.2, thầy nhờ 29/12/2026): bảng nhỏ góc trên bên phải ghi giá ở ±1, ±2, ±3 ATR để đặt TP
const DEF = { sym: 'btc', tf: '1d', type: 'candle', show: { f: false, m: true, s: false, ml: false, rsi: true, sma: false, vol: false, atr: true, dots: true, en: false, e13: true, imp: true, pk: true, tp: true }, p: { f: [8, 17, 9], m: [12, 26, 9], s: [19, 39, 9], rsi: 14, ob: 70, os: 30, sma: [100, 200], atr: [26, 13], sl: [2, 26], en: [3, 2], risk: 10, rr: 2 }, o: { band: true, zone: false, mid: true, ma: 'none', maLen: 14, w: 1, year: true, side: 'short', lg: '', nen: true }, log: false, magnet: false };
// bút vẽ (thầy chốt 28/12/2026): cầm bút lên lúc nào cũng là nét mảnh nhất, màu cam; muốn khác thì chọn cho riêng hình đó, lần sau lại về như vậy
const BUT = { color: 'amber', w: 1 };
const SIDES = ['short', 'long', 'both'];
const EL = { f: 13, s: 26, mp: [12, 26, 9] };   // Elder: Impulse = EMA 13 và cột MACD 12·26·9 cùng chiều; xu hướng khung lớn = độ dốc EMA 26
// Lệnh phân kỳ MACD: luật thầy chốt ngày 29/12/2026, chỉ BTC khung ngày, thông số cố định (không theo bảng Thông số). xa: hai đỉnh (đáy) cột cách
// nhau mấy nến; nua: cột sau không quá mấy phần cột trước; cho: chờ nến tuần tối đa mấy nến; sl: mấy lần ATR 26; tp: các mốc chốt lời, mỗi mốc là
// [đường kênh thứ mấy (ATR 13), mấy phần trăm của lệnh]; ve: chạm mốc ở đường kênh này rồi thì dời SL về giá vào
const PK = { xa: [20, 40], nua: .5, cho: 10, sl: 2, tp: [[1, 20], [2, 50], [3, 30]], ve: 2, atr: 13, atrSl: 26 };
const KEY = 'btcusdt-binance-chart:v1';    // bản lưu tới bản 18 (một bộ dùng chung cho hai mã); hình vẽ vẫn lưu dưới khóa này
const KEY2 = 'btcusdt-binance-chart:v2';   // từ bản 19: { v: 2, def, sym, magnet, per: { btc: {phần riêng}, xau: {phần riêng} } }
const DEFV = 2;   // đời của bộ mặc định DEF.show. Bản lưu có def nhỏ hơn thì các chỉ báo đang bật được đưa về mặc định mới một lần, thông số giữ nguyên
const clone = o => JSON.parse(JSON.stringify(o));
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const isInt = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;

function store(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
function fetchStore(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }

// Riêng từng mã (chốt ngày 6/12/2026: BTC và vàng chạy độc lập, chỉnh bên này thì bên kia không đổi theo): khung thời gian,
// kiểu nến hay đường, các ô và lớp đang bật, mọi thông số, cách hiện, thang log. Dùng chung: mã đang xem, nam châm.
const OWN = ['tf', 'type', 'show', 'p', 'o', 'log'];
const isObj = o => !!o && typeof o === 'object';
const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
// đọc phần riêng của một mã từ một bản đã lưu; giá trị nào thiếu hoặc sai thì lấy mặc định
function ownOf(o) {
  const s = {};
  for (const k of OWN) s[k] = clone(DEF[k]);
  if (!isObj(o)) return s;
  if (has(TFS, o.tf)) s.tf = o.tf;
  if (o.type === 'candle' || o.type === 'line') s.type = o.type;
  // nhớ các ô, các lớp đã bật cho lần mở sau
  if (isObj(o.show)) for (const k of ['m', 'f', 's', 'ml', 'rsi', 'sma', 'vol', 'atr', 'dots', 'en', 'e13', 'imp', 'pk', 'tp']) if (typeof o.show[k] === 'boolean') s.show[k] = o.show[k];
  if (isObj(o.p)) {
    for (const k of MK) if (Array.isArray(o.p[k]) && validMacd(o.p[k])) s.p[k] = o.p[k];
    if (isInt(o.p.rsi, 2, 200)) s.p.rsi = o.p.rsi;
    if (isInt(o.p.ob, 51, 99)) s.p.ob = o.p.ob;
    if (isInt(o.p.os, 1, 49)) s.p.os = o.p.os;
    if (Array.isArray(o.p.sma) && o.p.sma.length === 2 && o.p.sma.every(x => isInt(x, 2, 400))) s.p.sma = o.p.sma;
    if (Array.isArray(o.p.atr) && validAtr(o.p.atr)) s.p.atr = o.p.atr;
    if (Array.isArray(o.p.sl) && validSl(o.p.sl)) s.p.sl = o.p.sl;
    if (Array.isArray(o.p.en) && validEn(o.p.en)) s.p.en = o.p.en;
    if (validRisk(o.p.risk)) s.p.risk = o.p.risk;
    if (validRr(o.p.rr)) s.p.rr = o.p.rr;
  }
  if (isObj(o.o)) {
    for (const k of ['band', 'zone', 'mid', 'year', 'nen']) if (typeof o.o[k] === 'boolean') s.o[k] = o.o[k];
    if (o.o.lg === 'min' || o.o.lg === 'full') s.o.lg = o.o.lg;
    if (['none', 'sma', 'ema'].includes(o.o.ma)) s.o.ma = o.o.ma;
    if (isInt(o.o.maLen, 2, 200)) s.o.maLen = o.o.maLen;
    if ([1, 2, 3].includes(o.o.w)) s.o.w = o.o.w;
    if (SIDES.includes(o.o.side)) s.o.side = o.o.side;
  }
  if (typeof o.log === 'boolean') s.log = o.log;
  return clone(s);   // không dùng chung mảng với bản vừa đọc
}
const PER = {};    // phần riêng của từng mã; phần của mã đang xem cũng chính là S.tf, S.type, S.show, S.p, S.o, S.log
const SEEN = {};   // phần riêng của từng mã như lần cuối trang này đọc hoặc ghi được vào bộ nhớ trình duyệt (chuỗi JSON)
function loadState() {
  let o = fetchStore(KEY2);
  const v2 = isObj(o) && isObj(o.per);
  if (!v2) o = fetchStore(KEY);   // chưa có bản lưu mới: bản lưu cũ là một bộ dùng chung, cả hai mã khởi đầu từ bộ đó rồi tách riêng từ đây
  const ok = isObj(o);
  const old = !(ok && o.def >= DEFV);
  for (const k in SYMS) {
    PER[k] = ownOf(v2 ? o.per[k] : ok ? o : null);
    if (old) PER[k].show = clone(DEF.show);
    if (v2 && isObj(o.per[k])) SEEN[k] = JSON.stringify(o.per[k]);
  }
  const s = { sym: ok && has(SYMS, o.sym) ? o.sym : DEF.sym, magnet: ok && typeof o.magnet === 'boolean' ? o.magnet : DEF.magnet };
  for (const k of OWN) s[k] = PER[s.sym][k];
  return s;
}
function validMacd(a) { return a.length === 3 && isInt(a[0], 1, 400) && isInt(a[1], 2, 400) && isInt(a[2], 1, 400) && a[0] < a[1]; }
function isNum(x, a, b) { return typeof x === 'number' && isFinite(x) && x >= a && x <= b; }
function validAtr(a) { return a.length === 2 && isInt(a[0], 2, 400) && isInt(a[1], 1, 400); }
function validSl(a) { return a.length === 2 && isNum(a[0], 0.1, 10) && isInt(a[1], 1, 400); }
function validEn(a) { return a.length === 2 && (a[0] === 2 || a[0] === 3) && isNum(a[1], 1, 5); }
function validRisk(x) { return isNum(x, 0.01, 1e9); }
function validRr(x) { return isNum(x, 0.1, 20); }
let S = loadState();
// Lưu: chỉ ghi đè phần của mã đang xem. Phần của mã kia, nếu một cửa sổ khác của trang vừa sửa (bản đang lưu khác với bản mà trang
// này đọc hoặc ghi lần cuối), thì nhận bản mới đó trước khi ghi, để hai cửa sổ BTC và vàng mở cạnh nhau không ghi đè lên nhau.
function save() {
  const own = PER[S.sym];
  for (const k of OWN) own[k] = S[k];
  const o = fetchStore(KEY2);
  if (isObj(o) && isObj(o.per)) for (const k in SYMS) {
    if (k === S.sym || !isObj(o.per[k])) continue;
    const cur = JSON.stringify(o.per[k]);
    if (cur !== SEEN[k]) { PER[k] = ownOf(o.per[k]); SEEN[k] = cur; }
  }
  if (store(KEY2, { v: 2, def: DEFV, sym: S.sym, magnet: S.magnet, per: PER })) for (const k in SYMS) SEEN[k] = JSON.stringify(PER[k]);
}

const SY = () => SYMS[S.sym];
const drawKey = () => KEY + ':draw' + (S.sym === 'btc' ? '' : ':' + S.sym);   // hình vẽ lưu riêng từng mã (BTC giữ khóa cũ)
function loadDrawings() {
  const o = fetchStore(drawKey());
  if (!o || !Array.isArray(o.items)) return [];
  const out = o.items.filter(d => d && ['line', 'arrow', 'hline', 'order'].includes(d.type) && d.a && d.b && isFinite(d.a.t) && isFinite(d.a.p) && isFinite(d.b.t) && isFinite(d.b.p)).map(d => {
    const x = { id: String(d.id), type: d.type, pane: d.type === 'order' ? 'price' : PKEYS.includes(d.pane) ? d.pane : 'price', a: { t: +d.a.t, p: +d.a.p }, b: { t: +d.b.t, p: +d.b.p }, color: COLORS.includes(d.color) ? d.color : 'blue' };
    if (d.type === 'order') x.tp = typeof d.tp === 'number' && isFinite(d.tp) ? d.tp : null;
    else x.w = NETS.includes(d.w) ? d.w : NET_CU;
    return x;
  }).filter(d => d.type !== 'order' || d.a.p !== d.b.p);
  const ords = out.filter(d => d.type === 'order');   // mỗi lúc một lệnh
  return ords.length > 1 ? out.filter(d => d.type !== 'order' || d === ords[ords.length - 1]) : out;
}
let drawings = loadDrawings();
const saveDrawings = () => store(drawKey(), { items: drawings });

/* ---------- định dạng số và giờ (kiểu Việt Nam) ---------- */
const NF = {};
const nf = d => NF[d] || (NF[d] = new Intl.NumberFormat('vi-VN', { minimumFractionDigits: d, maximumFractionDigits: d }));
const fmt = (x, d = 2) => (x < 0 ? '−' : '') + nf(d).format(Math.abs(x));
const fmtP = x => fmt(x, 2);
const fmtI = x => fmt(x, Math.abs(x) >= 100 ? 1 : 2);
const fmtK = x => fmt(x, Math.abs(x - Math.round(x)) < 1e-9 ? 0 : Math.abs(x * 10 - Math.round(x * 10)) < 1e-9 ? 1 : 2);   // hệ số, số R: 2 → "2", 2,5 → "2,5"
const fmtU = x => { x = Math.round(x * 100) / 100; return fmt(x, Math.abs(x) >= 100 || Number.isInteger(x) ? 0 : 2); };   // số USDT
const fmtQ = q => fmt(q, q >= 1 ? 3 : clamp(3 - Math.floor(Math.log10(q || 1e-9)), 3, 8));   // khối lượng (BTC, XAU), giữ 4 chữ số có nghĩa
const fmtL = x => x === x ? fmt(x, SY().ld) : '–';   // các mức giá ở chú thích: BTC tròn đơn vị, vàng 1 chữ số lẻ
const fmtLv = x => x > 0 ? fmtL(x) : '–';   // mức kênh từ 0 trở xuống không có nghĩa: ghi gạch
const narrow = () => matchMedia('(max-width:640px), (max-height:480px)').matches;   // điện thoại, hoặc cửa sổ thấp (điện thoại xoay ngang)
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
  const p = dt(t + lech());
  if (nho(S.tf)) return `${WD[p.w]} ${pad(p.d)}/${pad(p.m)} ${pad(p.H)}:${pad(p.M)}`;
  return S.tf === '1M' ? `Tháng ${p.m}/${p.y}` : S.tf === '1w' ? `Tuần từ ${pad(p.d)}/${pad(p.m)}/${p.y}` : `${WD[p.w]} ${pad(p.d)}/${pad(p.m)}/${p.y}`;
}
const weekStart = t => t - ((Math.floor(t / DAY) + 3) % 7) * DAY;   // thứ Hai 00:00 UTC (1/1/1970 là thứ Năm)
const monthStart = t => { const d = new Date(t * 1000); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) / 1000; };
const dayStart = t => Math.floor(t / DAY) * DAY;
const p25 = t => { const d = dayStart(t); return d + Math.floor((t - d) / 1500) * 1500; };   // nến 25 phút đếm từ đầu mỗi ngày UTC (7 giờ sáng giờ Việt Nam), nến cuối ngày chỉ có 15 phút
const KY = { '25m': p25, '1d': dayStart, '1w': weekStart, '1M': monthStart };   // khung → giờ mở của nến chứa lúc t
const barEnd = (t, tf) => { if (tf === '25m') return Math.min(t + 1500, dayStart(t) + DAY); if (tf !== '1M') return t + TFS[tf].sec; const d = new Date(t * 1000); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1) / 1000; };   // giờ đóng của nến mở lúc t
function tickLabel(time, type) {   // time: giờ đã đưa cho thư viện vẽ (nến nhỏ thì là giờ Việt Nam)
  const p = dt(time);
  if (type === 0) return String(p.y);
  if (type === 1) return `Thg ${p.m}`;
  if (type === 2) return `${p.d}/${p.m}`;
  return `${pad(p.H)}:${pad(p.M)}`;
}
function tickDec(ps) { if (ps.length < 2) return 0; const st = Math.abs(ps[1] - ps[0]); return st >= 1 ? 0 : st >= 0.1 ? 1 : 2; }
// trục giá: phần dưới của ô giá dành cho cột khối lượng nên vạch chia có thể xuống dưới 0 (khung tuần, tháng); giá không âm, nên bỏ trống các nhãn đó
const F_PRICE = { type: 'custom', minMove: 0.01, formatter: p => fmt(p, 2), tickmarksFormatter: ps => { const d = tickDec(ps); return ps.map(p => p < 0 ? '' : fmt(p, d)); } };
const F_IND = { type: 'custom', minMove: 0.01, formatter: fmtI, tickmarksFormatter: ps => { const d = tickDec(ps); return ps.map(p => fmt(p, d)); } };
const F_RSI = { type: 'custom', minMove: 0.01, formatter: p => fmt(p, 2), tickmarksFormatter: ps => ps.map(p => fmt(p, 0)) };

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
function sma(src, n) {
  const N = src.length, out = new Float64Array(N).fill(NaN);
  let s = 0;
  for (let i = 0; i < N; i++) { s += src[i]; if (i >= n) s -= src[i - n]; if (i >= n - 1) out[i] = s / n; }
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
// 2 khi chưa đủ số liệu, hoặc khung đang xem không có khung lớn (tháng, 25 phút)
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
// Entry theo Elder, tính ngược từ TP và SL (Step by Step Trading tr. 45–49, 63–65; Come Into My Trading Room tr. 95–99, 191–193;
// The New Sell and Sell Short: viết ra Entry, TP, SL trước khi vào lệnh, lời phải gấp ít nhất 2 lần lỗ).
// Kế hoạch của nến j chỉ dùng số liệu tới nến j − 1 và nến khung lớn đã đóng trước kỳ chứa nến j (không nhìn trước tương lai):
//   chiều sd: EMA 26 khung lớn đi lên và Impulse khung lớn không đỏ thì mua; đi xuống và không xanh thì bán; còn lại đứng ngoài;
//   Impulse của nến j − 1 ngược chiều thì nến j chưa vào lệnh;
//   TP = EMA ± k × ATR của kênh; khoảng SL rk = hệ số × ATR của chấm SL; mức chờ E = TP ∓ m × rk, nên khớp ở E thì lời gấp đúng m lần lỗ.
// why[j]: 0 có kế hoạch; 1 chưa đủ số liệu; 2 EMA khung lớn lên nhưng Impulse khung lớn đỏ; 3 EMA khung lớn xuống nhưng Impulse khung lớn xanh;
//   4 EMA khung lớn đi ngang; 5 Impulse nến trước đỏ nên chưa mua; 6 Impulse nến trước xanh nên chưa bán; 7 khung này không có Entry (tháng, 25 phút).
// trades: các lần lệnh chờ khớp, mỗi lúc một lệnh. Giá mở cửa đã vượt mức chờ thì khớp ở giá mở cửa. SL = giá khớp ∓ rk, TP giữ nguyên.
//   Nến chạm cả SL và TP tính là SL; ở nến khớp chỉ xét SL. fill[j], exit[j]: số thứ tự lệnh khớp, kết thúc ở nến j (−1 nếu không có).
function elder(D, tf, ce, ca, da, imp, big) {   // imp: Impulse của nến khung này; big: Impulse khung lớn (impulseUp)
  const N = D.N, up = TFS[tf].up;
  const res = { up, sd: new Int8Array(N), E: new Float64Array(N).fill(NaN), tp: new Float64Array(N).fill(NaN), rk: new Float64Array(N).fill(NaN),
    why: new Uint8Array(N).fill(up ? 1 : 7), trades: [], fill: new Int32Array(N).fill(-1), exit: new Int32Array(N).fill(-1) };
  if (!up) return res;
  const { sd, E, tp, rk, why } = res, [k, m] = S.p.en, K = S.p.sl[0];
  const H = getD(S.sym, up), hs = KY[up];
  const h26 = ema(H.c, EL.s);
  let p = -1;
  for (let j = 1; j < N; j++) {
    const s0 = hs(D.t[j]), i = j - 1;
    while (p + 1 < H.N && H.t[p + 1] < s0) p++;   // nến khung lớn đã đóng gần nhất trước kỳ chứa nến j
    if (p < 1 || big[j] === 2 || h26[p - 1] !== h26[p - 1] || imp[i] === 2 || ce[i] !== ce[i] || ca[i] !== ca[i] || da[i] !== da[i]) continue;
    const d = h26[p] - h26[p - 1], s = d > 0 && big[j] >= 0 ? 1 : d < 0 && big[j] <= 0 ? -1 : 0;
    if (!s) { why[j] = d > 0 ? 2 : d < 0 ? 3 : 4; continue; }
    if (imp[i] === -s) { why[j] = s > 0 ? 5 : 6; continue; }
    const t = ce[i] + s * k * ca[i], r = K * da[i], e = t - s * m * r;
    if (!(r > 0) || !(e > 0) || !(t > 0)) continue;
    sd[j] = s; tp[j] = t; rk[j] = r; E[j] = e; why[j] = 0;
  }
  for (let j = 1; j < N; j++) {
    const s = sd[j];
    if (!s) continue;
    const o = D.o[j], lim = E[j];
    let e;
    if (s > 0 ? o <= lim : o >= lim) e = o;
    else if (s > 0 ? D.l[j] <= lim : D.h[j] >= lim) e = lim;
    else continue;
    const r = rk[j], t = tp[j], sl = e - s * r, tr = { j, sd: s, e, sl, tp: t, rr: s * (t - e) / r, x: -1, out: '', r: NaN };
    for (let q = j; q < N; q++) {
      if (s > 0 ? D.l[q] <= sl : D.h[q] >= sl) { tr.x = q; tr.out = 'SL'; tr.r = -1; break; }
      if (q > j && (s > 0 ? D.h[q] >= t : D.l[q] <= t)) { tr.x = q; tr.out = 'TP'; tr.r = s * ((s > 0 ? Math.max(t, D.o[q]) : Math.min(t, D.o[q])) - e) / r; break; }   // mở cửa nhảy qua TP thì thoát ở giá mở cửa
    }
    res.fill[j] = res.trades.length;
    if (tr.x >= 0) res.exit[tr.x] = res.trades.length;
    res.trades.push(tr);
    if (tr.x < 0) break;   // lệnh còn mở tới nến mới nhất
    j = tr.x;              // lệnh sau chỉ xét từ nến kế tiếp nến kết thúc
  }
  return res;
}
function enStats(en, D) {   // kết quả các lệnh khớp từ START (nến nhỏ thì từ nến đầu tiên đang có): số lệnh đã xong, số lần chạm TP, tổng số R; lệnh còn mở để riêng
  let n = 0, w = 0, tot = 0, open = 0;
  for (const tr of en.trades) { if (D.t[tr.j] < START) continue; if (tr.x < 0) { open++; continue; } n++; if (tr.r > 0) w++; tot += tr.r; }
  return { n, w, l: n - w, tot, open };
}
/* Lệnh phân kỳ MACD (luật thầy chốt ngày 29/12/2026), tính trên mọi nến ngày đang có; ch: 1 mua, −1 bán. Ở nến t chỉ dùng số liệu tới nến t.
   1. Cột MACD 12·26·9: đáy hC của đợt đang chạy nông hơn đáy hA của một đợt cùng phía trước đó, cách 20 tới 40 nến (hai đợt khác nhau nên ở giữa cột
      đã qua mức 0), mà giá đóng cửa C thấp nhất kể từ đợt trước (bán thì lấy đối xứng). Đáy hA sâu ít nhất 9 phần 10 đáy sâu nhất của đợt đó.
   2. Cột hC không quá nửa cột hA. 3. Đường MACD ở đợt sau cũng nông hơn đợt trước.
   4. Nến t đóng cửa mà cột vừa ngắn lại (đáy cột, đáy giá không quá 4 nến trước) thì đủ phân kỳ. Impulse của nến TUẦN ĐANG CHẠY, tính với giá đóng cửa của
      nến đó, đỏ thì chưa mua, xanh lá thì chưa bán: chờ, tối đa 10 nến; trong lúc chờ mà cột dài hơn cả cột trước thì bỏ. Vào ở giá đóng cửa nến i.
   5. SL cách giá vào 2 ATR 26 (đúng chỗ chấm SL của nến kế tiếp). 6. Chốt 20%, 50%, 30% ở EMA 26 ± 1, 2, 3 ATR 13, ba giá lấy một lần ở nến vào lệnh
      rồi để yên. Chạm TP2 thì từ nến sau SL về giá vào. Nến chạm cả SL lẫn mốc chốt thì tính là SL. Mốc nằm sai phía giá vào thì bỏ, phần của nó dồn cho mốc sau.
   ds: từng chỗ đủ phân kỳ từ START { ch, A, C (nến của giá), hA, hC (nến của cột), t, i vào, E, S, tp: [{ k đường kênh, p phần trăm, g giá, j nến chạm }],
   x kết thúc, X giá ra của phần cuối, out (TP, SL, hòa vốn), bo nến thôi chờ }, −1 là chưa có;
   lv[j]: ở nến j đang nói tới chỗ thứ mấy (−1: không có); tu[j]: Impulse của nến tuần đang chạy. */
function phanKy(D) {   // D: nến ngày của BTC
  const N = D.N, c = D.c, M = macd(c, EL.mp), e26 = ema(c, EL.s), aK = atrW(D, PK.atr), aS = atrW(D, PK.atrSl), ds = [];
  const thap = (f, a, b) => { let k = Math.max(0, a); for (let q = k + 1; q <= b; q++) if (f(q) < f(k)) k = q; return k; };   // nến có số thấp nhất, bằng nhau thì lấy nến trước
  const W = getD('btc', '1w'), w13 = ema(W.c, EL.f), wa = ema(W.c, EL.mp[0]), wb = ema(W.c, EL.mp[1]), wm = macd(W.c, EL.mp), tu = new Int8Array(N).fill(2), tiep = (e, x, n) => e + 2 / (n + 1) * (x - e);
  for (let j = 0, p = -1; j < N; j++) {   // p: nến tuần đã đóng gần nhất trước tuần chứa nến j
    const s0 = weekStart(D.t[j]);
    while (p + 1 < W.N && W.t[p + 1] < s0) p++;
    if (p < 0 || wm.h[p] !== wm.h[p] || w13[p] !== w13[p]) continue;
    const m = tiep(wa[p], c[j], EL.mp[0]) - tiep(wb[p], c[j], EL.mp[1]), h = m - tiep(wm.s[p], m, EL.mp[2]), de = c[j] - w13[p], dh = h - wm.h[p];
    tu[j] = de > 0 && dh > 0 ? 1 : de < 0 && dh < 0 ? -1 : 0;
  }
  for (const ch of [1, -1]) {
    const h = j => ch * M.h[j], g = j => ch * c[j], m = j => ch * M.m[j], dot = [];   // bán thì đổi dấu, đỉnh thành đáy; dot: các đợt cột dưới 0 đã xong
    for (let t = 60, s = -1, cu = -99; t < N; t++) {
      if (s < 0 && h(t - 1) < 0) { s = t - 1; while (s > 0 && h(s - 1) < 0) s--; }
      if (s >= 0 && h(t - 1) >= 0) { dot.push({ a: s, b: t - 2, k: thap(h, s, t - 2) }); s = -1; }
      if (s < 0 || !(h(t) > h(t - 1))) continue;
      const hC = thap(h, s, t - 1), C = thap(g, hC - 3, t);
      if (t - hC > 4 || t - C > 4 || C - cu <= 4) continue;
      let hA = -1, d = null;
      for (let q = dot.length - 1; q >= 0 && hC - dot[q].b <= PK.xa[1]; q--) {
        const r = dot[q];
        if (thap(g, r.a - 3, C) !== C) continue;
        for (let k = Math.max(40, r.a); k <= r.b; k++) {
          if (hC - k < PK.xa[0] || hC - k > PK.xa[1] || h(k) > .9 * h(r.k) || thap(h, k - 3, k + 3) !== k || !(h(hC) > h(k))) continue;
          if (hA < 0 || h(k) < h(hA)) { hA = k; d = r; }
        }
      }
      if (hA < 0) continue;
      cu = C;
      if (D.t[t] < START || h(hC) / h(hA) > PK.nua || !(m(thap(m, s, t)) > m(thap(m, d.a, d.b + 1)))) continue;
      ds.push({ ch, A: thap(g, hA - 3, hA + 3), C, hA, hC, t, i: -1, E: NaN, S: NaN, tp: [], x: -1, X: NaN, out: '', bo: -1 });
    }
  }
  ds.sort((a, b) => a.t - b.t);
  const lv = new Int32Array(N).fill(-1);
  ds.forEach((e, k) => {
    const { ch, t } = e;
    for (let j = t; j < N && e.i < 0 && e.bo < 0; j++) {
      if (j > t + PK.cho || (j > t && ch * M.h[j] < ch * M.h[e.hA])) e.bo = j;
      else if (tu[j] !== -ch && tu[j] !== 2) e.i = j;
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
    for (let j = t, z = e.x >= 0 ? e.x : e.bo >= 0 ? e.bo - 1 : N - 1; j <= z; j++) lv[j] = k;
  });
  return { ds, lv, tu };
}
function macd(c, p) {
  const a = ema(c, p[0]), b = ema(c, p[1]), N = c.length, m = new Float64Array(N), h = new Float64Array(N);
  for (let i = 0; i < N; i++) m[i] = a[i] - b[i];
  const s = ema(m, p[2]);
  for (let i = 0; i < N; i++) h[i] = m[i] - s[i];
  return { m, s, h };
}

/* ---------- tải dữ liệu nến ---------- */
// RAW[mã] là nến ngày đang có, RAW['mã:1h'], RAW['mã:5m'] là nến nhỏ (nen.js: phần giữ trong máy + phần mới lấy từ Binance);
// DS['mã:khung']: nến của một khung (25 phút, tuần, tháng gộp từ nến nhỏ hơn), start = nến đầu tiên được hiện; TU: khung nhỏ hiện từ lúc nào
const RAW = {}, PENDING = {}, DS = {}, TU = {};
const rid = (sym, loai) => loai === '1d' ? sym : sym + ':' + loai;
const cur = () => rid(S.sym, TFS[S.tf].tu);   // bộ nến mà khung đang xem dùng tới
function setLoad(txt) { $('#load').hidden = false; $('#loadTx').textContent = txt; }
const newD = N => ({ N, t: new Float64Array(N), o: new Float64Array(N), h: new Float64Array(N), l: new Float64Array(N), c: new Float64Array(N), v: new Float64Array(N), start: 0 });
function loadSym(sym, loai = '1d') {
  const id = rid(sym, loai);
  if (RAW[id]) return Promise.resolve(RAW[id]);
  if (PENDING[id]) return PENDING[id];
  PENDING[id] = Nen.load(sym, loai).then(D => RAW[id] || (RAW[id] = D));
  PENDING[id].catch(() => { delete PENDING[id]; });
  return PENDING[id];
}
// chờ có đủ nến cho một khung của một mã; nến nhỏ mở lần đầu phải hỏi Binance nên hiện dòng chờ.
// Trả về 1: đủ; 0: không lấy được; −1: trong lúc chờ đã bấm qua mã khác, khung khác nên thôi
let xin = 0;
async function ready(sym, tf) {
  const me = ++xin, loai = TFS[tf].tu, hide = () => { if (V) $('#load').hidden = true; };
  hide();
  if (RAW[sym] && RAW[rid(sym, loai)]) return 1;
  const t = setTimeout(setLoad, V ? 120 : 0, loai === '1d' ? `Đang mở biểu đồ ${SYMS[sym].label}…` : `Đang lấy nến ${TFS[tf].name} của ${SYMS[sym].label}…`);
  let ok = 0;
  try { await loadSym(sym); await loadSym(sym, loai); ok = 1; }
  catch (e) { if (me === xin) flash(`Không lấy được nến ${TFS[tf].name} của ${SYMS[sym].label}: ${why(e)}.`, true); }
  clearTimeout(t);
  if (me !== xin) return -1;
  hide();
  return ok;
}
function getD(sym, tf) {   // gọi sau khi loadSym đã xong
  const key = sym + ':' + tf, { tu, ngay } = TFS[tf];
  if (DS[key]) return DS[key];
  const R0 = RAW[rid(sym, tu)];
  let D = R0;
  if (tf !== tu) {   // gộp nến: tuần mở thứ Hai, tháng mở ngày 1 (giờ UTC), khớp nến 1w, 1M của Binance; 25 phút gộp từ 5 phút
    const ks = KY[tf], n = R0.N, idx = [];
    for (let i = 0; i < n; i++) if (!i || ks(R0.t[i]) !== ks(R0.t[i - 1])) idx.push(i);
    D = newD(idx.length);
    for (let b = 0; b < idx.length; b++) {
      const a = idx[b], z = b + 1 < idx.length ? idx[b + 1] : n;
      let hi = -Infinity, lo = Infinity, vol = 0;
      for (let i = a; i < z; i++) { if (R0.h[i] > hi) hi = R0.h[i]; if (R0.l[i] < lo) lo = R0.l[i]; vol += R0.v[i]; }
      D.t[b] = ks(R0.t[a]); D.o[b] = R0.o[a]; D.h[b] = hi; D.l[b] = lo; D.c[b] = R0.c[z - 1]; D.v[b] = vol;
    }
  }
  if (ngay) {
    if (!(TU[key] > D.t[0])) TU[key] = D.t[D.N - 1] - ngay * DAY;   // giữ một mốc trong suốt lần mở app, để thêm nến mới thì các nến cũ không đổi thứ tự
    while (D.start < D.N - 1 && D.t[D.start] < TU[key]) D.start++;
  } else { const s0 = tf === '1w' ? START - 6 * DAY : START; while (D.start < D.N - 1 && D.t[D.start] < s0) D.start++; }
  DS[key] = D;
  return D;
}
/* ---------- giá mới: chạy liên tục khi đang mở app ---------- */
const NHIP = 3000;                      // lấy xong một lượt thì 3 giây sau lấy lượt kế tiếp; hỏng thì giãn dần, tối đa 30 giây
const FAIL = {}, OK_AT = {};            // từng bộ nến (như RAW): lý do lỗi của lượt gần nhất, lúc lấy được gần nhất (ms)
let loop = 0, loopT = 0, failN = 0, spin = 0;   // loop: vòng đang chạy (mở vòng mới thì vòng cũ tự thôi); spin: số lượt đang làm nút xoay
async function live(byHand) {           // lấy ngay giá của khung đang xem rồi cứ thế lặp lại; app bị che thì thôi, hiện lại thì chạy tiếp
  const me = ++loop, sym = S.sym, id = cur(), stop = () => me !== loop || document.hidden;
  clearTimeout(loopT);
  if (!V || document.hidden) return;
  await refresh(sym, TFS[S.tf].tu, byHand);
  if (stop()) return;
  if (id !== sym && !(Date.now() - OK_AT[sym] < 60e3)) { await refresh(sym); if (stop()) return; }   // đang xem khung nhỏ thì nến ngày cũng tới hôm nay, mỗi phút lấy một lần
  failN = FAIL[id] ? failN + 1 : 0;
  loopT = setTimeout(live, Math.min(30e3, NHIP * 2 ** failN));
}
const why = e => !e ? 'lỗi mạng' : e.name === 'AbortError' ? 'mạng chậm' : e.name === 'TypeError' ? 'không nối được tới Binance' : e.message || 'lỗi mạng';
async function refresh(sym, loai = '1d', byHand) {
  const id = rid(sym, loai);
  // nút xoay khi bấm tay, khi lấy lượt đầu, hoặc khi mạng chậm quá 1,5 giây; các lượt đều đặn thì lấy lặng lẽ
  let on = false;
  const turn = () => { if (!on && id === cur()) { on = true; spin++; setUpd(); } }, t0 = performance.now();
  if (byHand || !OK_AT[id]) turn();
  const slow = setTimeout(turn, 1500);
  try {
    const D = RAW[id] = await Nen.update(sym, byHand, loai);
    FAIL[id] = D.live ? '' : 'mới có nến đã đóng';
    if (D.live) OK_AT[id] = Date.now();
    if (id === cur()) applyNew(byHand); else dropDS(sym);
    if (byHand) flash(!D.live ? 'Chưa lấy được giá đang chạy, mới có nến đã đóng.' : D.tam ? 'Chưa vào được Binance Futures, nến mới nhất tạm tính theo giá giao ngay của Binance.' : `Đã tải lại từ Binance lúc ${hms(D.asOf + VN)}.`, true);
  } catch (e) {
    FAIL[id] = why(e);
    if (byHand) flash('Chưa lấy được giá mới: ' + FAIL[id] + '.', true);
  }
  clearTimeout(slow);
  if (on) setTimeout(() => { spin--; setUpd(); }, byHand ? Math.max(0, 800 - (performance.now() - t0)) : 0);   // bấm tay thì xoay ít nhất một vòng cho thấy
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
function applyNew(again) {   // đưa nến mới lấy lên biểu đồ; again (bấm nút tải lại): dựng lại cả biểu đồ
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
  syncEn();
}
function lastBar() {   // chỉ nến cuối đổi giá, hoặc có thêm nến mới: vẽ lại từ nến cuối cũ trở đi, không dựng lại nên không nháy, không mất chỗ đang xem
  const wide = fmtP(V.D.c[V.D.N - 1]).length, n0 = V.n, all = shown() === n0;   // đang phát lại thì nến cuối chưa hiện
  V = makeView();
  if (all) { for (const { s, k } of SER) for (let i = n0 - 1; i < V.n; i++) s.update(V.arr[k][i]); updLastPL(); syncMarks(); }
  updLegends(crossI); syncReplay(); syncEn();
  if (fmtP(V.D.c[V.D.N - 1]).length !== wide) remeasureAxes(timeAuto);   // giá thêm hoặc bớt một chữ số: đo lại bề rộng trục giá
}
function setUpd() {   // dòng trên cùng: biểu đồ đã có tới nến ngày nào, giá lấy lúc mấy giờ (giờ Việt Nam)
  const id = cur(), R0 = RAW[id], el = $('#updTx'), box = $('#upd');
  box.classList.toggle('busy', spin > 0);
  el.textContent = '';
  if (!R0) return;
  const last = R0.t[R0.N - 1] + lech(), p = dt(last), a = R0.asOf, s = a + VN;
  const bad = !!FAIL[id] && Date.now() - (OK_AT[id] || 0) > 15e3, tam = R0.tam && R0.live;   // rớt mạng vài giây thì chưa báo
  box.classList.toggle('warn', bad || tam);
  el.append(mk('span', 'lf', 'Cập nhật tới ngày '), mk('span', 'sf', 'Tới '), mk('b', '', `${pad(p.d)}/${pad(p.m)}/${p.y}`));
  if (!bad && !OK_AT[id]) el.append(mk('span', '', ' · đang lấy giá mới'));
  else if (bad) el.append(mk('span', 'late', ' · chưa có giá mới'));
  else if (tam) el.append(mk('span', 'late', ' · giá tạm tính'));
  else el.append(mk('span', '', ` · ${hms(s)}`));
  box.title = `${SY().name}: nến mới nhất là ${nho(S.tf) ? hm(last) + ' ' : ''}${dmy(last)}${R0.forming ? ' (đang chạy)' : ' (đã đóng)'}${a ? `, giá lúc ${hms(s)} ngày ${dmy(s)} giờ Việt Nam` : ''}. ${bad ? 'Chưa lấy được giá mới: ' + FAIL[id] + '. ' : tam ? 'Chưa vào được Binance Futures, nến mới nhất tạm tính theo giá giao ngay của Binance. ' : ''}Bấm để tải lại biểu đồ.`;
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
  for (const k of ['bg', 'ink', 'mute', 'line', 'grid', 'acc', 'up', 'down', 'cup', 'cdn', 'edge', 'lineC', 'sma1', 'sma2', 'rsi', 'rsima', 'hup', 'hdn', 'amber', 'dblue', 'xlab', 'yband', 'chu', 'chd', 'che', 'ent', 'e13', 'iup', 'idn', 'ib', 'ml']) C[k] = cv(k);
  C.hUp = C.hup; C.hUpL = rgba(C.hup, .4); C.hDn = C.hdn; C.hDnL = rgba(C.hdn, .4);
  C.vUp = rgba(C.up, .35); C.vDn = rgba(C.down, .35);
  C.im = { 1: C.iup, 0: C.ib, '-1': C.idn };   // ba màu của Impulse
  C.dw = { blue: C.dblue, red: C.down, amber: C.amber, teal: C.up, ink: C.ink };
}

/* ---------- dữ liệu hiển thị cho khung đang chọn ---------- */
let V = null;
function makeView() {
  const D = getD(S.sym, S.tf), st = D.start, n = D.N - st;
  const raw = { sma1: sma(D.c, S.p.sma[0]), sma2: sma(D.c, S.p.sma[1]), rsi: rsi(D.c, S.p.rsi) };
  if (S.o.ma !== 'none') raw.rsima = S.o.ma === 'ema' ? ema(raw.rsi, S.o.maLen) : smaSkip(raw.rsi, S.o.maLen);
  for (const k of MK) raw[k] = macd(D.c, S.p[k]);
  Object.assign(raw, { e13: ema(D.c, EL.f), imp: impulseArr(D.c), big: impulseUp(D, S.tf) });
  const T = new Array(n), arr = {}, tz = lech();   // T: giờ đưa cho thư viện vẽ; nến nhỏ cộng sẵn 7 giờ để vạch chia ngày rơi đúng nửa đêm giờ Việt Nam
  for (let i = 0; i < n; i++) T[i] = D.t[st + i] + tz;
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
  arr.sma1 = line(raw.sma1); arr.sma2 = line(raw.sma2); arr.e13 = line(raw.e13); arr.rsi = line(raw.rsi);
  // kênh ATR: EMA ± 1, 2, 3 ATR; chấm SL của nến j tính từ nến j − 1 (biết trước khi nến j mở, không nhìn trước tương lai)
  const N = D.N, ce = ema(D.c, S.p.atr[0]), ca = atrW(D, S.p.atr[1]), da = atrW(D, S.p.sl[1]), K = S.p.sl[0];
  const dotS = new Float64Array(N).fill(NaN), dotL = new Float64Array(N).fill(NaN);
  for (let j = 1; j < N; j++) { const a = da[j - 1]; if (a === a) { dotS[j] = D.c[j - 1] + K * a; const lo = D.c[j - 1] - K * a; if (lo > 0) dotL[j] = lo; } }
  Object.assign(raw, { ce, ca, dotS, dotL, sa: da });
  // mức kênh từ 0 trở xuống thì không vẽ (khung tháng: 3 ATR có lúc lớn hơn cả EMA), vì giá không thể tới đó
  for (const k of CH) { const r = new Float64Array(N); for (let j = 0; j < N; j++) { const x = ce[j] + k * ca[j]; r[j] = x > 0 ? x : NaN; } arr['ch' + k] = line(r); }
  arr.dotS = line(dotS); arr.dotL = line(dotL);
  // Entry theo Elder: chấm ở mức chờ của từng nến có kế hoạch (chuỗi chỉ vẽ chấm, không nối đường, nên đoạn đứng ngoài để trống)
  raw.en = elder(D, S.tf, ce, ca, da, raw.imp, raw.big);
  arr.ent = line(raw.en.E);
  raw.pk = S.sym === 'btc' && S.tf === '1d' ? phanKy(D) : null;   // lệnh phân kỳ: chỉ BTC khung ngày
  if (raw.rsima) arr.rsima = line(raw.rsima);
  // nến chứa ngày 1/1 của mỗi năm (khung tuần: nến tuần có ngày 1/1 nằm trong; khung tháng: nến tháng 1)
  const years = [];   // khung nhỏ thì không đánh dấu
  for (let i = 0; i < n && !tz; i++) { const end = barEnd(T[i], S.tf), t1 = Date.UTC(dt(end - 1).y, 0, 1) / 1000; if (T[i] <= t1 && t1 < end) years.push(i); }
  for (const k of MK) {
    const { h } = raw[k], hs = new Array(n);
    for (let i = 0; i < n; i++) {
      const j = st + i, v = h[j], pv = h[j - 1];
      hs[i] = v === v ? { time: T[i], value: v, color: v >= 0 ? (v >= pv || pv !== pv ? C.hUp : C.hUpL) : (v < pv || pv !== pv ? C.hDn : C.hDnL) } : { time: T[i] };
    }
    arr[k + 'h'] = hs;
    arr[k + 'l'] = line(raw[k].m.map(x => x / ML));
  }
  return { D, n, st, T, times: D.t.slice(st), arr, raw, years };
}

/* ---------- chuyển đổi thời gian/giá sang toạ độ ---------- */
function tToL(t) {
  const T = V.times, n = T.length, sec = TFS[S.tf].sec;
  if (t <= T[0]) return (t - T[0]) / sec;
  if (t >= T[n - 1]) return n - 1 + (t - T[n - 1]) / sec;
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (T[mid] <= t) lo = mid; else hi = mid; }
  return lo + (t - T[lo]) / (T[hi] - T[lo]);
}
function lToT(l) {
  const T = V.times, n = T.length, sec = TFS[S.tf].sec;
  if (l <= 0) return T[0] + l * sec;
  if (l >= n - 1) return T[n - 1] + (l - (n - 1)) * sec;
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
  return [V.raw[key].h[j], 0, S.show.ml ? V.raw[key].m[j] / ML : NaN];
}
function toPoint(key, x, y, ord) {   // ord: điểm của công cụ Lệnh (nam châm bám cả kênh ATR, chấm SL; làm tròn theo bước giá)
  const P = paneBy(key), l = lOfX(x);
  if (!P || l == null) return null;
  const li = Math.round(l), n = shown(), lj = ord ? clamp(li, 0, n - 1) : li;
  let p = P.s.coordinateToPrice(y);
  if (p == null) return null;
  if (S.magnet && lj >= 0 && lj < n) {
    let best = p, bd = Infinity;
    for (const q of (ord ? orderSnaps(V.st + lj) : snapValues(key, V.st + lj))) { if (q !== q) continue; const yy = P.s.priceToCoordinate(q); if (yy != null && Math.abs(yy - y) < bd) { bd = Math.abs(yy - y); best = q; } }
    p = best;
  }
  return { t: lToT(li), p: ord ? tick(+p) : +p };
}

/* ---------- lớp vẽ hình (mỗi ô một lớp, gắn vào chuỗi mốc của ô đó) ---------- */
let tool = 'cursor', draft = null, downAt = null, drag = null, sel = null;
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
    return h ? { externalId: h.id, zOrder: 'top', cursorStyle: h.part === 'body' ? 'move' : ORD_PARTS.includes(h.part) ? 'ns-resize' : 'grab' } : null;
  }
  priceAxisViews() { return this.key === 'price' ? orderAxis() : NOAX; }
  timeAxisViews() { return this.key === 'price' ? guideAxis() : NOAX; }
}
const ORD_PARTS = ['e', 'sl', 'tp'], NOAX = [];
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
  const w = Math.max(5, a == null || b == null ? 0 : Math.abs(b - a));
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
/* ---------- Lệnh phân kỳ MACD: nét đứt màu cam nối hai đỉnh (hai đáy) ở ô giá và ô MACD, nhãn MUA, BÁN, dòng Lệnh ở chú thích ---------- */
const coPk = () => !!V && S.show.pk && !!V.raw.pk;
const pkBo = (e, j) => e.bo >= 0 && e.bo <= j;   // tới nến j thì đã thôi chờ, không vào lệnh
const pkTam = e => V.D.forming && e.i === V.D.N - 1;   // vào ở nến đang chạy: chưa đóng nến nên chưa chắc
const pkCham = (e, j) => e.tp.filter(m => m.j >= 0 && m.j <= j);   // các mốc chốt đã chạm tính tới nến j
const pkSL = (e, j) => pkCham(e, j).some(m => m.k >= PK.ve) ? e.E : e.S;   // SL phải để từ sau nến j
let pkO = [];   // các nhãn đang thấy { e, x, y, w }, để biết bấm trúng nhãn nào
// Thứ che ở ô giá: [các dòng chú thích che tới x nào, tới y nào, bảng ATR che từ x nào, tới y nào]; chỉ đo lúc không trỏ nến nào, để trục giá khỏi nhảy theo chữ
const TRONG = [0, 0, Infinity, 0];
let lgO = TRONG;
function lgDo() {
  const g = $('#wrap').getBoundingClientRect(), o = [...TRONG];
  for (const x of LG[0].el.children) {
    const r = x.getBoundingClientRect(), p = Math.round(r.right - g.left), d = Math.round(r.bottom - g.top);
    if (!r.height) continue;
    if (x.tagName === 'TABLE') { o[2] = Math.round(r.left - g.left); o[3] = d; } else { o[0] = Math.max(o[0], p); o[1] = Math.max(o[1], d); }
  }
  return o;
}
function lgSoat() {   // chú thích, bảng ATR vừa cao lên hay thấp xuống: báo thư viện tính lại trục giá, để nhãn và nến mới không nằm khuất dưới đó
  if (!cs || !LG[0] || !(coPk() || S.show.tp) || crossI != null) return;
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
    const them = (j, tren, cao) => { const i = j - V.st; if (i >= i0 && i <= i1) nhan.push({ p: f(pkGia(j, tren)), tren, cao, max: .46, t0: Math.max(1, x0 + i * w - 22 < lgO[0] ? lgO[1] + 2 : 0, x0 + i * w + 22 > lgO[2] ? lgO[3] + 2 : 0) }); };
    if (coPk()) for (const e of V.raw.pk.ds) {
      if (e.i >= 0) them(e.i, e.ch < 0, 9 + PILL_H);
      if (e.out === 'SL') them(e.x, e.ch < 0, (w >= 3 ? 22 + PILL_H / 2 : 11) + ((e.x - e.i) * w < 20 + PK_SL ? 9 + PILL_H : 0));
    }
    let cao = -Infinity;   // nến cao nhất trong những nến nằm sau bảng ATR
    for (let i = Math.max(i0, Math.ceil((lgO[2] - x0) / w - .5)); i <= i1; i++) cao = Math.max(cao, f(pkGia(V.st + i, true)));
    if (cao > -Infinity) nhan.push({ p: cao, tren: true, cao: 3, max: .36, t0: lgO[3] });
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
const pkTrung = (x, y, d = 5 * TOUCH) => pkO.find(q => Math.abs(x - q.x) <= q.w / 2 + d && Math.abs(y - q.y) <= PILL_H / 2 + d);
function paintPk(ctx, size, key) {
  const Q = chart && coPk() ? paneBy(key) : null, x0 = Q ? xOfL(0) : null;
  if (x0 == null || (key !== 'price' && S.p[key].join() !== EL.mp.join())) return;   // ô MACD đang đặt thông số khác thì cột không phải cột của luật
  const w = xOfL(1) - x0, a = key === 'price' ? V.D.c : V.raw[key].h, j = V.st + shown() - 1, trai = x0 - w / 2;
  ctx.lineWidth = 1.5; ctx.setLineDash([5, 3]); ctx.strokeStyle = C.amber;   // mua hay bán đều màu cam (thầy dặn 29/12/2026)
  for (const e of V.raw.pk.ds) {
    if (e.t > j || pkBo(e, j)) continue;
    const [u, v] = key === 'price' ? [e.A, e.C] : [e.hA, e.hC], xv = x0 + (v - V.st) * w, yv = Q.s.priceToCoordinate(a[v]);
    let xu = x0 + (u - V.st) * w, yu = Q.s.priceToCoordinate(a[u]);
    if (yu == null || yv == null || xv < 0 || xu > size.width) continue;
    if (xu < trai) { yu += (yv - yu) * (trai - xu) / (xv - xu); xu = trai; }   // đầu trước nằm ở nến không hiện nữa: chỉ vẽ từ nến đầu tiên
    ctx.beginPath(); ctx.moveTo(xu, yu); ctx.lineTo(xv, yv); ctx.stroke();
  }
  ctx.setLineDash([]);
}
function paintPkNhan(ctx, size) {   // nhãn MUA, BÁN có mũi nhọn chỉ vào nến vào lệnh (nến đang chạy thì nhạt, có dấu hỏi); chấm SL ở nến chạm SL. Chấm số 1, 2, 3 ở nến chạm TP thầy bảo bỏ 29/12/2026: xem ở bảng ATR
  pkO = [];
  const x0 = chart && coPk() ? xOfL(0) : null;
  if (x0 == null) return;
  const w = xOfL(1) - x0, j = V.st + shown() - 1, xOf = k => x0 + (k - V.st) * w, thay = x => x > -20 && x < size.width + 20;
  const yOf = (k, tren) => cs.priceToCoordinate(pkGia(k, tren));
  const vao = V.raw.pk.ds.filter(e => e.i >= 0 && e.i <= j);
  for (const e of vao) {
    const x = xOf(e.i), y = thay(x) ? yOf(e.i, e.ch < 0) : null, d = e.ch;   // mua: nhãn dưới nến
    if (y == null) continue;
    const t = (e.ch > 0 ? 'MUA' : 'BÁN') + (pkTam(e) ? '?' : ''), y1 = y + d * 4, col = e.ch > 0 ? C.up : C.down;
    ctx.font = PILL_FONT;
    const r = ctx.measureText(t).width + 12, xn = clamp(x, r / 2 + 1, size.width - r / 2 - 1), yn = y1 + d * (5 + PILL_H / 2);
    ctx.globalAlpha = pkTam(e) ? .6 : 1;
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x, y1); ctx.lineTo(x - 5, y1 + d * 6); ctx.lineTo(x + 5, y1 + d * 6); ctx.closePath(); ctx.fill();
    pill(ctx, t, xn, yn, col, '#ffffff', 'center');
    ctx.globalAlpha = 1;
    pkO.push({ e, x: xn, y: yn, w: r, d });
  }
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
function pkKe(e) {   // bấm vào nhãn MUA, BÁN: kể lại lệnh đó
  const D = V.D, j = V.st + shown() - 1, l = pkLoi(e), ngay = k => { const p = dt(D.t[k]); return `${p.d}/${p.m}`; };
  let dau = `${e.ch > 0 ? 'Mua' : 'Bán'} ${dmy(D.t[e.i])} ở ${fmtL(e.E)}, SL ${fmtL(e.S)}.`;
  if (pkTam(e)) return dau + ' Nến chưa đóng, chưa chắc.';
  const tp = pkCham(e, j).map(m => `TP${m.k} ${ngay(m.j)} ở ${fmtL(m.g)}`);
  if (tp.length) dau += ` ${tp.join(', ')}.`;
  if (e.x < 0 || e.x > j) return dau + (pkSL(e, j) === e.S ? ' Đang giữ.' : ' Đang giữ, SL đã về giá vào.');
  if (e.out !== 'TP') dau += ` ${e.out === 'SL' ? 'Chạm SL' : 'Phần còn lại về giá vào'} ${ngay(e.x)}.`;
  return `${dau} Cả lệnh ${l > 0 ? 'lời' : 'lỗ'} ${fmt(Math.abs(l * 100), 1)}%.`;
}
function pkNoi(j, b, s, t) {   // dòng Lệnh ở nến j: vào, đang giữ, vừa xong, đang chờ, hay chưa có gì
  const { ds, lv, tu } = V.raw.pk, D = V.D, e = lv[j] < 0 ? null : ds[lv[j]], chay = D.forming && j === D.N - 1;
  const so = (nhan, x, cls) => [mk('span', 'k', nhan + '\u00a0'), mk('em', cls, fmtL(x))];   // dấu cách không ngắt: xuống dòng thì nhãn đi cùng số
  t.replaceChildren();
  b.className = e ? e.ch > 0 ? 'pos' : 'neg' : '';
  b.parentNode.classList.toggle('trong', !e);   // chưa có gì thì màn hẹp cất dòng này cho đỡ che nến
  if (!e) {
    const g = ds.filter(q => q.x >= 0 && q.x < j).pop(), l = g && pkLoi(g);
    b.textContent = '';
    s.replaceChildren(mk('span', 'k', 'chưa có chỗ đủ luật'));
    if (g) s.append(mk('span', 'k x', ` · gần nhất: ${g.ch > 0 ? 'mua' : 'bán'} ${dmy(D.t[g.i])}, ${l > 0 ? 'lời' : 'lỗ'} ${fmt(Math.abs(l * 100), 1)}%`));
    return;
  }
  const mui = e.ch > 0 ? '▲ ' : '▼ ', ten = e.ch > 0 ? 'mua' : 'bán', Ten = e.ch > 0 ? 'Mua' : 'Bán';
  if (e.i < 0 || j < e.i) {
    const con = e.t + PK.cho - j + (chay ? 1 : 0);   // nến đang chạy thì còn tính cả nó
    b.textContent = con ? mui + 'Chờ ' + ten : mui + 'Thôi chờ ' + ten;
    const k = mk('span', 'k'), tuan = `tuần còn ${IM_TEN[tu[j]]}`;   // chữ mang lớp x thì màn hẹp cất đi cho vừa một dòng
    if (chay && j === e.t) k.append('nếu đóng nến như lúc này', mk('span', 'x', '; nến ' + tuan)); else k.append(mk('span', 'x', 'nến '), tuan + (con ? `, chờ thêm ${con} nến` : `, đã đủ ${PK.cho} nến`));
    s.replaceChildren(k);
    return;
  }
  const cham = pkCham(e, j), moi = cham.filter(m => m.j === j), sl = pkSL(e, j);   // moi: mốc vừa chạm ở nến này
  if (!S.show.tp && j !== e.x && !(chay && j === e.i)) t.append(...e.tp.slice(cham.length).flatMap(m => [' ', ...so('TP' + m.k, m.g, 'c-chu')]));   // các mốc còn chờ (bảng ATR đang hiện thì đã ghi ở đó); màn hẹp thì xuống dòng thành một cụm
  if (j === e.i) {
    b.textContent = mui + (chay ? `${Ten} nếu đóng nến như lúc này` : `${Ten} ${fmtL(e.E)}`);
    s.replaceChildren(...so('SL', e.S, 'c-chd'));
  } else if (j === e.x) {
    const l = pkLoi(e);
    b.textContent = mui + (e.out === 'TP' ? `Chạm TP${moi.at(-1).k}, xong lệnh ${ten}` : `${Ten} ${e.out === 'SL' ? 'chạm SL' : 'về giá vào'} ${fmtL(e.X)}`);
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
  ghi(0, ['ATR'], [e ? `TP ${e.ch > 0 ? 'mua' : 'bán'} ${ngay.d}/${ngay.m}` : 'TP mua'], ['TP bán']);
  o[0][1].colSpan = e ? 2 : 1; o[0][2].hidden = !!e;
  for (const k of [1, 2, 3]) {
    const m = e && e.tp.find(m => m.k === k), cham = !!m && m.j >= 0 && m.j <= j;
    if (e) ghi(k, [(e.ch > 0 ? '+' : '−') + k], [m ? fmtLv(m.g) : '–', e.ch > 0 ? 'c-chu' : 'c-chd'], [cham ? '✓' : m ? m.p + '%' : '']);
    else ghi(k, ['±' + k], [fmtLv(ce[j] + k * ca[j]), 'c-chu'], [fmtLv(ce[j] - k * ca[j]), 'c-chd']);
    o[k][0].parentNode.classList.toggle('roi', cham);
  }
}
function syncPk() {   // Hướng dẫn: kết quả của luật trên BTC khung ngày, đang xem mã nào, khung nào cũng vậy
  const el = $('#helpPk'), co = V && RAW.btc;
  if ($('#pHelp').hidden) return;
  el.hidden = !co;
  if (!co) return;
  const D = getD('btc', '1d'), a = (V.raw.pk || phanKy(D)).ds.filter(e => e.i >= 0 && e.i < (D.forming ? D.N - 1 : D.N)), z = a.filter(e => e.x >= 0), loi = z.filter(e => pkLoi(e) > 0).length;
  el.textContent = `Tính từ ${dmy(START)} tới ${dmy(D.t[D.N - 1])}: ${z.length} lệnh đã xong, ${loi} lời, ${z.length - loi} lỗ` + (a.length > z.length ? `, còn ${a.length - z.length} lệnh đang giữ` : '') + '. Đây là số trên giá cũ, lệnh còn ít, không có nghĩa là lần sau cũng lời.';
}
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
/* ---------- công cụ Lệnh: Entry, SL, TP như công cụ vị thế của TradingView, khối lượng tính theo số tiền chịu rủi ro ---------- */
const tick = p => { const k = SY().inv; return Math.round(p * k) / k; };   // làm tròn theo bước giá: BTCUSDT.P 0,1; XAUUSDT.P 0,01
function ordTP(d) {   // TP kéo tay thì giữ (nếu còn nằm đúng phía); chưa kéo thì đặt cách Entry rr lần khoảng rủi ro
  const e = d.a.p, sl = d.b.p;
  if (d.tp != null && (sl < e ? d.tp > e : d.tp < e)) return d.tp;
  return tick(e + (e - sl) * S.p.rr);
}
function ordInfo(d) {
  const e = d.a.p, sl = d.b.p, tp = ordTP(d), risk = Math.abs(e - sl), qty = risk > 0 ? S.p.risk / risk : 0;
  return { e, sl, tp, risk, long: sl < e, qty, r: risk > 0 ? Math.abs(tp - e) / risk : 0, notional: qty * e };
}
function ordAtr(d) {   // ATR của chấm SL (mặc định ATR 26) ở nến trước nến đặt lệnh, để ghi SL cách Entry bao nhiêu ATR như chấm SL
  const k = clamp(Math.round(tToL(d.a.t)) - 1, 0, shown() - 1), a = V.raw.sa[V.st + k];
  return a === a && a > 0 ? a : null;
}
const fmtR = r => (Math.abs(r - Math.round(r)) < 0.05 ? String(Math.round(r)) : fmt(r, 1)) + 'R';
function orderSnaps(j) {   // nam châm của công cụ Lệnh: giá mở, cao, thấp, đóng, các mức kênh ATR, chấm SL, chấm Entry đang hiện
  const D = V.D, out = [D.o[j], D.h[j], D.l[j], D.c[j]];
  if (S.show.atr) { const e = V.raw.ce[j], a = V.raw.ca[j]; for (const k of CH) out.push(e + k * a); }
  if (S.show.e13) out.push(V.raw.e13[j]);
  if (S.show.dots) { if (S.o.side !== 'long') out.push(V.raw.dotS[j]); if (S.o.side !== 'short') out.push(V.raw.dotL[j]); }
  if (S.show.en) { const x = V.raw.en.E[j]; if (x === x) out.push(x); }
  return out;
}
/* ---------- Entry theo Elder: kế hoạch từng nến, mũi tên Mua, Bán ở nến lệnh chờ khớp; bấm mũi tên hoặc nút Vẽ lệnh để vẽ lệnh ---------- */
function enPlan(j) {   // kế hoạch của nến j: chiều, giá vào (mức chờ, hoặc giá mở cửa nếu nến mở cửa đã vượt mức chờ), SL, TP, lời gấp mấy lần lỗ
  const E = V && V.raw.en, s = E ? E.sd[j] : 0;
  if (!s) return null;
  const lim = E.E[j], o = V.D.o[j], gap = s > 0 ? o <= lim : o >= lim, e = gap ? o : lim, r = E.rk[j];
  return { s, long: s > 0, lim, gap, e, sl: e - s * r, tp: E.tp[j], rr: s * (E.tp[j] - e) / r };
}
const EN_WHY = ['', 'chưa đủ số liệu', 'Đứng ngoài: EMA 26 %H đi lên nhưng Impulse %H đỏ', 'Đứng ngoài: EMA 26 %H đi xuống nhưng Impulse %H xanh lá', 'Đứng ngoài: EMA 26 %H đi ngang', 'Chưa mua: Impulse nến trước đỏ', 'Chưa bán: Impulse nến trước xanh lá', 'Khung này chỉ để xem hướng; Entry xem ở ' + EN_TF];
const enWhy = j => { const E = V.raw.en; return EN_WHY[E.why[j]].replace(/%H/g, E.up ? TFS[E.up].name : ''); };
function drawOrder(t, e, sl, tp, msg) {   // thay lệnh đang có bằng lệnh mới, TP đặt sẵn ở đường kênh
  setTool('cursor');
  const d = { id: uid(), type: 'order', pane: 'price', a: { t, p: tick(e) }, b: { t, p: tick(sl) }, tp: tick(tp), color: 'blue' };
  if (d.a.p === d.b.p) return;
  pushHist(); drawings = drawings.filter(x => x.type !== 'order'); drawings.push(d); sel = d.id; saveDrawings(); syncRail(); redraw();
  flash(msg);
}
const enNote = () => `SL cách Entry ${fmtK(S.p.sl[0])} ATR ${S.p.sl[1]}, TP ở đường ±${S.p.en[0]} ATR. Kéo các đường để chỉnh.`;
function placeTrade(k) {   // vẽ lại lệnh đã khớp thứ k (bấm vào mũi tên)
  if (!V || !chart) return;
  const tr = V.raw.en.trades[k];
  if (!tr) return;
  drawOrder(V.D.t[tr.j], tr.e, tr.sl, tr.tp, `Đã vẽ lệnh ${tr.sd > 0 ? 'mua' : 'bán'} khớp ${barLabel(V.D.t[tr.j]).toLowerCase()} ở ${fmtL(tr.e)}, lời gấp ${fmtK(Math.round(tr.rr * 10) / 10)} lần lỗ. ${enNote()}`);
}
function placePlan() {   // nút Vẽ lệnh: kế hoạch của nến mới nhất (đang phát lại thì nến đang phát tới)
  if (!V) return;
  const j = V.st + shown() - 1, s = enPlan(j);
  if (!s) { flash(enWhy(j) + '.'); return; }
  drawOrder(V.D.t[j], s.e, s.sl, s.tp, `Đã vẽ kế hoạch ${s.long ? 'mua' : 'bán'} của ${barLabel(V.D.t[j]).toLowerCase()}: ${s.gap ? 'giá mở cửa đã qua mức chờ nên Entry là giá mở cửa' : 'Entry là mức chờ'} ${fmtL(s.e)}. ${enNote()}`);
}
let mks = null;
function syncMarks() {   // mũi tên Mua, Bán ở nến lệnh chờ khớp, chấm TP hoặc SL ở nến lệnh kết thúc; chỉ tính các nến đang hiện (phát lại không lộ tương lai)
  if (!mks || !V) return;
  const n = shown(), st = V.st, out = [];
  for (let k = 0; k < V.raw.en.trades.length; k++) {
    const tr = V.raw.en.trades[k], i = tr.j - st, x = tr.x - st, up = tr.sd > 0;
    if (i >= n) break;
    if (i >= 0) out.push({ time: V.T[i], position: up ? 'belowBar' : 'aboveBar', shape: up ? 'arrowUp' : 'arrowDown', color: up ? C.up : C.down, text: up ? 'Mua' : 'Bán', size: 1.25, id: 'en:' + k });
    if (tr.x >= 0 && x >= 0 && x < n) { const win = tr.out === 'TP'; out.push({ time: V.T[x], position: win === up ? 'aboveBar' : 'belowBar', shape: 'circle', color: win ? C.up : C.down, text: tr.out, size: 0.6, id: 'ex:' + k }); }
  }
  mks.setMarkers(out);
}
function onChartClick(p) {   // bấm vào nhãn MUA, BÁN của lệnh phân kỳ: kể lại lệnh đó; bấm vào mũi tên (hoặc chữ Mua, Bán cạnh nó) của Entry: vẽ lại lệnh đó. Bấm đâu trên biểu đồ thì vạch của ngày đã chọn cũng mất
  boMoc();
  if (AN || tool !== 'cursor' || R.picking || drag || !p || !p.point || p.logical == null || (p.paneIndex || 0) !== 0) return;
  const q = coPk() && pkTrung(p.point.x, p.point.y);
  if (q) { flash(pkKe(q.e), false, 7000); return; }
  if (!mks) return;
  const i = Math.round(p.logical), j = V.st + i;
  if (i < 0 || i >= shown()) return;
  const k = V.raw.en.fill[j];
  if (k < 0) return;
  const d = V.raw.en.trades[k].sd, y = cs.priceToCoordinate(S.type === 'line' ? V.D.c[j] : d > 0 ? V.D.l[j] : V.D.h[j]);   // biểu đồ đường: mũi tên bám giá đóng cửa
  if (y == null) return;
  const dy = d > 0 ? p.point.y - y : y - p.point.y;
  if (dy > -4 && dy < 46) placeTrade(k);
}
function paintOrder(ctx, size, d, on) {
  const P = paneBy('price');
  if (!P) return;
  const I = ordInfo(d), yE = P.s.priceToCoordinate(I.e), yS = P.s.priceToCoordinate(I.sl), yT = P.s.priceToCoordinate(I.tp), xs = xOfL(tToL(d.a.t));
  if (yE == null || yS == null || yT == null || xs == null) return;
  const x1 = size.width, x0 = clamp(Math.round(xs), 0, x1 - 24);
  ctx.fillStyle = rgba(C.down, on ? .2 : .13); ctx.fillRect(x0, Math.min(yE, yS), x1 - x0, Math.abs(yS - yE));
  ctx.fillStyle = rgba(C.up, on ? .2 : .13); ctx.fillRect(x0, Math.min(yE, yT), x1 - x0, Math.abs(yT - yE));
  const hl = (y, col) => { ctx.strokeStyle = col; ctx.lineWidth = on ? 2 : 1.5; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke(); };
  hl(yT, C.up); hl(yS, C.down); hl(yE, C.mute);
  if (I.risk <= 0) return;
  const narrow = size.width < 560, a = ordAtr(d), od = SY().od;
  const labs = [
    { y: yT, bg: C.up, t: `TP ${fmt(I.tp, od)} (${pct((I.tp - I.e) / I.e)}) · +${fmtU(S.p.risk * I.r)} USDT · ${fmtR(I.r)}` },
    { y: yE, bg: C.xlab, t: `${I.long ? 'MUA' : 'BÁN'} ${fmt(I.e, od)} · ${fmtQ(I.qty)} ${SY().unit}${narrow ? '' : ` ≈ ${fmtU(I.notional)} USDT`}` },
    { y: yS, bg: C.down, t: `SL ${fmt(I.sl, od)} (${pct((I.sl - I.e) / I.e)}${a && !narrow ? ` · ${fmt(I.risk / a, 1)} ATR ${S.p.sl[1]}` : ''}) · −${fmtU(S.p.risk)} USDT` }
  ].sort((u, v) => u.y - v.y);
  const gap = PILL_H + 2;   // nhãn sát nhau thì đẩy ra cho khỏi đè
  for (let k = 1; k < 3; k++) if (labs[k].y - labs[k - 1].y < gap) labs[k].y = labs[k - 1].y + gap;
  const over = labs[2].y - (size.height - PILL_H / 2 - 1);
  if (over > 0) for (const L of labs) L.y -= over;
  if (on) for (const [y, col] of [[yT, C.up], [yE, C.mute], [yS, C.down]]) knob(ctx, x0 + 10, y, col);
  for (const L of labs) pill(ctx, L.t, x1 - 4, clamp(L.y, PILL_H / 2 + 1, size.height - PILL_H / 2 - 1), L.bg, '#ffffff', 'right');
}
function orderAxis() {   // nhãn giá TP, Entry, SL trên trục giá, như TradingView
  const d = draft && draft.type === 'order' ? draft : drawings.find(x => x.type === 'order'), P = paneBy('price');
  if (!d || !P || !V || !chart) return NOAX;
  const I = ordInfo(d);
  if (I.risk <= 0) return NOAX;
  const v = (p, col) => ({ coordinate: () => { const y = P.s.priceToCoordinate(p); return y == null ? -1e4 : y; }, text: () => fmtP(p), textColor: () => '#ffffff', backColor: () => col });
  return [v(I.tp, C.up), v(I.e, C.xlab), v(I.sl, C.down)];
}
const colOf = d => C.dw[d.color] || C.dblue;
/* Đường dóng: đang vẽ hoặc đang kéo đường thẳng, mũi tên thì mỗi đầu có một đường nét đứt dọc chạy qua mọi ô, đúng giữa nến ở đầu đó,
   để so với nến, MACD, RSI cùng ngày. Đầu đang theo tay (on) thì rõ và có nhãn ngày ở trục thời gian, đầu đứng yên thì mờ.
   Không vẽ, không kéo gì thì là vạch ở nến của ngày vừa chọn trên lịch (nếu có). */
function guides() {
  const d = draft || (drag && (drag.moved || drag.touch) ? byId(drag.id) : null);
  if (!V || !chart) return [];
  if (!d || (d.type !== 'line' && d.type !== 'arrow')) return mocI < 0 ? [] : [{ l: mocI, x: xOfL(mocI), on: true, col: C.acc }].filter(g => g.x != null);
  const part = draft ? 'b' : drag.part, one = d.a.t === d.b.t;
  return (one ? ['b'] : ['a', 'b']).map(k => { const l = tToL(d[k].t); return { l, x: xOfL(l), on: one || part === 'body' || part === k, col: colOf(d) }; }).filter(g => g.x != null);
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
    const col = colOf(d), on = d.id === sel || d === draft;
    ctx.save();
    if (d.type === 'order') { paintOrder(ctx, size, d, on); ctx.restore(); continue; }
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = d.w + (on ? .5 : 0); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (d.type === 'hline') {
      const y = P.s.priceToCoordinate(d.a.p);
      if (y != null) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(size.width, y); ctx.stroke();
        pill(ctx, P.f(d.a.p), size.width - 4, y, col, C.bg, 'right');
        if (on) knob(ctx, size.width / 2, y, col);
      }
    } else {
      const A = xy(d.a, key), B = xy(d.b, key);
      if (A && B) {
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
        if (on) { knob(ctx, A.x, A.y, col); knob(ctx, B.x, B.y, col); }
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
  const nhan = key === 'price' && coPk() && pkTrung(x, y, 0);   // bấm đúng lên nhãn MUA, BÁN thì là bấm nhãn, trừ hình đang chọn
  for (let i = drawings.length - 1; i >= 0; i--) {
    const d = drawings[i];
    if (d.pane !== key || khuat(d) || (nhan && d.id !== sel)) continue;
    if (d.type === 'order') {
      const I = ordInfo(d), yE = S0.s.priceToCoordinate(I.e), yS = S0.s.priceToCoordinate(I.sl), yT = S0.s.priceToCoordinate(I.tp), xs = xOfL(tToL(d.a.t));
      if (yE == null || yS == null || yT == null || xs == null || x < Math.min(Math.max(0, xs), P0w(key) - 24) - 6) continue;
      if (Math.abs(y - yS) <= 6 * TOUCH) return { id: d.id, part: 'sl' };
      if (Math.abs(y - yT) <= 6 * TOUCH) return { id: d.id, part: 'tp' };
      if (Math.abs(y - yE) <= 6 * TOUCH) return { id: d.id, part: 'e' };
      if (d.id === sel && y > Math.min(yS, yT) && y < Math.max(yS, yT)) return { id: d.id, part: 'body' };
      continue;
    }
    if (d.type === 'hline') { const yy = S0.s.priceToCoordinate(d.a.p); if (yy != null && Math.abs(yy - y) <= 6 * TOUCH + d.w / 2 - 1) return { id: d.id, part: 'body' }; continue; }
    const A = xy(d.a, key), B = xy(d.b, key);
    if (!A || !B) continue;
    if (Math.hypot(A.x - x, A.y - y) <= 9 * TOUCH) return { id: d.id, part: 'a' };
    if (Math.hypot(B.x - x, B.y - y) <= 9 * TOUCH) return { id: d.id, part: 'b' };
    if (segDist(P, A, B) <= 6 * TOUCH + d.w / 2 - 1) return { id: d.id, part: 'body' };
  }
  return null;
}
const byId = id => drawings.find(d => d.id === id);
const khuat = d => (d.type === 'line' || d.type === 'arrow') && d.a.t < START && d.b.t < START;   // nằm trọn trong những năm app không hiện nữa: vẫn lưu, chỉ không vẽ ra
const P0w = key => { const P = paneBy(key); return P && chart ? chart.paneSize(P.idx).width : 0; };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
function pushHist(snap) { hist.push(snap || JSON.stringify(drawings)); if (hist.length > 100) hist.shift(); }
function commit() {
  const d = draft;
  draft = null; downAt = null;
  if (!d) return;
  if (d.type === 'order') {
    const P = paneBy('price'), yA = P && P.s.priceToCoordinate(d.a.p), yB = P && P.s.priceToCoordinate(d.b.p);
    if (yA == null || yB == null || Math.abs(yA - yB) < 3 || d.a.p === d.b.p) { setTool('cursor'); redraw(); return; }
    pushHist(); drawings = drawings.filter(x => x.type !== 'order'); drawings.push(d); sel = d.id; saveDrawings(); setTool('cursor'); redraw();
    return;
  }
  if (d.type !== 'hline') { const A = xy(d.a, d.pane), B = xy(d.b, d.pane); if (!A || !B || Math.hypot(A.x - B.x, A.y - B.y) < 3) { setTool('cursor'); redraw(); return; } }
  pushHist(); drawings.push(d); sel = d.id; saveDrawings(); setTool('cursor'); redraw();
}
function undo() { if (!hist.length) return; drawings = JSON.parse(hist.pop()); sel = null; draft = null; saveDrawings(); syncRail(); redraw(); }
function delSel() { if (!sel) return; pushHist(); drawings = drawings.filter(d => d.id !== sel); sel = null; saveDrawings(); syncRail(); redraw(); }
let clearArm = 0;
function clearAll() {
  if (!drawings.length) return;
  if (Date.now() - clearArm > 3000) { clearArm = Date.now(); flash('Bấm nút xóa tất cả lần nữa để xóa mọi hình vẽ.'); return; }
  clearArm = 0; pushHist(); drawings = []; sel = null; saveDrawings(); syncRail(); redraw(); flash('Đã xóa mọi hình vẽ. Bấm Hoàn tác nếu lỡ tay.');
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
let defRange = null;      // null: khung lúc mở trang; hoặc khoảng vừa bấm ở thanh dưới ('3m', '6m', 'ytd', '1y', '2y', 'all'; khung nhỏ: 'd1', 'd3', 'd7', 'd14', 'd30')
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
const paneName = P => P.key === 'price' ? 'ô giá' : P.key === 'rsi' ? 'ô RSI' : 'ô ' + MNAME[P.key];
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
  lastPL = null;
  chart = LWC.createChart($('#chart'), {
    autoSize: true,
    layout: { background: { type: LWC.ColorType.Solid, color: C.bg }, textColor: C.ink, fontFamily: FONT, fontSize: 12, attributionLogo: true, panes: { separatorColor: C.line, separatorHoverColor: rgba(C.acc, .18), enableResize: true } },
    grid: { vertLines: { color: C.grid }, horzLines: { color: C.grid } },
    crosshair: { mode: LWC.CrosshairMode.Normal, vertLine: { color: C.mute, style: LWC.LineStyle.LargeDashed, width: 1, labelBackgroundColor: C.xlab }, horzLine: { color: C.mute, style: LWC.LineStyle.LargeDashed, width: 1, labelBackgroundColor: C.xlab } },
    rightPriceScale: { borderColor: C.line },
    timeScale: { borderColor: C.line, timeVisible: nho(S.tf), secondsVisible: false, rightOffset: 6, barSpacing: 8, minBarSpacing: 0.1, tickMarkFormatter: tickLabel },
    localization: { locale: 'vi-VN', timeFormatter: t => barLabel(t - lech()) },
    handleScroll: { vertTouchDrag: false }
  });
  SER = [];
  if (S.show.atr) {
    // như TradingView: ±3 ATR rõ nhất, ±2 và ±1 nhạt dần, EMA tím; bản 12 vẽ mảnh hơn cho nến nổi bật, dễ đọc
    const base = { priceFormat: F_PRICE, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false };
    const look = { 3: [C.chu, 1, .85], 2: [C.chu, 1, .5], 1: [C.chu, 1, .28], 0: [C.che, 2, .8], '-1': [C.chd, 1, .28], '-2': [C.chd, 1, .5], '-3': [C.chd, 1, .85] };
    for (const k of CH) { const [col, w, al] = look[k]; SER.push({ s: chart.addSeries(LWC.LineSeries, { ...base, color: al < 1 ? rgba(col, al) : col, lineWidth: w }, 0), k: 'ch' + k }); }
  }
  if (S.show.e13) SER.push({ s: chart.addSeries(LWC.LineSeries, { color: C.e13, lineWidth: 1, priceFormat: F_PRICE, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false }, 0), k: 'e13' });
  const dot = { priceFormat: F_PRICE, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, lineVisible: false, pointMarkersVisible: true, pointMarkersRadius: 1.6 };
  if (S.show.dots) {
    if (S.o.side !== 'long') SER.push({ s: chart.addSeries(LWC.LineSeries, { ...dot, color: rgba(C.chd, .6) }, 0), k: 'dotS' });
    if (S.o.side !== 'short') SER.push({ s: chart.addSeries(LWC.LineSeries, { ...dot, color: rgba(C.chu, .7) }, 0), k: 'dotL' });
  }
  if (S.show.en && V.raw.en.up) SER.push({ s: chart.addSeries(LWC.LineSeries, { ...dot, color: C.ent, pointMarkersRadius: 2 }, 0), k: 'ent' });   // chấm Entry: xanh dương, to hơn chấm SL một chút
  if (S.type === 'line') {
    cs = chart.addSeries(LWC.LineSeries, { color: C.lineC, lineWidth: 2, priceFormat: F_PRICE, priceLineStyle: LWC.LineStyle.Dotted, crosshairMarkerRadius: 4 }, 0);
    SER.push({ s: cs, k: 'close' });
  } else {
    // nến tăng: viền đen, lõi trắng; nến giảm: viền đen, lõi đen (chế độ tối thì đảo sáng tối để còn nhìn thấy)
    cs = chart.addSeries(LWC.CandlestickSeries, { upColor: C.cup, downColor: C.cdn, borderVisible: true, borderUpColor: C.edge, borderDownColor: C.edge, wickUpColor: C.edge, wickDownColor: C.edge, priceFormat: F_PRICE, lastValueVisible: false, priceLineVisible: false }, 0);
    SER.push({ s: cs, k: 'candles' });
  }
  mks = S.show.en && V.raw.en.up ? LWC.createSeriesMarkers(cs, [], { autoScale: true }) : null;
  // Lưu ý: applyOptions trên trục 'right' của một ô cũng ghi vào tùy chọn chung của biểu đồ, nên ô tạo sau sẽ thừa hưởng.
  // Vì vậy mỗi ô MACD, RSI bên dưới phải tự đặt lại mode thường, kẻo thang log của ô giá lan sang (lỗi có tới bản 18).
  const PM = leGia();
  cs.priceScale().applyOptions({ mode: S.log ? LWC.PriceScaleMode.Logarithmic : LWC.PriceScaleMode.Normal, scaleMargins: PM });
  if (S.show.vol) {
    const v = chart.addSeries(LWC.HistogramSeries, { priceScaleId: 'vol', priceFormat: { type: 'volume' }, lastValueVisible: false, priceLineVisible: false }, 0);
    chart.priceScale('vol', 0).applyOptions({ scaleMargins: { top: 0.82, bottom: impDai().length * .03 }, visible: false });   // chừa chỗ cho dải Impulse
    SER.push({ s: v, k: 'vol' });
  }
  if (S.show.sma) {
    const common = { lineWidth: 1, priceFormat: F_PRICE, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false };
    SER.push({ s: chart.addSeries(LWC.LineSeries, { ...common, color: C.sma1 }, 0), k: 'sma1' });
    SER.push({ s: chart.addSeries(LWC.LineSeries, { ...common, color: C.sma2 }, 0), k: 'sma2' });
  }
  GIA = SER.map(x => x.k).filter(k => k !== 'vol');
  PANES = [{ key: 'price', s: cs, f: fmtP }];
  let pi = 0;
  for (const k of MK) {
    if (!S.show[k]) continue;
    pi++;
    const h = chart.addSeries(LWC.HistogramSeries, { priceFormat: F_IND, lastValueVisible: true, priceLineVisible: false }, pi);
    h.priceScale().applyOptions({ mode: LWC.PriceScaleMode.Normal, scaleMargins: PM });
    h.createPriceLine({ price: 0, color: rgba(C.mute, .5), lineWidth: 1, lineStyle: LWC.LineStyle.Dotted, axisLabelVisible: false });
    SER.push({ s: h, k: k + 'h' });
    if (S.show.ml) SER.push({ s: chart.addSeries(LWC.LineSeries, { color: C.ml, lineWidth: 1, priceFormat: F_IND, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false }, pi), k: k + 'l' });
    PANES.push({ key: k, s: h, f: fmtI });
  }
  if (S.show.rsi) {
    pi++;
    const r = chart.addSeries(LWC.LineSeries, { color: C.rsi, lineWidth: S.o.w, priceFormat: F_RSI, priceLineVisible: false, lastValueVisible: true, crosshairMarkerVisible: false, autoscaleInfoProvider: RSI_RANGE }, pi);
    r.priceScale().applyOptions({ mode: LWC.PriceScaleMode.Normal, scaleMargins: { top: 0.1, bottom: 0.1 } });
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
  for (const P of PANES) if (P.key === 'price' ? coPk() || S.show.tp : P.key === 'm' && coPk()) P.s.attachPrimitive(new PkLayer(P.key));   // sau lớp hình vẽ: nhãn MUA, BÁN nằm trên nhãn số nến của mũi tên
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
    if (r < 12) { timeAuto = true; goDefault(); } else setLR({ from: l, to: r + 6 });   // đang xem đoạn cũ mà khung mới không có nến tới đó (khung nhỏ): về mặc định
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
const NGAY = { d1: 1, d3: 3, d7: 7, d14: 14, d30: 30 };   // các khoảng của khung nhỏ, tính bằng ngày
// khung mặc định: như lúc mở app, hoặc khoảng vừa bấm ở thanh dưới
function defLR() {
  const n = shown(), kind = defRange;
  if (!kind) return { from: n - Math.min(defaultBars(), n + 2), to: n - 1 + 6 };
  if (kind === 'all') return { from: -n * 0.012 - 2, to: n - 1 + n * 0.012 + 4 };
  const last = V.times[n - 1], d = dt(last), back = { '3m': 3, '6m': 6, '1y': 12, '2y': 24 }[kind], ng = NGAY[kind];
  const t0 = ng ? last - ng * DAY : kind === 'ytd' ? Date.UTC(d.y, 0, 1) / 1000 : Date.UTC(d.y, d.m - 1 - back, d.d) / 1000;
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
  updLastPL(); syncMarks();
}
function updLastPL() {   // nhãn giá cuối: xanh nếu nến cuối tăng, đỏ nếu giảm
  if (!cs || !V || S.type !== 'candle') return;
  const n = shown(), j = V.st + n - 1, D = V.D, col = D.c[j] >= D.o[j] ? C.up : C.down;
  const o = { price: D.c[j], color: col, lineWidth: 1, lineStyle: LWC.LineStyle.Dotted, lineVisible: true, axisLabelVisible: true, axisLabelColor: col, axisLabelTextColor: '#ffffff', title: '' };
  if (lastPL) lastPL.applyOptions(o); else lastPL = cs.createPriceLine(o);
}
let crossI = null;   // nến đang trỏ (null: không trỏ nến nào, chú thích ghi nến cuối)
function onCross(p) {
  crossI = p && p.point && p.logical != null ? Math.round(p.logical) : null;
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
const gearBtn = () => { const b = lbtn('Thông số', 'gear', e => openPop('pSet', e.currentTarget)); b.classList.add('gr'); return b; };
const hideBtn = (k, name) => lbtn('Ẩn ' + name, 'x', () => setShow(k, false));
// nút con mắt: bấm để ẩn, bấm lần nữa để hiện
const eyeBtn = (k, name) => lbtn((S.show[k] ? 'Ẩn ' : 'Hiện ') + name, S.show[k] ? 'eye' : 'eyeOff', () => setShow(k, !S.show[k]));
function makeLegends(panes) {
  const box = $('#lgs');
  box.textContent = '';
  LG = [];
  for (let pi = 0; pi < panes.length; pi++) {
    const key = panes[pi].key, el = mk('div', 'lg');
    let upd;
    if (key === 'price') {
      const r1 = mk('div', 'lr'), tt = mk('span', 'tt');
      tt.append(mk('span', '', SY().name), mk('span', '', ` · ${TFS[S.tf].short}`), mk('span', S.show.tp ? 'x' : '', ' · Binance'));   // màn đứng hẹp có bảng ATR: thiếu chỗ thì phần tên khung tự cất đi
      r1.append(tt);
      let bT = null;
      if (S.show.tp) {   // bảng ATR đứng đầu để nằm ở góc phải, các dòng chú thích tự chạy quanh nó
        const t = mk('table', 'bt');
        bT = [0, 1, 2, 3].map(r => { const tr = mk('tr'), o = [0, 1, 2].map(c => mk(r && c ? 'td' : 'th')); tr.append(...o); t.append(tr); return o; });
        el.classList.add('cb'); el.append(t);
      }
      // nút thu gọn (ngay sau tên mã, trước các con số để không bị đẩy xuống dòng): chỉ giữ dòng giá, dòng Lệnh, dòng Impulse và dòng Entry (nếu đang bật),
      // ẩn các dòng kênh, EMA 13, chấm SL, SMA, khối lượng cho thoáng biểu đồ. App nhớ theo lần bấm gần nhất.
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
      // các lớp vẽ trên ô giá (Entry, Impulse, kênh ATR, EMA 13, chấm SL, SMA, khối lượng): nút con mắt ẩn, hiện như TradingView. Lớp hiện sẵn
      // đang ẩn thì vẫn giữ dòng chú thích (chữ mờ, không có số) để bấm con mắt hiện lại; lớp vốn ẩn sẵn thì tắt là mất luôn dòng
      const ov = (k, name, label, pv, gear, cls) => {
        if (!S.show[k] && !DEF.show[k]) return null;
        const r = mk('div', 'lr' + (cls ? ' ' + cls : '') + (S.show[k] ? '' : ' off'));
        r.append(typeof label === 'string' ? mk('span', '', label) : label);
        if (pv) r.append(mk('span', 'pv x', pv));
        r.append(eyeBtn(k, name));
        if (gear) r.append(gearBtn());
        el.append(r);
        return S.show[k] ? r : null;
      };
      let r;
      // Lệnh phân kỳ (chỉ BTC khung ngày) đứng ngay dưới dòng giá
      let pB = null, pS = null, pT = null;
      if (V.raw.pk) {
        if ((r = ov('pk', 'lệnh phân kỳ', 'Lệnh', '', false, 'keep pk'))) { pB = mk('b'); pS = mk('span'); pT = mk('span'); r.append(pB, pS, pT); }
        else el.lastChild.classList.add('trong');   // đang ẩn: màn hẹp khỏi giữ dòng mờ, bật lại trong menu Chỉ báo
      }
      // Entry theo Elder đứng ngay dưới dòng giá: kế hoạch của nến đang trỏ (chờ mua, chờ bán ở đâu, SL, TP) hoặc lý do đứng ngoài
      let eS = null, eLv = null, eE = null, eSL = null, eTP = null, eRR = null, eB = null;
      if (!V.raw.en.up) {   // khung tháng, 25 phút: là khung lớn để xem hướng, không có khung lớn hơn để lọc chiều nên không tính Entry; ghi một dòng ngắn cho khỏi thắc mắc
        if (S.show.en) { const r0 = mk('div', 'lr keep'); r0.append(mk('span', '', 'Entry'), mk('span', 'k', 'chỉ tính ở khung ' + EN_TF)); el.append(r0); }
      } else if ((r = ov('en', 'Entry theo Elder', 'Entry', `TP ±${S.p.en[0]} ATR · ${fmtK(S.p.en[1])}R`, true, 'keep'))) {
        eB = mk('button', 'lt', 'Vẽ lệnh'); eB.type = 'button'; eB.addEventListener('click', placePlan); r.append(eB);   // trước dòng trạng thái: nút đứng yên khi rê chuột
        eS = mk('em'); r.append(eS);
        eLv = mk('span', 'lv');
        eE = mk('em', 'c-ent'); eLv.append(eE);
        eLv.append(mk('span', 'k', ' SL ')); eSL = mk('em', 'c-chd'); eLv.append(eSL);
        eLv.append(mk('span', 'k', ' TP ')); eTP = mk('em', 'c-chu'); eLv.append(eTP);
        eRR = mk('span', 'k x'); eLv.append(eRR);
        r.append(eLv);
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
      let v = null, s1 = null, s2 = null;
      if ((r = ov('sma', 'SMA', 'SMA', '', true))) {
        const need = Math.min(S.p.sma[0], S.p.sma[1]);
        if (V.D.N < need) r.append(mk('span', 'k', `chưa đủ ${need} nến ${TFS[S.tf].name}`));   // khung tháng mới có vài chục nến
        else {
          r.append(mk('span', 'k x', S.p.sma[0] + ':')); s1 = mk('em', 'c-sma1'); r.append(s1);
          r.append(mk('span', 'k x', S.p.sma[1] + ':')); s2 = mk('em', 'c-sma2'); r.append(s2);
        }
      }
      if ((r = ov('vol', 'khối lượng', 'Khối lượng', '', false, 'x'))) { v = mk('em'); r.append(v); }
      const unit = ' ' + SY().unit;
      upd = j => {
        const D = V.D, cls = D.c[j] >= D.o[j] ? 'pos' : 'neg';
        for (const [e, x] of [[o, D.o[j]], [h, D.h[j]], [l, D.l[j]], [c, D.c[j]]]) { e.textContent = fmtP(x); e.className = cls; }
        const pc = j > 0 ? D.c[j - 1] : D.o[j], dv = D.c[j] - pc;
        dvE.textContent = `${dv >= 0 ? '+' : '−'}${fmtP(Math.abs(dv))} `; pcE.textContent = `(${pct(dv / pc)})`; chg.className = dv >= 0 ? 'pos' : 'neg';
        if (v) { v.textContent = D.v[j] ? fmt(D.v[j], 0) + unit : '–'; v.className = cls; }
        if (s1) { const a = V.raw.sma1[j], b = V.raw.sma2[j]; s1.textContent = a === a ? fmtP(a) : '–'; s2.textContent = b === b ? fmtP(b) : '–'; }
        if (ch) { const e = V.raw.ce[j], a = V.raw.ca[j]; for (const k in ch) ch[k].textContent = k === 'a' ? fmtL(a) : e === e && a === a ? fmtLv(e + k * a) : '–'; }
        if (bT) bangNoi(j, bT);
        if (pB) pkNoi(j, pB, pS, pT);
        if (iC) {
          for (const x of iC) { const m = V.raw[x.k][j]; x.sq.style.background = m === 2 ? 'transparent' : C.im[m]; x.ten.textContent = IM_TEN[m]; }
          iV.textContent = impCam(iC.map(x => V.raw[x.k][j]));
        }
        if (e13) e13.textContent = fmtL(V.raw.e13[j]);
        if (dS) dS.textContent = fmtL(V.raw.dotS[j]);
        if (dL) dL.textContent = fmtL(V.raw.dotL[j]);
        if (eS) {
          // nến có mũi tên: lệnh đã khớp, ghi giá khớp; nến khác: mức chờ (giá mở cửa đã qua mức chờ thì vào được ngay ở giá mở cửa)
          const E = V.raw.en, k = E.fill[j], tr = k >= 0 ? E.trades[k] : null, s = enPlan(j);
          if (s) {
            const e = tr ? tr.e : s.e, sl = tr ? tr.sl : s.sl, rr = tr ? tr.rr : s.rr;
            eS.textContent = (s.long ? '▲ ' : '▼ ') + (tr ? (s.long ? 'Mua' : 'Bán') : s.gap ? (s.long ? 'Mua được ngay' : 'Bán được ngay') : (s.long ? 'Chờ mua' : 'Chờ bán'));
            eS.className = s.long ? 'pos' : 'neg';
            eE.textContent = fmtL(e); eSL.textContent = fmtL(sl); eTP.textContent = fmtL(s.tp);
            eRR.textContent = ` lời gấp ${fmtK(Math.round(rr * 10) / 10)} lần lỗ`;
          } else { eS.textContent = enWhy(j); eS.className = 'k'; }
          eLv.hidden = !s;
          const jl = V.st + shown() - 1, q = enPlan(jl);
          eB.disabled = !q;
          eB.title = q ? `Vẽ kế hoạch của ${barLabel(V.D.t[jl]).toLowerCase()}: ${q.long ? 'mua' : 'bán'} ở ${fmtL(q.e)}, SL ${fmtL(q.sl)}, TP ${fmtL(q.tp)}. Bấm vào một mũi tên trên biểu đồ để vẽ lại lệnh đã khớp ở nến đó.` : enWhy(jl) + '.';
        }
      };
    } else if (key === 'rsi') {
      const r1 = mk('div', 'lr');
      r1.append(mk('span', '', 'RSI'), mk('span', 'pv', String(S.p.rsi)));
      const v = mk('em', 'c-rsi'), z = mk('span', 'pv');
      r1.append(gearBtn(), hideBtn('rsi', 'RSI'), v);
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
    } else {
      const r1 = mk('div', S.show.ml ? 'lr dai' : 'lr'), ten = mk('span', '', 'MACD');
      ten.append(mk('span', S.show.ml ? 'x' : '', MNAME[key].slice(4)));   // có thêm số của đường MACD thì màn hẹp bỏ chữ "trung bình", "đường" và bánh răng cho vừa một dòng
      r1.append(ten, mk('span', 'pv', S.p[key].join(' ')));
      const hv = mk('em');
      r1.append(gearBtn(), hideBtn(key, MNAME[key]), hv);
      let lv = null;
      if (S.show.ml) { r1.append(mk('span', 'k x', 'đường')); lv = mk('em', 'c-ml'); r1.append(lv); }   // số thật, không phải số đã thu nhỏ để vẽ
      el.append(r1);
      upd = j => {
        const x = V.raw[key].h[j], y = V.raw[key].m[j];
        hv.textContent = x === x ? fmtI(x) : '–'; hv.style.color = x >= 0 ? C.hUp : C.hDn;
        if (lv) lv.textContent = y === y ? fmtI(y) : '–';
      };
    }
    box.append(el);
    LG.push({ el, upd });
  }
}
function updLegends(i) {
  if (!V) return;
  const n = shown();
  if (i == null) i = mocI;   // không trỏ nến nào: số của ngày vừa chọn trên lịch, không có thì số của nến cuối
  if (i < 0 || i >= n) i = n - 1;
  const j = V.st + i;
  for (const L of LG) L.upd(j);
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
  di.min = iso(V.T[0]); di.max = iso(V.T[V.n - 1]);
  if (!(di.value >= di.min && di.value <= di.max)) di.value = iso(R.on ? V.T[R.n - 1] : V.T[Math.max(0, V.n - 120)]);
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
  updLastPL(); syncMarks(); syncReplay(); updLegends(null);
  return true;
}
function stepB() {
  if (!R.on || R.n <= 1) return;
  for (const { s } of SER) s.pop(1);
  R.n--; boMoc();
  updLastPL(); syncMarks(); syncReplay(); updLegends(null);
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
// biểu đồ. mocI: nến đó là nến thứ mấy của khung đang xem; −1: không có vạch, khung này không có nến tới ngày đó, hoặc nến đó đang ngoài màn hình
let moc = null, mocI = -1, thang = 0;   // thang: tháng đang mở trên lịch (ngày 1)
const homNay = () => dayStart(Date.now() / 1000 + VN);
const coNen = tf => `Khung ${TFS[tf].name} chỉ có nến ` + (nho(tf) ? TFS[tf].ngay + ' ngày gần đây' : 'từ ' + dmy(START));
function nenNgay(d) {   // nến chứa ngày đó; khung nhỏ là nến đầu tiên của ngày, giờ Việt Nam. −1: khung đang xem không có nến tới ngày đó
  const l = tToL(d - lech()), i = Math.min(V.n - 1, nho(S.tf) ? Math.ceil(l - 1e-6) : Math.floor(l + 1e-6));
  return i >= 0 ? i : nho(S.tf) && V.T[0] < d + DAY ? 0 : -1;
}
function xetMoc() {   // gọi khi đặt vạch, bỏ vạch, khi đoạn đang xem đổi
  let i = moc == null || !chart || !V ? -1 : nenNgay(moc);
  if (i >= 0) { const r = chart.timeScale().getVisibleLogicalRange(); if (i >= shown() || !r || i < r.from - .5 || i > r.to + .5) i = -1; }
  if (i === mocI) return;
  mocI = i;
  redraw();
  if (crossI == null) updLegends(null);
}
function boMoc() { if (moc != null) { moc = null; xetMoc(); } }
// Đưa nến thứ i vào giữa màn hình, giữ độ rộng nến đang xem; khung nhỏ thì nến đầu ngày nằm bên trái, các nến trong ngày chạy tiếp sang phải.
// Nến đang quá mảnh (xem 1 năm, Tất cả trên điện thoại) hoặc vừa đổi khung (moi) thì lấy độ rộng như lúc mở app. Ngày gần nến cuối, nến đầu
// thì không để trống quá mép; ngày gần đây quá thì đó cũng chính là khung mặc định.
function toiNen(i, moi) {
  const r = moi ? null : chart.timeScale().getVisibleLogicalRange();
  let q = defLR(), w = r ? r.to - r.from : q.to - q.from;
  const manh = ($('#chart').clientWidth - 70) / w < 2;
  if (manh) { defRange = null; q = defLR(); w = q.to - q.from; }
  if (manh || !r) zoomed = false;
  const from = Math.max(Math.min(-2, q.from), Math.min(q.to, i + w * (nho(S.tf) ? .8 : .5)) - w);
  autoPrice();   // trục giá đang bị kéo giãn thì nến ở đoạn khác có khi nằm ngoài ô
  timeAuto = Math.abs(from - q.from) < 1 && Math.abs(from + w - q.to) < 1;
  if (timeAuto) goDefault();
  else {
    const c = chart, m = moc, go = () => setLR({ from, to: from + w });
    go(); afterFrames(3, () => { if (chart === c && V && moc === m && !timeAuto && !ptrDown) go(); });   // đặt lại khi trục giá đã đo xong bề rộng, như goDefault
  }
  remeasureAxes(timeAuto);
}
async function toiNgay(d) {
  closePops();
  if (!chart || !V) return;
  const doi = nenNgay(d) < 0;
  if (doi) {   // chỉ khung nhỏ mới thiếu nến: qua khung ngày
    const cu = coNen(S.tf);
    await setTF('1d');
    if (nenNgay(d) < 0) return;
    flash(cu + ', nên đã qua khung ngày.', true);
  }
  const i = nenNgay(d);
  boDau();
  if (R.on && i >= R.n) { jumpTo(i + 1); return; }   // đang phát lại, chọn ngày chưa phát tới: phát lại tới ngày đó
  if (d >= dayStart(V.T[V.n - 1])) { defRange = null; applyAuto(); return; }   // hôm nay: như nút »
  moc = d;
  toiNen(i, doi); xetMoc(); redraw(); syncAuto();
}
function veLich(t) {   // vẽ tháng chứa ngày t; lịch mở từ START tới hôm nay
  const a = START, z = Math.max(homNay(), dayStart(V.T[V.n - 1])), nay = homNay(), sn = $('#nNam'), st = $('#nThang'), box = $('#nO');
  thang = clamp(monthStart(t), monthStart(a), monthStart(z));
  const p = dt(thang), dau = m => Date.UTC(p.y, m - 1, 1) / 1000;   // ngày 1 của tháng m
  sn.replaceChildren(); st.replaceChildren(); box.replaceChildren();
  for (let y = dt(a).y; y <= dt(z).y; y++) sn.append(new Option(y, y));
  for (let m = 1; m <= 12; m++) { const o = new Option('Tháng ' + m, m); o.disabled = dau(m + 1) <= a || dau(m) > z; st.append(o); }
  sn.value = p.y; st.value = p.m;
  $('#nTruoc').disabled = thang <= a; $('#nSau').disabled = dau(p.m + 1) > z;
  for (let i = 0, d = weekStart(thang); i < 42; i++, d += DAY) {   // luôn đủ sáu hàng để bảng không cao thấp khi đổi tháng
    const q = dt(d), b = mk('button', '', q.d);
    b.type = 'button'; b.dataset.d = d; b.disabled = d < a || d > z;
    b.setAttribute('aria-label', `${WD[q.w]} ${q.d}/${q.m}/${q.y}`);
    b.setAttribute('aria-pressed', String(d === moc));
    if (d === nay) b.setAttribute('aria-current', 'date');
    if (q.m !== p.m) b.style.visibility = 'hidden';
    box.append(b);
  }
}
function moLich() {   // mở lịch ở tháng của ngày đang đánh dấu; không có thì tháng ở giữa đoạn đang xem, đang thấy nến cuối thì tháng của nến cuối
  const last = shown() - 1, r = chart.timeScale().getVisibleLogicalRange();
  veLich(mocI >= 0 ? moc : V.T[r && r.to < last ? clamp(Math.round((r.from + r.to) / 2), 0, last) : last]);
}

/* ---------- đổi khung, đổi mã, kiểu biểu đồ, chỉ báo ---------- */
async function setTF(tf) {
  if (!V || !TFS[tf]) return;
  if (tf === S.tf) { ready(S.sym, tf); return; }   // bấm lại khung đang xem: thôi chờ khung vừa bấm lỡ
  if (await ready(S.sym, tf) < 1) return;
  const cu = cur();
  const ts = chart.timeScale(), r = ts.getVisibleLogicalRange(), wasAuto = timeAuto && priceAuto();
  let anchor = null;
  if (r) anchor = { tL: lToT(clamp(r.from, 0, shown() - 1)), tR: lToT(clamp(r.to, 0, shown() - 1)) };
  const cut = R.on ? barEnd(V.times[R.n - 1], S.tf) : null;   // đang phát lại: giữ đúng thời điểm đang phát tới
  const giu = mocI >= 0;   // đang thấy vạch của ngày đã chọn: khung mới cũng đứng ở ngày đó
  stopPlay();
  draft = null; downAt = null;
  if (nho(tf) !== nho(S.tf)) defRange = null;   // hai loại khung có hai dãy nút khoảng thời gian khác nhau
  S.tf = tf; syncTop(); save();
  V = makeView();
  if (R.on) {
    let n = 0;
    while (n < V.n && barEnd(V.times[n], tf) <= cut) n++;
    if (!n && nho(tf)) { R.on = false; showRbar(); flash(`Khung ${TFS[tf].name} chỉ có nến ${TFS[tf].ngay} ngày gần đây nên thôi phát lại.`, true); }
    else R.n = Math.max(1, n);
  }
  if (R.picking) pickX = null;
  build(false, wasAuto ? null : anchor);   // đang auto thì khung mới cũng về mặc định; đã phóng to, kéo tay thì giữ đúng đoạn đang xem
  if (giu) {
    const i = nenNgay(moc);
    if (i >= 0 && i < shown()) { toiNen(i, true); xetMoc(); }
    else { applyAuto(); if (i < 0) flash(`${coNen(tf)}, không có ngày đã chọn.`, true); }
  }
  syncReplay(); syncEn(); setUpd();
  if (cur() !== cu) live();   // qua loại nến khác: lấy ngay giá mới nhất
}
// Đổi mã (BTC, vàng). Hai mã độc lập: cất phần riêng của mã cũ (khung, kiểu, chỉ báo, thông số, thang log) cùng đoạn đang xem,
// rồi lấy phần riêng của mã mới ra dùng. Thoát phát lại, nạp hình vẽ của mã mới.
const VIEW = {};   // đoạn đang xem của từng mã trong lần mở trang này (không lưu qua lần tải lại); chưa có thì là khung mặc định
function snapView() {
  const r = chart && !timeAuto ? chart.timeScale().getVisibleLogicalRange() : null;
  return { defRange, zoomed, moc, lr: r ? { from: r.from, to: r.to } : null };
}
async function setSym(sym) {
  if (!V || !has(SYMS, sym)) return;
  if (sym === S.sym) { ready(sym, S.tf); return; }   // bấm lại mã đang xem: thôi chờ mã vừa bấm lỡ
  stopPlay();
  const k = await ready(sym, PER[sym].tf);
  if (k < 0 || !RAW[sym]) return;
  if (!k) PER[sym].tf = '1d';    // mã kia đang để khung nhỏ mà không lấy được nến nhỏ: mở ở khung ngày
  flushParams();                 // số vừa gõ trong bảng Thông số còn chờ áp dụng là của mã cũ
  VIEW[S.sym] = snapView();
  R.on = false; R.picking = false; pickX = null; pickDown = null; showRbar();
  draft = null; downAt = null; drag = null; sel = null; hist = [];
  save();                        // cất phần của mã cũ; đồng thời nhận bản mới nhất của mã sắp mở nếu một cửa sổ khác vừa sửa
  S.sym = sym;
  for (const k of OWN) S[k] = PER[sym][k];
  save();
  drawings = loadDrawings();
  const v = VIEW[sym] || { defRange: null, lr: null };
  defRange = v.defRange; timeAuto = !v.lr; zoomed = !!v.zoomed; moc = v.moc ?? null;
  setTool('cursor');
  syncTop(); setUpd();
  if (!$('#pSet').hidden) fillParams();
  V = makeView();
  build(false, v.lr ? v : null);   // quay lại mã đã xem thì về đúng đoạn đang xem lúc rời đi; lần đầu thì khung mặc định
  syncEn();
  live();
}
// bật, tắt một ô hay một lớp vẽ; màu Impulse nằm sẵn trong số liệu của nến nên phải tính lại phần hiển thị rồi mới dựng lại
function setShow(k, on) { S.show[k] = on; if (k === 'ml' && on && !MK.some(x => S.show[x])) S.show.m = true; save(); syncTop(); if (!V) return; if (k === 'imp') V = makeView(); build(true); }
function rebuildView() { V = makeView(); build(true); syncReplay(); syncEn(); }
// kết quả thử Entry theo Elder trên mã và khung đang xem, với thông số đang đặt: ghi vào Hướng dẫn và bảng Thông số
function syncEn() {
  const a = $('#helpEn'), b = $('#setEn');
  if (!V) return;
  syncPk();
  const E = V.raw.en, D = V.D, name = `${SY().name} khung ${TFS[S.tf].short}`;
  if (!E.up) { a.textContent = `Khung ${TFS[S.tf].short} không có Entry; chuyển sang ${EN_TF} để xem kết quả thử.`; b.textContent = ''; return; }
  const st = enStats(E, D), m = S.p.en[1], be = Math.ceil(100 / (1 + m)), tu = nho(S.tf) ? dmy(D.t[0] + VN) : dmy(START);
  const res = st.n ? `${st.n} lệnh đã xong, ${st.w} lần chạm TP, ${st.l} lần chạm SL, cộng lại ${st.tot > 0 ? '+' : st.tot < 0 ? '−' : ''}${fmt(Math.abs(st.tot), 1)}R` : 'chưa có lệnh nào đã xong';
  const open = st.open ? `, còn ${st.open} lệnh đang mở` : '';
  a.textContent = `Thử trên ${name} từ ${tu} đến ${dmy(D.t[D.N - 1] + lech())} với thông số đang đặt (TP ở đường ±${S.p.en[0]} ATR, SL ${fmtK(S.p.sl[0])} ATR ${S.p.sl[1]}, lời gấp ${fmtK(m)} lần lỗ): ${res}${open}. R là số tiền chịu rủi ro ở mỗi lệnh; muốn hòa vốn thì cần khoảng ${be}% số lệnh chạm TP.`;
  b.textContent = `Thử trên ${name} từ ${tu}: ${res}${open}.`;
}

function syncTop() {
  $$('[data-tf]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tf === S.tf)));
  $$('[data-range][data-on]').forEach(b => { b.hidden = !b.dataset.on.split(' ').includes(S.tf); });
  $$('[data-type]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.type === S.type)));
  $$('[data-show]').forEach(b => b.setAttribute('aria-checked', String(!!S.show[b.dataset.show])));
  $('#pInd [data-show="pk"]').hidden = S.sym !== 'btc';
  $$('#pSet [data-c]').forEach(c => { c.checked = !!S.show[c.dataset.c]; });
  $$('#pSet [data-o]').forEach(c => { c.checked = !!S.o[c.dataset.o]; });
  $$('#pSet [data-r]').forEach(e => { e.hidden = !e.dataset.r.split(' ').some(canO); });   // thứ không tích: cất các ô số và tùy chọn của nó
  $$('#pSet .pgrid [data-c]').forEach(c => c.parentNode.classList.toggle('mot', !canO(c.dataset.c)));
  syncMuc();
  $('#bLog').setAttribute('aria-pressed', String(S.log));
  for (const k of MK) $(`[data-pv="${k}"]`).textContent = S.p[k].join(' ');
  $('[data-pv="rsi"]').textContent = String(S.p.rsi);
  $('[data-pv="sma"]').textContent = S.p.sma.join(' ');
  $('[data-pv="atr"]').textContent = S.p.atr.join(' ');
  $('[data-pv="dots"]').textContent = `${fmtK(S.p.sl[0])} ATR ${S.p.sl[1]}`;
  $('[data-pv="en"]').textContent = `TP ±${S.p.en[0]} ATR · ${fmtK(S.p.en[1])}R`;
  $$('[data-sym]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sym === S.sym)));
  // hai mã độc lập: menu Chỉ báo và bảng Thông số ghi rõ đang là của mã nào
  const me = SY().label, other = Object.keys(SYMS).filter(k => k !== S.sym).map(k => SYMS[k].label).join(', ');
  $('#indHd').textContent = 'Chỉ báo của ' + me;
  $('#indNote').textContent = `Chỉ áp dụng cho ${me}, không đổi bên ${other}. App nhớ cho lần mở sau.`;
  $('#setHd').textContent = 'Thông số của ' + me;
  $('#setNote').textContent = `${other} có bộ thông số riêng`;
  $('#pReset').title = `Đưa chỉ báo và thông số của ${me} về mặc định; bên ${other} giữ nguyên`;
}
// Kênh ATR và chấm SL đang ẩn mà Entry theo Elder đang bật thì số của chúng vẫn được dùng, nên vẫn hiện
const canO = k => S.show[k] || (S.show.en && (k === 'atr' || k === 'dots')) || (S.show.tp && k === 'atr');
function syncRail() {
  $$('[data-tool]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tool === tool)));
  $('#bMag').setAttribute('aria-pressed', String(S.magnet));
  $('#bUndo').disabled = !hist.length;
  $('#bClear').disabled = !drawings.length;
  const d = sel && byId(sel);
  const bar = !!d && !(drag && drag.moved);   // đang kéo thì cất thanh màu cho khỏi che nến
  $('#selbar').hidden = !bar;
  $$('#selbar [data-color]').forEach(b => b.setAttribute('aria-pressed', String(!!d && b.dataset.color === d.color)));
  const ord = !!d && d.type === 'order';
  $$('#selbar .sw, #selbar .vsep').forEach(b => { b.hidden = ord; });
  $('#hint').classList.toggle('low', bar);
  // nhóm nút độ to nhỏ của nét ở cuối cột công cụ: hiện khi đang cầm bút vẽ đường, mũi tên hoặc khi chọn một hình như vậy
  const nets = $('#nets'), hid = nets.hidden;
  nets.hidden = d ? ord : !['line', 'arrow', 'hline'].includes(tool);
  $$('#nets [data-w]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.w) === (d ? d.w : but.w))));
  if (hid && !nets.hidden) nets.parentNode.scrollTop = 1e4;   // điện thoại nằm ngang: cột thấp, cuộn tới nhóm vừa hiện
  syncPaneBtns();   // chọn, bỏ chọn hình: nút » né đầu của hình đang chọn
}
let but = { ...BUT };
function setTool(t) {
  tool = t;
  if (t !== 'cursor') { sel = null; but = { ...BUT }; if (R.picking) cancelPick(); }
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
  if (!t && draft && downAt && draft.type !== 'order') { el.hidden = true; return; }   // tay đang giữ trên biểu đồ: không che nến
  if (!t && tool === 'line') t = draft ? 'Bấm để đặt điểm cuối. Bấm lại nút vẽ để hủy.' : 'Đường thẳng: bấm điểm đầu rồi điểm cuối, hoặc kéo.';
  if (!t && tool === 'arrow') t = draft ? 'Bấm để đặt đầu mũi tên. Bấm lại nút vẽ để hủy.' : 'Mũi tên: bấm điểm đầu rồi điểm cuối, hoặc kéo. Nét to, nhỏ chọn ở cột trái.';
  if (!t && tool === 'hline') t = 'Đường ngang: bấm vào mức cần kẻ trên giá, MACD hoặc RSI.';
  if (!t && tool === 'order') t = draft ? 'Bấm giá cắt lỗ (SL): dưới Entry là lệnh mua, trên Entry là lệnh bán. Bấm lại nút vẽ để hủy.' : `Lệnh: bấm giá vào lệnh (Entry) trên ô giá, rồi bấm giá cắt lỗ (SL). TP đặt ở ${fmtK(S.p.rr)}R, rủi ro ${fmtU(S.p.risk)} USDT.`;
  if (!t && R.picking) t = 'Bấm vào nến muốn bắt đầu phát lại.';
  el.textContent = t;
  el.hidden = !t;
}

/* ---------- bảng bật lên: chỉ báo, thông số, hướng dẫn ---------- */
let popA = null, popW = null;
function openPop(id, anchor) {
  const pop = $('#' + id), again = !pop.hidden && popA === anchor;
  closePops();
  if (again) return;
  if (id === 'pSet') { fillParams(); xepMuc(); }
  if (id === 'pInd') xepMenu();
  if (id === 'pNgay') { if (!chart || !V) return; moLich(); }
  pop.hidden = false;
  if (id === 'pHelp') syncPk();
  pop.style.maxHeight = '';
  pop.scrollTop = 0;
  const r = anchor.getBoundingClientRect();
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
  popA = anchor;
  if (anchor.hasAttribute('aria-expanded')) anchor.setAttribute('aria-expanded', 'true');
  if (window.CloseWatcher) { popW = new CloseWatcher(); popW.onclose = () => { popW = null; closePops(); }; }   // nút Quay lại của Android đóng bảng thay vì thoát app
}
function closePops() {
  if (popW) { const w = popW; popW = null; w.onclose = null; w.destroy(); }
  $$('.pop').forEach(p => { p.hidden = true; });
  if (popA && popA.hasAttribute('aria-expanded')) popA.setAttribute('aria-expanded', 'false');
  popA = null;
}
/* mục thu gọn được. Thông số: mở bảng ra thì mục nào có thứ đang bật là mở sẵn, mục không dùng tới chỉ còn một dòng; mục đang dùng mà đã bấm
   thu gọn thì lần sau vẫn thu gọn. Mục Lệnh không có ô tích nên theo lần bấm gần nhất. Chỉ báo: các thứ đang tắt nằm chung một nhóm thu gọn.
   Hướng dẫn: lúc đầu chỉ có các đề mục, bấm đề mục nào thì mở đề mục đó. */
const KEY_GON = 'trading-app:thu-gon';    // { tên mục: 0 đã thu gọn, 1 đã mở }
const GON = (o => isObj(o) ? o : {})(fetchStore(KEY_GON));
const nhoGon = (k, v) => { if (v === undefined) delete GON[k]; else GON[k] = v; store(KEY_GON, GON); };
const liet = (...a) => a.filter(Boolean).join(', ');
// bat: mục có gì đang bật không; ghi: dòng tóm tắt khi thu gọn
const MUC = {
  macd: { bat: () => MK.some(k => S.show[k]), ghi: () => liet(...['m', 'f', 's'].map(k => S.show[k] && S.p[k].join(' ')), S.show.ml && 'đường MACD') },
  rsi: { bat: () => S.show.rsi, ghi: () => `${S.p.rsi}, ngưỡng ${S.p.ob} và ${S.p.os}` },
  gia: { bat: () => S.show.sma || S.show.vol || S.o.year, ghi: () => liet(S.show.sma && 'SMA ' + S.p.sma.join(' '), S.show.vol && 'khối lượng', S.o.year && 'dải đầu năm') },
  imp: { bat: () => S.show.e13 || S.show.imp, ghi: () => liet(S.show.e13 && 'EMA 13', S.show.imp && 'Impulse') },
  atr: { bat: () => S.show.atr || S.show.tp || S.show.dots, ghi: () => liet((S.show.atr || S.show.tp) && 'kênh ' + S.p.atr.join(' '), S.show.dots && `chấm SL ${fmtK(S.p.sl[0])} ATR ${S.p.sl[1]}`) },
  en: { bat: () => S.show.en, ghi: () => `TP ±${S.p.en[0]} ATR, ${fmtK(S.p.en[1])}R` },
  lenh: { ghi: () => `rủi ro ${fmtU(S.p.risk)} USDT, TP ${fmtK(S.p.rr)}R` }
};
const mucs = () => $$('#pSet details[data-g]');
const dungMuc = k => !MUC[k].bat || !!MUC[k].bat();
function xepMuc() { for (const d of mucs()) { const k = d.dataset.g; d.open = MUC[k].bat ? dungMuc(k) && GON[k] !== 0 : GON[k] === 1; } syncMuc(); }
function syncMuc() {
  for (const d of mucs()) { const g = d.querySelector('.gs'); g.textContent = d.open ? g.dataset.phu : dungMuc(d.dataset.g) ? MUC[d.dataset.g].ghi() : 'đang tắt'; }
  for (const id of ['pSet', 'pHelp']) $(`#${id} .gaph`).textContent = $(`#${id} details[open]`) ? 'Thu gọn hết' : 'Mở hết';
}
// người dùng bấm mở, thu gọn một mục (details đổi trạng thái ngay sau cú bấm này)
function bamMuc(d) {
  const mo = !d.open, k = d.dataset.g;
  if (k && dungMuc(k)) nhoGon(k, MUC[k].bat && mo ? undefined : mo ? 1 : 0);
  if (!mo) { if (k) xepSo(); return; }
  setTimeout(() => {   // mở mục ở gần đáy bảng: cuộn lên cho thấy phần vừa mở, dòng đầu của mục vẫn trong tầm mắt
    const box = d.closest('.pop'), q = box.getBoundingClientRect(), r = d.getBoundingClientRect(), hd = box.querySelector('.hhead');
    const len = Math.min(r.bottom - q.bottom + 10, r.top - q.top - (hd ? hd.offsetHeight : 4));
    if (len > 0) box.scrollBy({ top: len, behavior: 'smooth' });
  }, 30);
}
function gonHet(pop) {
  const mo = !pop.querySelector('details[open]');
  for (const d of pop.querySelectorAll('details')) {
    const k = d.dataset.g;
    if (k && dungMuc(k)) nhoGon(k, mo ? (MUC[k].bat ? undefined : 1) : 0);
    d.open = mo;
  }
  if (!mo && pop.id === 'pSet') xepSo();
  pop.scrollTop = 0;
  syncMuc();
}
// cất các ô số đi thì áp dụng ngay số vừa gõ; số gõ sai thì trả lại số đang dùng, kẻo dòng báo lỗi nói tới một ô không thấy
function xepSo() { flushParams(); if ($('#pErr').textContent) fillParams(); }
const MENU = $$('#pInd [data-show]');     // các dòng của menu Chỉ báo, theo thứ tự gốc
function xepMenu() {
  for (const b of MENU) $(S.show[b.dataset.show] ? '#indOn' : '#indOff').append(b);
  $('#indGap').hidden = !$('#indOff').children.length;
  moMenu(GON.menu === 1);
}
function moMenu(on) { $('#indOff').hidden = !on; $('#indGap').setAttribute('aria-expanded', String(on)); }

const PIN = { f: ['p_f0', 'p_f1', 'p_f2'], m: ['p_m0', 'p_m1', 'p_m2'], s: ['p_s0', 'p_s1', 'p_s2'] };
function fillParams() {
  for (const k of MK) PIN[k].forEach((id, i) => { $('#' + id).value = S.p[k][i]; });
  $('#p_r0').value = S.p.rsi; $('#p_r1').value = S.p.ob; $('#p_r2').value = S.p.os;
  $('#p_a0').value = S.p.sma[0]; $('#p_a1').value = S.p.sma[1];
  $('#p_c0').value = S.p.atr[0]; $('#p_c1').value = S.p.atr[1]; $('#p_d0').value = S.p.sl[0]; $('#p_d1').value = S.p.sl[1]; $('#p_e0').value = String(S.p.en[0]); $('#p_e1').value = S.p.en[1];
  $('#p_risk').value = S.p.risk; $('#p_rr').value = S.p.rr; $('#p_side').value = S.o.side;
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
  const p = { f: null, m: null, s: null, rsi: n('p_r0'), ob: n('p_r1'), os: n('p_r2'), sma: [n('p_a0'), n('p_a1')], atr: [n('p_c0'), n('p_c1')], sl: [n('p_d0'), n('p_d1')], en: [n('p_e0'), n('p_e1')], risk: n('p_risk'), rr: n('p_rr') };
  for (const k of MK) {
    p[k] = PIN[k].map(n);
    if (!validMacd(p[k])) return [null, `${MNAME[k]}: cần số nguyên dương, EMA nhanh nhỏ hơn EMA chậm.`];
  }
  if (!isInt(p.rsi, 2, 200)) return [null, 'RSI: độ dài từ 2 đến 200.'];
  if (!isInt(p.ob, 51, 99) || !isInt(p.os, 1, 49)) return [null, 'RSI: ngưỡng quá mua 51–99, quá bán 1–49.'];
  if (!p.sma.every(x => isInt(x, 2, 400))) return [null, 'SMA: độ dài từ 2 đến 400.'];
  if (!validAtr(p.atr)) return [null, 'Kênh ATR: EMA từ 2 đến 400, ATR từ 1 đến 400 (số nguyên).'];
  if (!validSl(p.sl)) return [null, 'Chấm SL: hệ số từ 0,1 đến 10, ATR từ 1 đến 400.'];
  if (!validEn(p.en)) return [null, 'Entry theo Elder: TP ở đường ±2 hoặc ±3 ATR, lời gấp từ 1 đến 5 lần lỗ.'];
  if (!validRisk(p.risk)) return [null, 'Lệnh: rủi ro mỗi lệnh phải lớn hơn 0 USDT.'];
  if (!validRr(p.rr)) return [null, 'Lệnh: TP cách Entry từ 0,1 đến 20 lần rủi ro.'];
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
  if (p && JSON.stringify(p) !== JSON.stringify(S.p)) {
    if (p.rr !== S.p.rr && drawings.some(d => d.type === 'order' && d.tp != null)) { for (const d of drawings) if (d.type === 'order') d.tp = null; saveDrawings(); }   // đổi số R: TP về đúng số R mới
    S.p = p; ch = true;
  }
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
    sel = null; setTool('cursor'); boDau();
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
  if (e.target.closest && e.target.closest('.selbar, .lg button, .rst')) return;
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  if (AN) return;   // đang ẩn toàn bộ: chỉ để nhìn, chạm vào hình vẽ không chọn, không kéo
  if (R.picking) { if (inPlot(e)) pickDown = { x: e.clientX, y: e.clientY }; return; }
  if (tool === 'order') {
    // bấm 1: Entry; bấm 2 (hoặc kéo rồi thả): SL. Chỉ đặt trên ô giá
    const L = paneLocal(e, 'price');
    if (!L || (!draft && (L.x < 0 || L.x > L.w || L.y < 0 || L.y > L.h))) return;
    const pt = toPoint('price', clamp(L.x, 0, L.w), clamp(L.y, 0, L.h), true);
    if (!pt) return;
    e.preventDefault();
    if (!draft) {
      boMoc();
      draft = { id: uid(), type: 'order', pane: 'price', a: pt, b: { t: pt.t, p: pt.p }, tp: null, color: 'blue' };
      downAt = { x: e.clientX, y: e.clientY, ptr: e.pointerId };
      hint();
    } else { draft.b = { t: draft.a.t, p: pt.p }; commit(); }
    redraw();
    return;
  }
  if (tool !== 'cursor') {
    // điểm đầu đặt ở ô nào thì cả hình nằm ở ô đó (giá, MACD hoặc RSI); điểm cuối bị giữ trong ô ấy
    const L = draft ? paneLocal(e, draft.pane) : paneAt(e);
    if (!L) return;
    const pt = toPoint(L.key, clamp(L.x, 0, L.w), clamp(L.y, 0, L.h));
    if (!pt) return;
    e.preventDefault();
    if (!draft) {
      boMoc();
      draft = { id: uid(), type: tool, pane: L.key, a: pt, b: { t: pt.t, p: pt.p }, ...but };
      if (tool === 'hline') { commit(); return; }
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
    if (d.type !== 'order' && h.part !== 'body') legendAt(d[h.part].t);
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
    const ord = draft.type === 'order', pt = toPoint(L.key, clamp(L.x, 0, L.w), clamp(L.y, 0, L.h), ord);
    if (pt) { draft.b = ord ? { t: draft.a.t, p: pt.p } : pt; if (!ord) legendAt(pt.t); redraw(); }
    return;
  }
  if (drag) {
    const L = paneLocal(e, drag.key), d = byId(drag.id), P = paneBy(drag.key);
    if (!L || !d || !P) return;
    const dx = L.x - drag.x0, dy = L.y - drag.y0;
    if (!drag.moved && Math.hypot(dx, dy) < 3) return;
    if (!drag.moved) { drag.moved = true; syncRail(); }
    if (d.type === 'order') {
      const o = drag.orig;
      if (drag.part === 'body') {   // dời cả lệnh: cùng một khoảng trên trục giá, cùng số nến trên trục thời gian
        const l0 = lOfX(drag.x0), l1 = lOfX(L.x), dl = l0 == null || l1 == null ? 0 : Math.round(l1 - l0);
        const sh = p0 => { const y0 = P.s.priceToCoordinate(p0), np = y0 == null ? null : P.s.coordinateToPrice(y0 + dy); return np == null ? p0 : tick(+np); };
        const t = lToT(tToL(o.a.t) + dl), e1 = sh(o.a.p), s1 = sh(o.b.p);
        if (e1 !== s1) { d.a = { t, p: e1 }; d.b = { t, p: s1 }; d.tp = o.tp == null ? null : sh(o.tp); }
      } else {
        const pt = toPoint('price', clamp(L.x, 0, L.w), clamp(L.y, 0, L.h), true);
        if (pt) {
          if (drag.part === 'e' && pt.p !== d.b.p) d.a.p = pt.p;
          else if (drag.part === 'sl' && pt.p !== d.a.p) d.b.p = pt.p;
          else if (drag.part === 'tp') d.tp = pt.p;
        }
      }
      redraw();
      return;
    }
    if (drag.part !== 'body') { const pt = toPoint(L.key, clamp(L.x, 0, L.w), clamp(L.y, 0, L.h)); if (pt) { d[drag.part] = pt; legendAt(pt.t); } }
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
let tapSel = null;   // cảm ứng: chạm lần đầu chỉ chọn hình; hình đã chọn mới kéo được, để kéo biểu đồ không làm xê hình vẽ
function endDrag() {
  const d = byId(drag.id);
  if (d && d.type === 'order' && d.tp != null && !(d.b.p < d.a.p ? d.tp > d.a.p : d.tp < d.a.p)) d.tp = null;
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
    if (done) commit(); else hint();
    return;
  }
  if (drag) endDrag();
  requestAnimationFrame(placeLegends);
}
function onKey(e) {
  const tag = e.target && e.target.tagName;
  if (e.key === 'Escape' && popA) { closePops(); return; }
  if (e.key === 'Escape' && AN) { datAn(false); return; }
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
  $$('[data-show]').forEach(b => b.addEventListener('click', () => setShow(b.dataset.show, !S.show[b.dataset.show])));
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
  document.addEventListener('visibilitychange', () => { live(); if (document.hidden) Nen.keep(); });   // app bị che: vòng lấy giá dừng, giữ số mới nhất vào máy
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
  $('#bInd').addEventListener('click', e => openPop('pInd', e.currentTarget));
  $('#bSet').addEventListener('click', e => openPop('pSet', e.currentTarget));
  $('#bHelp').addEventListener('click', e => openPop('pHelp', e.currentTarget));
  $('#mSet').addEventListener('click', () => openPop('pSet', $('#bSet')));
  for (const id of ['pSet', 'pHelp']) {
    const pop = $('#' + id);
    pop.addEventListener('click', e => { const t = e.target.closest('summary'); if (t) bamMuc(t.parentNode); });
    pop.addEventListener('toggle', syncMuc, true);
    pop.querySelector('.gaph').addEventListener('click', () => gonHet(pop));
  }
  $('#indGap').addEventListener('click', () => { const on = $('#indOff').hidden; moMenu(on); nhoGon('menu', on ? 1 : undefined); });
  $('#pClose').addEventListener('click', closePops);
  $('#hClose').addEventListener('click', closePops);
  $('#pReset').addEventListener('click', () => { S.p = clone(DEF.p); S.o = clone(DEF.o); S.show = clone(DEF.show); save(); fillParams(); syncTop(); if (V) rebuildView(); });
  $$('#pSet input, #pSet select').forEach(i => i.addEventListener(i.type === 'number' ? 'input' : 'change', onParam));
  document.addEventListener('pointerdown', e => {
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
    while (n < V.n && V.T[n] <= t0) n++;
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
  // đổi màu (color) hay nét (w) của hình đang chọn; chưa chọn hình nào thì đổi bút đang cầm, chỉ cho hình sắp vẽ
  const style = (k, v) => { const d = sel && byId(sel); if (!d) but[k] = v; else if (d[k] !== v) { pushHist(); d[k] = v; saveDrawings(); redraw(); } syncRail(); };
  $$('#selbar [data-color]').forEach(b => b.addEventListener('click', () => style('color', b.dataset.color)));
  $$('#nets [data-w]').forEach(b => b.addEventListener('click', () => style('w', Number(b.dataset.w))));
  $('#bDel').addEventListener('click', delSel);
  $('#bMag').addEventListener('click', () => { S.magnet = !S.magnet; save(); syncRail(); });
  $('#bUndo').addEventListener('click', undo);
  $('#bClear').addEventListener('click', clearAll);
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

/* ---------- khởi động ---------- */
async function boot() {
  bind(); syncTop(); syncRail(); hint();
  if (!LWC) { setLoad('Không mở được phần vẽ biểu đồ. Kiểm tra mạng rồi mở lại app.'); return; }
  readColors();
  try { await loadSym(S.sym); }
  catch (e) { setLoad('Không mở được dữ liệu nến (' + e.message + '). Kiểm tra mạng rồi mở lại app.'); return; }
  if (await ready(S.sym, S.tf) < 1) { S.tf = '1d'; syncTop(); }   // lần trước xem khung nhỏ mà nay không lấy được nến nhỏ: mở ở khung ngày, lần sau vẫn thử khung cũ
  V = makeView();
  $('#load').hidden = true;
  build(false);
  setUpd(); syncEn();
  live();
  const other = S.sym === 'btc' ? 'xau' : 'btc';
  setTimeout(() => { loadSym(other).then(() => { if (!OK_AT[other]) refresh(other); }).catch(() => {}); }, 900);   // mở sẵn mã còn lại để đổi mã không phải chờ
}
boot();
}
