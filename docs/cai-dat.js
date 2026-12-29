/* Cài app lên màn hình chính, chạy khi mất mạng, và tự lên bản mới. */
(() => {
'use strict';
const $ = s => document.querySelector(s);
const box = $('#inst'), tx = $('#instTx'), go = $('#instGo');
const KEY = 'trading-app:an-dong-cai';
const installed = () => matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true;
let ev = null, off = false;
try { off = !!localStorage.getItem(KEY); } catch (e) {}
function show(text, btn) { if (installed()) return; tx.textContent = text; go.hidden = !btn; box.hidden = false; }
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); ev = e; show('Cài Trading lên màn hình chính để mở như một app.', true); });
window.addEventListener('appinstalled', () => { ev = null; show('Đã cài xong. Từ giờ mở Trading bằng biểu tượng trên màn hình chính.', false); });
go.addEventListener('click', async () => {
  if (!ev) return;
  const e = ev; ev = null; go.hidden = true;
  e.prompt();
  const c = await e.userChoice.catch(() => null);
  if (c && c.outcome === 'accepted') tx.textContent = 'Đang cài…'; else box.hidden = true;
});
$('#instX').addEventListener('click', () => { box.hidden = true; try { localStorage.setItem(KEY, '1'); } catch (e) {} });
// trình duyệt không tự mời cài (mở từ app khác, hoặc không phải Chrome): chỉ cách cài bằng tay, một lần
setTimeout(() => {
  if (ev || off || installed() || !box.hidden || !matchMedia('(pointer:coarse)').matches) return;
  show('Để cài: mở trang này bằng Chrome, bấm ⋮ ở góc trên, chọn Thêm vào màn hình chính.', false);
}, 5000);

if ('serviceWorker' in navigator) {
  const had = !!navigator.serviceWorker.controller;   // lần đầu mở thì chưa có, không cần tải lại
  let fresh = false, asked = Date.now(), used = false;
  window.addEventListener('pointerdown', () => { used = true; }, { capture: true, once: true });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
    // hỏi bản mới lúc app bị che hay hiện lại, và cứ 10 phút một lần khi để mở; có bản mới thì đổi lúc app đang ẩn, không làm gián đoạn
    const hoi = () => { if (Date.now() - asked > 600e3) { asked = Date.now(); reg.update().catch(() => {}); } };
    document.addEventListener('visibilitychange', () => { if (document.hidden && fresh) location.reload(); else hoi(); });
    setInterval(hoi, 60e3);
  }).catch(() => {});
  // đang ẩn, hoặc vừa mở app, chưa chạm vào đâu mà đã có bản mới thì đổi sang bản mới luôn
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!had) return; fresh = true; if (document.hidden || (!used && performance.now() < 15e3)) location.reload(); });
}
})();
