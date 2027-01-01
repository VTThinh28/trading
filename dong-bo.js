/* Đồng bộ hai máy (từ bản 2.8; ngày 30/12/2026 thầy chọn cách "Ghép hai máy bằng mã QR").
   - Mỗi máy giữ đủ dữ liệu trong trình duyệt của mình. Dữ liệu chia nhỏ thành từng khóa (một ô bật tắt, một con số, một hình vẽ), khóa nào cũng ghi
     lúc sửa. Gộp hai bên: từng khóa một, bên nào sửa sau thì lấy bên đó. Hình đã xóa để lại dấu (null) cho máy kia xóa theo.
   - Chỗ trung chuyển là các máy chủ nostr công cộng, miễn phí (loại 30078: dữ liệu riêng của ứng dụng, bản sau đè bản trước). Mỗi máy một ngăn (thẻ d),
     máy nào ghi ngăn máy đó và đọc ngăn của mọi máy. Máy chủ nào hỏng, mất dữ liệu cũng không sao: còn máy chủ khác, và máy nào cũng còn đủ bản của mình.
   - Mã ghép 12 ký tự sinh ra cả khóa ký lẫn khóa mã (AES-GCM). Máy chủ chỉ thấy một cục đã mã hóa, không biết của ai, bên trong là gì.
   - Chỉ gởi khi có sửa. Chỉ nối máy chủ lúc app đang hiện trên màn hình. Tắt đồng bộ thì ngăn của máy này trên máy chủ bị ghi đè bằng gói rỗng.
   app.js lo phần đổi khóa thành chỉ báo, thông số, hình vẽ; tệp này không biết gì về biểu đồ. */
