import { chromium } from "playwright-core";

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH ?? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  headless: true,
});
const sizes = [
  [1440, 900],
  [1024, 768],
  [768, 1024],
  [390, 844],
];
for (const [width, height] of sizes) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto("http://localhost:5173/", { waitUntil: "networkidle" });
  const data = await page.evaluate(() => {
    const rect = (selector) => {
      const el = document.querySelector(selector);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), height: Math.round(r.height) };
    };
    return {
      hero: rect(".hero--landing"),
      firstSection: rect("#como-funciona"),
      h1: rect("h1"),
      app: rect(".app-preview"),
      scrollWidth: document.documentElement.scrollWidth,
      width: document.documentElement.clientWidth,
    };
  });
  console.log(`${width}x${height}`, JSON.stringify(data));
  await page.screenshot({ path: `viewport-${width}.png`, fullPage: false });
  await page.close();
}
await browser.close();
