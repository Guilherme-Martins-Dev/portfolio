import { expect, test, type Page } from "@playwright/test";

import { forceScene, frames, parkedFrames, sceneReady } from "./scene-ready";

// Mergulho em Projetos: a câmera entra no monitor, que mostra o projeto em foco. Roda no projeto da
// cena; a grade sem 3D está em `fallback.spec.ts`.

test.beforeEach(async ({ page }) => {
  await forceScene(page);
  await page.setViewportSize({ width: 1280, height: 720 });
});

const cards = (page: Page) => page.locator("#projects:visible article[data-slug]");
const slugs = (page: Page) => cards(page).evaluateAll((nodes) => nodes.map((node) => (node as HTMLElement).dataset.slug!));
const shownProject = (page: Page) => page.evaluate(() => window.__sceneProject);

const center = (page: Page, slug: string) =>
  page
    .locator(`#projects:visible article[data-slug="${slug}"]`)
    .evaluate((node) => node.scrollIntoView({ block: "center", behavior: "instant" }));

async function expectProject(page: Page, slug: string) {
  await expect.poll(() => shownProject(page), { timeout: 15_000, message: slug }).toBe(slug);
  await expect(page.locator("article[data-focused]")).toHaveCount(1);
  await expect(page.locator("article[data-focused]")).toHaveAttribute("data-slug", slug);
}

/** Nenhum projeto publicado tem link ainda: o teste põe um no primeiro card, como os de verdade. */
async function withLink(page: Page) {
  const [slug] = await slugs(page);
  await page.locator(`article[data-slug="${slug}"]`).evaluate((node) => {
    if (node.querySelector("[data-screen-link]")) return;
    node.insertAdjacentHTML("beforeend", '<a data-screen-link="demo" href="#contact"><span data-screen-label>Ver online</span></a>');
  });
  await center(page, slug);
  await page.mouse.wheel(0, 4);
  await expectProject(page, slug);
  await expect.poll(() => page.evaluate(() => window.__sceneButtons?.length ?? 0), { timeout: 15_000 }).toBe(1);
  const [button] = await page.evaluate(() => window.__sceneButtons!);
  return { slug, button };
}

const cursor = (page: Page) => page.evaluate(() => document.body.style.cursor);

test("os cards ficam numa coluna à esquerda, um por tela e o primeiro logo abaixo do título", async ({ page }) => {
  await page.goto("/pt");
  const boxes = await cards(page).evaluateAll((nodes) =>
    nodes.map((node) => {
      const { top, bottom, right } = node.getBoundingClientRect();
      return { right, middle: (top + bottom) / 2 };
    }),
  );
  expect(boxes.length).toBeGreaterThan(1);
  for (const [index, { right, middle }] of boxes.entries()) {
    expect(right).toBeLessThanOrEqual(1280 * 0.46);
    if (index > 0) expect(middle - boxes[index - 1].middle).toBeGreaterThanOrEqual(720 * 0.7);
  }
  const gaps = await page.locator("#projects:visible ul[aria-labelledby]").evaluateAll((lists) =>
    lists.map((list) => {
      const cards = [...list.querySelectorAll("article[data-slug]")].map((card) => card.getBoundingClientRect());
      const title = list.previousElementSibling!.getBoundingClientRect();
      return { first: cards[0].top - title.bottom, last: list.getBoundingClientRect().bottom - cards.at(-1)!.bottom };
    }),
  );
  for (const { first, last } of gaps) {
    expect(first).toBeLessThanOrEqual(40);
    expect(last).toBeLessThanOrEqual(8);
  }
});

test("o card em foco e a tela mostram o mesmo projeto, para baixo e para cima", async ({ page }) => {
  await page.goto("/pt");
  await sceneReady(page);
  const list = await slugs(page);
  for (const slug of [...list, ...list.toReversed()]) {
    await center(page, slug);
    await expectProject(page, slug);
  }
  await page.goto("/en");
  await sceneReady(page);
  await center(page, list[0]);
  await expectProject(page, list[0]);
});

test("em Projetos, parada, a cena não desenha", async ({ page }) => {
  await page.goto("/pt#projects");
  await sceneReady(page);
  await expect.poll(() => shownProject(page), { timeout: 15_000 }).toBeTruthy();
  const parked = await parkedFrames(page);
  await page.waitForTimeout(1500);
  expect(await frames(page)).toBe(parked);
});

test("abaixo de 1024 px não há mergulho; ao alargar, volta", async ({ page }) => {
  await page.goto("/pt");
  await sceneReady(page);
  const [first] = await slugs(page);
  await center(page, first);
  await expectProject(page, first);

  await page.setViewportSize({ width: 900, height: 720 });
  await expect.poll(() => shownProject(page), { timeout: 15_000 }).toBeUndefined();
  await expect(page.locator("[data-focused]")).toHaveCount(0);

  await page.setViewportSize({ width: 1280, height: 720 });
  await center(page, first);
  await expectProject(page, first);
});

test("abrir direto em #contact mostra Contato", async ({ page }) => {
  await page.goto("/pt#contact");
  await sceneReady(page);
  await parkedFrames(page);
  await expect(page.locator("section#contact:visible h2")).toBeInViewport();
});

test("clicar no botão da tela segue o link do card", async ({ page }) => {
  await page.goto("/pt");
  await sceneReady(page);
  const { button } = await withLink(page);
  await page.mouse.move(button.x, button.y);
  await expect.poll(() => cursor(page)).toBe("pointer");
  await page.mouse.click(button.x, button.y);
  await expect(page).toHaveURL(/#contact$/);
});

test("elemento da página tem prioridade sobre a tela", async ({ page }) => {
  await page.goto("/pt");
  await sceneReady(page);
  const { slug } = await withLink(page);
  await page.locator(`article[data-slug="${slug}"] h4`).click();
  expect(await cursor(page)).toBe("");
  await expect(page).toHaveURL(/\/pt$/);
});

test("o cursor é limpo ao sair da Home e ao ligar Reduzir efeitos", async ({ page }) => {
  await page.goto("/pt");
  await sceneReady(page);
  const { button } = await withLink(page);
  await page.mouse.move(button.x, button.y);
  await expect.poll(() => cursor(page)).toBe("pointer");
  // Pelo teclado, para o mouse continuar sobre o botão da tela.
  await page.locator("header [data-reduce-motion-toggle]:visible").focus();
  await page.keyboard.press("Enter");
  await expect.poll(() => cursor(page)).toBe("");
  await expect(page.locator("[data-focused]")).toHaveCount(0);
  await expect.poll(() => shownProject(page)).toBeUndefined();

  await page.keyboard.press("Enter");
  const again = await withLink(page);
  await page.mouse.move(again.button.x, again.button.y);
  await expect.poll(() => cursor(page)).toBe("pointer");
  await page.getByRole("contentinfo").getByRole("link", { name: "Sobre", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/pt\/sobre$/);
  await expect.poll(() => cursor(page)).toBe("");
});
