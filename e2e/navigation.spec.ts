import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

import { test } from "./fixtures";

import { MENU_SECTIONS } from "../src/components/layout/sections";
import { getVisibleSections } from "../src/lib/home-data";
import en from "../src/messages/en.json";
import pt from "../src/messages/pt.json";

// Âncoras do menu principal: só as seções com conteúdo (D26), com o rótulo de cada idioma.
const menuSections = (messages: typeof pt) =>
  MENU_SECTIONS.filter(({ id }) => getVisibleSections().includes(id)).map(({ id, label }) => ({ id, label: messages.Navigation[label] }));

const locales = [
  {
    path: "/pt",
    nav: "Navegação principal",
    openMenu: "Abrir menu",
    skip: "Pular para o conteúdo",
    sections: menuSections(pt),
  },
  {
    path: "/en",
    nav: "Main navigation",
    openMenu: "Open menu",
    skip: "Skip to content",
    sections: menuSections(en),
  },
] as const;

/**
 * A seção chegou ao topo, logo abaixo do cabeçalho fixo, sem ficar escondida atrás dele. A última, se for
 * mais baixa que a tela, para antes: a página chega ao fim com o título à vista.
 */
async function expectSectionBelowHeader(page: Page, id: string) {
  const headerHeight = await page.locator("header").first().evaluate((el) => el.getBoundingClientRect().height);
  await expect
    .poll(async () => page.locator(`section#${id}:visible`).evaluate((el) => Math.round(el.getBoundingClientRect().top)))
    .toBeGreaterThanOrEqual(Math.floor(headerHeight) - 1);
  await expect
    .poll(async () =>
      page.locator(`section#${id}:visible`).evaluate((el) => {
        const left = document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
        const last = !el.matches(":has(~ section[id])");
        return last && left <= 2 ? 0 : Math.round(el.getBoundingClientRect().top);
      }),
    )
    .toBeLessThanOrEqual(Math.ceil(headerHeight) + 2);
  await expect(page.locator(`section#${id}:visible :is(h1, h2)`)).toBeInViewport();
}

for (const locale of locales) {
  test.describe(`navegação ${locale.path}`, () => {
    test("cada âncora do cabeçalho leva à seção certa (desktop)", async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto(locale.path);
      const nav = page.getByRole("navigation", { name: locale.nav });

      for (const section of locale.sections) {
        await nav.getByRole("link", { name: section.label, exact: true }).click();
        await expect(page).toHaveURL(new RegExp(`${locale.path}#${section.id}$`));
        await expectSectionBelowHeader(page, section.id);
      }
    });

    test("menu do celular abre, leva à seção e fecha", async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(locale.path);
      await expect(page.getByRole("navigation", { name: locale.nav })).toBeHidden();

      for (const section of locale.sections) {
        const toggle = page.getByRole("button", { name: locale.openMenu });
        await toggle.click();
        await expect(page.locator("header [aria-expanded]")).toHaveAttribute("aria-expanded", "true");
        await page
          .getByRole("navigation", { name: "Menu" })
          .locator(`a[href="${locale.path}#${section.id}"]`)
          .click();
        await expect(page).toHaveURL(new RegExp(`${locale.path}#${section.id}$`));
        await expect(page.locator("header [aria-expanded]")).toHaveAttribute("aria-expanded", "false");
        await expectSectionBelowHeader(page, section.id);
      }
    });

    test("menu do celular aberto não tem violações no axe e fecha com Esc", async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(locale.path);
      const toggle = page.getByRole("button", { name: locale.openMenu });
      await toggle.click();
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(results.violations).toEqual([]);
      await page.keyboard.press("Escape");
      await expect(page.locator("header [aria-expanded]")).toHaveAttribute("aria-expanded", "false");
      await expect(page.locator("header [aria-expanded]")).toBeFocused();
    });

    test("menu do celular fecha quando o foco sai dele pelo Tab", async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(locale.path);
      // Um clique antes de a página hidratar se perde: repete até o menu abrir.
      await expect(async () => {
        await page.getByRole("button", { name: locale.openMenu }).click({ timeout: 1000 });
        await expect(page.locator("header [aria-expanded]")).toHaveAttribute("aria-expanded", "true", { timeout: 1000 });
      }).toPass();
      await page.locator("header [data-reduce-motion-toggle]:visible").focus();
      await page.keyboard.press("Tab");
      await expect(page.locator("header [aria-expanded]")).toHaveAttribute("aria-expanded", "false");
    });

    test("o nome aparece inteiro na barra do celular", async ({ page }) => {
      for (const width of [320, 390]) {
        await page.setViewportSize({ width, height: 844 });
        await page.goto(locale.path);
        const brand = page.getByRole("banner").getByRole("link", { name: "Guilherme Martins Bezerra" });
        expect(await brand.evaluate((el) => el.scrollWidth <= el.clientWidth), `${width}px`).toBe(true);
      }
    });

    test("skip link é o primeiro foco e leva ao conteúdo", async ({ page }) => {
      await page.goto(locale.path);
      await page.keyboard.press("Tab");
      const skip = page.getByRole("link", { name: locale.skip });
      await expect(skip).toBeFocused();
      await expect(skip).toBeInViewport();
      await page.keyboard.press("Enter");
      await expect(page.locator("main")).toBeFocused();
    });

    test("landmarks: um header, um main e um footer", async ({ page }) => {
      await page.goto(locale.path);
      await expect(page.getByRole("banner")).toHaveCount(1);
      await expect(page.getByRole("main")).toHaveCount(1);
      await expect(page.getByRole("contentinfo")).toHaveCount(1);
    });
  });
}

