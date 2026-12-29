import { expect, type Page } from "@playwright/test";

/** Sem placa de vídeo (CI) a cena não seria montada: a flag força, para os testes dela nunca pularem. */
export const forceScene = (page: Page) =>
  page.addInitScript(() => {
    window.__forceScene = true;
  });

export const frames = (page: Page) => page.evaluate(() => window.__sceneFrames ?? 0);

/** Espera a cena carregar (ela entra depois do primeiro desenho). */
export async function sceneReady(page: Page) {
  await expect(page.locator("canvas")).toHaveCount(1, { timeout: 15_000 });
  await expect.poll(() => frames(page), { timeout: 10_000 }).toBeGreaterThan(0);
}

/**
 * Espera a cena parar de desenhar e devolve o total de quadros. Sem prazo fixo: com GPU por
 * software (CI), os primeiros quadros levam segundos. O mínimo de 10 quadros garante que a
 * entrada animada já passou (com movimento reduzido não há entrada: basta o primeiro).
 */
export async function parkedFrames(page: Page): Promise<number> {
  const reduced = await page.evaluate(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  let last = -1;
  await expect
    .poll(
      async () => {
        const now = await frames(page);
        const parked = now === last && now >= (reduced ? 1 : 10);
        last = now;
        return parked;
      },
      { intervals: [1000], timeout: 20_000, message: "a cena nunca parou de desenhar" },
    )
    .toBe(true);
  return last;
}
