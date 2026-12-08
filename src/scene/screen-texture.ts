import * as THREE from "three";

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
