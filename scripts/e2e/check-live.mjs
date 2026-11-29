import puppeteer from 'puppeteer';
const browser = await puppeteer.launch({ headless: true, defaultViewport: { width: 400, height: 850 } });
const page = await browser.newPage();
await page.goto('https://anozadze.github.io/BenchBake/?turbo=10', { waitUntil: 'networkidle0' });
await page.waitForSelector('button', { timeout: 30000 });
const start = await page.evaluate(() => document.body.innerText.slice(0, 300));
// click through to the kitchen
const btns = await page.$$('button');
for (const b of btns) {
  const t = await b.evaluate(el => el.textContent);
  if (t && t.includes('Start a new campaign')) { await b.click(); break; }
}
await new Promise(r => setTimeout(r, 1500));
const kitchen = await page.evaluate(() => ({
  text: document.body.innerText.slice(0, 600),
  tabs: [...document.querySelectorAll('button')].map(b => b.textContent).slice(0, 12),
  hasHint: !!document.querySelector('[class*=hint], [data-testid*=hint]') || document.body.innerText.includes('How to'),
  timer: (document.body.innerText.match(/\d{2}:\d{2}/) || [])[0] ?? null,
}));
console.log(JSON.stringify({ start, kitchen }, null, 1));
await browser.close();
