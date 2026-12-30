import { test as base } from "@playwright/test";

/**
 * A tela de abertura fica desligada nos testes: ela cobre a página no primeiro carregamento e tem os
 * próprios testes em `opening.spec.ts`, que usam o `test` do Playwright.
 */
export const test = base.extend({
  page: async ({ page }, provide) => {
    await page.addInitScript(() => {
      window.__noOpening = true;
    });
    await provide(page);
  },
});
