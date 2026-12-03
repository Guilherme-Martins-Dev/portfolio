"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import type { Plate } from "./workspace-data";

// Three.js só entra neste chunk, carregado no cliente depois do primeiro desenho: nunca no
// bundle inicial e nunca no servidor. O LCP é o título do Hero, não a cena.
const SceneCanvas = dynamic(() => import("./Canvas"), { ssr: false });

function hasWebGL(): boolean {
  try {
    const probe = document.createElement("canvas");
    return Boolean(probe.getContext("webgl2") ?? probe.getContext("webgl"));
  } catch {
    return false;
  }
}

/**
 * Fallback 2D sem WebGL: os mesmos logos da cena numa grade, à direita no desktop e abaixo do
 * texto no celular. Cada logo é uma máscara CSS pintada com o token de cor do tema (sem <img>,
 * sem pedir nada além dos SVGs). Só entram as tecnologias com logo oficial.
 */
function LogoGrid({ plates }: { plates: Plate[] }) {
  const logos = plates.filter((plate) => plate.logo);
  if (logos.length === 0) return null;
  return (
    <ul
      data-scene-fallback
      className="absolute inset-x-4 bottom-[8vh] grid grid-cols-3 gap-6 opacity-25 md:inset-x-auto md:top-1/2 md:right-[8vw] md:bottom-auto md:-translate-y-1/2 md:gap-10"
    >
      {logos.map((plate) => (
        <li
          key={plate.id}
          data-tech={plate.id}
          className="size-12 bg-[var(--link)] md:size-20"
          style={{
            maskImage: `url(${plate.logo})`,
            WebkitMaskImage: `url(${plate.logo})`,
            maskSize: "contain",
            WebkitMaskSize: "contain",
            maskRepeat: "no-repeat",
            WebkitMaskRepeat: "no-repeat",
            maskPosition: "center",
            WebkitMaskPosition: "center",
          }}
        />
      ))}
    </ul>
  );
}

/**
 * Camada fixa atrás do conteúdo, montada uma vez no layout. Sempre mostra o fundo 2D (gradiente
 * com os tokens da marca): é o placeholder enquanto a cena carrega, então a página nunca fica
 * vazia nem muda de tamanho. Sem WebGL (ou se o contexto cair), entra a grade de logos.
 * Tudo aqui é decorativo (`aria-hidden`).
 * `plates` vem pronto do servidor (layout): o cliente não carrega o conteúdo nem o Zod.
 */
export function SceneLayer({ plates }: { plates: Plate[] }) {
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    // A detecção roda no callback (não direto no efeito) e só então decide: cena ou fallback 2D.
    const start = () => (hasWebGL() ? setReady(true) : setFailed(true));
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(start, { timeout: 2000 });
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(start, 300);
    return () => window.clearTimeout(id);
  }, []);

  return (
    <div
      aria-hidden="true"
      data-scene-layer
      className="pointer-events-none fixed inset-0 -z-10"
      style={{
        background:
          "radial-gradient(55% 45% at 78% 38%, color-mix(in oklab, var(--color-cyan-400) 13%, transparent), transparent 70%)," +
          "radial-gradient(40% 40% at 90% 70%, color-mix(in oklab, var(--color-purple-600) 14%, transparent), transparent 70%)",
      }}
    >
      {ready && !failed && <SceneCanvas onLost={() => setFailed(true)} route={pathname} plates={plates} />}
      {failed && <LogoGrid plates={plates} />}
    </div>
  );
}
