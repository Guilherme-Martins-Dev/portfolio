import { expect, type Page } from "@playwright/test";

import { test } from "./fixtures";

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

/** Põe o projeto no monitor e devolve o centro dos botões da tela, na ordem dos links do card. */
async function screenButtons(page: Page, slug: string) {
  await scrollToProject(page, slug);
  await expectProject(page, slug);
  const links = await page.locator(`#projects:visible article[data-slug="${slug}"] [data-screen-link]`).count();
  // Lidos na mesma ida à página: um quadro novo os apaga até a cena assentar.
  const buttons = await page.waitForFunction((count) => window.__sceneButtons?.length === count && window.__sceneButtons, links, { timeout: 15_000 });
  return (await buttons.jsonValue()) as { x: number; y: number }[];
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

test("com movimento reduzido não há mergulho nem carregamento, e a cena para de desenhar", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/pt");
  await sceneReady(page);
  await page.locator("section#projects:visible").scrollIntoViewIfNeeded();
  const parked = await parkedFrames(page);
  await page.waitForTimeout(1500);
  expect(await frames(page)).toBe(parked);
  expect(await shownProject(page)).toBeUndefined();
  expect(await page.evaluate(() => window.__sceneButtons)).toBeUndefined();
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

for (const [home, list] of [
  ["/pt", "/pt/projetos"],
  ["/en", "/en/projects"],
]) {
  test(`${home}: clicar na tela, no botão ou fora dele, abre a mesma ficha do card`, async ({ page }) => {
    await page.goto(home);
    await sceneReady(page);
    const [slug] = await slugs(page);
    const [button] = await screenButtons(page, slug);
    await page.mouse.move(button.x, button.y);
    await expect.poll(() => cursor(page)).toBe("pointer");
    await page.mouse.click(button.x, button.y);
    await expect(page).toHaveURL(new RegExp(`${list}/${slug}$`));

    await page.goto(home);
    await sceneReady(page);
    const [again] = await screenButtons(page, slug);
    await page.mouse.move(again.x, again.y - 150);
    // Só clica depois de a tela responder ao mouse.
    await expect.poll(() => cursor(page)).toBe("pointer");
    await page.mouse.click(again.x, again.y - 150);
    await expect(page).toHaveURL(new RegExp(`${list}/${slug}$`));
  });
}

test("o botão GitHub da tela abre o repositório do projeto em outra aba", async ({ page, context }) => {
  await context.route("https://github.com/**", (route) => route.fulfill({ body: "ok" }));
  await page.goto("/pt");
  await sceneReady(page);
  const card = cards(page).filter({ has: page.locator('[data-screen-link="repository"]') }).first();
  const href = (await card.locator('[data-screen-link="repository"]').getAttribute("href"))!;
  const [, button] = await screenButtons(page, (await card.getAttribute("data-slug"))!);
  const popup = context.waitForEvent("page");
  await page.mouse.click(button.x, button.y);
  expect((await popup).url()).toBe(href);
  await expect(page).toHaveURL(/\/pt$/);
});

test("só com o teclado: Tab traz o projeto para a tela, Enter abre a ficha e Voltar devolve a rolagem", async ({ page }) => {
  await page.goto("/pt");
  await sceneReady(page);
  const list = await slugs(page);
  await scrollToProject(page, list[0]);
  await cards(page).nth(0).locator("[data-sheet-link]").focus();
  // O primeiro card pode ter links externos antes de o foco chegar ao segundo.
  const next = cards(page).nth(1).locator("[data-sheet-link]");
  for (let i = 0; i < 6 && !(await next.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press("Tab");
  await expectProject(page, list[1]);
  await expect(cards(page).nth(1).locator("[data-sheet-link]")).toBeFocused();
  const before = await page.evaluate(() => window.scrollY);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`/pt/projetos/${list[1]}$`));
  await expect(page.locator("main h1:visible")).toHaveCount(1);
  await page.goBack();
  await expect(page).toHaveURL(/\/pt$/);
  await expect.poll(async () => Math.abs((await page.evaluate(() => window.scrollY)) - before)).toBeLessThan(4);
});

for (const viewport of [
  { width: 1280, height: 720 },
  { width: 1920, height: 1080 },
]) {
  test(`${viewport.width}×${viewport.height}: Tab por todos os links dos cards, e a tela sempre mostra o card focado`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/pt");
    await sceneReady(page);
    const list = await slugs(page);
    await scrollToProject(page, list[0]);
    await cards(page).nth(0).locator("[data-sheet-link]").focus();
    const focused = () => page.evaluate(() => document.activeElement?.closest<HTMLElement>("article[data-slug]")?.dataset.slug);
    const visited: string[] = [];
    for (let slug = await focused(); slug; slug = await focused()) {
      await expectProject(page, slug);
      if (slug !== visited.at(-1)) visited.push(slug);
      await page.keyboard.press("Tab");
    }
    expect(visited).toEqual(list);
  });
}

test("elemento da página tem prioridade sobre a tela", async ({ page }) => {
  await page.goto("/pt");
  await sceneReady(page);
  const [slug] = await slugs(page);
  await screenButtons(page, slug);
  const box = (await cards(page).first().boundingBox())!;
  await page.mouse.move(box.x + 40, box.y + 60);
  await page.waitForTimeout(200);
  expect(await cursor(page)).toBe("");
});

test("o cursor é limpo ao sair da Home e ao ligar Reduzir efeitos", async ({ page }) => {
  await page.goto("/pt");
  await sceneReady(page);
  const [slug] = await slugs(page);
  const [button] = await screenButtons(page, slug);
  await page.mouse.move(button.x, button.y);
  await expect.poll(() => cursor(page)).toBe("pointer");
  // Pelo teclado, para o mouse continuar sobre o botão da tela.
  await page.locator("header [data-reduce-motion-toggle]:visible").focus();
  await page.keyboard.press("Enter");
  await expect.poll(() => cursor(page)).toBe("");
  await expect(page.locator("[data-focused]")).toHaveCount(0);
  await expect.poll(() => shownProject(page)).toBeUndefined();

  await page.keyboard.press("Enter");
  const [again] = await screenButtons(page, slug);
  await page.mouse.move(again.x, again.y);
  await expect.poll(() => cursor(page)).toBe("pointer");
  await page.getByRole("contentinfo").getByRole("link", { name: "Sobre", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/pt\/sobre$/);
  await expect.poll(() => cursor(page)).toBe("");
});
