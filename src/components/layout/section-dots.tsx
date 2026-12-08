"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { HOME_SECTIONS, type HomeSectionId } from "./sections";

/**
 * Indicador lateral de seção da Home: um link real por seção, acompanhando a câmera da cena.
 * Só a partir de 1280 px, onde há margem ao lado do conteúdo.
 */
export function SectionDots() {
  const t = useTranslations("Sections");
  const layout = useTranslations("Layout");
  const [current, setCurrent] = useState<HomeSectionId>("hero");

  useEffect(() => {
    // Vale a seção que cruza o meio da janela.
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.isIntersecting) setCurrent(entry.target.id as HomeSectionId);
      },
      { rootMargin: "-50% 0px -50% 0px" },
    );
    for (const { id } of HOME_SECTIONS) {
      for (const section of document.querySelectorAll(`section#${id}`)) observer.observe(section);
    }
    return () => observer.disconnect();
  }, []);

  return (
    <nav aria-label={layout("sectionDots")} className="fixed top-1/2 right-4 z-10 hidden -translate-y-1/2 xl:block">
      <ul className="flex flex-col gap-1">
        {HOME_SECTIONS.map(({ id, label }) => (
          <li key={id}>
            <a
              href={`#${id}`}
              aria-current={current === id ? "location" : undefined}
              className="group grid size-6 place-items-center rounded-full outline-offset-2 focus-visible:outline-2 focus-visible:outline-ring"
            >
              <span className="size-2 rounded-full border border-muted-foreground group-hover:bg-muted-foreground group-aria-[current]:h-4 group-aria-[current]:border-link group-aria-[current]:bg-link" />
              <span className="sr-only">{t(label)}</span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
