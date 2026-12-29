import { expect, test, type Locator } from "@playwright/test";

import { getVisibleSections } from "../src/lib/home-data";

// Seções Projetos, Experiência, Eventos e Contato da Home (#16, ajustadas na fase 0).
const locales = [
  { path: "/pt", inProgress: "Em desenvolvimento", completed: "Concluídos", projects: "Projetos" },
  { path: "/en", inProgress: "In development", completed: "Completed", projects: "Projects" },
] as const;

for (const locale of locales) {
  test.describe(`home ${locale.path}`, () => {
    test("mostra os concluídos e até 4 em desenvolvimento, cada um com selo de status em texto", async ({ page }) => {
      await page.goto(locale.path);
      const cards = page.locator("#projects [data-project-card]");
      const inProgress = await page.locator('#projects ul[aria-labelledby="projetos-em-desenvolvimento"] [data-project-card]').count();
      expect(inProgress).toBeGreaterThanOrEqual(1);
      expect(inProgress).toBeLessThanOrEqual(4);
      await expect(page.locator("#projects h3", { hasText: locale.inProgress })).toBeVisible();
      for (const card of await cards.all()) {
        await expect(card.locator("h4")).not.toBeEmpty();
        // O status é lido como texto, não só pela cor do ponto.
        await expect(card.locator("[data-status-badge]")).toHaveText(/\S+/);
      }
    });

    test("os números de projetos batem com os indicadores e com a página de projetos", async ({ page }) => {
      await page.goto(locale.path);
      const indicator = (label: string) =>
        page.locator('ul[aria-labelledby="about-indicadores"] li', { hasText: new RegExp(`${label}$`) }).locator(".sr-only").innerText();
      const completed = page.locator('#projects ul[aria-labelledby="projetos-concluidos"] [data-project-card]');
      await expect(completed).toHaveCount(Number(await indicator(locale.completed)));

      const total = Number(await indicator(locale.projects));
      const viewAll = page.locator("#projects [data-section-more]");
      await expect(viewAll).toContainText(`(${total})`);
      await viewAll.click();
      await expect(page.locator("main:visible [data-project-card]:visible")).toHaveCount(total);
    });

    test("cada seção leva à sua página, que responde 200, e nada promete contato sem canal direto", async ({ page, request }) => {
      await page.goto(locale.path);
      const links = page.locator("[data-section-more]");
      for (const link of await links.all()) {
        await expect(link).toBeVisible();
        expect((await request.get((await link.getAttribute("href"))!)).status()).toBe(200);
      }
      // Um link por seção, menos o Hero e, com um canal só, o Contato: a página repetiria o mesmo botão.
      const repeated = (await page.locator("#contact ul a").count()) === 1 ? 1 : 0;
      await expect(page.locator("#contact [data-section-more]")).toHaveCount(1 - repeated);
      await expect(links).toHaveCount((await page.locator("main section[id]").count()) - 1 - repeated);

      const direct = await page.locator('#contact a[href^="mailto:"], #contact a[href*="linkedin.com"]').count();
      if (direct === 0) await expect(page.locator("main")).not.toContainText(/Entrar em contato|Fale comigo|Quer conversar|Get in touch|Reach me|Want to talk/);
    });

    test("experiência, eventos e contato só existem com conteúdo, e com título", async ({ page }) => {
      await page.goto(locale.path);
      for (const id of ["experience", "events", "contact"] as const) {
        await expect(page.locator(`section#${id} h2`)).toHaveCount(getVisibleSections().includes(id) ? 1 : 0);
      }
    });
  });
}

const tilted = (card: Locator) =>
  card.evaluate((el) => getComputedStyle(el).rotate !== "none" || getComputedStyle(el).transform !== "none");

test("o card só inclina quando tem link e sem movimento reduzido", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/pt");
  const card = page.locator("#projects [data-project-card]").first();
  await card.scrollIntoViewIfNeeded();
  await card.hover();

  const reduced = testInfo.project.name === "chromium-reduced-motion";
  const hasLink = (await card.locator("a").count()) > 0;
  await expect.poll(() => tilted(card)).toBe(hasLink && !reduced);
});

test("a partir de 1024 px os cards são uma coluna alinhada à esquerda", async ({ page }) => {
  for (const width of [1024, 1280, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/pt");
    const boxes = await page
      .locator("#projects [data-project-card]")
      .evaluateAll((cards) => cards.map((card) => card.getBoundingClientRect()).map(({ left, width }) => `${Math.round(left)}/${Math.round(width)}`));
    expect(new Set(boxes).size, `${width}px: ${boxes.join(" ")}`).toBe(1);
  }
});

test("em 390×844 o nome, a headline e os dois botões aparecem sem rolar", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const { path } of locales) {
    await page.goto(path);
    const hero = page.locator("section#hero");
    for (const item of [hero.locator("h1"), hero.locator("h1 + p"), hero.locator("a").first(), hero.locator("a").nth(1)]) {
      await expect(item).toBeInViewport({ ratio: 1 });
    }
  }
});
