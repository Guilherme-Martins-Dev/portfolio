import { expect, test, type Page } from "@playwright/test";

import { getVisibleSections } from "../src/lib/home-data";

// Cena 3D (fase 4): um único canvas persistente, decorativo, que só desenha quando algo muda.

const hasWebGL = (page: Page) =>
  page.evaluate(() => {
    const probe = document.createElement("canvas");
    return Boolean(probe.getContext("webgl2") ?? probe.getContext("webgl"));
  });

const frames = (page: Page) => page.evaluate(() => window.__sceneFrames ?? 0);

/** Espera a cena carregar (ela entra depois do primeiro desenho) e devolve se há canvas. */
async function sceneReady(page: Page) {
  if (!(await hasWebGL(page))) return false;
  await expect(page.locator("canvas")).toHaveCount(1, { timeout: 15_000 });
  await expect.poll(() => frames(page), { timeout: 10_000 }).toBeGreaterThan(0);
  return true;
}

test("a camada da cena é decorativa e existe uma só", async ({ page }) => {
  await page.goto("/pt");
  const layer = page.locator("[data-scene-layer]");
  await expect(layer).toHaveCount(1);
  await expect(layer).toHaveAttribute("aria-hidden", "true");
  // Nunca mais de um canvas, com ou sem WebGL.
  expect(await page.locator("canvas").count()).toBeLessThanOrEqual(1);
});

test("sem WebGL, mostra a grade 2D das tecnologias e nenhum canvas", async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return /webgl/.test(type) ? null : (original as (...args: unknown[]) => unknown).call(this, type, ...rest);
    } as typeof original;
  });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/pt");
  const fallback = page.locator("[data-scene-fallback]");
  await expect(fallback).toBeVisible({ timeout: 10_000 });
  expect(await fallback.locator(":scope > div").count()).toBeGreaterThan(0);
  await expect(page.locator("canvas")).toHaveCount(0);
});

test("o LCP é o conteúdo, nunca o canvas", async ({ page }) => {
  await page.goto("/pt");
  await sceneReady(page);
  const tag = await page.evaluate(
    () =>
      new Promise<string>((resolve) => {
        new PerformanceObserver((list) => {
          const entries = list.getEntries() as (PerformanceEntry & { element?: Element | null })[];
          resolve(entries.at(-1)?.element?.tagName ?? "none");
        }).observe({ type: "largest-contentful-paint", buffered: true });
      }),
  );
  expect(tag).not.toBe("CANVAS");
});

/**
 * Espera a cena parar de desenhar e devolve o total de quadros. Sem prazo fixo: com GPU por
 * software (CI), os primeiros quadros levam segundos. O mínimo de 10 quadros garante que a
 * entrada animada já passou (com movimento reduzido não há entrada: basta o primeiro).
 */
async function parkedFrames(page: Page): Promise<number> {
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

test("parada, a cena não desenha; ao rolar, desenha e volta a parar", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/pt");
  if (!(await sceneReady(page))) test.skip(true, "sem WebGL neste ambiente");

  // Deixa a cena assentar e confere que nenhum frame novo é pedido.
  const parked = await parkedFrames(page);

  // Rolar pede frames…
  await page.evaluate(() => window.scrollTo(0, 1200));
  await expect.poll(() => frames(page)).toBeGreaterThan(parked);

  // …e, parada de novo, a cena para de desenhar.
  await parkedFrames(page);
});

test("o mesmo canvas sobrevive à navegação entre páginas", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/pt");
  if (!(await sceneReady(page))) test.skip(true, "sem WebGL neste ambiente");

  await page.locator("canvas").evaluate((canvas) => canvas.setAttribute("data-marca", "original"));
  await page.getByRole("contentinfo").getByRole("link", { name: "Sobre", exact: true }).click();
  await expect(page).toHaveURL(/\/pt\/sobre$/);
  await page.getByRole("banner").getByRole("link", { name: "Guilherme Martins Bezerra" }).click();
  await expect(page).toHaveURL(/\/pt$/);

  await expect(page.locator("canvas")).toHaveCount(1);
  await expect(page.locator("canvas")).toHaveAttribute("data-marca", "original");
});

const chapter = (page: Page) => page.evaluate(() => window.__sceneChapter ?? -1);

for (const viewport of [
  { width: 1280, height: 720 },
  { width: 1920, height: 900 },
]) {
  test(`em cada âncora a câmera descansa na pose da seção (${viewport.width}×${viewport.height})`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/pt");
    if (!(await sceneReady(page))) test.skip(true, "sem WebGL neste ambiente");
    for (const [index, id] of getVisibleSections().entries()) {
      await page.evaluate((hash) => {
        window.location.hash = hash;
      }, id);
      await expect.poll(async () => Math.abs((await chapter(page)) - index), { timeout: 15_000, message: id }).toBeLessThan(0.01);
    }
  });
}

test("com movimento reduzido a cena salta de pose em pose, sem quadros intermediários", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/pt");
  if (!(await sceneReady(page))) test.skip(true, "sem WebGL neste ambiente");
  const seen = await page.evaluate(async () => {
    const values = new Set<number>();
    const from = document.querySelector("section#about")!.getBoundingClientRect().top + window.scrollY - 64;
    const to = document.querySelector("section#projects")!.getBoundingClientRect().top + window.scrollY - 64;
    for (let y = from; y <= to; y += 20) {
      window.scrollTo(0, y);
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      values.add(window.__sceneChapter ?? -1);
    }
    return [...values];
  });
  expect(seen.length).toBeGreaterThan(1);
  for (const value of seen) expect(Number.isInteger(value), String(value)).toBe(true);
});

test("quem começa por uma página interna só baixa o 3D ao entrar na Home, e a cena some fora dela", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  let three = 0;
  page.on("response", async (response) => {
    if (!/\.js(\?|$)/.test(response.url())) return;
    if ((await response.text().catch(() => "")).includes("WebGLRenderer")) three += 1;
  });
  await page.goto("/pt/contato");
  await page.waitForTimeout(3000);
  expect(three).toBe(0);
  await expect(page.locator("canvas")).toHaveCount(0);

  await page.getByRole("banner").getByRole("link", { name: "Guilherme Martins Bezerra" }).click();
  if (!(await sceneReady(page))) test.skip(true, "sem WebGL neste ambiente");
  expect(three).toBeGreaterThan(0);
  const opacity = () => page.locator("canvas").evaluate((canvas) => Number(canvas.style.opacity));
  await expect.poll(opacity, { timeout: 10_000 }).toBe(1);

  await page.getByRole("contentinfo").getByRole("link", { name: "Sobre", exact: true }).click();
  await expect(page).toHaveURL(/\/pt\/sobre$/);
  await expect.poll(opacity, { timeout: 10_000 }).toBe(0);
  // Escondida, a rolagem não acorda a cena.
  const before = await parkedFrames(page);
  await page.evaluate(() => window.scrollTo(0, 400));
  await page.waitForTimeout(500);
  expect(await frames(page)).toBe(before);
});
