import { readFileSync } from "node:fs";
import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { projects } from "@/content";
import { projectSchema } from "@/lib/schemas";
import messages from "@/messages/pt.json";

import { Showcase } from "./showcase";

const withMedia = projects.flatMap(({ slug, media }) => (media ? [{ slug, media }] : []));

const render = (media: (typeof withMedia)[number]["media"]) =>
  renderToStaticMarkup(
    <NextIntlClientProvider locale="pt" messages={messages}>
      <Showcase media={media} locale="pt" />
    </NextIntlClientProvider>,
  );

/** Largura e altura lidas do cabeçalho do arquivo webp em public/. */
function webpSize(src: string): [number, number] {
  const data = readFileSync(`public${src}`);
  const chunk = data.toString("latin1", 12, 16);
  if (chunk === "VP8 ") return [data.readUInt16LE(26) & 0x3fff, data.readUInt16LE(28) & 0x3fff];
  if (chunk === "VP8L") {
    const bits = data.readUInt32LE(21);
    return [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1];
  }
  return [data.readUIntLE(24, 3) + 1, data.readUIntLE(27, 3) + 1];
}

const imgTag = (html: string, src: string) => html.match(/<img [^>]*>/g)!.find((tag) => tag.includes(`src="${src}"`))!;

describe("Showcase", () => {
  it.each(withMedia)("$slug: a captura principal e o poster declaram o tamanho real do arquivo", ({ media }) => {
    const html = render(media);
    const [width, height] = webpSize(media.image);
    expect(imgTag(html, media.image)).toContain(`width="${width}" height="${height}"`);
    if (media.poster) {
      const [posterWidth, posterHeight] = webpSize(media.poster);
      expect(html.match(/<video [^>]*>/)![0]).toContain(`width="${posterWidth}" height="${posterHeight}"`);
    }
  });

  it.each(withMedia)("$slug: imagem com legenda visível tem alt vazio", ({ media }) => {
    const html = render(media);
    for (const { src } of media.gallery) expect(imgTag(html, src)).toContain('alt=""');
    expect(imgTag(html, media.image)).toContain(`alt="${media.alt.pt.replaceAll('"', "&quot;")}"`);
  });
});

describe("campo context do projeto", () => {
  const base = { slug: "exemplo", title: "Exemplo", summary: { pt: "Resumo", en: "Summary" }, status: "concluido", featured: false };

  it("é opcional e exige os dois idiomas, sem chave extra", () => {
    expect(projectSchema.safeParse(base).success).toBe(true);
    expect(projectSchema.safeParse({ ...base, context: { pt: "Feira", en: "Fair" } }).success).toBe(true);
    expect(projectSchema.safeParse({ ...base, context: { pt: "Feira" } }).success).toBe(false);
    expect(projectSchema.safeParse({ ...base, context: { pt: "Feira", en: "Fair", es: "Feria" } }).success).toBe(false);
  });
});
