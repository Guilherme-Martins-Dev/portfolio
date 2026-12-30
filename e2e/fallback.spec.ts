import { expect, type Page } from "@playwright/test";

import { test } from "./fixtures";

// Sem WebGL, ou com WebGL só no processador, a cena vira uma imagem estática: nenhum canvas.

// O navegador destes testes desenha tudo no processador: com outros testes em paralelo, cada passo demora.
test.describe.configure({ timeout: 90_000 });

test.use({
  launchOptions: {
    executablePath: process.env.PW_CHROMIUM_PATH || undefined,
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  },
});

async function expectImage(page: Page, locale = "pt") {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(`/${locale}`);
  const image = page.locator("[data-scene-fallback] img:visible");
  await expect(image).toHaveCount(1, { timeout: 20_000 });
  await expect(image).toHaveAttribute("src", new RegExp(`/mesa-desktop-${locale}-`));
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth), { timeout: 20_000 }).toBeGreaterThan(0);
  await expect(page.locator("canvas")).toHaveCount(0);
}

test("sem WebGL, mostra a imagem da mesa e nenhum canvas", async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return /webgl/.test(type) ? null : (original as (...args: unknown[]) => unknown).call(this, type, ...rest);
    } as typeof original;
  });
  // As telas da imagem têm texto: cada idioma usa a sua.
  await expectImage(page);
  await expectImage(page, "en");
});

test("com WebGL emulado no processador, também mostra a imagem", async ({ page }) => {
  await expectImage(page);
  // Garante que o caso testado é mesmo o do WebGL por software, não o da falta de WebGL.
  const renderer = await page.evaluate(() => {
    const gl = document.createElement("canvas").getContext("webgl2");
    const info = gl?.getExtension("WEBGL_debug_renderer_info");
    return gl && info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
  });
  expect(renderer).toContain("SwiftShader");
});

test("sem cena, Projetos fica na coluna de cards de sempre, sem espaço vazio", async ({ page }) => {
  await expectImage(page);
  await expect(page.locator("html[data-no-scene]")).toHaveCount(1);
  const items = await page.locator("#projects article[data-slug]").evaluateAll((nodes) =>
    nodes.map((node) => ({ card: node.getBoundingClientRect().height, item: node.closest("li")!.getBoundingClientRect().height })),
  );
  expect(items.length).toBeGreaterThan(1);
  for (const { card, item } of items) expect(item - card).toBeLessThan(2);
  await expect(page.locator("[data-focused]")).toHaveCount(0);
});

test("sem cena, abrir direto em #contact mostra Contato", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/pt#contact");
  await expect(page.locator("html[data-no-scene]")).toHaveCount(1);
  await page.waitForTimeout(1500);
  await expect(page.locator("section#contact h2")).toBeInViewport();
});
