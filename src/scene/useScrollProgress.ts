"use client";

import { useEffect } from "react";

import { ScrollTrigger } from "@/motion/gsap";
import { chapters, MOBILE_BREAKPOINT } from "./chapters/chapters";
import { DIVE_CHAPTER, diveActive, nearestIndex, readingLine } from "./dive";
import { chapterStops, chapterValue, flightLength } from "./progress";
import { projectFocus } from "./project-focus";
import type { ScreenButton } from "./project-screen";
import { sceneScroll } from "./scroll-store";

type Card = { element: HTMLElement; center: number };
type Sections = { ids: string[]; stops: number[]; cards: Card[]; maxScroll: number };

/** Tempo com o mouse sobre um card até ele assumir o foco: atravessar a lista não troca de projeto. */
const HOVER_MS = 80;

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
  const cards = [...(visibleSection(DIVE_CHAPTER)?.querySelectorAll<HTMLElement>("article[data-slug]") ?? [])].map((element) => {
    const { top, height } = element.getBoundingClientRect();
    return { element, center: top + height / 2 + window.scrollY };
  });
  const maxScroll = ScrollTrigger.maxScroll(window);
  return { ids, stops: chapterStops(tops, header, maxScroll), cards, maxScroll };
}

/** Card sob a linha de leitura, que percorre a lista enquanto a câmera está parada em Projetos. */
function cardByScroll({ ids, stops, cards, maxScroll }: Sections): Card | undefined {
  const index = ids.indexOf(DIVE_CHAPTER);
  if (index === -1 || cards.length === 0) return undefined;
  const stop = stops[index];
  const next = stops[index + 1];
  const leave = next === undefined ? maxScroll : next - flightLength(next - stop, window.innerHeight);
  const centers = cards.map(({ center }) => center);
  return cards[nearestIndex(centers, readingLine(centers[0], centers[centers.length - 1], stop, leave, window.scrollY))];
}

/** Prioridade: o card do link focado pelo teclado (enquanto o link aparece na janela), o que está sob o mouse, o da rolagem. */
function focusedCard(sections: Sections, hovered: HTMLElement | null): HTMLElement | undefined {
  const { cards } = sections;
  const byKeyboard = cards.find(({ element }) => {
    // Vale o link, não o meio do card: o navegador só rola até o link aparecer.
    const link = element.querySelector(":focus-visible")?.getBoundingClientRect();
    return link && link.bottom > 0 && link.top < window.innerHeight;
  });
  return (byKeyboard ?? cards.find(({ element }) => element === hovered) ?? cardByScroll(sections))?.element;
}

/** Marca o card em foco e o publica para a cena, com os links que ele tem. */
function publishFocus(sections: Sections, active: boolean, hovered: HTMLElement | null = null) {
  const card = active ? focusedCard(sections, hovered) : undefined;
  for (const { element } of sections.cards) element.toggleAttribute("data-focused", element === card);
  if (!card) return projectFocus.set(null);
  const links = [...card.querySelectorAll<HTMLElement>("[data-screen-link]")].map((link) => ({
    kind: link.dataset.screenLink as ScreenButton["kind"],
    label: link.dataset.screenLabel ?? "",
  }));
  projectFocus.set({ slug: card.dataset.slug!, links });
}

/**
 * Liga o scroll NATIVO ao valor de capítulo da cena, com um único ScrollTrigger sobre a página
 * (ele cuida de recalcular em resize e mudança de layout). Com movimento reduzido o valor é
 * arredondado: a cena salta para o capítulo composto mais próximo, sem deslizar.
 * `route` vem de fora do Canvas (o R3F tem raiz React própria, sem os contextos do Next):
 * quando muda, as seções são medidas de novo. No mergulho, publica também o projeto em foco.
 */
export function useScrollProgress(reducedMotion: boolean, route: string) {
  useEffect(() => {
    let sections = measureSections();
    let hovered: HTMLElement | null = null;
    let candidate: HTMLElement | null = null;
    let hoverTimer = 0;
    let mouse = "";

    const update = () => {
      if (!sections) {
        sceneScroll.set(0, [], false);
        projectFocus.set(null);
        return;
      }
      const value = chapterValue(sections.stops, window.scrollY, window.innerHeight);
      // Janela encolhida até o tamanho de celular: o canvas já montado fica escondido.
      const show = window.innerWidth >= MOBILE_BREAKPOINT;
      sceneScroll.set(reducedMotion ? Math.round(value) : value, sections.ids, show);
      publishFocus(sections, diveActive(window.innerWidth, reducedMotion), hovered);
    };

    // O mouse parado sobre um card traz o projeto dele; sair do card não o devolve, para dar tempo de
    // chegar ao monitor. Quem devolve o controle à rolagem é a própria rolagem.
    const releaseHover = () => {
      window.clearTimeout(hoverTimer);
      hovered = null;
      candidate = null;
    };
    const hover = (event: PointerEvent) => {
      // Ao rolar, o navegador repete o último ponto do mouse: não é um movimento da pessoa.
      const point = `${event.clientX},${event.clientY}`;
      if (event.pointerType !== "mouse" || point === mouse) return;
      mouse = point;
      const card = event.target instanceof Element ? event.target.closest<HTMLElement>("article[data-slug]") : null;
      if (card === candidate) return;
      window.clearTimeout(hoverTimer);
      candidate = card;
      if (!card) return;
      hoverTimer = window.setTimeout(() => {
        hovered = card;
        update();
      }, HOVER_MS);
    };

    const trigger = ScrollTrigger.create({
      trigger: document.documentElement,
      start: 0,
      end: "max",
      onUpdate: () => {
        releaseHover();
        update();
      },
      onRefresh: () => {
        sections = measureSections();
        update();
      },
    });

    // As fontes mudam a altura das seções depois do primeiro desenho.
    void document.fonts?.ready.then(() => ScrollTrigger.refresh());
    document.addEventListener("focusin", update);
    window.addEventListener("pointermove", hover, { passive: true });
    update();

    return () => {
      trigger.kill();
      releaseHover();
      window.removeEventListener("pointermove", hover);
      document.removeEventListener("focusin", update);
      if (sections) publishFocus(sections, false);
    };
  }, [route, reducedMotion]);
}
