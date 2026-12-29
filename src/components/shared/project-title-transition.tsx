import { ViewTransition, type ReactNode } from "react";

/** Tipo de navegação que liga o card à ficha: só ela anima o título. */
export const SHEET_TRANSITION = ["ficha"];

/**
 * Título do projeto, o mesmo elemento no card e na ficha: ao abrir a ficha, ele vai de um lugar ao outro
 * (CSS em globals.css, sem animação com movimento reduzido). Sem suporte no navegador, a página só troca.
 */
export function ProjectTitleTransition({ slug, children }: { slug: string; children: ReactNode }) {
  return (
    <ViewTransition name={`projeto-${slug}`} share={{ ficha: "morph", default: "none" }} default="none">
      <span className="inline-block">{children}</span>
    </ViewTransition>
  );
}
