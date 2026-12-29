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

/** Rola a seção do começo ao fim, 40 px por vez, e devolve os projetos em foco, na ordem em que aparecem. */
const focusByScroll = (page: Page, upwards = false) =>
  page.evaluate(async (upwards) => {
    const section = [...document.querySelectorAll<HTMLElement>("section#projects")].find((node) => node.getClientRects().length > 0)!;
    const { top, bottom } = section.getBoundingClientRect();
    const [from, to] = [top + window.scrollY - 64, bottom + window.scrollY - 64 - window.innerHeight * 0.55];
    const seen: string[] = [];
    const steps = Math.ceil((to - from) / 40);
    for (let i = 0; i <= steps; i++) {
      window.scrollTo({ top: upwards ? to - i * 40 : from + i * 40, behavior: "instant" });
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const slug = document.querySelector<HTMLElement>("article[data-focused]")?.dataset.slug;
      if (slug && slug !== seen.at(-1)) seen.push(slug);
    }
    return seen;
  }, upwards);

/** Rola até o projeto entrar em foco. */
async function scrollToProject(page: Page, slug: string) {
  await page.evaluate(async (slug) => {
    const section = [...document.querySelectorAll<HTMLElement>("section#projects")].find((node) => node.getClientRects().length > 0)!;
    const from = section.getBoundingClientRect().top + window.scrollY - 64;
    for (let y = from; y < from + section.offsetHeight; y += 20) {
      window.scrollTo({ top: y, behavior: "instant" });
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      if (document.querySelector<HTMLElement>("article[data-focused]")?.dataset.slug === slug) return;
    }
  }, slug);
}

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
  await scrollToProject(page, slug);
  await page.mouse.wheel(0, 4);
  await expectProject(page, slug);
  await expect.poll(() => page.evaluate(() => window.__sceneButtons?.length ?? 0), { timeout: 15_000 }).toBe(1);
  const [button] = await page.evaluate(() => window.__sceneButtons!);
  return { slug, button };
}

const cursor = (page: Page) => page.evaluate(() => document.body.style.cursor);

for (const viewport of [
  { width: 1280, height: 720 },
  { width: 1920, height: 900 },
  { width: 1920, height: 1080 },
]) {
  test(`${viewport.width}×${viewport.height}: cards juntos à esquerda, e a rolagem passa por todos em ordem`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/pt");
    const lists = await page.locator("#projects:visible ul[aria-labelledby]").evaluateAll((nodes) =>
      nodes.map((list) => ({
        title: list.previousElementSibling!.getBoundingClientRect().bottom,
        cards: [...list.querySelectorAll("article[data-slug]")].map((card) => {
          const { top, bottom, right } = card.getBoundingClientRect();
          return { top, bottom, right };
        }),
      })),
    );
    for (const { title, cards } of lists) {
      expect(cards[0].top - title).toBeLessThanOrEqual(40);
      for (const [index, { top, right }] of cards.entries()) {
        expect(right).toBeLessThanOrEqual(viewport.width * 0.48);
        if (index > 0) expect(top - cards[index - 1].bottom).toBeLessThanOrEqual(32);
      }
    }

    await sceneReady(page);
    const list = await slugs(page);
    expect(await focusByScroll(page)).toEqual(list);
    await expectProject(page, list.at(-1)!);
    expect(await focusByScroll(page, true)).toEqual(list.toReversed());
    await expectProject(page, list[0]);
  });
}

test("o mouse parado sobre um card traz o projeto dele, e a rolagem retoma o controle", async ({ page }) => {
  await page.goto("/pt");
  await sceneReady(page);
  const list = await slugs(page);
  await scrollToProject(page, list[0]);
  await expectProject(page, list[0]);
  const box = (await cards(page).nth(1).boundingBox())!;
  await page.mouse.move(box.x + 40, box.y + 20);
  await expectProject(page, list[1]);
  // Fora do card, o projeto fica: dá tempo de levar o mouse até o monitor.
  await page.mouse.move(900, 100);
  await page.waitForTimeout(300);
  await expectProject(page, list[1]);
  await page.evaluate(() => window.scrollBy({ top: -10, behavior: "instant" }));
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
  await scrollToProject(page, first);
  await expectProject(page, first);

  await page.setViewportSize({ width: 900, height: 720 });
  await expect.poll(() => shownProject(page), { timeout: 15_000 }).toBeUndefined();
  await expect(page.locator("[data-focused]")).toHaveCount(0);

  await page.setViewportSize({ width: 1280, height: 720 });
  await scrollToProject(page, first);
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
