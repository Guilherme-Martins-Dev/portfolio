import { expect, test, type Page } from "@playwright/test";

// Sem WebGL, ou com WebGL só no processador, a cena vira uma imagem estática: nenhum canvas.

test.use({
  launchOptions: {
    executablePath: process.env.PW_CHROMIUM_PATH || undefined,
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  },
});

async function expectImage(page: Page) {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/pt");
  const image = page.locator("[data-scene-fallback] img:visible");
  await expect(image).toHaveCount(1, { timeout: 10_000 });
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await expect(page.locator("canvas")).toHaveCount(0);
}

test("sem WebGL, mostra a imagem da mesa e nenhum canvas", async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return /webgl/.test(type) ? null : (original as (...args: unknown[]) => unknown).call(this, type, ...rest);
    } as typeof original;
  });
  await expectImage(page);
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
