import * as THREE from "three";

/**
 * Texturas das placas, desenhadas UMA vez num canvas 2D e enviadas à GPU. Tudo é branco com
 * alfa: a cor vem do material, então a troca de tema não recria textura nenhuma.
 */
const SIZE = 256;

function canvas(width = SIZE, height = SIZE) {
  const element = document.createElement("canvas");
  element.width = width;
  element.height = height;
  const context = element.getContext("2d");
  if (!context) throw new Error("canvas 2D indisponível");
  return { element, context };
}

function toTexture(element: HTMLCanvasElement) {
  const texture = new THREE.CanvasTexture(element);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Logo SVG monocromático (simple-icons) pintado de branco e centralizado com margem. */
export async function logoTexture(url: string): Promise<THREE.CanvasTexture> {
  const source = await (await fetch(url)).text();
  const white = source.replace(/<svg\b/, '<svg fill="#ffffff"');
  const blobUrl = URL.createObjectURL(new Blob([white], { type: "image/svg+xml" }));
  try {
    const image = new Image();
    image.decoding = "async";
    image.src = blobUrl;
    await image.decode();
    const { element, context } = canvas();
    const pad = SIZE * 0.16;
    context.drawImage(image, pad, pad, SIZE - pad * 2, SIZE - pad * 2);
    return toTexture(element);
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}

/** Nome da tecnologia, para as que não têm logo oficial. */
export function labelTexture(text: string, fontFamily: string): THREE.CanvasTexture {
  const { element, context } = canvas();
  let size = 64;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = "#ffffff";
  const words = text.split(" ");
  const lines = words.length > 1 && text.length > 10 ? [words.slice(0, Math.ceil(words.length / 2)).join(" "), words.slice(Math.ceil(words.length / 2)).join(" ")] : [text];
  do {
    context.font = `600 ${size}px ${fontFamily}`;
    size -= 2;
  } while (size > 18 && Math.max(...lines.map((line) => context.measureText(line).width)) > SIZE * 0.78);
  const lineHeight = size * 1.15;
  lines.forEach((line, index) => {
    context.fillText(line, SIZE / 2, SIZE / 2 + (index - (lines.length - 1) / 2) * lineHeight);
  });
  return toTexture(element);
}

function bar(context: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, alpha: number) {
  context.globalAlpha = alpha;
  context.beginPath();
  context.roundRect(x, y, width, height, height / 2);
  context.fill();
}

/**
 * Janela de interface sem conteúdo real (barra de título e linhas abstratas). `seed` varia o
 * desenho entre as placas; a tela central (`screen`) ganha linhas de código indentadas.
 */
export function interfaceTexture(seed: number, screen = false): THREE.CanvasTexture {
  const width = screen ? 512 : SIZE;
  const height = Math.round(width * (screen ? 2.1 / 3.4 : 0.62));
  const { element, context } = canvas(width, height);
  const unit = width / 32;
  context.fillStyle = "#ffffff";

  for (let dot = 0; dot < 3; dot++) {
    context.globalAlpha = 0.7;
    context.beginPath();
    context.arc(unit * (1.6 + dot * 1.1), unit * 1.5, unit * 0.36, 0, Math.PI * 2);
    context.fill();
  }
  bar(context, unit * 1.2, unit * 2.8, width - unit * 2.4, unit * 0.08, 0.35);

  let random = seed * 9301 + 49297;
  const next = () => {
    random = (random * 9301 + 49297) % 233280;
    return random / 233280;
  };

  const rows = screen ? 9 : 4;
  const top = unit * 4.2;
  const step = (height - top - unit * 1.5) / rows;
  for (let row = 0; row < rows; row++) {
    const indent = screen ? Math.floor(next() * 3) * unit * 1.4 : 0;
    const length = (0.3 + next() * 0.5) * (width - unit * 3 - indent);
    bar(context, unit * 1.5 + indent, top + row * step, length, unit * 0.5, screen ? 0.55 : 0.4);
    if (screen && next() > 0.5) bar(context, unit * 2.3 + indent + length, top + row * step, unit * (2 + next() * 4), unit * 0.5, 0.3);
  }
  context.globalAlpha = 1;
  return toTexture(element);
}

export type DashboardVariant = "bars" | "line" | "ring";

/**
 * Módulo de dashboard abstrato (Interactive Tech Interface): gráfico sem eixo, rótulo nem
 * número, porque não representa dado real. Só a linguagem visual de uma interface técnica.
 */
export function dashboardTexture(variant: DashboardVariant, seed: number): THREE.CanvasTexture {
  const width = SIZE;
  const height = Math.round(width * 0.62);
  const { element, context } = canvas(width, height);
  const unit = width / 32;
  context.fillStyle = "#ffffff";
  context.strokeStyle = "#ffffff";

  for (let dot = 0; dot < 3; dot++) {
    context.globalAlpha = 0.7;
    context.beginPath();
    context.arc(unit * (1.6 + dot * 1.1), unit * 1.5, unit * 0.36, 0, Math.PI * 2);
    context.fill();
  }

  let random = seed * 7919 + 104729;
  const next = () => {
    random = (random * 9301 + 49297) % 233280;
    return random / 233280;
  };

  const left = unit * 2;
  const right = width - unit * 2;
  const top = unit * 4;
  const bottom = height - unit * 2;

  if (variant === "bars") {
    const count = 9;
    const gap = (right - left) / count;
    for (let index = 0; index < count; index++) {
      const value = 0.25 + next() * 0.75;
      bar(context, left + index * gap + gap * 0.2, bottom - (bottom - top) * value, gap * 0.6, (bottom - top) * value, 0.55);
    }
  } else if (variant === "line") {
    context.globalAlpha = 0.25;
    for (let row = 0; row < 4; row++) bar(context, left, top + ((bottom - top) * row) / 3, right - left, unit * 0.08, 0.25);
    context.globalAlpha = 0.8;
    context.lineWidth = unit * 0.35;
    context.lineJoin = "round";
    context.beginPath();
    for (let point = 0; point <= 10; point++) {
      const x = left + ((right - left) * point) / 10;
      const y = bottom - (bottom - top) * (0.2 + next() * 0.7);
      if (point === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    context.stroke();
  } else {
    const radius = (bottom - top) * 0.42;
    const cx = left + radius + unit;
    const cy = (top + bottom) / 2;
    context.lineWidth = unit * 1.1;
    context.globalAlpha = 0.2;
    context.beginPath();
    context.arc(cx, cy, radius, 0, Math.PI * 2);
    context.stroke();
    context.globalAlpha = 0.8;
    context.beginPath();
    context.arc(cx, cy, radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (0.4 + next() * 0.45));
    context.stroke();
    for (let row = 0; row < 3; row++) bar(context, cx + radius + unit * 2, cy - unit * 2.4 + row * unit * 2.2, unit * (5 + next() * 6), unit * 0.6, 0.45);
  }
  context.globalAlpha = 1;
  return toTexture(element);
}
