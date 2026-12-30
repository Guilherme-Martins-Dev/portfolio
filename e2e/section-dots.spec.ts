import { expect } from "@playwright/test";

import { test } from "./fixtures";

import { getVisibleSections } from "../src/lib/home-data";

// Indicador lateral de seção (#60): links reais, só em telas largas.

test("o indicador leva à seção pelo teclado e marca a seção atual", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/pt");
  const dots = page.getByRole("navigation", { name: "Seções da página" });
  await expect(dots.getByRole("link")).toHaveCount(getVisibleSections().length);
  await expect(dots.getByRole("link", { name: "Início" })).toHaveAttribute("aria-current", "location");

  const projects = dots.getByRole("link", { name: "Projetos" });
  await projects.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/pt#projects$/);
  await expect(projects).toHaveAttribute("aria-current", "location");
});

test("em inglês o indicador tem rótulos próprios; em tela estreita não aparece", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/en");
  await expect(page.getByRole("navigation", { name: "Page sections" })).toBeVisible();
  await page.setViewportSize({ width: 1024, height: 768 });
  await expect(page.getByRole("navigation", { name: "Page sections" })).toBeHidden();
});
