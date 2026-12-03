// Screenshot pages with the locally installed Edge/Chrome (puppeteer-core; no browser download).
// usage: node scripts/site/screenshot.mjs <outDir> <name>=<url>[@WxH] ...
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const candidates = [
  process.env.BROWSER,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium-browser', '/usr/bin/chromium'
].filter(Boolean);
const executablePath = candidates.find((p) => fs.existsSync(p));
const [outDir, ...shots] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const browser = await puppeteer.launch({ executablePath, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const s of shots) {
  const [, name, url, w, h] = s.match(/^([^=]+)=(.+?)(?:@(\d+)x(\d+))?$/);
  const page = await browser.newPage();
  const errors = [];
  page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && errors.push(`${m.type()}: ${m.text()}`));
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.setViewport({ width: +(w || 1400), height: +(h || 900), deviceScaleFactor: 1 });
  await page.goto(url, { waitUntil: 'networkidle0', timeout: 60000 });
  await new Promise((r) => setTimeout(r, +(process.env.SHOT_WAIT_MS || 2500)));
  await page.screenshot({ path: `${outDir}/${name}.png` });
  console.log(`${name}: ${url}${errors.length ? '\n  ' + errors.join('\n  ') : ''}`);
  await page.close();
}
await browser.close();
