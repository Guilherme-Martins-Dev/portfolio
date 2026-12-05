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
