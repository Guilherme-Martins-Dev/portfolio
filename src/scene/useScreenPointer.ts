"use client";

import { useEffect, useRef, type RefObject } from "react";

import { projectFocus } from "./project-focus";

/** Elementos da página têm prioridade: sobre eles, a tela do monitor não reage. */
const PAGE_ELEMENTS =
  "a, button, input, textarea, select, summary, article, header, footer, nav, dialog, [role='dialog'], h2, h3, p";

type Options = {
  /** Botão da tela sob o ponto da janela (fora dos botões, o da ficha), ou `null` fora da tela. */
  buttonAt: (clientX: number, clientY: number) => number | null;
  /** O mergulho vale nesta janela. */
  active: boolean;
  paused: RefObject<boolean>;
  invalidate: () => void;
};

/**
 * Mouse na tela do monitor: o botão sob o cursor acende e o clique aciona o link igual do card; no resto
 * da tela, abre a ficha. Assim destino, idioma e regras de confidencialidade continuam num lugar só. O canvas fica atrás da página
 * e não recebe eventos: quem escuta é a janela. Devolve o botão sob o cursor.
 */
export function useScreenPointer({ buttonAt, active, paused, invalidate }: Options) {
  const hovered = useRef<number | null>(null);

  useEffect(() => {
    if (!active) return;

    const hit = (event: MouseEvent) =>
      event.target instanceof Element && event.target.closest(PAGE_ELEMENTS) ? null : buttonAt(event.clientX, event.clientY);

    const point = (next: number | null) => {
      if (next === hovered.current) return;
      hovered.current = next;
      document.body.style.cursor = next === null ? "" : "pointer";
      if (!paused.current) invalidate();
    };

    const move = (event: PointerEvent) => point(hit(event));
    // Rolar tira o botão de baixo do cursor sem nenhum evento de mouse.
    const scroll = () => point(null);
    const click = (event: MouseEvent) => {
      const index = hit(event);
      const focus = projectFocus.get();
      if (index === null || !focus) return;
      const selector = `article[data-slug="${focus.slug}"] [data-screen-link="${focus.links[index].kind}"]`;
      const link = [...document.querySelectorAll<HTMLElement>(selector)].find((node) => node.getClientRects().length > 0);
      link?.click();
    };

    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("click", click);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("click", click);
      hovered.current = null;
      document.body.style.cursor = "";
    };
  }, [active, buttonAt, invalidate, paused]);

  return hovered;
}
