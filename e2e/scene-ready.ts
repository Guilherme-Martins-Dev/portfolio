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
 * software (CI), os primeiros quadros levam segundos. Enquanto espera os modelos a cena também fica
 * parada, mas invisível: só conta como parada a que já apareceu (ou já desenhou bastante e se
 * apagou, fora da Home).
 */
export async function parkedFrames(page: Page): Promise<number> {
  let last = -1;
  await expect
    .poll(
      async () => {
        const now = await frames(page);
        const shown = await page.locator("canvas").evaluate((canvas) => Number(canvas.style.opacity) > 0);
        const parked = now === last && (shown || now >= 10);
        last = now;
        return parked;
      },
      { intervals: [1000], timeout: 45_000, message: "a cena nunca parou de desenhar" },
    )
    .toBe(true);
  return last;
}
