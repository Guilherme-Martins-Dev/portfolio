import { describe, expect, it } from "vitest";

import { projects } from "@/content";
import { columnSize, drawColumn, MOTIFS } from "./project-loaders";

/** Contexto falso: anota os textos escritos e quantas figuras foram pintadas. */
function fakeContext() {
  const texts: string[] = [];
  let painted = 0;
  const context = new Proxy({ globalAlpha: 1 } as Record<string, unknown>, {
    get(target, name: string) {
      if (name in target) return target[name];
      return (...args: unknown[]) => {
        if (name === "fillText") texts.push(String(args[0]));
        if (name === "fill" || name === "stroke" || name === "fillRect") painted += 1;
      };
    },
    set(target, name: string, value) {
      target[name] = value;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  return { context, texts, painted: () => painted };
}

const box = columnSize(1536, 1.72);

describe("desenhos de carregamento", () => {
  it("todo projeto cadastrado tem o seu", () => {
    expect(projects.map((project) => project.slug).filter((slug) => !MOTIFS[slug])).toEqual([]);
  });

  it.each(["pt", "en"] as const)("só escrevem os passos do fluxo (%s)", (locale) => {
    for (const project of [...projects, { slug: "nao-existe", flow: undefined }]) {
      const flow = (project.flow ?? []).map((step) => step[locale]);
      const { context, texts, painted } = fakeContext();
      for (const t of [0, 0.2, 0.5, 0.8, 1]) drawColumn(context, box, { slug: project.slug, flow, fontFamily: "sans-serif" }, t);
      expect(painted(), project.slug).toBeGreaterThan(0);
      expect(texts.filter((text) => !flow.includes(text)), project.slug).toEqual([]);
    }
  });
});
