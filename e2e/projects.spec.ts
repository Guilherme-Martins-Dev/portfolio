import AxeBuilder from "@axe-core/playwright";
import { expect } from "@playwright/test";

import { test } from "./fixtures";

import { projects } from "../src/content/projects";

// Páginas /projetos e /projetos/[slug] (#17). Os dados vêm de src/content; nada aqui fixa nomes de projetos,
// só a estrutura. O fallback de idioma é coberto em src/lib/projects-catalog.test.ts, porque ainda não há
// estudo de caso publicado (o do Questum é rascunho).
const locales = [
  { list: "/pt/projetos", base: "/pt/projetos", title: "Projetos", status: "Situação", all: "Todos", notFound: "Página não encontrada", lang: "pt-BR" },
  { list: "/en/projects", base: "/en/projects", title: "Projects", status: "Status", all: "All", notFound: "Page not found", lang: "en" },
] as const;

for (const locale of locales) {
  test.describe(`listagem ${locale.list}`, () => {
    test("abre com um h1, metadata própria e todos os projetos", async ({ page }) => {
      const response = await page.goto(locale.list);
      expect(response?.status()).toBe(200);
      await expect(page.locator("h1")).toHaveCount(1);
      await expect(page.locator("h1")).toHaveText(locale.title);
      await expect(page).toHaveTitle(new RegExp(`^${locale.title} · `));
      await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /\S+/);
      const cards = page.locator("[data-project-card]");
      expect(await cards.count()).toBeGreaterThan(0);
      for (const card of await cards.all()) await expect(card.locator("h2")).not.toBeEmpty();
    });

    test("o filtro de status reduz a lista e volta ao total", async ({ page }) => {
      await page.goto(locale.list);
      const cards = page.locator("[data-project-card]");
      const total = await cards.count();
      const group = page.getByRole("group", { name: locale.status });
      const all = group.getByRole("button", { name: locale.all, exact: true });
      await expect(all).toHaveAttribute("aria-pressed", "true");

      const option = group.getByRole("button").nth(1);
      const label = (await option.innerText()).trim();
      await option.click();
      await expect(option).toHaveAttribute("aria-pressed", "true");
      await expect(all).toHaveAttribute("aria-pressed", "false");
      const filtered = await cards.count();
      expect(filtered).toBeGreaterThan(0);
      expect(filtered).toBeLessThanOrEqual(total);
      for (const card of await cards.all()) await expect(card.locator("[data-status-badge]")).toHaveText(label);
      await expect(page.locator("main").getByRole("status")).toContainText(String(filtered));

      await all.click();
      await expect(cards).toHaveCount(total);
    });

    test("o filtro de tecnologia mostra só projetos com a tecnologia", async ({ page }) => {
      await page.goto(locale.list);
      const group = page.locator("#filtro-tecnologia").locator("..");
      const option = group.getByRole("button").nth(1);
      const name = (await option.innerText()).trim();
      await option.click();
      const cards = page.locator("[data-project-card]");
      expect(await cards.count()).toBeGreaterThan(0);
      for (const card of await cards.all()) await expect(card.getByText(name, { exact: true })).toBeVisible();
    });

    test("não tem violações de acessibilidade (axe, WCAG A/AA)", async ({ page }) => {
      await page.goto(locale.list);
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(results.violations).toEqual([]);
    });

    test("slug inexistente dá HTTP 404 com a página de erro do idioma", async ({ page }) => {
      const response = await page.goto(`${locale.base}/projeto-que-nao-existe`);
      expect(response?.status()).toBe(404);
      await expect(page.locator("h1")).toHaveText(locale.notFound);
      await expect(page.locator("html")).toHaveAttribute("lang", locale.lang);
    });

    test("a ficha do Questum abre sem o texto do estudo de caso, que ainda é rascunho", async ({ page }) => {
      const response = await page.goto(`${locale.base}/questum`);
      expect(response?.status()).toBe(200);
      await expect(page.locator("h1")).toHaveText("Questum");
      await expect(page.locator(".case-study-body")).toHaveCount(0);
      await expect(page.locator("main")).not.toContainText(/TODO|Objetivo e proposta/);
    });

    test("toda ficha responde 200, com metadata própria, e só mostra código do que é público", async ({ page }) => {
      for (const { slug, title, summary, links, confidential } of projects) {
        const response = await page.goto(`${locale.base}/${slug}`);
        expect(response?.status(), slug).toBe(200);
        await expect(page.locator("h1")).toHaveText(title);
        await expect(page).toHaveTitle(new RegExp(`^${title.replace(/[+.]/g, "\\$&")} · `));
        await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", summary[locale.lang === "en" ? "en" : "pt"]);
        const code = page.locator('main a[href*="github.com"]');
        const expected = links.repository && !confidential ? [links.repository] : [];
        expect(await code.evaluateAll((nodes) => nodes.map((node) => node.getAttribute("href"))), slug).toEqual(expected);
      }
    });

    test("ficha sem violações de acessibilidade (axe, WCAG A/AA)", async ({ page }) => {
      for (const slug of ["questum", "mapa-rota-tonton", "chatbot-whatsapp-lead-intelligence"]) {
        await page.goto(`${locale.base}/${slug}`);
        const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
        expect(results.violations, slug).toEqual([]);
      }
    });

    test("clicar em qualquer ponto do card abre a ficha, e Voltar devolve a lista", async ({ page }) => {
      await page.goto(locale.list);
      const card = page.locator("[data-project-card]").first();
      const slug = await card.getAttribute("data-slug");
      const box = (await card.boundingBox())!;
      await card.click({ position: { x: box.width / 2, y: box.height - 60 } });
      await expect(page).toHaveURL(new RegExp(`${locale.base}/${slug}$`));
      await expect(page.locator("main h1:visible")).toHaveCount(1);
      await page.goBack();
      await expect(page).toHaveURL(new RegExp(`${locale.list}$`));
    });
  });
}

