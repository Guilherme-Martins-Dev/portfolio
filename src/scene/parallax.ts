/**
 * Parallax leve do cursor: a posição do ponteiro na janela vira um deslocamento pequeno da
 * câmera. Puro, para testar; a cena só aplica o resultado.
 */
export const PARALLAX_X = 0.35;
export const PARALLAX_Y = 0.2;

/** Ponteiro normalizado de -1 a 1 (centro da janela = 0); fora da janela fica no limite. */
export function pointerToOffset(clientX: number, clientY: number, width: number, height: number): [number, number] {
  if (width <= 0 || height <= 0) return [0, 0];
  const nx = Math.min(1, Math.max(-1, (clientX / width) * 2 - 1));
  const ny = Math.min(1, Math.max(-1, (clientY / height) * 2 - 1));
  // Cursor para a direita, câmera para a direita; cursor para baixo, câmera para baixo.
  return [nx * PARALLAX_X, -ny * PARALLAX_Y];
}
