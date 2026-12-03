// Sweep the mouse over the map until a tooltip appears, then screenshot it.
import puppeteer from 'puppeteer-core';
const [url, out] = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
await page.setViewport({ width: 1400, height: 900 });
await page.goto(url, { waitUntil: 'networkidle0' });
await new Promise((r) => setTimeout(r, 2500));
let found = null;
outer: for (let y = 420; y < 860; y += 9) for (let x = 700; x < 1300; x += 9) {
  await page.mouse.move(x, y);
  if (await page.$('.map-wrap .tooltip h4')) {
    const t = await page.$eval('.map-wrap .tooltip', (e) => e.innerText);
    if (!/Click for district/.test(t)) { found = t; break outer; }
  }
}
await page.screenshot({ path: out });
console.log(found ?? 'no booth tooltip found', errs);
await browser.close();
