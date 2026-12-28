// Vẽ biểu tượng app (biểu tượng Bitcoin) ra docs/icons. Chạy: NODE_PATH=$(npm root -g) node tools/bieu-tuong.cjs
// Đổi hình thì ĐẶT TÊN TỆP MỚI rồi sửa manifest.webmanifest, index.html, sw.js theo: Chrome trên điện thoại chỉ thay biểu tượng
// ngoài màn hình chính khi thấy địa chỉ biểu tượng trong manifest khác trước.
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
const OUT = path.join(__dirname, '..', 'docs', 'icons');
// chữ B của biểu tượng Bitcoin (hình của cộng đồng Bitcoin, không giữ bản quyền), ô vẽ 64 x 64
const B = 'm46.103,27.444c0.637-4.258-2.605-6.547-7.038-8.074l1.438-5.768-3.511-0.875-1.4,5.616c-0.923-0.23-1.871-0.447-2.813-0.662l1.41-5.653-3.509-0.875-1.439,5.766c-0.764-0.174-1.514-0.346-2.242-0.527l0.004-0.018-4.842-1.209-0.934,3.75s2.605,0.597,2.55,0.634c1.422,0.355,1.679,1.296,1.636,2.042l-1.638,6.571c0.098,0.025,0.225,0.061,0.365,0.117-0.117-0.029-0.242-0.061-0.371-0.092l-2.296,9.205c-0.174,0.432-0.615,1.08-1.609,0.834,0.035,0.051-2.552-0.637-2.552-0.637l-1.743,4.019,4.569,1.139c0.85,0.213,1.683,0.436,2.503,0.646l-1.453,5.834,3.507,0.875,1.439-5.772c0.958,0.26,1.888,0.5,2.798,0.726l-1.434,5.745,3.511,0.875,1.453-5.823c5.987,1.133,10.489,0.676,12.384-4.739,1.527-4.36-0.076-6.875-3.226-8.515,2.294-0.529,4.022-2.038,4.483-5.155zm-8.022,11.249c-1.085,4.36-8.426,2.003-10.806,1.412l1.928-7.729c2.38,0.594,10.012,1.77,8.878,6.317zm1.086-11.312c-0.99,3.966-7.1,1.951-9.082,1.457l1.748-7.01c1.982,0.494,8.365,1.416,7.334,5.553z';
// tron: hình tròn cam, ngoài trong suốt (thẻ trình duyệt, máy tính); không tròn: nền cam kín cả ô để điện thoại tự cắt góc
const svg = (tron, to) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${tron ? '<circle cx="32" cy="32" r="32"' : '<rect width="64" height="64"'} fill="#f7931a"/><path transform="translate(32 32) scale(${to}) translate(-31.8 -32)" fill="#fff" d="${B}"/></svg>`;
(async () => {
  const b = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch({ executablePath: '/usr/bin/google-chrome' }));
  const p = await b.newPage();
  for (const [ten, co, tron, to] of [['btc-32', 32, true, 1.2], ['btc-180', 180, false, 1.04], ['btc-192', 192, true, 1], ['btc-512', 512, true, 1], ['btc-maskable-192', 192, false, .96], ['btc-maskable-512', 512, false, .96]]) {
    await p.setViewportSize({ width: co, height: co });
    await p.setContent(`<style>*{margin:0}svg{display:block;width:${co}px;height:${co}px}</style>${svg(tron, to)}`);
    fs.writeFileSync(path.join(OUT, ten + '.png'), await p.screenshot({ omitBackground: true }));
  }
  await b.close();
})();
