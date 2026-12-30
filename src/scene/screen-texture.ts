import * as THREE from "three";

import { buttonRects, PROJECT_TEXT_WIDTH, type ProjectScreen, type ScreenButton } from "./project-screen";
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

const EDITOR_LINES = 6;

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

export function toTexture(element: HTMLCanvasElement) {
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
    // Tela pequena: poucas linhas, maiores; a lista inteira está no site.
    ...lines.slice(0, EDITOR_LINES).map((line): Segment[] => [["  ", INK], [`"${line}"`, GREEN], [",", MUTED]]),
    ...(lines.length > EDITOR_LINES ? [[["  // …", MUTED]] as Segment[]] : []),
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
export const PROJECT_WIDTH = 1536;
const SMALL = 44;
const TITLE = 76;
const BODY_STEP = 56;
const DETAIL_STEP = 54;

const images = new Map<string, HTMLImageElement>();

/** A captura, se já carregou; senão pede o arquivo e avisa em `ready` quando chegar. */
export function screenImage(src: string, ready: () => void) {
  let image = images.get(src);
  if (!image) {
    image = new Image();
    image.onload = ready;
    image.src = src;
    images.set(src, image);
  }
  return image.complete && image.naturalWidth > 0 ? image : null;
}

export function projectTexture(screen: ProjectScreen, buttons: readonly ScreenButton[], hovered: number | null, aspect: number, fontFamily: string, image: HTMLImageElement | null = null) {
  const element = document.createElement("canvas");
  const width = (element.width = PROJECT_WIDTH);
  const height = (element.height = Math.round(PROJECT_WIDTH / aspect));
  const context = element.getContext("2d");
  if (!context) throw new Error("canvas 2D indisponível");
  context.textBaseline = "middle";
  const left = width * 0.05;
  const right = width * 0.96;

  if (image) {
    // A captura ocupa a tela até a faixa dos botões, cortada por baixo como uma janela de navegador.
    const room = height * 0.8;
    const scale = Math.max(width / image.naturalWidth, room / image.naturalHeight);
    const crop = { w: width / scale, h: room / scale };
    context.drawImage(image, (image.naturalWidth - crop.w) / 2, 0, crop.w, crop.h, 0, 0, width, room);
    context.fillStyle = "rgba(127,141,179,0.35)";
    context.fillRect(0, room, width, 3);
    context.fillStyle = INK;
    context.font = `700 ${SMALL}px ${fontFamily}`;
    context.textAlign = "right";
    context.fillText(screen.title, right, height * 0.885, width * 0.22);
    context.textAlign = "left";
    drawButtons(context, buttons, hovered, width, height, fontFamily);
    return toTexture(element);
  }

  // Caminho.
  context.font = `${SMALL}px ${MONO}`;
  context.fillStyle = MUTED;
  context.fillText(screen.path, left, 66, right - left);
  context.fillStyle = "rgba(127,141,179,0.35)";
  context.fillRect(left, 116, right - left, 3);

  // Texto: sempre à esquerda da coluna do motivo, no mesmo lugar em todos os projetos.
  const textWidth = width * PROJECT_TEXT_WIDTH;
  const bottom = buttons.length > 0 ? height * 0.81 : height - 30;
  const write = (lines: string[], font: string, color: string, y: number, step: number) => {
    context.font = font;
    context.fillStyle = color;
    lines.forEach((line, index) => context.fillText(line, left, y + index * step, textWidth));
    return y + lines.length * step;
  };

  const titleFont = `700 ${TITLE}px ${fontFamily}`;
  context.font = titleFont;
  let y = write(clampLines(context, screen.title, textWidth, 2), titleFont, INK, 186, TITLE * 1.1) + 6;

  // Situação e detalhes têm o lugar reservado; o resumo fica com o que sobra.
  const detailFont = `500 ${SMALL}px ${fontFamily}`;
  context.font = detailFont;
  const details = screen.details.flatMap((detail) => clampLines(context, detail, textWidth, 2));
  const reserved = 12 + DETAIL_STEP * (1 + details.length);
  const bodyFont = `400 ${SMALL}px ${fontFamily}`;
  context.font = bodyFont;
  const room = Math.max(1, Math.floor((bottom - reserved - y + BODY_STEP / 2) / BODY_STEP));
  y = write(clampLines(context, screen.summary, textWidth, room), bodyFont, "#c3cdea", y, BODY_STEP) + 12;
  y = write([`● ${screen.status}`], detailFont, CYAN, y, DETAIL_STEP);
  write(details, detailFont, MUTED, y, DETAIL_STEP);

  drawButtons(context, buttons, hovered, width, height, fontFamily);
  return toTexture(element);
}

/** Botões: um por link do card. */
function drawButtons(context: CanvasRenderingContext2D, buttons: readonly ScreenButton[], hovered: number | null, width: number, height: number, fontFamily: string) {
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
}
