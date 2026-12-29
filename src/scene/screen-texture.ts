import * as THREE from "three";

import { buttonRects, type ProjectScreen, type ScreenButton } from "./project-screen";
import type { ScreenText } from "./screen-content";

/**
 * Telas desenhadas num canvas 2D: um editor com cores de sintaxe no notebook e um painel no
 * monitor. As telas são escuras nos dois temas, então a cor vai na própria textura.
 */
const WIDTH = 768;
const INK = "#e8eefc";
const MUTED = "#7f8db3";
const CYAN = "#4fe3f5";
const PURPLE = "#c08cf0";
const GREEN = "#8fe3a8";
const MONO = "ui-monospace, 'Cascadia Code', Consolas, monospace";

type Segment = readonly [text: string, color: string];

function frame(aspect: number) {
  const element = document.createElement("canvas");
  element.width = WIDTH;
  element.height = Math.round(WIDTH / aspect);
  const context = element.getContext("2d");
  if (!context) throw new Error("canvas 2D indisponível");
  context.textBaseline = "middle";
  [CYAN, PURPLE, MUTED].forEach((color, index) => {
    context.fillStyle = color;
    context.beginPath();
    context.arc(34 + index * 26, 30, 8, 0, Math.PI * 2);
    context.fill();
  });
  context.fillStyle = "rgba(127,141,179,0.35)";
  context.fillRect(24, 58, WIDTH - 48, 2);
  return { element, context };
}

