import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.PORT ?? 3000);
const baseURL = `http://localhost:${PORT}`;

// Em ambientes com um Chromium já instalado fora do cache do Playwright (ex.: o ambiente do agente),
// aponte PW_CHROMIUM_PATH para ele. No CI, PW_CHANNEL=chrome usa o Google Chrome que já vem no
// runner (sem baixar navegador nem instalar dependências de sistema com apt, que levava ~6 min).
const executablePath = process.env.PW_CHROMIUM_PATH || undefined;
const channel = process.env.PW_CHANNEL || undefined;

const SCENE_SPEC = /(scene|project-dive)\.spec\.ts$/;
// Os testes que não são da cena rodam sem WebGL: o 3D no processador atrasa rolagem e teclado.
const withoutWebGL = { executablePath, args: ["--disable-3d-apis"] };

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL,
    trace: "on-first-retry",
    channel,
  },
  projects: [
    { name: "chromium", testIgnore: SCENE_SPEC, use: { ...devices["Desktop Chrome"], launchOptions: withoutWebGL } },
    // Mesmo conjunto de testes com movimento reduzido (D20): nada pode depender de animação.
    {
      name: "chromium-reduced-motion",
      testIgnore: SCENE_SPEC,
      use: { ...devices["Desktop Chrome"], reducedMotion: "reduce", launchOptions: withoutWebGL },
    },
    // A cena roda sozinha, um teste por vez e com prazo maior: sem placa de vídeo (CI) ela é
    // desenhada pelo processador. Os próprios arquivos ligam `__forceScene`, para nada ser pulado.
    {
      name: "cena",
      testMatch: SCENE_SPEC,
      fullyParallel: false,
      workers: 1,
      // O teste que rola por todos os projetos cresce com o número deles (o de 1920×1080 passou de 120 s).
      timeout: 180_000,
      use: { ...devices["Desktop Chrome"], launchOptions: { executablePath, args: ["--enable-unsafe-swiftshader"] } },
    },
  ],
  webServer: {
    // No CI o build já foi feito no passo anterior; localmente, builda antes de subir.
    command: process.env.CI ? `pnpm start -p ${PORT}` : `pnpm build && pnpm start -p ${PORT}`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
