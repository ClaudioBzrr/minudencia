import { copyFile, mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";

const executablePath = process.env.CHROME_PATH ?? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const baseURL = process.env.BASE_URL ?? "http://localhost:5173";
const outDir = "../docs/screenshots";

await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({ executablePath, headless: true });

const settlePage = async (page) => {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(300);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(200);
};

// Documentation screenshots show the page, not the fixed launcher.
const hideAssistantChrome = async (page) => {
  await page.addStyleTag({
    content:
      ".assistant-fab { display: none !important; } .app-shell .app-footer { padding-bottom: 34px !important; }",
  });
};

const desktop = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  reducedMotion: "reduce",
});
await desktop.addInitScript(() => {
  try {
    sessionStorage.setItem("minudencia.assistant.auto-opened", "1");
  } catch {
    // Ignore storage restrictions.
  }
});
const page = await desktop.newPage();

await page.goto(baseURL, { waitUntil: "networkidle" });
await page.getByRole("heading", { name: /Extrato de investimento/ }).waitFor();
await settlePage(page);
await page.screenshot({ path: `${outDir}/landing.png`, fullPage: true });
await copyFile(`${outDir}/landing.png`, "../web/public/share.png");
console.log("landing + share");

await page.locator(".hero-copy").getByRole("button", { name: "Ver o extrato da Marina" }).click();
await page.waitForURL("**/app", { timeout: 15000 });
await page.getByRole("heading", { name: /Olá, Marina/ }).waitFor();
await page.getByText(/Prévia das 6 primeiras linhas/).waitFor({ timeout: 15000 });
await hideAssistantChrome(page);
await settlePage(page);
await page.screenshot({ path: `${outDir}/investor.png`, fullPage: true });
console.log("investor");

await page.goto(`${baseURL}/app/extrato/2026-09`, { waitUntil: "networkidle" });
await page.getByRole("heading", { name: /Extrato de setembro/ }).waitFor();
await page.getByRole("button", { name: "Apagar linha 4" }).click();
await page.getByText(/A linha 4 foi apagada/).first().waitFor();
await hideAssistantChrome(page);
await page.waitForTimeout(300);
await page.screenshot({ path: `${outDir}/proof.png`, fullPage: true });
console.log("proof");

await page.goto(`${baseURL}/auditoria`, { waitUntil: "networkidle" });
await page.getByRole("heading", { name: "Auditoria da conta" }).waitFor();
await page.getByText("144").first().waitFor();
await hideAssistantChrome(page);
await settlePage(page);
await page.screenshot({ path: `${outDir}/audit.png`, fullPage: true });
console.log("audit");

await page.getByLabel("Perfil e sessão").selectOption("ana");
await page.waitForURL("**/assessor", { timeout: 15000 });
await page.getByText("Patrimônio consolidado", { exact: true }).waitFor();
await hideAssistantChrome(page);
await settlePage(page);
await page.screenshot({ path: `${outDir}/advisor.png`, fullPage: true });
console.log("advisor");

const assistant = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  reducedMotion: "reduce",
});
await assistant.addInitScript(() => {
  try {
    sessionStorage.setItem("minudencia.assistant.auto-opened", "1");
  } catch {
    // Ignore storage restrictions.
  }
});
const assistantPage = await assistant.newPage();
await assistantPage.goto(baseURL, { waitUntil: "networkidle" });
await assistantPage.locator(".hero-actions").getByRole("button", { name: "Ver o extrato da Marina" }).click();
await assistantPage.waitForURL("**/app", { timeout: 15000 });
await assistantPage.locator(".assistant-fab").waitFor();
await assistantPage.locator(".assistant-fab").click();
await assistantPage.getByRole("button", { name: "Por que setembro foi negativo?" }).click();
await assistantPage.getByText(/Em setembro de 2026, seu resultado foi negativo/).waitFor({ timeout: 15000 });
await assistantPage.waitForTimeout(500);
await assistantPage.screenshot({ path: `${outDir}/assistant.png`, fullPage: false });
console.log("assistant");
await assistant.close();

const english = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  reducedMotion: "reduce",
});
await english.addInitScript(() => localStorage.setItem("minudencia.locale", "en"));
await english.addInitScript(() => {
  try {
    sessionStorage.setItem("minudencia.assistant.auto-opened", "1");
  } catch {
    // Ignore storage restrictions.
  }
});
const enPage = await english.newPage();

await enPage.goto(baseURL, { waitUntil: "networkidle" });
await enPage.getByRole("heading", { name: /Investment statements/ }).waitFor();
await settlePage(enPage);
await enPage.screenshot({ path: `${outDir}/landing-en.png`, fullPage: true });
console.log("landing EN");

await enPage.locator(".hero-copy").getByRole("button", { name: "View Marina's statement" }).click();
await enPage.waitForURL("**/app", { timeout: 15000 });
await enPage.getByRole("heading", { name: /Hello, Marina/ }).waitFor();
await enPage.getByText(/Preview of the first 6/).waitFor({ timeout: 15000 });
await hideAssistantChrome(enPage);
await settlePage(enPage);
await enPage.screenshot({ path: `${outDir}/investor-en.png`, fullPage: true });
console.log("investor EN");

await enPage.getByLabel("Profile and session").selectOption("ana");
await enPage.waitForURL("**/assessor", { timeout: 15000 });
await enPage.getByText("Consolidated assets", { exact: true }).waitFor();
await hideAssistantChrome(enPage);
await settlePage(enPage);
await enPage.screenshot({ path: `${outDir}/advisor-en.png`, fullPage: true });
console.log("advisor EN");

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
await hideAssistantChrome(phone);
await phone.screenshot({ path: `${outDir}/mobile-investor.png`, fullPage: true });
console.log("mobile investor");

await browser.close();
