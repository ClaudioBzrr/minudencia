import { copyFile, mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";

const executablePath = process.env.CHROME_PATH ?? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const baseURL = process.env.BASE_URL ?? "http://localhost:5173";
const outDir = "../docs/screenshots";

await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({ executablePath, headless: true });

const desktop = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  reducedMotion: "reduce",
});
const page = await desktop.newPage();

const settle = async () => {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(300);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(200);
};

await page.goto(baseURL, { waitUntil: "networkidle" });
await page.getByRole("heading", { name: /Extrato de investimento/ }).waitFor();
await settle();
await page.screenshot({ path: `${outDir}/landing.png`, fullPage: true });
await copyFile(`${outDir}/landing.png`, "../web/public/share.png");
console.log("landing + share");

await page.locator(".hero-copy").getByRole("button", { name: "Ver o extrato da Marina" }).click();
await page.waitForURL("**/app", { timeout: 15000 });
await page.getByRole("heading", { name: /Olá, Marina/ }).waitFor();
await page.getByText(/Prévia das 6 primeiras linhas/).waitFor({ timeout: 15000 });
await settle();
await page.screenshot({ path: `${outDir}/investor.png`, fullPage: true });
console.log("investor");

await page.goto(`${baseURL}/auditoria`, { waitUntil: "networkidle" });
await page.getByRole("heading", { name: "Auditoria da conta" }).waitFor();
await page.getByText("144").first().waitFor();
await settle();
await page.screenshot({ path: `${outDir}/audit.png`, fullPage: true });
console.log("audit");

await page.getByLabel("Trocar perfil da demonstração").selectOption("ana");
await page.waitForURL("**/assessor", { timeout: 15000 });
await page.getByText("Patrimônio consolidado", { exact: true }).waitFor();
await settle();
await page.screenshot({ path: `${outDir}/advisor.png`, fullPage: true });
console.log("advisor");

const mobile = await browser.newContext({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  reducedMotion: "reduce",
});
const phone = await mobile.newPage();

await phone.goto(baseURL, { waitUntil: "networkidle" });
await phone.getByRole("heading", { name: /Extrato de investimento/ }).waitFor();
await phone.evaluate(() => document.fonts.ready);
await phone.waitForTimeout(400);
await phone.screenshot({ path: `${outDir}/mobile-landing.png`, fullPage: true });
console.log("mobile landing");

await phone.locator(".hero-copy").getByRole("button", { name: "Ver o extrato da Marina" }).click();
await phone.waitForURL("**/app", { timeout: 15000 });
await phone.getByRole("heading", { name: /Olá, Marina/ }).waitFor();
await phone.getByText("De onde veio o resultado").waitFor();
await phone.waitForTimeout(600);
await phone.screenshot({ path: `${outDir}/mobile-investor.png`, fullPage: true });
console.log("mobile investor");

await browser.close();