test("sem JavaScript, o card abre a ficha e os ícones aparecem com o nome", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/pt/projetos");
  const card = page.locator("[data-project-card]").first();
  await expect(card.locator("[data-tech-logo]").first()).toBeVisible();
  const slug = await card.getAttribute("data-slug");
  await card.click({ position: { x: 20, y: 100 } });
  await expect(page).toHaveURL(new RegExp(`/pt/projetos/${slug}$`));
  await expect(page.locator("h1")).toBeVisible();
  await context.close();
});

for (const width of [375, 768, 1024, 1280]) {
  test(`${width} px, tema claro: os links da ficha têm contraste de 4,5:1 sobre o fundo real, com os degradês`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.setViewportSize({ width, height: 800 });
    await page.goto(`/pt/projetos/${projects[1].slug}`);
    const links = page.locator("main nav a:visible");
    expect(await links.count()).toBeGreaterThan(1);
    // O axe não calcula contraste sobre degradê: mede o pixel mais escuro atrás de cada link.
    for (const link of await links.all()) {
      await link.scrollIntoViewIfNeeded();
      const color = await link.evaluate((el) => getComputedStyle(el).color);
      await link.evaluate((el) => (el.style.color = "transparent"));
      await expect(link).toHaveCSS("color", "rgba(0, 0, 0, 0)");
      const png = (await link.screenshot()).toString("base64");
      const ratio = await page.evaluate(
        async ({ png, color }) => {
          const bytes = Uint8Array.from(atob(png), (char) => char.charCodeAt(0));
          const image = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
          const context = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
          const luminance = (rgb: ArrayLike<number>) => {
            const [r, g, b] = [rgb[0], rgb[1], rgb[2]].map((value) => {
              const channel = value / 255;
              return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
            });
            return 0.2126 * r + 0.7152 * g + 0.0722 * b;
          };
          context.fillStyle = color;
          context.fillRect(0, 0, 1, 1);
          const text = luminance(context.getImageData(0, 0, 1, 1).data);
          context.drawImage(image, 0, 0);
          const { data } = context.getImageData(0, 0, image.width, image.height);
          let darkest = 1;
          for (let i = 0; i < data.length; i += 4) darkest = Math.min(darkest, luminance(data.subarray(i, i + 3)));
          return (darkest + 0.05) / (text + 0.05);
        },
        { png, color },
      );
      expect(ratio, (await link.textContent())!).toBeGreaterThanOrEqual(4.5);
    }
  });
}
