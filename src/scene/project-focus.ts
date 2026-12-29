import type { ScreenButton } from "./project-screen";

/**
 * Projeto em foco em Projetos, compartilhado entre a página e a cena: a rolagem escreve a partir dos
 * cards, a cena lê e desenha. `null` fora do mergulho.
 */
export type ProjectFocus = { slug: string; links: ScreenButton[] } | null;

let focus: ProjectFocus = null;
const listeners = new Set<() => void>();

export const projectFocus = {
  get: () => focus,
  set(next: ProjectFocus) {
    if (JSON.stringify(next) === JSON.stringify(focus)) return;
    focus = next;
    listeners.forEach((listener) => listener());
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
