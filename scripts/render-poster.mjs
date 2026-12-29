/**
 * Gera as imagens estáticas da cena (celular, sem WebGL ou sem placa de vídeo) a partir da própria cena.
 *
 *   pnpm build && pnpm start        # em outro terminal
 *   node scripts/render-poster.mjs  # BASE_URL=http://localhost:3000 por padrão
 *
 * Usa o Google Chrome com GPU. A imagem do celular (`mesa`) traz o conteúdo real das telas, uma por
 * idioma. A de `SceneFallback` (`mesa-desktop`) sai só com a moldura das telas, e a mesma serve para
 * PT e EN. Rode de novo quando a mesa, a luz, as tecnologias ou os números do Hero mudarem.
 */
import { mkdirSync, writeFileSync } from "node:fs";

import { chromium } from "@playwright/test";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:3000";
const OUT = "public/scene";
const THEMES = { claro: "light", escuro: "dark" };
// `crop`: recorta a mesa inteira e reduz para esta largura (imagem do Hero no celular).
// `locales`: telas com o texto do site, uma imagem por idioma. Sem isso, as telas saem sem texto.
const SHOTS = [
  { name: "mesa-desktop", width: 1600, height: 900, maxKb: 80 },
  { name: "mesa", width: 1600, height: 1200, maxKb: 40, crop: 800, locales: ["pt", "en"] },
];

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

/** PNG → WebP no próprio navegador, recortando se pedido e baixando a qualidade até caber no limite. */
async function toWebp(page, png, { maxKb, crop }) {
  const base64 = await page.evaluate(
    async ({ data, limit, crop }) => {
      const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
      const full = new OffscreenCanvas(bitmap.width, bitmap.height);
      full.getContext("2d").drawImage(bitmap, 0, 0);
      let canvas = full;
      if (crop) {
        const { data: pixels } = full.getContext("2d").getImageData(0, 0, full.width, full.height);
        const box = { left: full.width, top: full.height, right: 0, bottom: 0 };
        for (let y = 0; y < full.height; y++) {
          for (let x = 0; x < full.width; x++) {
            if (pixels[(y * full.width + x) * 4 + 3] < 8) continue;
            box.left = Math.min(box.left, x);
            box.right = Math.max(box.right, x + 1);
            box.top = Math.min(box.top, y);
            box.bottom = Math.max(box.bottom, y + 1);
          }
        }
        const [width, height] = [box.right - box.left, box.bottom - box.top];
        canvas = new OffscreenCanvas(crop, Math.round((crop * height) / width));
        const context = canvas.getContext("2d");
        context.imageSmoothingQuality = "high";
        context.drawImage(full, box.left, box.top, width, height, 0, 0, canvas.width, canvas.height);
      }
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
    { data: png.toString("base64"), limit: maxKb * 1024, crop },
  );
  return Buffer.from(base64, "base64");
}

const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--ignore-gpu-blocklist"] });
mkdirSync(OUT, { recursive: true });
for (const shot of SHOTS) {
  const variants = (shot.locales ?? [null]).flatMap((locale) => Object.entries(THEMES).map((theme) => [locale, ...theme]));
  for (const [locale, suffix, theme] of variants) {
    const context = await browser.newContext({
      viewport: { width: shot.width, height: shot.height },
      reducedMotion: "reduce",
      colorScheme: theme,
      // A conversão para WebP lê uma URL `data:`, que a CSP do site não permite.
      bypassCSP: true,
    });
    const page = await context.newPage();
    if (!locale) await page.addInitScript(blankScreens);
    await page.goto(`${BASE_URL}/${locale ?? "pt"}`);
    await page.locator("canvas").waitFor({ timeout: 20_000 });
    // Modelos, logos e fontes chegam depois do primeiro quadro.
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(3000);
    await page.addStyleTag({
      content: `html, body, [data-scene-layer] { background: transparent !important }
        body > :not([data-scene-layer]), .scene-shade { display: none !important }`,
    });
    const png = await page.screenshot({ omitBackground: true });
    const webp = await toWebp(page, png, shot);
    const file = `${OUT}/${[shot.name, locale, suffix].filter(Boolean).join("-")}.webp`;
    writeFileSync(file, webp);
    console.log(`${file}: ${Math.round(webp.length / 1024)} KB`);
    await context.close();
  }
}
await browser.close();
