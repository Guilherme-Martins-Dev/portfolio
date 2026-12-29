/**
 * Valor do capítulo em curso e a lista de capítulos presentes na página, únicos e compartilhados. O
 * scroll nativo escreve aqui; a cena lê e pede um frame quando algo muda (`frameloop="demand"`):
 * parada, a cena não gasta GPU. O valor é um índice (fracionário) dentro da lista, que só tem as
 * seções visíveis da Home; fora da Home ela é vazia. `visible` diz se a cena aparece.
 */
let value = 0;
let ids: readonly string[] = [];
let visible = false;
const listeners = new Set<() => void>();

export const sceneScroll = {
  get: () => value,
  chapters: () => ids,
  visible: () => visible,
  set(next: number, chapters: readonly string[], show: boolean) {
    if (next === value && show === visible && chapters.join() === ids.join()) return;
    value = next;
    ids = chapters;
    visible = show;
    listeners.forEach((listener) => listener());
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
