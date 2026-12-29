"use client";

import { useEffect } from "react";

import { ScrollTrigger } from "@/motion/gsap";
import { chapters, MOBILE_BREAKPOINT } from "./chapters/chapters";
import { chapterStops, chapterValue } from "./progress";
import { sceneScroll } from "./scroll-store";

/** No celular a cena é só do Hero: some depois desta fração da janela, antes de o texto passar sobre ela. */
const MOBILE_VISIBLE = 0.1;

type Sections = { ids: string[]; stops: number[] };

/** A seção visível com o id: o Next mantém a página anterior escondida no DOM, com os mesmos ids. */
const visibleSection = (id: string) =>
  [...document.querySelectorAll<HTMLElement>(`section#${id}`)].find((node) => node.getClientRects().length > 0);

/**
 * Seções presentes na Home e a rolagem em que cada uma assenta. Seção sem conteúdo não existe na
 * página e fica fora da lista. Fora da Home (sem o Hero) devolve `null`.
 */
function measureSections(): Sections | null {
  const hero = visibleSection("hero");
  if (!hero) return null;
  const ids: string[] = [];
  const tops: number[] = [];
  for (const { id } of chapters) {
    const section = visibleSection(id);
    if (!section) continue;
    ids.push(id);
    tops.push(section.getBoundingClientRect().top + window.scrollY);
  }
  // O `scroll-margin-top` das seções é a altura do cabeçalho (`--header-height`), já em px.
  const header = parseFloat(getComputedStyle(hero).scrollMarginTop) || 0;
  return { ids, stops: chapterStops(tops, header, ScrollTrigger.maxScroll(window)) };
}

/**
 * Liga o scroll NATIVO ao valor de capítulo da cena, com um único ScrollTrigger sobre a página
 * (ele cuida de recalcular em resize e mudança de layout). Com movimento reduzido o valor é
 * arredondado: a cena salta para o capítulo composto mais próximo, sem deslizar.
 * `route` vem de fora do Canvas (o R3F tem raiz React própria, sem os contextos do Next):
 * quando muda, as seções são medidas de novo.
 */
export function useScrollProgress(reducedMotion: boolean, route: string) {
  useEffect(() => {
    let sections = measureSections();

    const update = () => {
      if (!sections) {
        sceneScroll.set(0, [], false);
        return;
      }
      const value = chapterValue(sections.stops, window.scrollY, window.innerHeight);
      const show = window.innerWidth >= MOBILE_BREAKPOINT || window.scrollY < window.innerHeight * MOBILE_VISIBLE;
      sceneScroll.set(reducedMotion ? Math.round(value) : value, sections.ids, show);
    };

    const trigger = ScrollTrigger.create({
      trigger: document.documentElement,
      start: 0,
      end: "max",
      onUpdate: update,
      onRefresh: () => {
        sections = measureSections();
        update();
      },
    });

    // As fontes mudam a altura das seções depois do primeiro desenho.
    void document.fonts?.ready.then(() => ScrollTrigger.refresh());
    update();

    return () => trigger.kill();
  }, [route, reducedMotion]);
}
