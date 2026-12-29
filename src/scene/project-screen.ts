import { events, experience, profile, projects, technologies } from "@/content";
import { projectTechIds, technologyNames } from "@/lib/home-sections";
import en from "@/messages/en.json";
import pt from "@/messages/pt.json";
import { screenProjects, type ContentSource, type ScreenLocale } from "./screen-content";

/**
 * A tela do monitor no mergulho em Projetos, só em dados (sem Three.js, testável): textos do projeto
 * e a geometria dos botões. Linha sem dado não aparece, e tudo o que está aqui também está no card.
 */
export type ProjectScreen = {
  /** Caminho no topo da tela: "projetos / questum". */
  path: string;
  /** Posição na ordem da Home: "03/05". */
  position: string;
  title: string;
  summary: string;
  status: string;
  details: string[];
  flow: string[];
  /** Tecnologias cujas placas pousam na mesa ao lado do monitor. */
  techIds: string[];
};

/** Um botão da tela: espelho de um link que existe no card. O primeiro é sempre a ficha (`details`). */
export type ScreenButton = { kind: "details" | "repository" | "demo"; label: string };

const messages = { pt, en };
/** Mais que isto e as placas invadem a coluna dos cards. */
const MAX_DOCKED = 3;

export function projectScreen(source: ContentSource, slug: string, locale: ScreenLocale): ProjectScreen | null {
  const list = screenProjects(source);
  const index = list.findIndex((project) => project.slug === slug);
  if (index === -1) return null;
  const project = list[index];
  const m = messages[locale];
  const twoDigits = (value: number) => String(value).padStart(2, "0");
  const used = technologyNames(projectTechIds(project), source.technologies);
  return {
    path: `${m.Sections.projects.toLowerCase()} / ${project.slug}`,
    position: `${twoDigits(index + 1)}/${twoDigits(list.length)}`,
    title: project.title,
    summary: project.summary[locale],
    status: m.ProjectStatus[project.status],
    details: [
      ...(used.length > 0 ? [used.join(" · ")] : []),
      ...(project.teamSize ? [m.Projects.team.replace("{count}", String(project.teamSize))] : []),
      ...(project.confidential ? [m.Projects.confidential] : []),
    ],
    flow: (project.flow ?? []).map((step) => step[locale]),
    // Primeiro o que é próprio do projeto; as linguagens se repetem em quase todos.
    techIds: [...project.technologies, ...project.languages].slice(0, MAX_DOCKED),
  };
}

const published: ContentSource = { profile, projects, technologies, events, experience };

export const projectScreenFor = (slug: string, locale: ScreenLocale) => projectScreen(published, slug, locale);

/** Retângulo em frações da tela, com a origem no canto superior esquerdo. */
export type UvRect = { x: number; y: number; w: number; h: number };

/** O primeiro botão abre a ficha e tem o rótulo mais longo. */
const BUTTON_WIDTHS = [0.28, 0.17, 0.17];
const BUTTON_GAP = 0.02;

export const buttonRects = (count: number): UvRect[] =>
  BUTTON_WIDTHS.slice(0, count).map((w, index) => {
    const before = BUTTON_WIDTHS.slice(0, index).reduce((sum, width) => sum + width + BUTTON_GAP, 0);
    return { x: 0.05 + before, y: 0.8, w, h: 0.11 };
  });

export function hitButton(rects: readonly UvRect[], u: number, v: number): number | null {
  const index = rects.findIndex(({ x, y, w, h }) => u >= x && u <= x + w && v >= y && v <= y + h);
  return index === -1 ? null : index;
}