function toTexture(element: HTMLCanvasElement) {
  const texture = new THREE.CanvasTexture(element);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Quebra o texto em linhas que cabem em `width`, com a fonte já definida no contexto. */
function wrap(context: CanvasRenderingContext2D, text: string, width: number) {
  const lines: string[] = [];
  for (const word of text.split(" ")) {
    const last = lines.at(-1);
    if (last !== undefined && context.measureText(`${last} ${word}`).width <= width) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}

export function editorTexture({ title, lines }: ScreenText, aspect: number) {
  const { element, context } = frame(aspect);
  const code: Segment[][] = [
    [[`// ${title}`, MUTED]],
    [["const ", PURPLE], ["stack", INK], [" = [", MUTED]],
    ...lines.map((line): Segment[] => [["  ", INK], [`"${line}"`, GREEN], [",", MUTED]]),
    [["];", MUTED]],
    [["export default ", PURPLE], ["stack", CYAN], [";", MUTED]],
  ];
  const top = 100;
  const step = Math.min(46, (element.height - top - 20) / code.length);
  const size = Math.round(step * 0.68);
  code.forEach((segments, row) => {
    const y = top + row * step;
    context.font = `${size}px ${MONO}`;
    context.fillStyle = "rgba(127,141,179,0.6)";
    context.fillText(String(row + 1).padStart(2, " "), 24, y);
    let x = 92;
    for (const [text, color] of segments) {
      context.fillStyle = color;
      context.fillText(text, x, y, WIDTH - x - 24);
      x += context.measureText(text).width;
    }
  });
  return toTexture(element);
}

export function panelTexture({ title, lines }: ScreenText, aspect: number, fontFamily: string) {
  const { element, context } = frame(aspect);
  const width = WIDTH - 96;
  let y = 120;
  context.fillStyle = INK;
  context.font = `700 52px ${fontFamily}`;
  for (const line of wrap(context, title, width).slice(0, 2)) {
    context.fillText(line, 48, y, width);
    y += 60;
  }
  context.fillStyle = CYAN;
  context.fillRect(48, y - 18, 96, 5);
  y += 30;
  context.font = `500 34px ${fontFamily}`;
  lines.forEach((text, index) => {
    for (const line of wrap(context, text, width)) {
      if (y > element.height - 24) return;
      context.fillStyle = index === 0 ? CYAN : INK;
      context.fillText(line, 48, y, width);
      y += 46;
    }
    y += 6;
  });
  return toTexture(element);
}

/** Até `max` linhas; o que sobra vira reticências. */
function clampLines(context: CanvasRenderingContext2D, text: string, width: number, max: number) {
  const lines = wrap(context, text, width);
  if (lines.length <= max) return lines;
  return [...lines.slice(0, max - 1), `${lines[max - 1]}…`];
}

/** No mergulho a tela ocupa quase metade da janela: textura maior e nenhuma letra abaixo de 44 px. */
const PROJECT_WIDTH = 1536;
const SMALL = 44;

export function projectTexture(screen: ProjectScreen, buttons: readonly ScreenButton[], hovered: number | null, aspect: number, fontFamily: string) {
  const element = document.createElement("canvas");
  const width = (element.width = PROJECT_WIDTH);
  const height = (element.height = Math.round(PROJECT_WIDTH / aspect));
  const context = element.getContext("2d");
  if (!context) throw new Error("canvas 2D indisponível");
  context.textBaseline = "middle";
  const left = width * 0.05;
  const right = width * 0.96;

  // Caminho e posição.
  context.font = `${SMALL}px ${MONO}`;
  context.fillStyle = MUTED;
  context.fillText(screen.path, left, 66, width * 0.75);
  context.textAlign = "right";
  context.fillStyle = CYAN;
  context.fillText(screen.position, right, 66);
  context.textAlign = "left";
  context.fillStyle = "rgba(127,141,179,0.35)";
  context.fillRect(left, 116, right - left, 3);

  // Texto: à esquerda do fluxo; sem fluxo, na largura toda e com o nome maior.
  const hasFlow = screen.flow.length > 0;
  const textWidth = (hasFlow ? width * 0.62 : right) - left;
  const bottom = buttons.length > 0 ? height * 0.78 : height - 30;
  let y = hasFlow ? 190 : 220;
  const write = (lines: string[], font: string, color: string, step: number) => {
    context.font = font;
    context.fillStyle = color;
    for (const line of lines) {
      if (y + step / 2 > bottom) return;
      context.fillText(line, left, y, textWidth);
      y += step;
    }
  };
  const titleSize = hasFlow ? 84 : 128;
  const titleFont = `700 ${titleSize}px ${fontFamily}`;
  context.font = titleFont;
  write(clampLines(context, screen.title, textWidth, 2), titleFont, INK, titleSize * 1.12);
  y += 6;
  const bodyFont = `400 48px ${fontFamily}`;
  context.font = bodyFont;
  write(clampLines(context, screen.summary, textWidth, 4), bodyFont, "#c3cdea", 62);
  y += 18;
  const detailFont = `500 ${SMALL}px ${fontFamily}`;
  write([`● ${screen.status}`], detailFont, CYAN, 60);
  for (const detail of screen.details) {
    context.font = detailFont;
    write(clampLines(context, detail, textWidth, 2), detailFont, MUTED, 56);
  }

  // Fluxo: caixas ligadas por setas, de cima para baixo.
  if (hasFlow) {
    const x = width * 0.68;
    const boxWidth = right - x;
    const top = 160;
    const gap = 64;
    const boxHeight = Math.min(130, (height - top - 40 - gap * (screen.flow.length - 1)) / screen.flow.length);
    context.textAlign = "center";
    context.lineWidth = 3;
    screen.flow.forEach((step, index) => {
      const boxTop = top + index * (boxHeight + gap);
      const center = x + boxWidth / 2;
      if (index > 0) {
        context.strokeStyle = CYAN;
        context.beginPath();
        context.moveTo(center, boxTop - gap + 10);
        context.lineTo(center, boxTop - 12);
        context.moveTo(center - 12, boxTop - 26);
        context.lineTo(center, boxTop - 12);
        context.lineTo(center + 12, boxTop - 26);
        context.stroke();
      }
      context.fillStyle = "rgba(79,227,245,0.08)";
      context.strokeStyle = "rgba(79,227,245,0.55)";
      context.beginPath();
      context.roundRect(x, boxTop, boxWidth, boxHeight, 18);
      context.fill();
      context.stroke();
      context.font = `600 ${SMALL}px ${fontFamily}`;
      context.fillStyle = INK;
      context.fillText(step, center, boxTop + boxHeight / 2 + 2, boxWidth - 32);
    });
  }

  // Botões: um por link do card.
  context.textAlign = "center";
  context.lineWidth = 3;
  buttonRects(buttons.length).forEach((rect, index) => {
    const active = index === hovered;
    context.beginPath();
    context.roundRect(rect.x * width, rect.y * height, rect.w * width, rect.h * height, 16);
    context.fillStyle = active ? CYAN : "rgba(79,227,245,0.12)";
    context.fill();
    context.strokeStyle = CYAN;
    context.stroke();
    context.font = `600 ${SMALL}px ${fontFamily}`;
    context.fillStyle = active ? "#070d1f" : CYAN;
    context.fillText(buttons[index].label, (rect.x + rect.w / 2) * width, (rect.y + rect.h / 2) * height + 2, rect.w * width - 24);
  });

  return toTexture(element);
}
