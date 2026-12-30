import AxeBuilder from "@axe-core/playwright";
import { expect } from "@playwright/test";

import { test } from "./fixtures";

test("cabeçalhos de segurança, sem X-Powered-By", async ({ request }) => {
  const headers = (await request.get("/pt")).headers();
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(headers["content-security-policy"]).not.toContain("'unsafe-eval'");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(headers["permissions-policy"]).toContain("geolocation=()");
  expect(headers["x-powered-by"]).toBeUndefined();
});

for (const path of ["/pt", "/pt/contato"]) {
  test(`${path} não viola a CSP`, async ({ page }) => {
    const violations: string[] = [];
    await page.exposeFunction("cspViolation", (violation: string) => violations.push(violation));
    await page.addInitScript(() =>
      addEventListener("securitypolicyviolation", (e) =>
        (window as unknown as { cspViolation: (v: string) => void }).cspViolation(`${e.violatedDirective} ${e.blockedURI}`),
      ),
    );
    await page.goto(path, { waitUntil: "networkidle" });
    expect(violations).toEqual([]);
  });
}

for (const [path, lang, title] of [
  ["/pt/nada", "pt-BR", "Página não encontrada"],
  ["/en/nothing", "en", "Page not found"],
] as const) {
  test(`${path} é o 404 do site`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    const response = await page.goto(path);
    expect(response?.status()).toBe(404);
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.getByRole("banner")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  });
}
