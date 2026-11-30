// 🏕️ 입장 화면 배경 일러스트 뽑기 (v1.26.4): scripts/join-art.html 의 장면을 1920×1080 JPG 로 public/join/ 에 저장
// 사용법: node scripts/join-art.mjs [미리보기 폴더]
//   (puppeteer-core 는 포트폴리오 작업 폴더의 것을 빌려 쓴다 — 홍보 영상 도구와 같다)
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire('/Users/parkseonghun/Desktop/career/포트폴리오_장표/package.json');
const puppeteer = require('puppeteer-core');
const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, '..', 'public', 'join');
fs.mkdirSync(out, { recursive: true });
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new' });
const page = await b.newPage();
await page.goto('file://' + path.join(here, 'join-art.html'));
await page.evaluate(() => document.fonts.load('800 34px Moneygraphy'));
const scenes = await page.evaluate(() => window.SCENES);
for (const s of scenes) {
  const url = await page.evaluate((s) => window.render(s), s);
  const file = path.join(out, `${s}.jpg`);
  fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
  console.log(file, Math.round(fs.statSync(file).size / 1024) + 'KB');
}
await b.close();
