/**
 * Ledger dos capítulos da cena (briefing): um por seção da Home, na mesma ordem e com os
 * mesmos ids. É só dado: câmera e estado do mundo de cada capítulo. A cena interpola entre
 * capítulos vizinhos; nada aqui cria ou recria recurso 3D.
 *
 * Conceito (P06 revisada): Digital Workspace + Tech Ecosystem + Interactive Tech Interface. Placas
 * 3D com os logos de `technologies.ts`, agrupadas por área em volta de uma tela central de vidro,
 * sobre uma plataforma com módulos que sobem e descem com o scroll. Cada capítulo muda algo
 * que informa: as placas entram no Hero, se abrem por área em Sobre/Experiência, ganham brilho
 * em Projetos e se recolhem para o Contato.
 */
export type Vec3 = readonly [number, number, number];

export type CameraPose = { position: Vec3; target: Vec3; fov: number };

export type WorldState = {
  /** 0 = placas empilhadas atrás da tela central; 1 = grupos abertos em volta dela. */
  spread: number;
  /** Giro do conjunto no eixo Y, em radianos. */
  turn: number;
  /** 0 = ciano, 1 = roxo (cor das bordas de vidro). */
  hue: number;
  /** Intensidade das bordas e dos logos. */
  glow: number;
  /** Altura dos módulos da plataforma (interface que responde ao scroll), de 0 a 1. */
  build: number;
};

export type SceneChapter = {
  /** Mesmo id da seção da Home (HOME_SECTIONS). */
  id: string;
  camera: CameraPose;
  /** Pose para telas estreitas (< 768 px); sem ela vale `camera`. */
  mobile?: CameraPose;
  world: WorldState;
};

export const MOBILE_BREAKPOINT = 768;

// Desktop: o alvo fica à esquerda da origem, então o conjunto aparece à direita do texto.
// Mobile: o alvo fica acima, então o conjunto desce para baixo dos botões do Hero, longe do título.
export const chapters: readonly SceneChapter[] = [
  {
    id: "hero",
    camera: { position: [0, 0.3, 12], target: [-3.6, 0, 0], fov: 40 },
    mobile: { position: [0, 0.4, 18.5], target: [0, 3.4, 0], fov: 50 },
    world: { spread: 0.85, turn: -0.18, hue: 0.05, glow: 0.75, build: 0.25 },
  },
  {
    id: "about",
    camera: { position: [-2.2, 1.3, 9.5], target: [-3, 0.2, 0], fov: 40 },
    mobile: { position: [-1.8, 1.2, 18.5], target: [0, 3.4, 0], fov: 50 },
    world: { spread: 0.9, turn: 0.12, hue: 0.2, glow: 0.6, build: 0.5 },
  },
  {
    id: "experience",
    camera: { position: [2.6, 0.5, 10], target: [-3.4, 0, 0], fov: 42 },
    mobile: { position: [2.4, 0.6, 18.5], target: [0, 3.4, 0], fov: 52 },
    world: { spread: 1, turn: 0.22, hue: 0.4, glow: 0.35, build: 0.75 },
  },
  {
    id: "projects",
    camera: { position: [0, -1.4, 8.6], target: [-2.6, 0.3, 0], fov: 44 },
    mobile: { position: [0, -1, 18.5], target: [0, 3.4, 0], fov: 52 },
    world: { spread: 1, turn: -0.05, hue: 0.7, glow: 0.9, build: 1 },
  },
  {
    id: "events",
    camera: { position: [-1.6, -0.5, 9.2], target: [-2.8, 0, 0], fov: 42 },
    mobile: { position: [-2, -0.4, 18.5], target: [0, 3.4, 0], fov: 50 },
    world: { spread: 0.8, turn: -0.3, hue: 0.85, glow: 0.55, build: 0.7 },
  },
  {
    id: "contact",
    camera: { position: [0, 0.2, 12], target: [-3.4, 0, 0], fov: 40 },
    mobile: { position: [0, 0.4, 18.5], target: [0, 3.4, 0], fov: 50 },
    world: { spread: 0.25, turn: -0.12, hue: 0.15, glow: 0.8, build: 0.2 },
  },
];
