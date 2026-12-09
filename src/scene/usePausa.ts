"use client";

import { useEffect, useRef } from "react";

/**
 * Pausa a cena quando ninguém a vê: aba escondida ou canvas fora da tela. Devolve um ref (lido
 * no useFrame e nos listeners, sem re-render). Pausada, a cena ignora scroll e cursor e não pede
 * quadro nenhum; ao voltar, `onResume` pede um quadro para alcançar o estado atual.
 */
export function usePausa(element: HTMLElement, onResume: () => void) {
  const paused = useRef(false);

  useEffect(() => {
    let hidden = document.visibilityState === "hidden";
    let offscreen = false;

    const sync = () => {
      const next = hidden || offscreen;
      if (paused.current && !next) onResume();
      paused.current = next;
    };

    const onVisibility = () => {
      hidden = document.visibilityState === "hidden";
      sync();
    };
    document.addEventListener("visibilitychange", onVisibility);

    let observer: IntersectionObserver | undefined;
    if (typeof IntersectionObserver === "function") {
      observer = new IntersectionObserver(([entry]) => {
        offscreen = !entry?.isIntersecting;
        sync();
      });
      observer.observe(element);
    }
    sync();

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      observer?.disconnect();
    };
  }, [element, onResume]);

  return paused;
}
