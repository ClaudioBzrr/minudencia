import { chromium } from "playwright-core";

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH ?? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  headless: true,
});
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));

const overflow = async () => {
  return page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const offenders = [...document.querySelectorAll("*")]
      .filter((node) => {
        const rect = node.getBoundingClientRect();
        return rect.width > 0 && rect.right > width + 1;
      })
      .slice(0, 8)
      .map((node) => `${node.tagName}.${node.className} right=${Math.round(node.getBoundingClientRect().right)}`);
    return { width, scrollWidth: document.documentElement.scrollWidth, offenders };
  });
};

await page.goto("http://localhost:5173/", { waitUntil: "networkidle" });
await page.getByRole("heading", { name: /Extrato de investimento/ }).waitFor();
await page.screenshot({ path: "smoke-mobile-landing.png", fullPage: true });
console.log("landing", await overflow());

await page.locator(".hero-copy").getByRole("button", { name: "Ver o extrato da Marina" }).click();
await page.waitForURL("**/app");
await page.getByRole("heading", { name: /Olá, Marina/ }).waitFor();
await page.getByText("De onde veio o resultado").waitFor();
await page.waitForTimeout(800);
await page.screenshot({ path: "smoke-mobile-investor.png", fullPage: true });
console.log("investor", await overflow());

await page.getByLabel("Trocar perfil da demonstração").selectOption("ana");
await page.waitForURL("**/assessor");
await page.getByText("Patrimônio consolidado", { exact: true }).waitFor();
await page.screenshot({ path: "smoke-mobile-advisor.png", fullPage: true });
console.log("advisor", await overflow());

if (errors.length > 0) {
  console.log("page errors", errors);
  process.exitCode = 1;
}
await browser.close();
