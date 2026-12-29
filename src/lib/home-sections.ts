import type { EventRole, Experience, LocalizedText, PortfolioEvent, Profile, Project, Technology } from "./schemas";
import { parsePartialDate } from "./stats";

/**
 * Dados das seções Projetos, Trajetória/Eventos e Contato da Home (#16).
 * Funções puras: recebem as coleções de src/content e devolvem o que a interface mostra.
 */

/** No máximo 4 destaques em "Em desenvolvimento" na Home (02-conteudo §2.3, storyboard §4). */
export const MAX_FEATURED = 4;

export type HomeProjects = {
  /** Todos os projetos concluídos, com ou sem `featured`. */
  completed: Project[];
  /** Subseção "Em desenvolvimento" (D06): destaques em desenvolvimento ou em planejamento. */
  inProgress: Project[];
};

/** Todos os concluídos e, em "Em desenvolvimento", só os destaques; na ordem do cadastro. */
export function splitFeaturedProjects(projects: Project[]): HomeProjects {
  return {
    completed: projects.filter((p) => p.status === "concluido"),
    inProgress: projects.filter((p) => p.featured && p.status !== "concluido").slice(0, MAX_FEATURED),
  };
}

/** Ids das linguagens e das outras tecnologias de um projeto, nesta ordem. */
export const projectTechIds = (project: Pick<Project, "languages" | "technologies">) => [...project.languages, ...project.technologies];

/** Tecnologias com os ids dados, na ordem deles; id desconhecido fica de fora. */
export function technologiesById(ids: string[], technologies: Technology[]): Technology[] {
  const byId = new Map(technologies.map((t) => [t.id, t]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}

export const technologyNames = (ids: string[], technologies: Technology[]): string[] =>
  technologiesById(ids, technologies).map(({ name }) => name);

export type TimelineItem =
  | {
      kind: "experience";
      id: string;
      /** Data de ordenação e do `<time>`: início da experiência. */
      date: string;
      end?: string;
      title: LocalizedText;
      organization: string;
      description?: LocalizedText;
    }
  | {
      kind: "event";
      id: string;
      date: string;
      title: string;
      role: EventRole;
      location?: string;
      description?: LocalizedText;
    };

/**
 * Linha do tempo com experiências e eventos, do mais recente para o mais antigo.
 * A experiência entra pela data de início; evento sem data não entra (storyboard §6).
 * Empate de data: experiência em andamento primeiro, depois a ordem do cadastro (sort estável).
 */
export function buildTimeline(input: { experience: Experience[]; events: PortfolioEvent[] }): TimelineItem[] {
  const items: TimelineItem[] = [
    ...input.experience.map(
      (e): TimelineItem => ({
        kind: "experience",
        id: `experience-${e.id}`,
        date: e.start,
        end: e.end,
        title: e.role,
        organization: e.organization,
        description: e.description,
      }),
    ),
    ...input.events.flatMap((e): TimelineItem[] =>
      e.date
        ? [
            {
              kind: "event",
              id: `event-${e.id}`,
              date: e.date,
              title: e.name,
              role: e.role,
              location: e.location,
              description: e.description,
            },
          ]
        : [],
    ),
  ];

  const ongoing = (item: TimelineItem) => (item.kind === "experience" && !item.end ? 1 : 0);
  return items.sort(
    (a, b) => parsePartialDate(b.date).getTime() - parsePartialDate(a.date).getTime() || ongoing(b) - ongoing(a),
  );
}

const intlLocale = { pt: "pt-BR", en: "en" } as const;

/** Formata "AAAA", "AAAA-MM" ou "AAAA-MM-DD" só com a precisão que o dado tem. */
export function formatPartialDate(value: string, locale: "pt" | "en"): string {
  const parts = value.split("-").length;
  if (parts === 1) return value;
  const options: Intl.DateTimeFormatOptions =
    parts === 2 ? { month: "short", year: "numeric" } : { day: "numeric", month: "short", year: "numeric" };
  return new Intl.DateTimeFormat(intlLocale[locale], { ...options, timeZone: "UTC" }).format(parsePartialDate(value));
}

export type ContactLink = { kind: "email" | "linkedin" | "github"; label: string; href: string; external: boolean };

/** Contatos do perfil, na ordem e-mail → LinkedIn → GitHub. Só entra o que estiver preenchido (D08). */
export function contactLinks(profile: Pick<Profile, "email" | "links">): ContactLink[] {
  const links: Array<ContactLink | undefined> = [
    profile.email ? { kind: "email", label: profile.email, href: `mailto:${profile.email}`, external: false } : undefined,
    profile.links.linkedin ? { kind: "linkedin", label: "LinkedIn", href: profile.links.linkedin, external: true } : undefined,
    profile.links.github ? { kind: "github", label: "GitHub", href: profile.links.github, external: true } : undefined,
  ];
  return links.filter((link): link is ContactLink => !!link);
}

type ContactProfile = Pick<Profile, "email" | "links">;

/**
 * Canal direto: e-mail, LinkedIn ou formulário ligado. Só o GitHub não conta, porque ninguém recebe
 * mensagem por ele: sem canal direto o site não convida a entrar em contato.
 */
export function hasDirectContact(profile: ContactProfile, hasForm: boolean): boolean {
  return !!profile.email || !!profile.links.linkedin || hasForm;
}

export type HeroContact = { kind: "contact" } | { kind: "github"; href: string };

/** Segundo botão do Hero: "Entrar em contato", "Ver GitHub" ou nenhum. */
export function heroContact(profile: ContactProfile, hasForm: boolean): HeroContact | undefined {
  if (hasDirectContact(profile, hasForm)) return { kind: "contact" };
  return profile.links.github ? { kind: "github", href: profile.links.github } : undefined;
}
