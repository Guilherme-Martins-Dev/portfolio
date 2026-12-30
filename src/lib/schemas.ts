import { z } from "zod";

/**
 * Schemas do conteúdo do site (decisões D05, D08 e D21).
 * Regra: só fatos reais. Campo desconhecido fica ausente (opcional) e não aparece na interface;
 * o que falta é marcado com TODO(guilherme) no arquivo de dados.
 */

/** Texto com versão em português e em inglês. */
export const localizedText = z.object({
  pt: z.string().trim().min(1),
  en: z.string().trim().min(1),
});
export type LocalizedText = z.infer<typeof localizedText>;

/** Data parcial em ISO: "2026", "2026-11" ou "2026-11-15". */
export const isoDate = z
  .string()
  .regex(/^\d{4}(-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?)?$/, "use AAAA, AAAA-MM ou AAAA-MM-DD");

const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "use letras minúsculas, números e hífens");

const links = z
  .object({
    repository: z.url().optional(),
    demo: z.url().optional(),
    screen: z.url().optional(),
    devpost: z.url().optional(),
    photos: z.url().optional(),
    certificate: z.url().optional(),
  })
  .strict();

export const technologyAreas = ["linguagem", "frontend", "backend", "ia", "3d", "hardware", "integracao", "ferramentas"] as const;
export const technologyArea = z.enum(technologyAreas);
export type TechnologyArea = z.infer<typeof technologyArea>;

export const technologyStatus = z.enum(["usada", "conhecida", "estudo"]);
export type TechnologyStatus = z.infer<typeof technologyStatus>;

export const technologySchema = z
  .object({
    id: slug,
    name: z.string().trim().min(1),
    area: technologyArea,
    /** Caminho do SVG em `public/logos/` (só o texto; quem desenha é a interface). */
    logo: z
      .string()
      .regex(/^\/logos\/[a-z0-9-]+\.svg$/, "use /logos/<nome>.svg")
      .optional(),
    /** Nível real de uso. Só preencher com o que o Guilherme confirmar. */
    status: technologyStatus.optional(),
    /** Ganha objeto em destaque na cena 3D. */
    destaque: z.boolean().optional(),
  })
  .strict();
export type Technology = z.infer<typeof technologySchema>;

export const projectStatus = z.enum(["concluido", "em-desenvolvimento", "planejamento"]);
export type ProjectStatus = z.infer<typeof projectStatus>;

export const projectSchema = z
  .object({
    slug,
    title: z.string().trim().min(1),
    summary: localizedText,
    status: projectStatus,
    /** Onde o projeto nasceu (cliente, disciplina, extensão, feira). */
    context: localizedText.strict().optional(),
    /** Aparece em destaque na Home (de 3 a 4 projetos, ver 02-conteudo §2.3). */
    featured: z.boolean(),
    /** Repositório privado ou trabalho para cliente: mostrar arquitetura e imagens, sem código. */
    confidential: z.boolean().default(false),
    /** Linguagens do código (ids de technologies.ts com a área `linguagem`), da mais usada para a menos usada. */
    languages: z.array(slug).default([]),
    technologies: z.array(slug).default([]),
    teamSize: z.number().int().positive().optional(),
    /** O caminho da informação no projeto, em 2 a 4 passos curtos ("QR Code → diagnóstico de IA → telão"). */
    flow: z.array(localizedText).min(2).max(4).optional(),
    start: isoDate.optional(),
    end: isoDate.optional(),
    links: links.default({}),
    /** Demonstração real: captura mostrada no monitor e na ficha e, opcionalmente, um vídeo curto. Arquivos em public/. */
    media: z
      .object({ image: z.string().startsWith("/"), alt: localizedText, video: z.string().startsWith("/").optional(), poster: z.string().startsWith("/").optional(), videoCaption: localizedText.optional(),
        /** Outras imagens da ficha. O formato decide o lugar na grade: tela larga, quadrado ou celular. */
        gallery: z.array(z.object({ src: z.string().startsWith("/"), shape: z.enum(["tela", "quadrado", "celular"]), caption: localizedText }).strict()).default([]) })
      .strict()
      .optional(),
  })
  .strict();
export type Project = z.infer<typeof projectSchema>;

export const eventRole = z.enum(["participante", "organizador", "palestrante", "mentor", "apoio-tecnico"]);
export type EventRole = z.infer<typeof eventRole>;

export const eventSchema = z
  .object({
    id: slug,
    name: z.string().trim().min(1),
    role: eventRole,
    date: isoDate.optional(),
    /** Cidade/instituição ou "online". */
    location: z.string().trim().min(1).optional(),
    description: localizedText.optional(),
    links: links.default({}),
    relatedProject: slug.optional(),
  })
  .strict();
export type PortfolioEvent = z.infer<typeof eventSchema>;

export const experienceSchema = z
  .object({
    id: slug,
    organization: z.string().trim().min(1),
    role: localizedText,
    start: isoDate,
    end: isoDate.optional(),
    description: localizedText.optional(),
    technologies: z.array(slug).default([]),
  })
  .strict();
export type Experience = z.infer<typeof experienceSchema>;

/** Tipo de estudo: formação acadêmica, curso livre ou certificação. */
export const studyKind = z.enum(["formacao", "curso", "certificacao"]);
export type StudyKind = z.infer<typeof studyKind>;

export const studySchema = z
  .object({
    id: slug,
    kind: studyKind,
    title: localizedText,
    institution: z.string().trim().min(1),
    start: isoDate.optional(),
    /** Conclusão (ou data de emissão do certificado). Sem `end` e com `start`: em andamento. */
    end: isoDate.optional(),
    description: localizedText.optional(),
    technologies: z.array(slug).default([]),
    links: links.default({}),
  })
  .strict();
export type Study = z.infer<typeof studySchema>;

export const profileSchema = z
  .object({
    name: z.string().trim().min(1),
    /** Outras formas do nome pelas quais alguém pesquisaria. */
    alternateNames: z.array(z.string().trim().min(1)).default([]),
    headline: localizedText.optional(),
    bio: localizedText.optional(),
    /** Áreas do planejamento que nenhuma tecnologia cadastrada cobre ainda; somam-se às calculadas. */
    areas: z.array(z.enum(technologyAreas)).default([]),
    location: z.string().trim().min(1).optional(),
    email: z.email().optional(),
    links: z
      .object({
        github: z.url().optional(),
        linkedin: z.url().optional(),
      })
      .strict()
      .default({}),
  })
  .strict();
export type Profile = z.infer<typeof profileSchema>;

/**
 * Valida uma coleção e falha com uma mensagem legível (arquivo, item e campo).
 * Roda quando o módulo de conteúdo é importado, inclusive no `pnpm build` (scripts/check-content.ts).
 */
export function defineCollection<T extends z.ZodType>(name: string, schema: T, data: unknown): z.output<T> {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new Error(`Conteúdo inválido em src/content/${name}.ts:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