test("a âncora funciona a partir de outra página", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/pt/design");
  await page.getByRole("navigation", { name: "Navegação principal" }).getByRole("link", { name: "Projetos" }).click();
  await expect(page).toHaveURL(/\/pt#projects$/);
  await expectSectionBelowHeader(page, "projects");
});

test("trocar de idioma preserva a seção atual", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/pt#projects");
  await expectSectionBelowHeader(page, "projects");
  await page.getByRole("navigation", { name: "Idioma" }).getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL(/\/en#projects$/);
  await expectSectionBelowHeader(page, "projects");
});

test("as seções com conteúdo existem na Home, na ordem do briefing, cada uma com título", async ({ page }) => {
  await page.goto("/pt");
  const visible = getVisibleSections();
  expect(await page.locator("main section[id]").evaluateAll((sections) => sections.map((section) => section.id))).toEqual(visible);
  for (const id of visible) {
    await expect(page.locator(`section#${id}:visible :is(h1, h2)`).first()).toBeVisible();
  }
  await expect(page.locator("h1")).toHaveCount(1);
});

test("menu, rodapé e sitemap só têm links que respondem 200, e nenhuma página diz que está em preparação", async ({ page, request }) => {
  const paths = new Set<string>();
  for (const { path } of locales) {
    await page.goto(path);
    const hrefs = await page.locator('header a[href^="/"], footer a[href^="/"]').evaluateAll((links) => links.map((link) => link.getAttribute("href")!));
    for (const href of hrefs) paths.add(href.split("#")[0]);
  }
  const xml = await (await request.get("/sitemap.xml")).text();
  for (const [, url] of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) paths.add(new URL(url).pathname);

  for (const path of paths) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
    expect(await response.text(), path).not.toMatch(/sendo preparad|sendo cadastrad|being prepared|being added/);
  }
});

test("trocar de idioma mantém o tema escolhido", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.addInitScript(() => localStorage.setItem("theme", "dark"));
  await page.goto("/pt/sobre");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  for (const [name, lang] of [["English", "en"], ["Português", "pt-BR"]]) {
    await page.locator("header").getByRole("link", { name }).first().click();
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  }
});
