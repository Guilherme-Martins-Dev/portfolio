/**
 * Gera as imagens estáticas da cena (sem WebGL ou sem placa de vídeo) a partir da própria cena.
 *
 *   pnpm build && pnpm start        # em outro terminal
 *   node scripts/render-poster.mjs  # BASE_URL=http://localhost:3000 por padrão
 *
 * Usa o Google Chrome com GPU. As telas saem só com a moldura (três pontos e a linha), sem texto:
 * nada na imagem fica desatualizado e a mesma serve para PT e EN. Rode de novo quando a mesa, a luz
 * ou as tecnologias mudarem.
 */
import { mkdirSync, writeFileSync } from "node:fs";

import { chromium } from "@playwright/test";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:3000";
const OUT = "public/scene";
const THEMES = { claro: "light", escuro: "dark" };
const SHOTS = [{ name: "mesa-desktop", width: 1600, height: 900, scale: 1, maxKb: 80 }];

/** Os textos das telas são desenhados em canvas de 768 px; os nomes das placas, em canvas menores. */
function blankScreens() {
  const { fillText, fillRect } = CanvasRenderingContext2D.prototype;
  const isScreen = (context) => context.canvas.width === 768;
  CanvasRenderingContext2D.prototype.fillText = function (...args) {
    if (!isScreen(this)) fillText.apply(this, args);
  };
  CanvasRenderingContext2D.prototype.fillRect = function (x, y, width, height) {
    // Fica só a linha do topo (2 px de altura); o traço sob o título sai junto com ele.
    if (!isScreen(this) || height === 2) fillRect.call(this, x, y, width, height);
  };
}

/** PNG → WebP no próprio navegador, baixando a qualidade até caber no limite. */
async function toWebp(page, png, maxKb) {
  const base64 = await page.evaluate(
    async ({ data, limit }) => {
      const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      canvas.getContext("2d").drawImage(bitmap, 0, 0);
      for (let quality = 0.9; quality > 0.2; quality -= 0.05) {
        const blob = await canvas.convertToBlob({ type: "image/webp", quality });
        if (blob.size > limit) continue;
        const bytes = new Uint8Array(await blob.arrayBuffer());
        let text = "";
        for (const byte of bytes) text += String.fromCharCode(byte);
        return btoa(text);
      }
      throw new Error("a imagem não coube no limite");
    },
    { data: png.toString("base64"), limit: maxKb * 1024 },
  );
  return Buffer.from(base64, "base64");
}

const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--ignore-gpu-blocklist"] });
mkdirSync(OUT, { recursive: true });
for (const shot of SHOTS) {
  for (const [suffix, theme] of Object.entries(THEMES)) {
    const context = await browser.newContext({
      viewport: { width: shot.width, height: shot.height },
      deviceScaleFactor: shot.scale,
      reducedMotion: "reduce",
      colorScheme: theme,
    });
    const page = await context.newPage();
    await page.addInitScript(blankScreens);
    await page.goto(`${BASE_URL}/pt`);
    await page.locator("canvas").waitFor({ timeout: 20_000 });
    // Modelos, logos e fontes chegam depois do primeiro quadro.
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(3000);
    await page.addStyleTag({
      content: `html, body, [data-scene-layer] { background: transparent !important }
        body > :not([data-scene-layer]), .scene-shade { display: none !important }`,
    });
    const png = await page.screenshot({ omitBackground: true });
    const webp = await toWebp(page, png, shot.maxKb);
    const file = `${OUT}/${shot.name}-${suffix}.webp`;
    writeFileSync(file, webp);
    console.log(`${file}: ${Math.round(webp.length / 1024)} KB`);
    await context.close();
  }
}
await browser.close();
