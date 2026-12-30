import { expect, test, type Page } from "@playwright/test";

const html = (page: Page) => page.locator("html");
const overlay = (page: Page) => page.locator("[data-opening-overlay]");

test.describe("tela de abertura (#73)", () => {
  test("aparece na Home, sai sozinha até o teto e não volta na sessão", async ({ page }) => {
    test.skip(test.info().project.name !== "chromium", "com movimento reduzido ela não existe");
    await page.goto("/pt", { waitUntil: "commit" });
    await expect(overlay(page)).toBeVisible();
    await expect(overlay(page)).toBeHidden({ timeout: 6000 });
    await expect(page.locator("h1")).toBeVisible();
    await page.reload();
    await expect(html(page)).not.toHaveAttribute("data-opening");
  });

  for (const [locale, label] of [
    ["pt", "Pular abertura"],
    ["en", "Skip intro"],
  ]) {
    test(`"${label}" é o primeiro Tab e fecha na hora`, async ({ page }) => {
      test.skip(test.info().project.name !== "chromium", "com movimento reduzido ela não existe");
      await page.goto(`/${locale}`);
      await page.keyboard.press("Tab");
      const skip = page.getByRole("button", { name: label });
      await expect(skip).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(overlay(page)).toBeHidden({ timeout: 500 });
    });
  }

  test("Esc fecha", async ({ page }) => {
    test.skip(test.info().project.name !== "chromium", "com movimento reduzido ela não existe");
    await page.goto("/pt");
    await page.keyboard.press("Escape");
    await expect(overlay(page)).toBeHidden({ timeout: 500 });
  });

  test("não aparece fora da Home nem ao chegar nela por navegação", async ({ page }) => {
    await page.goto("/pt/sobre");
    await expect(overlay(page)).toBeHidden();
    await page.locator("header a[href='/pt']").first().click();
    await expect(page).toHaveURL(/\/pt$/);
    await expect(overlay(page)).toBeHidden();
  });

  test("com movimento reduzido não há camada", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/pt");
    await expect(html(page)).not.toHaveAttribute("data-opening");
    await expect(overlay(page)).toBeHidden();
  });

  test('com "Reduzir efeitos" salvo não há camada', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("reduce-motion", "on"));
    await page.goto("/pt");
    await expect(overlay(page)).toBeHidden();
  });

  test("sem JavaScript o conteúdo nunca é coberto", async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto("/pt");
    await expect(overlay(page)).toBeHidden();
    await expect(page.locator("h1")).toBeVisible();
    await context.close();
  });

  test("com os scripts do site quebrados, o teto libera a página", async ({ page }) => {
    test.skip(test.info().project.name !== "chromium", "com movimento reduzido ela não existe");
    await page.route("**/_next/static/**/*.js", (route) => route.abort());
    await page.goto("/pt", { waitUntil: "commit" });
    await expect(overlay(page)).toBeVisible();
    await expect(overlay(page)).toBeHidden({ timeout: 6000 });
  });
});
