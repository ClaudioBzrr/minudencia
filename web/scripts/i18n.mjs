import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const executablePath = process.env.CHROME_PATH ?? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const baseURL = process.env.BASE_URL ?? "http://localhost:5173";
const apiURL = process.env.API_URL ?? "http://localhost:3000";

const browser = await chromium.launch({ executablePath, headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
await context.addInitScript(() => {
  try {
    sessionStorage.setItem("minudencia.assistant.auto-opened", "1");
  } catch {
    // Ignore storage restrictions.
  }
});
const page = await context.newPage();

const errors = [];
page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
page.on("console", (message) => {
  if (message.type() === "error" && !message.text().includes("401 (Unauthorized)")) {
    errors.push(`console: ${message.text()}`);
  }
});

try {
  await page.goto(baseURL, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: /Extrato de investimento/ }).waitFor();

  await page.locator(".lang-switch").getByRole("button", { name: "EN" }).click();
  await page.getByRole("heading", { name: /Investment statements/ }).waitFor();
  assert.equal(await page.locator("html").getAttribute("lang"), "en");
  assert.equal(await page.title(), "Minudência — the statement that explains itself");
  console.log("landing EN ok");

  await page.locator(".hero-actions").getByRole("button", { name: "View Marina's statement" }).click();
  await page.waitForURL("**/app", { timeout: 15000 });
  await page.getByRole("heading", { name: /Hello, Marina/ }).waitFor();
  await page.getByRole("heading", { name: "Where the result came from" }).waitFor();
  const narrative = await page.locator(".narrative").first().innerText();
  assert.match(narrative, /Your result in/);
  const patrimony = await page.locator(".patrimony .sr-only").first().innerText();
  assert.match(patrimony, /^R\$\d{1,3}(,\d{3})*\.\d{2}$/);
  const usdLine = await page.locator(".patrimony-usd .sr-only").first().innerText();
  assert.match(usdLine, /^US\$ \d{1,3}(,\d{3})*\.\d{2}/);
  console.log("investor EN ok");

  await page.getByRole("button", { name: "Ask the statement" }).click();
  await page.getByLabel("Your question about the statement").fill("How much did I pay in fees?");
  await page.getByRole("button", { name: "Ask", exact: true }).click();
  await page.getByText(/You paid .* in fees/).waitFor({ timeout: 15000 });
  await page.locator("button.citation").first().waitFor();
  const citation = await page.locator("button.citation").first().innerText();
  assert.match(citation, /Statement/);
  console.log("assistant EN + citation ok");

  await page.getByRole("link", { name: "Audit" }).click();
  await page.getByRole("heading", { name: "Account audit" }).waitFor();
  await page.getByText(/closing = opening \+ contributions/).waitFor();
  console.log("audit EN ok");

  const pdf = await context.request.get(`${apiURL}/api/statements/2026-11/pdf?lang=en`);
  assert.equal(pdf.status(), 200);
  assert.match(pdf.headers()["content-type"] ?? "", /application\/pdf/);
  const bytes = await pdf.body();
  assert.ok(bytes.byteLength > 1000, "PDF should have content");
  assert.equal(bytes.subarray(0, 4).toString(), "%PDF");
  console.log(`PDF EN ok (${bytes.byteLength} bytes)`);

  await page.goto(baseURL, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: /Investment statements/ }).waitFor();
  console.log("EN persisted after reload");

  await page.locator(".lang-switch").getByRole("button", { name: "PT" }).click();
  await page.getByRole("heading", { name: /Extrato de investimento/ }).waitFor();
  assert.equal(await page.locator("html").getAttribute("lang"), "pt-BR");
  console.log("back to PT ok");

  const phoneContext = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
  const phone = await phoneContext.newPage();
  await phone.goto(baseURL, { waitUntil: "networkidle" });
  await phone.locator(".lang-switch").getByRole("button", { name: "EN" }).click();
  await phone.getByRole("heading", { name: /Investment statements/ }).waitFor();
  const landingWidth = await phone.evaluate(() => ({
    client: document.documentElement.clientWidth,
    scroll: document.documentElement.scrollWidth,
  }));
  assert.equal(landingWidth.scroll, landingWidth.client, "EN landing must not overflow at 390px");
  await phone.locator(".hero-actions").getByRole("button", { name: "View Marina's statement" }).click();
  await phone.waitForURL("**/app", { timeout: 15000 });
  await phone.getByRole("heading", { name: /Hello, Marina/ }).waitFor();
  const appWidth = await phone.evaluate(() => ({
    client: document.documentElement.clientWidth,
    scroll: document.documentElement.scrollWidth,
  }));
  assert.equal(appWidth.scroll, appWidth.client, "EN app must not overflow at 390px");
  await phoneContext.close();
  console.log("EN mobile 390px ok");

  if (errors.length > 0) {
    console.error("Browser errors:");
    for (const error of errors) console.error(` - ${error}`);
    process.exitCode = 1;
  } else {
    console.log("no browser errors");
  }
} catch (error) {
  console.error("I18N FAILED:", error.message);
  await page.screenshot({ path: "i18n-failure.png", fullPage: true });
  process.exitCode = 1;
} finally {
  await browser.close();
}
