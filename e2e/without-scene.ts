import type { Page } from "@playwright/test";

/**
 * Tira o WebGL da página: o site cai no fundo 2D. Para testes de teclado, âncora e movimento, que
 * não são sobre a cena: sem placa de vídeo (CI), desenhar o 3D ocupa o processador e a rolagem
 * não termina dentro do prazo. A cena tem os próprios testes em `scene.spec.ts`.
 */
export const withoutScene = (page: Page) =>
  page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return /webgl/.test(type) ? null : (getContext as (...args: unknown[]) => unknown).call(this, type, ...rest);
    } as typeof getContext;
  });
