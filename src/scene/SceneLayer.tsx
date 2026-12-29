"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { routing } from "@/i18n/routing";
import { SceneFallback } from "./SceneFallback";

// Three.js só entra neste chunk, carregado no cliente depois do primeiro desenho: nunca no
// bundle inicial e nunca no servidor. O LCP é o título do Hero, não a cena.
const SceneCanvas = dynamic(() => import("./Canvas"), { ssr: false });

const homePaths = new Set(routing.locales.map((locale) => `/${locale}`));

/** WebGL emulado no processador: a cena existiria, mas a página travaria. */
const SOFTWARE_RENDERER = /swiftshader|llvmpipe|basic render/i;

/** Só WebGL 2 com placa de vídeo. O contexto de teste é liberado: o navegador limita quantos existem. */
function hasWebGL(): boolean {
  if (window.__forceScene) return true;
  try {
    const context = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true });
    if (!context) return false;
    const info = context.getExtension("WEBGL_debug_renderer_info");
    const renderer = String(context.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : context.RENDERER));
    context.getExtension("WEBGL_lose_context")?.loseContext();
    return !SOFTWARE_RENDERER.test(renderer);
  } catch {
    return false;
  }
}

/**
 * Camada fixa atrás do conteúdo, montada uma vez no layout. Sempre mostra o fundo 2D (gradiente
 * com os tokens da marca): é o fallback sem WebGL e também o placeholder enquanto a cena carrega,
 * então a página nunca fica vazia nem muda de tamanho. O canvas é decorativo (`aria-hidden`). A cena
 * é da Home: quem começa por outra página só baixa o 3D ao entrar nela; depois o canvas fica.
 */
export function SceneLayer() {
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const pathname = usePathname();
  const isHome = homePaths.has(pathname.replace(/\/$/, ""));

  useEffect(() => {
    if (!isHome) return;
    // A detecção roda no callback (não direto no efeito) e só então decide: cena ou fallback 2D.
    const start = () => (hasWebGL() ? setReady(true) : setFailed(true));
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(start, { timeout: 2000 });
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(start, 300);
    return () => window.clearTimeout(id);
  }, [isHome]);

  return (
    <div
      aria-hidden="true"
      data-scene-layer
      className="scene-backdrop pointer-events-none fixed inset-0 -z-10"
    >
      {ready && !failed && <SceneCanvas onLost={() => setFailed(true)} route={pathname} />}
      {failed && isHome && <SceneFallback />}
      <div className="scene-shade absolute inset-0" />
    </div>
  );
}
