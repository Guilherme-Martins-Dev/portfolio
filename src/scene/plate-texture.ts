/**
 * Arte de cada placa (logo + nome) desenhada num <canvas> 2D, que vira textura da placa.
 * Assim o logo segue a cor do tema (os SVGs do simple-icons são monocromáticos) e as
 * tecnologias sem logo oficial mostram só o nome. Só roda no navegador.
 */
export const TEXTURE_WIDTH = 384;
export const TEXTURE_HEIGHT = Math.round((TEXTURE_WIDTH * 0.72) / 1.1);

const logoCache = new Map<string, Promise<HTMLImageElement | null>>();

/**
 * Carrega o SVG como imagem com tamanho explícito (sem width/height o Firefox não o desenha
 * num canvas). Falhou? A placa fica só com o nome.
 */
export function loadLogo(src: string): Promise<HTMLImageElement | null> {
  const cached = logoCache.get(src);
  if (cached) return cached;
  const promise = fetch(src)
    .then((response) => (response.ok ? response.text() : Promise.reject(new Error(response.statusText))))
    .then(async (svg) => {
      const sized = svg.replace(/<svg\b/, '<svg width="256" height="256"');
      const url = URL.createObjectURL(new Blob([sized], { type: "image/svg+xml" }));
      try {
        const image = new Image();
        image.src = url;
        await image.decode();
        return image;
      } finally {
        URL.revokeObjectURL(url);
      }
    })
    .catch(() => null);
  logoCache.set(src, promise);
  return promise;
}

/** Redesenha a arte da placa no canvas dado, com a cor do tema. */
export function paintPlate(
  canvas: HTMLCanvasElement,
  { name, logo, color, font }: { name: string; logo: HTMLImageElement | null; color: string; font: string },
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, TEXTURE_WIDTH, TEXTURE_HEIGHT);

  const hasLogo = logo !== null;
  const textSize = hasLogo ? 30 : 40;
  const textY = hasLogo ? TEXTURE_HEIGHT * 0.8 : TEXTURE_HEIGHT / 2;

  if (logo) {
    // Logo tingido: desenha o SVG e pinta só os pixels dele com a cor do tema.
    const size = TEXTURE_HEIGHT * 0.46;
    const layer = document.createElement("canvas");
    layer.width = layer.height = Math.ceil(size);
    const lctx = layer.getContext("2d");
    if (lctx) {
      lctx.drawImage(logo, 0, 0, size, size);
      lctx.globalCompositeOperation = "source-in";
      lctx.fillStyle = color;
      lctx.fillRect(0, 0, size, size);
      ctx.drawImage(layer, (TEXTURE_WIDTH - size) / 2, TEXTURE_HEIGHT * 0.12);
    }
  }

  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `500 ${textSize}px ${font}`;
  ctx.fillText(name, TEXTURE_WIDTH / 2, textY, TEXTURE_WIDTH * 0.88);
}
