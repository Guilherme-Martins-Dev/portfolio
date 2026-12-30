"use client";

import { useEffect, useRef, useState } from "react";

import { MOBILE_BREAKPOINT } from "@/scene/chapters/chapters";
import { loadedStages } from "@/scene/loading-signal";
import { openingArt, type OpeningArt } from "@/scene/opening-art";
import { hasWebGL } from "@/scene/webgl";

import { OPENING_ATTRIBUTE } from "./script";
import { LEAVE_MS, loadedFraction, nextDrawn, POWER_MS } from "./timeline";

declare global {
  interface Window {
    __openingStart?: number;
    /** Os testes e2e desligam a abertura antes de a página carregar. */
    __noOpening?: boolean;
  }
}

/**
 * Tela de abertura: a mesa de trabalho se desenha em traço no ritmo do carregamento real da cena;
 * no fim o monitor acende com o nome e a camada se dissolve sobre a mesa em 3D. Quem decide se ela
 * aparece é o script do <head> (`script.ts`); sem o atributo, o CSS a esconde.
 */
export function Opening({ skipLabel, name }: { skipLabel: string; name: string }) {
  const [art, setArt] = useState<(OpeningArt & { full: boolean }) | null>(null);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const html = document.documentElement;
    if (!html.hasAttribute(OPENING_ATTRIBUTE)) return;
    const started = window.__openingStart ?? performance.now();
    // Sem 3D para esperar (celular ou sem WebGL), a versão curta: só o desenho, no meio da tela.
    const full = window.innerWidth >= MOBILE_BREAKPOINT && hasWebGL();
    let fonts = false;
    void document.fonts?.ready.then(() => (fonts = true));

    const layout = () => {
      const box = root.current?.getBoundingClientRect();
      if (box?.width) setArt({ ...openingArt(box.width, box.height, full), full });
    };
    layout();
    window.addEventListener("resize", layout);
    let drawn = 0;
    let last = performance.now();
    let frame = 0;
    const timers: number[] = [];
    const tick = () => {
      if (!html.hasAttribute(OPENING_ATTRIBUTE)) return;
      const now = performance.now();
      drawn = nextDrawn(drawn, full ? loadedFraction(loadedStages(), fonts) : 1, now - started, Math.min(100, now - last));
      last = now;
      for (const path of root.current?.querySelectorAll<SVGPathElement>("path[data-from]") ?? []) {
        const from = Number(path.dataset.from);
        const local = Math.min(1, Math.max(0, (drawn - from) / (Number(path.dataset.to) - from)));
        path.style.strokeDashoffset = String(1 - local);
        // A ponta arredondada apareceria como um ponto antes de a linha começar.
        path.style.opacity = local > 0 ? "1" : "0";
      }
      if (drawn < 1 || !root.current?.querySelector("path[data-from]")) {
        frame = requestAnimationFrame(tick);
        return;
      }
      root.current.dataset.on = "";
      timers.push(
        window.setTimeout(() => {
          if (!html.hasAttribute(OPENING_ATTRIBUTE)) return;
          html.setAttribute(OPENING_ATTRIBUTE, "leaving");
          timers.push(window.setTimeout(() => html.removeAttribute(OPENING_ATTRIBUTE), LEAVE_MS));
        }, POWER_MS),
      );
    };
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      timers.forEach((timer) => window.clearTimeout(timer));
      window.removeEventListener("resize", layout);
    };
  }, []);

  const [first, ...rest] = name.split(" ");

  return (
    <div ref={root} className="opening" data-opening-overlay data-short={art && !art.full ? "" : undefined}>
      <div className="opening-back" aria-hidden="true" />
      {art && (
        <svg className="opening-art" viewBox={art.viewBox} preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">
          <radialGradient id="opening-glow">
            <stop offset="0" stopColor="#ffb46a" stopOpacity="0.45" />
            <stop offset="1" stopColor="#ffb46a" stopOpacity="0" />
          </radialGradient>
          <ellipse className="opening-light" {...art.light} fill="url(#opening-glow)" />
          <g className="opening-lines">
            {art.strokes.map(({ id, d, from, to, solid }) => (
              <path key={id} data-stroke={id} data-solid={solid || undefined} data-from={from} data-to={to} d={d} pathLength={1} />
            ))}
          </g>
          <path className="opening-screen" d={art.screen.d} />
          <text
            className="opening-name"
            textAnchor="middle"
            transform={`translate(${art.screen.center[0]} ${art.screen.center[1]}) rotate(${art.screen.angle})`}
            fontSize={art.screen.width / 8}
          >
            <tspan x="0" y="-0.1em">
              {first}
            </tspan>
            <tspan x="0" y="1em">
              {rest.join(" ")}
            </tspan>
          </text>
        </svg>
      )}
      <button type="button" className="opening-skip" data-opening-skip>
        {skipLabel}
      </button>
    </div>
  );
}
