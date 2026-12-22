// 로컬 검증용: 헤드리스 크롬에서 열어 콘솔 오류 확인 + 스크린샷
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW || 'playwright');
const PORT = +(process.env.PORT || 8766);
const out = process.argv[2] || 'shots';
const steps = JSON.parse(process.argv[3] || '[]');
const vp = JSON.parse(process.argv[4] || '{"width":1280,"height":800}');
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const root = path.join(process.cwd(), 'dist');
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(root, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': { '.html': 'text/html', '.glb': 'model/gltf-binary', '.webp': 'image/webp', '.hdr': 'application/octet-stream' }[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
await new Promise((ok) => srv.listen(PORT, ok));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: vp, deviceScaleFactor: 1 });
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log('[console]', m.type(), m.text().slice(0, 300)); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'commit' });
await page.waitForFunction(() => window.__app, null, { timeout: 120000 });
await page.waitForTimeout(2500);
let i = 0;
for (const s of steps) {
  if (s.eval) await page.evaluate(s.eval);
  if (s.click) await page.click(s.click);
  await page.waitForTimeout(s.wait || 1800);
  if (s.shot) await page.screenshot({ path: `${out}/${s.shot}.png` });
  i++;
}
await browser.close();
srv.close();
