import { notFound } from "next/navigation";

import { NOT_FOUND_SLUG } from "@/lib/projects-catalog";

/**
 * Pega-tudo por idioma: mostra o not-found.tsx do site em caminhos sem rota. Só o caminho reservado
 * é pré-renderizado (como 404); o proxy reescreve os demais para ele, porque com cacheComponents
 * uma rota sob demanda responderia HTTP 200.
 */
export function generateStaticParams() {
  return [{ rest: [NOT_FOUND_SLUG] }];
}

export const instant = false;

export default function CatchAll() {
  notFound();
}
