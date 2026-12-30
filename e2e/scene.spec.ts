import { expect, type Page } from "@playwright/test";

import { test } from "./fixtures";

import { getVisibleSections } from "../src/lib/home-data";
import { forceScene, frames, parkedFrames, sceneReady } from "./scene-ready";

// Cena 3D (fase 4): um único canvas persistente, decorativo, que só desenha quando algo muda.

test.beforeEach(({ page }) => forceScene(page));

test("a camada da cena é decorativa e existe uma só", async ({ page }) => {
  await page.goto("/pt");
  const layer = page.locator("[data-scene-layer]");
  await expect(layer).toHaveCount(1);
  await expect(layer).toHaveAttribute("aria-hidden", "true");
  // Nunca mais de um canvas, com ou sem WebGL.
  expect(await page.locator("canvas").count()).toBeLessThanOrEqual(1);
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

test("parada, a cena não desenha; ao rolar, desenha e volta a parar", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/pt");
  await sceneReady(page);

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
  await sceneReady(page);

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
    await sceneReady(page);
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
  await sceneReady(page);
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
  await sceneReady(page);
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

/** Opacidade do canvas e Z da câmera a cada quadro do navegador, desde antes de a cena existir. */
const recordEntry = (page: Page) =>
  page.addInitScript(() => {
    const samples: { opacity: number; z: number }[] = [];
    (window as unknown as { __entry: typeof samples }).__entry = samples;
    const sample = () => {
      const canvas = document.querySelector("canvas");
      if (canvas && window.__sceneCameraZ !== undefined) samples.push({ opacity: Number(canvas.style.opacity), z: window.__sceneCameraZ });
      requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  });

const entrySamples = (page: Page) =>
  page.evaluate(() => (window as unknown as { __entry: { opacity: number; z: number }[] }).__entry);

for (const slowModel of [false, true]) {
  test(`na entrada a mesa só aparece e a câmera só se aproxima${slowModel ? ", mesmo com um modelo atrasado" : ""}`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    if (slowModel) {
      await page.route("**/models/lamp.glb", async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 3000));
        await route.continue();
      });
    }
    await recordEntry(page);
    await page.goto("/pt");
    await sceneReady(page);
    await parkedFrames(page);
    const samples = await entrySamples(page);
    for (let i = 1; i < samples.length; i++) {
      expect(samples[i].opacity).toBeGreaterThanOrEqual(samples[i - 1].opacity - 0.001);
      expect(samples[i].z).toBeLessThanOrEqual(samples[i - 1].z + 0.001);
    }
    expect(samples[0].opacity).toBeLessThan(0.2);
    expect(samples.at(-1)!.opacity).toBe(1);
    expect(samples[0].z - samples.at(-1)!.z).toBeCloseTo(1.4, 1);
  });
}

test("quem abre em #contact vê só o esmaecer, sem a câmera se mexer", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await recordEntry(page);
  await page.goto("/pt#contact");
  await sceneReady(page);
  await parkedFrames(page);
  const shown = (await entrySamples(page)).filter(({ opacity }) => opacity > 0);
  expect(new Set(shown.map(({ z }) => z.toFixed(3))).size).toBe(1);
  expect(shown.at(-1)!.opacity).toBe(1);
});

test("no celular não há canvas nem pedido do 3D: a mesa é uma imagem no Hero", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let three = 0;
  page.on("response", async (response) => {
    if (!/\.js(\?|$)/.test(response.url())) return;
    if ((await response.text().catch(() => "")).includes("WebGLRenderer")) three += 1;
  });
  // As telas da imagem têm texto: cada idioma usa a sua.
  for (const locale of ["en", "pt"]) {
    await page.goto(`/${locale}`);
    const image = page.locator("section#hero img:visible");
    await expect(image).toHaveCount(1);
    await expect(image).toHaveAttribute("src", new RegExp(`/mesa-${locale}-`));
    await image.scrollIntoViewIfNeeded();
    await expect(image).toHaveJSProperty("naturalWidth", 800);
  }
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(3000);
  expect(three).toBe(0);
  await expect(page.locator("canvas")).toHaveCount(0);

  // Alargar a janela carrega a cena; encolher de novo só a esconde.
  await page.setViewportSize({ width: 1280, height: 720 });
  await sceneReady(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => page.locator("canvas").evaluate((canvas) => Number(canvas.style.opacity)), { timeout: 10_000 }).toBe(0);
});
