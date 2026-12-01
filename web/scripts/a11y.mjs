import fs from "node:fs";
import { chromium } from "playwright-core";

const executablePath = process.env.CHROME_PATH ?? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const baseURL = process.env.BASE_URL ?? "http://localhost:5173";
const axeSource = fs.readFileSync("node_modules/axe-core/axe.min.js", "utf8");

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

const violations = [];

async function audit(name) {
  await page.addScriptTag({ content: axeSource });
  const result = await page.evaluate(async () => {
    return await window.axe.run(document, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] },
      resultTypes: ["violations"],
    });
  });
  const serious = result.violations.filter((v) => v.impact === "critical" || v.impact === "serious");
  console.log(`${name}: ${result.violations.length} violations (${serious.length} serious/critical)`);
  for (const violation of serious) {
    violations.push({ page: name, ...violation });
    console.log(`  [${violation.impact}] ${violation.id}: ${violation.help}`);
    for (const node of violation.nodes.slice(0, 3)) {
      console.log(`    ${node.target.join(" ")} — ${node.failureSummary?.split("\n")[0] ?? ""}`);
    }
  }
}

try {
  await page.goto(baseURL, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: /Extrato de investimento/ }).waitFor();
  await page.waitForTimeout(1000);
  await audit("landing");
  const motion = await page.evaluate(() => {
    const hero = document.querySelector(".hero-enter");
    const bar = document.querySelector(".app-preview__bar-fill");
    return {
      hero: hero ? getComputedStyle(hero).animationName : null,
      bar: bar ? getComputedStyle(bar).animationName : null,
    };
  });
  console.log("motion:", JSON.stringify(motion));

  await page.keyboard.press("Tab");
  await page.waitForTimeout(250);
  const skip = await page.evaluate(() => {
    const active = document.activeElement;
    const rect = active?.getBoundingClientRect();
    return {
      tag: active?.tagName,
      text: active?.textContent,
      top: rect ? Math.round(rect.top) : null,
      boxShadow: active ? getComputedStyle(active).boxShadow : null,
    };
  });
  console.log("skip link focus:", JSON.stringify(skip));
  await page.keyboard.press("Enter");
  const afterSkip = await page.evaluate(() => ({
    tag: document.activeElement?.tagName,
    id: document.activeElement?.id ?? null,
  }));
  console.log("after skip link:", JSON.stringify(afterSkip));

  await page.locator(".hero-copy").getByRole("button", { name: "Ver o extrato da Marina" }).click();
  await page.waitForURL("**/app");
  await page.getByRole("heading", { name: /Olá, Marina/ }).waitFor();
  await audit("investor");

  await page.goto(`${baseURL}/app/extrato/2026-09`, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: /Extrato de setembro/ }).waitFor();
  await audit("statement");

  await page.goto(`${baseURL}/auditoria`, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: "Auditoria da conta" }).waitFor();
  await audit("audit");

  await page.getByLabel("Trocar perfil da demonstração").selectOption("ana");
  await page.waitForURL("**/assessor");
  await page.getByText("Escopo por perfil").waitFor();
  await audit("advisor");

  await page.getByLabel("Trocar perfil da demonstração").selectOption("carla");
  await page.waitForURL("**/gestor");
  await page.getByRole("heading", { name: "Visão do gestor" }).waitFor();
  await audit("manager");

  const reduced = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
  });
  const reducedPage = await reduced.newPage();
  await reducedPage.goto(baseURL, { waitUntil: "networkidle" });
  const reducedStyles = await reducedPage.evaluate(() => {
    const hero = document.querySelector(".hero-enter");
    const bar = document.querySelector(".app-preview__bar-fill");
    return {
      heroAnimation: hero ? getComputedStyle(hero).animationName : null,
      barAnimation: bar ? getComputedStyle(bar).animationName : null,
      scrollBehavior: getComputedStyle(document.documentElement).scrollBehavior,
    };
  });
  console.log("reduced motion:", JSON.stringify(reducedStyles));
  await reduced.close();

  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const mobilePage = await mobile.newPage();
  await mobilePage.goto(baseURL, { waitUntil: "networkidle" });
  const overflow = await mobilePage.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  console.log("mobile overflow:", overflow);
  await mobile.close();

  if (violations.length > 0) {
    console.error(`A11Y: ${violations.length} serious/critical violations`);
    process.exitCode = 1;
  } else {
    console.log("A11Y: no serious/critical violations");
  }
} finally {
  await browser.close();
}
