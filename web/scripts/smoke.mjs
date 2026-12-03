import { chromium } from "playwright-core";

const executablePath = process.env.CHROME_PATH ?? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const baseURL = process.env.BASE_URL ?? "http://localhost:5173";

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

const shot = async (name) => {
  await page.screenshot({ path: `smoke-${name}.png`, fullPage: true });
  console.log(`screenshot smoke-${name}.png`);
};

try {
  await page.goto(baseURL, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: /Extrato de investimento/ }).waitFor();
  console.log("landing ok");
  await shot("landing");

  await page.locator(".hero-copy").getByRole("button", { name: "Ver o extrato da Marina" }).click();
  await page.waitForURL("**/app", { timeout: 15000 });
  await page.getByRole("heading", { name: /Olá, Marina/ }).waitFor();
  await page.getByRole("heading", { name: "De onde veio o resultado" }).waitFor();
  await page.getByText(/Prévia das 6 primeiras linhas/).waitFor({ timeout: 15000 });
  console.log("investor dashboard ok");
  await shot("investor");

  await page.getByRole("button", { name: "Pergunte ao extrato" }).click();
  await page.getByRole("button", { name: "Por que setembro foi negativo?" }).click();
  await page.getByText(/Em setembro de 2026, seu resultado foi negativo/).waitFor({ timeout: 15000 });
  const citation = page.locator("button.citation").first();
  await citation.waitFor();
  console.log("assistant negative answer + citation ok");
  await shot("assistant");

  await citation.click();
  await page.waitForURL(/\/app\/extrato\/2026-09/, { timeout: 15000 });
  await page.getByRole("heading", { name: /Extrato de setembro/ }).waitFor();
  await page.getByText(/Você chegou pela citação da linha/).waitFor();
  console.log("statement citation navigation ok");
  await shot("statement");

  await page.getByRole("button", { name: "Apagar linha 4" }).click();
  await page.getByText(/A linha 4 foi apagada/).first().waitFor();
  await page.getByRole("button", { name: "Duplicar linha 4" }).click();
  await page.getByText(/A linha 4 aparece duas vezes/).first().waitFor();
  await page.getByRole("button", { name: "Restaurar" }).click();
  console.log("break the statement proof ok");

  await page.goto(`${baseURL}/auditoria`, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: "Auditoria da conta" }).waitFor();
  await page.getByText("144").first().waitFor();
  console.log("audit ok");
  await shot("audit");

  await page.getByLabel("Perfil e sessão").selectOption("ana");
  await page.waitForURL("**/assessor", { timeout: 15000 });
  await page.getByRole("heading", { name: /Carteira da Ana/ }).waitFor();
  await page.getByText("Escopo por perfil").waitFor();
  await page.getByText("Patrimônio consolidado", { exact: true }).waitFor();
  await page.getByText("Marina Costa", { exact: true }).first().waitFor();
  console.log("advisor ok");
  await shot("advisor");

  await page.getByLabel("Perfil e sessão").selectOption("carla");
  await page.waitForURL("**/gestor", { timeout: 15000 });
  await page.getByRole("heading", { name: "Visão do gestor" }).waitFor();
  await page.getByText("Agências por captação").waitFor();
  console.log("manager ok");
  await shot("manager");

  if (errors.length > 0) {
    console.error("Browser errors:");
    for (const error of errors) console.error(` - ${error}`);
    process.exitCode = 1;
  } else {
    console.log("no browser errors");
  }
} catch (error) {
  console.error("SMOKE FAILED:", error.message);
  await shot("failure");
  process.exitCode = 1;
} finally {
  await browser.close();
}
