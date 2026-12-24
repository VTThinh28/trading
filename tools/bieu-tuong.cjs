// Vẽ biểu tượng app ra docs/icons. Chạy: NODE_PATH=$(npm root -g) node tools/bieu-tuong.cjs
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
const OUT = path.join(__dirname, '..', 'docs', 'icons');
const nen = (x, y1, y2, a, b, c) => `<path d="M${x} ${y1}V${y2}" stroke="${c}" stroke-width="16" stroke-linecap="round"/><rect x="${x - 36}" y="${a}" width="72" height="${b - a}" rx="12" fill="${c}"/>`;
const hinh = nen(146, 214, 400, 258, 358, '#f7525f') + nen(256, 150, 344, 196, 300, '#22ab94') + nen(366, 92, 280, 128, 236, '#f7a600');
const svg = (bo, thu) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="${bo}" fill="#131722"/><g transform="translate(256 256) scale(${thu}) translate(-256 -246)">${hinh}</g></svg>`;
(async () => {
  const b = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch({ executablePath: '/usr/bin/google-chrome' }));
  const p = await b.newPage();
  for (const [ten, co, bo, thu] of [['icon-32', 32, 112, 1.12], ['icon-180', 180, 0, 1], ['icon-192', 192, 112, 1.05], ['icon-512', 512, 112, 1.05], ['maskable-192', 192, 0, .84], ['maskable-512', 512, 0, .84]]) {
    await p.setViewportSize({ width: co, height: co });
    await p.setContent(`<style>*{margin:0}svg{display:block;width:${co}px;height:${co}px}</style>${svg(bo, thu)}`);
    fs.writeFileSync(path.join(OUT, ten + '.png'), await p.screenshot({ omitBackground: true }));
  }
  await b.close();
})();