const DongBo = (() => {
'use strict';
const KHO = 'trading-app:dong-bo', LOAI = 30078;
// 30/12/2026 đã thử ghi rồi đọc lại thật (gói 3, 24, 60 KB) trên năm máy chủ; relay.damus.io hay bận (báo 503), lúc nối được thì nhận gói.
// nostr.mom chỉ giữ 30 ngày. nostr.oxtr.dev chặn ghi, relay.nostr.band không trả lời nên không dùng
const MAY_CHU = ['nos.lol', 'relay.primal.net', 'offchain.pub', 'relay.nostr.net', 'relay.damus.io', 'nostr.mom'];
const LUI = [1, 3, 10, 30, 60, 120];   // máy chủ không nối được: chờ mấy giây rồi nối lại, càng hỏng nhiều lần càng chờ lâu
const CHU = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';   // bảng 32 ký tự Crockford: không có I, L, O, U nên khó đọc nhầm
const KHOA = /^(mag|luoi|von|nap|(btc|xaup?)\.(type|log|hien|(show|p|o|d|l)\.[\w-]{1,40}))$/;   // khóa lạ (máy kia dùng bản mới hơn, hay còn ở bản 3.3 tới 3.5 có LUNC) thì bỏ qua
const LA_HINH = /^\w+\.[dl]\./;   // hình vẽ (d), lệnh đã mở (l): ghép hai máy thì gộp lại, xóa thì để dấu cho máy kia xóa theo
const TEN = (navigator.userAgentData ? navigator.userAgentData.mobile : /Mobi|Android/i.test(navigator.userAgent)) ? 'điện thoại' : 'máy tính';
const DUOC = !!(window.crypto && crypto.subtle && window.WebSocket);
const TE = new TextEncoder(), TD = new TextDecoder();
const hex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
const nn = (n = 8) => hex(crypto.getRandomValues(new Uint8Array(n)));
const laO = o => !!o && typeof o === 'object' && !Array.isArray(o);

/* ---------- mã ghép: 11 ký tự ngẫu nhiên (55 bit) và 1 ký tự soát lỗi gõ ---------- */
const soat = s => { let t = 0; for (let i = 0; i < 11; i++) t += (i + 1) * CHU.indexOf(s[i]); return CHU[t % 31]; };
const taoMa = () => { const b = crypto.getRandomValues(new Uint8Array(11)); let s = ''; for (const x of b) s += CHU[x & 31]; return s + soat(s); };
// nhận mã gõ tay (chữ thường, có gạch, cách đều được) hay cả đường dẫn trong mã QR; sai thì trả về ''
function docMa(x) {
  x = String(x || '');
  const m = /[#&?]ghep=([^&\s]+)/i.exec(x);
  const s = (m ? m[1] : x).toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  return s.length === 12 && [...s].every(c => CHU.includes(c)) && s[11] === soat(s) ? s : '';
}
const ghiMa = s => s.replace(/(.{4})(?=.)/g, '$1-');

/* ---------- bản lưu trong máy ---------- */
// L: may (tên ngăn của máy này), ma (mã ghép, '' là chưa bật), kv { khóa: [giá trị, lúc sửa] }, gui (lúc của gói đã gởi gần nhất, giây),
// cho (còn sửa đổi chưa máy chủ nào nhận), lan (lần gần nhất gởi hay nhận được, mili giây), ban { ngăn: { ten, at } } các máy khác
const moiL = () => ({ v: 1, may: nn(), ma: '', kv: {}, gui: 0, cho: false, lan: 0, ban: {} });
const hopLe = a => Array.isArray(a) && a.length === 2 && Number.isSafeInteger(a[1]) && a[1] > 0;
function docKho() {
  let o; try { o = JSON.parse(localStorage.getItem(KHO) || 'null'); } catch (e) { o = null; }
  const l = moiL();
  if (!laO(o) || typeof o.may !== 'string' || !o.may) return l;
  l.may = o.may; l.ma = docMa(o.ma);
  if (laO(o.kv)) for (const k in o.kv) if (KHOA.test(k) && hopLe(o.kv[k])) l.kv[k] = o.kv[k];
  l.gui = Number.isSafeInteger(o.gui) ? o.gui : 0; l.lan = Number.isSafeInteger(o.lan) ? o.lan : 0; l.cho = !!o.cho;
  if (laO(o.ban)) for (const d in o.ban) if (laO(o.ban[d])) l.ban[d] = { ten: String(o.ban[d].ten || 'máy kia'), at: Number(o.ban[d].at) || 0 };
  return l;
}
let L = docKho();
// hai cửa sổ app trên cùng một máy dùng chung bản lưu này: trước khi ghi thì gộp phần cửa sổ kia vừa ghi, đừng đè mất
function luu() {
  const c = docKho();
  if (c.may === L.may && c.ma === L.ma) { const d = gop(c.kv); L.gui = Math.max(L.gui, c.gui); if (d.length) APP.nhan(d); }
  try { localStorage.setItem(KHO, JSON.stringify(L)); } catch (e) { /* hết chỗ hay bị chặn: vẫn chạy bằng bản trong bộ nhớ */ }
}
const nay = () => { let t = Date.now(); for (const k in L.kv) if (L.kv[k][1] >= t) t = L.kv[k][1] + 1; return t; };   // đồng hồ hai máy lệch nhau thì sửa sau vẫn là sau
const hon = (a, b) => !b || a[1] > b[1] || (a[1] === b[1] && JSON.stringify(a[0]) > JSON.stringify(b[0]));   // cùng một lúc: hai máy vẫn chọn giống nhau
function gop(kv) {   // gộp vào L.kv, trả về các khóa đã đổi
  const d = [];
  for (const k in kv) if (KHOA.test(k) && hopLe(kv[k]) && hon(kv[k], L.kv[k])) { L.kv[k] = [kv[k][0], kv[k][1]]; d.push(k); }
  return d;
}
const SUA = new Set();   // các khóa vừa sửa ở cửa sổ này
const thieu = kv => [...SUA].some(k => L.kv[k] && (hopLe(kv[k]) ? hon(L.kv[k], kv[k]) : L.kv[k][0] !== null));   // gói đó có thiếu phần sửa ở đây không
function don() {   // dấu của hình đã xóa: giữ 400 cái gần nhất là đủ
  const x = Object.keys(L.kv).filter(k => L.kv[k][0] === null).sort((a, b) => L.kv[b][1] - L.kv[a][1]);
  for (const k of x.slice(400)) delete L.kv[k];
}

/* ---------- app đang có gì: PH { khóa: giá trị dạng chuỗi } là trạng thái app lần soát gần nhất; khác PH là người dùng vừa sửa ở máy này ---------- */
let APP = { lay: () => ({}), nhan() {}, tt() {} }, PH = {};
const soatApp = f => { PH = {}; for (const k in f) PH[k] = JSON.stringify(f[k]); };
function doi() {   // app gọi mỗi lần lưu
  if (!L.ma) return;
  const f = APP.lay(), t = nay();
  let co = false;
  for (const k in f) {
    const s = JSON.stringify(f[k]);
    if (PH[k] === s) continue;
    PH[k] = s;
    if (!L.kv[k] || JSON.stringify(L.kv[k][0]) !== s) { L.kv[k] = [JSON.parse(s), t]; SUA.add(k); co = true; }
  }
  for (const k in PH) if (!(k in f)) {
    delete PH[k];
    if (LA_HINH.test(k) && (!L.kv[k] || L.kv[k][0] !== null)) { L.kv[k] = [null, t]; SUA.add(k); co = true; }
  }
  if (!co) return;
  dem++; L.cho = true; don(); luu(); henGui(); APP.tt();
}

/* ---------- mã hóa ---------- */
let K = null;   // { ma, sk, pk, aes, ky } của mã đang dùng
async function sinhKhoa(ma) {
  const k0 = await crypto.subtle.importKey('raw', TE.encode(ma), 'PBKDF2', false, ['deriveBits']);
  const b = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: TE.encode('trading dong bo 1'), iterations: 300000 }, k0, 512));
  const sk = b.slice(0, 32), aes = await crypto.subtle.importKey('raw', b.slice(32), 'AES-GCM', false, ['encrypt', 'decrypt']);
  const { schnorr } = await import('./lib/noble-secp256k1-3.3.0.js');
  return { ma, sk, pk: hex(schnorr.getPublicKey(sk)), aes, ky: schnorr.signAsync };
}
const qua = async (b, s) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(s)).arrayBuffer());
async function goi(o, k) {   // 1 byte cách nén, 12 byte iv, rồi phần đã mã
  let b = TE.encode(JSON.stringify(o)), nen = 0;
  if (window.CompressionStream) { b = await qua(b, new CompressionStream('deflate')); nen = 1; }
  const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k.aes, b));
  let s = String.fromCharCode(nen, ...iv);
  for (let i = 0; i < c.length; i += 8192) s += String.fromCharCode(...c.subarray(i, i + 8192));
  return btoa(s);
}
async function moGoi(s, k) {
  const r = Uint8Array.from(atob(s), c => c.charCodeAt(0));
  let b = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: r.subarray(1, 13) }, k.aes, r.subarray(13)));
  if (r[0] === 1) b = await qua(b, new DecompressionStream('deflate'));
  return JSON.parse(TD.decode(b));
}
async function taoTin(o, k) {
  const at = Math.max(Math.floor(Date.now() / 1000), L.gui + 1), e = { pubkey: k.pk, created_at: at, kind: LOAI, tags: [['d', L.may]], content: await goi(o, k) };
  const id = new Uint8Array(await crypto.subtle.digest('SHA-256', TE.encode(JSON.stringify([0, e.pubkey, e.created_at, e.kind, e.tags, e.content]))));
  e.id = hex(id); e.sig = hex(await k.ky(id, k.sk));
  return e;
}

