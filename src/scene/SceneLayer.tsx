"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

import { routing } from "@/i18n/routing";
import { MOBILE_BREAKPOINT } from "./chapters/chapters";
import { markLoaded } from "./loading-signal";
import { SceneFallback } from "./SceneFallback";
import { hasWebGL } from "./webgl";

// Three.js só entra neste chunk, carregado no cliente depois do primeiro desenho: nunca no
// bundle inicial e nunca no servidor. O LCP é o título do Hero, não a cena.
const SceneCanvas = dynamic(() => import("./Canvas"), { ssr: false });

const homePaths = new Set(routing.locales.map((locale) => `/${locale}`));

const wideQuery = () => window.matchMedia(`(min-width: ${MOBILE_BREAKPOINT}px)`);
const isWide = () => wideQuery().matches;
function subscribeWide(listener: () => void) {
  const query = wideQuery();
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

/** O que a pessoa está lendo: o card em foco ou a seção sob o meio da janela. */
function readingAnchor(): Element | undefined {
  const middle = window.innerHeight / 2;
  return [...document.querySelectorAll("article[data-focused], main section[id]")].find((element) => {
    const { top, bottom } = element.getBoundingClientRect();
    return top <= middle && bottom >= middle;
  });
}

/**
 * Sem cena não há mergulho: Projetos volta à grade (variante `dive` do CSS). A altura da página muda,
 * então o que estava sendo lido volta para o mesmo lugar da janela.
 */
function leaveDive() {
  const root = document.documentElement;
  if (root.hasAttribute("data-no-scene")) return;
  const anchor = window.scrollY > 0 ? readingAnchor() : undefined;
  const before = anchor?.getBoundingClientRect().top;
  root.setAttribute("data-no-scene", "");
  if (!anchor || before === undefined) return;
  const shift = anchor.getBoundingClientRect().top - before;
  if (shift !== 0) window.scrollBy({ top: shift, behavior: "instant" });
}

/**
 * Camada fixa atrás do conteúdo, montada uma vez no layout. Sempre mostra o fundo 2D (gradiente
 * com os tokens da marca): é o fallback sem WebGL e também o placeholder enquanto a cena carrega,
 * então a página nunca fica vazia nem muda de tamanho. O canvas é decorativo (`aria-hidden`). A cena
 * é da Home: quem começa por outra página só baixa o 3D ao entrar nela; depois o canvas fica. No
 * celular não há 3D: o Hero traz uma imagem da mesa. Alargar a janela carrega a cena; encolher só a
 * esconde.
 */
export function SceneLayer() {
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const pathname = usePathname();
  const home = pathname.replace(/\/$/, "");
  const isHome = homePaths.has(home);

  const wide = useSyncExternalStore(subscribeWide, isWide, () => false);

  useEffect(() => {
    if (!isHome || !wide) return;
    // A detecção é imediata, para o layout de Projetos se decidir antes de ser visto; o resto espera a
    // página ficar ociosa. Com a abertura na tela não há o que esperar: ela acompanha este carregamento.
    const supported = hasWebGL();
    if (!supported) leaveDive();
    const start = () => (supported ? setReady(true) : setFailed(true));
    const opening = document.documentElement.hasAttribute("data-opening");
    if (!opening && typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(start, { timeout: 2000 });
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(start, opening ? 0 : 300);
    return () => window.clearTimeout(id);
  }, [isHome, wide]);

  const lose = useCallback(() => {
    leaveDive();
    setFailed(true);
    markLoaded("failed");
  }, []);

  return (
    <div
      aria-hidden="true"
      data-scene-layer
      data-home={isHome || undefined}
      className="scene-backdrop pointer-events-none fixed inset-0 -z-10"
    >
      {ready && !failed && <SceneCanvas onLost={lose} route={pathname} />}
      {failed && isHome && <SceneFallback locale={home.slice(1)} />}
      <div className="scene-shade absolute inset-0" />
    </div>
  );
}
