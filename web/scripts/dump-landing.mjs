import fs from "node:fs";
import { chromium } from "playwright-core";

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH ?? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  headless: true,
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto("http://localhost:5173/", { waitUntil: "networkidle" });
fs.mkdirSync(".taste-skill", { recursive: true });
fs.writeFileSync(".taste-skill/landing.html", await page.content(), "utf8");
await browser.close();
console.log("wrote .taste-skill/landing.html");