/* ---------- máy chủ ---------- */
const C = MAY_CHU.map(r => ({ r, w: null, san: false, co: 0, nghe: 0, lui: 0, hen: 0 }));   // san: đã nhận đủ các ngăn; co: lúc của gói máy này trên máy chủ đó
let HANG = Promise.resolve();   // các tin xử lý lần lượt, đúng thứ tự
const xep = f => { HANG = HANG.then(f).catch(e => console.warn('[đồng bộ]', e)); return HANG; };
const DA = new Set();           // tin đã xử lý (cùng một tin về từ nhiều máy chủ)
// TIN: gói mới nhất máy này đã ký, tinDem: gói đó gồm các sửa đổi tới lần thứ mấy (dem đếm các lần sửa); TIM: đang dò máy kia để ghép
let TIN = null, dem = 0, tinDem = 0, henT = 0, henBu = 0, dangKy = false, TIM = null, luot = 0;
const hien = () => !document.hidden;
function noi(c) {
  clearTimeout(c.hen); c.hen = 0;
  if (c.w || !K || !hien()) return;
  let w; try { w = new WebSocket('wss://' + c.r); } catch (e) { return hong(c); }
  Object.assign(c, { w, san: false, co: 0, nghe: Date.now() });
  const k = K;
  w.onopen = () => { if (c.w === w) w.send(JSON.stringify(['REQ', 'b', { kinds: [LOAI], authors: [k.pk] }])); };
  w.onmessage = m => { if (c.w === w && K === k) nghe(c, m.data); };
  w.onclose = w.onerror = () => { if (c.w !== w) return; c.w = null; c.san = false; hong(c); APP.tt(); };
}
function hong(c) { if (K && hien() && !c.hen) c.hen = setTimeout(() => noi(c), LUI[Math.min(c.lui++, LUI.length - 1)] * 1000); }
function thoi(c) { clearTimeout(c.hen); c.hen = 0; const w = c.w; c.w = null; c.san = false; if (w) { try { w.close(); } catch (e) { /* đã đóng */ } } }
function cat() { if (!hien()) for (const c of C) thoi(c); }
function noiHet() { if (!K || !hien()) return; for (const c of C) { if (!c.w) c.lui = 0; noi(c); } }
function nghe(c, data) {
  let a; try { a = JSON.parse(data); } catch (e) { return; }
  if (!Array.isArray(a)) return;
  c.nghe = Date.now();
  if (a[0] === 'EVENT') xep(() => nhanTin(c, a[2]));
  else if (a[0] === 'EOSE' && a[1] === 'b') xep(() => { if (!c.w) return; c.san = true; c.lui = 0; APP.tt(); return duGoi(c); });
  else if (a[0] === 'OK' && TIN && a[1] === TIN.id) { if (a[2] === true) xep(() => daGui(c)); else console.warn('[đồng bộ]', c.r, 'không nhận:', a[3]); }
  else if (a[0] === 'CLOSED' && a[1] === 'b') { c.lui = LUI.length; const w = c.w; c.w = null; c.san = false; try { w.close(); } catch (e) { /* đã đóng */ } hong(c); APP.tt(); }
}
async function nhanTin(c, e) {
  const k = K;
  if (!k || !laO(e) || e.kind !== LOAI || e.pubkey !== k.pk || typeof e.content !== 'string' || !Array.isArray(e.tags)) return;
  const d = (e.tags.find(t => Array.isArray(t) && t[0] === 'd') || [])[1], at = Number(e.created_at) || 0;
  if (typeof d !== 'string') return;
  if (d === L.may) { c.co = Math.max(c.co, at); if (TIN && e.id === TIN.id && !TIM) daGui(c); }   // thấy gói của mình nằm trên máy chủ rồi cũng là đã nhận
  if (DA.has(e.id)) return;
  DA.add(e.id);
  let o; try { o = await moGoi(e.content, k); } catch (x) { return; }   // không phải gói của mã này, hay hỏng: bỏ qua
  if (K !== k || !laO(o)) return;
  const kv = laO(o.kv) ? o.kv : null;
  if (TIM) { if (d !== L.may && kv) TIM.thay(d, o, at); return; }
  if (d !== L.may) {
    if (o.roi) { if (L.ban[d] && at >= L.ban[d].at) delete L.ban[d]; } else if (!L.ban[d] || at >= L.ban[d].at) L.ban[d] = { ten: o.ten === 'điện thoại' ? 'điện thoại' : 'máy tính', at };
  } else L.gui = Math.max(L.gui, at);
  if (!kv) { luu(); APP.tt(); return; }
  const doi = gop(kv);
  L.lan = Date.now();
  if (doi.length) APP.nhan(doi);
  if (d === L.may && thieu(kv)) { dem++; L.cho = true; henGui(); }   // cửa sổ kia của máy này vừa ghi ngăn mà thiếu phần sửa ở đây
  luu(); APP.tt();
}
function duGoi(c) {   // vừa đọc xong máy chủ c: nó chưa có gói mới nhất của máy này thì gởi
  if (TIM || !K) return;
  if (TIN && tinDem === dem) { if (c.co < TIN.created_at) ban1(c, TIN); return; }
  if (L.cho || !L.gui) return gui();
  if (c.co < L.gui && !henBu) henBu = setTimeout(() => { henBu = 0; if (K && !TIM && !TIN && C.filter(x => x.san && x.co >= L.gui).length < 3) gui(); }, 5000);   // luôn có ít nhất ba máy chủ giữ gói mới nhất
}
const ban1 = (c, e) => { if (c.w && c.w.readyState === 1) c.w.send(JSON.stringify(['EVENT', e])); };
function henGui() { if (!K || TIM) return; clearTimeout(henT); henT = setTimeout(gui, 700); }   // bấm liền mấy cái thì gởi một lần
async function gui() {
  clearTimeout(henT); henT = 0;
  if (!K || TIM) return;
  if (dangKy) { henGui(); return; }
  dangKy = true;
  const k = K, n = dem;
  try {
    const e = await taoTin({ v: 1, ten: TEN, kv: L.kv }, k);
    if (K !== k) return;
    TIN = e; tinDem = n; L.gui = e.created_at; DA.add(e.id); luu();
    for (const c of C) if (c.san) ban1(c, e);
  } finally { dangKy = false; }
}
function daGui(c) {
  if (!TIN) return;
  c.co = TIN.created_at;
  if (!L.cho && L.lan) return;
  if (tinDem === dem) L.cho = false;
  L.lan = Date.now(); luu(); APP.tt();
  if (!L.cho && !hien()) setTimeout(cat, 500);   // cất máy lúc còn đang gởi: gởi xong thì thôi nối
}
/* ---------- bật, ghép, tắt ---------- */
function dung() { luot++; for (const c of C) thoi(c); clearTimeout(henT); clearTimeout(henBu); henT = henBu = 0; K = null; TIN = null; DA.clear(); }
async function vao(ma) { dung(); const l = luot, k = await sinhKhoa(ma); if (l !== luot) return; K = k; noiHet(); }   // trong lúc sinh khóa mà đã tắt hay đổi mã: thôi
// máy tạo mã: thông số của máy này là gốc, nên ghi lúc sửa là bây giờ
async function tao() {
  const ma = taoMa(), f = APP.lay(), t = nay();
  for (const k in f) if (!LA_HINH.test(k) || !L.kv[k] || JSON.stringify(L.kv[k][0]) !== JSON.stringify(f[k])) L.kv[k] = [f[k], t];
  Object.assign(L, { ma, gui: 0, cho: true, lan: 0, ban: {} }); dem++;
  soatApp(f); ghiDe(); APP.tt();
  await vao(ma);
  APP.tt();
}
const ghiDe = () => { try { localStorage.setItem(KHO, JSON.stringify(L)); } catch (e) { /* bị chặn */ } };
// máy nhập mã: phải thấy ngăn của máy kia mới ghép. Hình vẽ hai bên gộp lại, thông số lấy theo máy tạo mã (thông số ở đây ghi lúc sửa là 1, luôn cũ hơn)
async function ghep(x) {
  const ma = docMa(x);
  if (!ma) return 'Mã chưa đúng, soát lại 12 ký tự.';
  if (L.ma === ma) return '';
  const cu = L.ma;
  let xong; const p = new Promise(r => { xong = r; });
  const t = { ket: null, h: 0, xong, thay(d, o, at) { if (!t.ket || at >= t.ket.at) t.ket = { d, o, at }; clearTimeout(t.h); t.h = setTimeout(xong, 600); } };   // chờ thêm chút: máy chủ khác có khi giữ gói mới hơn
  if (TIM) TIM.xong();
  TIM = t; APP.tt();
  const het = setTimeout(xong, 15000);
  vao(ma).catch(xong);
  await p;
  clearTimeout(het); clearTimeout(t.h);
  if (TIM !== t) return 'Đã thôi ghép.';
  TIM = null;
  if (!t.ket) {
    const co = C.some(c => c.san);
    dung(); if (cu) vao(cu); APP.tt();
    return co ? 'Không thấy máy kia. Mở app ở máy kia cho hiện mã, soát lại mã rồi thử lại.' : 'Chưa nối được máy chủ. Kiểm tra mạng rồi thử lại.';
  }
  const f = APP.lay(), n = nay();
  for (const k in f) if (!LA_HINH.test(k)) L.kv[k] = [f[k], 1]; else if (!L.kv[k] || JSON.stringify(L.kv[k][0]) !== JSON.stringify(f[k])) L.kv[k] = [f[k], n];
  soatApp(f);
  const { d, o, at } = t.ket, doi = gop(o.kv);
  Object.assign(L, { ma, gui: 0, cho: true, lan: Date.now(), ban: { [d]: { ten: o.ten === 'điện thoại' ? 'điện thoại' : 'máy tính', at } } }); dem++;
  ghiDe(); DA.clear();
  if (doi.length) APP.nhan(doi);
  for (const c of C) thoi(c);   // nối lại từ đầu để nhận đủ mọi ngăn, rồi gởi ngăn của máy này
  noiHet(); APP.tt();
  return '';
}
function thoiGhep() { if (!TIM) return; const t = TIM; TIM = null; t.xong(); dung(); if (L.ma) vao(L.ma); APP.tt(); }
async function tat() {
  const k = K;
  L.ma = ''; L.cho = false; L.ban = {}; ghiDe(); clearTimeout(henT); henT = 0; APP.tt();
  if (k) {   // ghi đè ngăn của máy này bằng gói rỗng, báo cho máy kia biết
    try { const e = await taoTin({ v: 1, ten: TEN, roi: 1 }, k); L.gui = e.created_at; ghiDe(); for (const c of C) ban1(c, e); await new Promise(r => setTimeout(r, 1200)); } catch (e) { /* mất mạng: thôi */ }
  }
  if (K === k) dung();
  APP.tt();
}
/* ---------- khởi động ---------- */
// app: lay() trạng thái app thành các khóa; nhan(khóa) đưa L.kv[khóa] vào app; tt() vẽ lại phần đồng bộ trong bảng Cài đặt
function batDau(app) {
  APP = app;
  if (!DUOC || !L.ma) return;
  const f = APP.lay(), t = nay();
  soatApp(f);
  // bản lưu đồng bộ là gốc (lần sửa nào cũng ghi vào đó ngay): thứ nào trong app lệch thì theo nó; hình chưa có trong đó thì thêm vào, không coi là đã xóa
  for (const k in f) if (!L.kv[k]) { L.kv[k] = [f[k], LA_HINH.test(k) ? t : 1]; L.cho = true; }
  const lech = Object.keys(L.kv).filter(k => L.kv[k][0] === null ? k in f : JSON.stringify(L.kv[k][0]) !== PH[k]);
  if (lech.length) APP.nhan(lech);
  vao(L.ma).catch(e => console.warn('[đồng bộ]', e));
}
document.addEventListener('visibilitychange', () => {
  if (hien()) { noiHet(); return; }
  if (!K) return;
  if (L.cho && henT) gui();   // vừa sửa xong đã cất máy: gởi luôn
  setTimeout(cat, L.cho ? 4000 : 0);
});
window.addEventListener('online', noiHet);
window.addEventListener('storage', e => {   // cửa sổ kia của app trên máy này vừa ghi
  if (e.key !== KHO) return;
  const c = docKho();
  if (c.ma !== L.ma) { L = c; dung(); if (L.ma) { soatApp(APP.lay()); APP.nhan(Object.keys(L.kv)); vao(L.ma); } APP.tt(); return; }
  const d = gop(c.kv);
  L.gui = Math.max(L.gui, c.gui); L.ban = c.ban; L.lan = Math.max(L.lan, c.lan);
  if (d.length) APP.nhan(d);
  APP.tt();
});
// nối đã lâu mà im: hỏi thử, không ai trả lời thì nối lại (máy vừa thức dậy, vừa đổi mạng)
setInterval(() => {
  if (!K || !hien()) return;
  for (const c of C) if (c.w && Date.now() - c.nghe > 50e3) {
    if (Date.now() - c.nghe > 75e3) { thoi(c); noi(c); } else if (c.w.readyState === 1) c.w.send(JSON.stringify(['REQ', 'p', { kinds: [LOAI], authors: [K.pk], since: Math.floor(Date.now() / 1000), limit: 1 }]));
  }
}, 20e3);
return {
  DUOC, TEN, batDau, doi, tao, ghep, tat, thoiGhep, docMa, ghiMa, soatApp,
  lay: k => L.kv[k] && L.kv[k][0],
  tt: () => ({ ma: L.ma, tim: !!TIM, noi: C.filter(c => c.san).length, cho: L.cho, lan: L.lan, ban: Object.values(L.ban).map(b => b.ten) })
};
})();
