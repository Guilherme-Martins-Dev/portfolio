/**
 * Ledger dos capítulos da cena (briefing): um por seção da Home, na mesma ordem e com os
 * mesmos ids. É só dado: câmera e estado do mundo de cada capítulo. A cena interpola entre
 * capítulos vizinhos; nada aqui cria ou recria recurso 3D.
 *
 * Conceito (P06 revisada): Digital Workspace + Tech Ecosystem + Interactive Tech Interface. Placas
 * 3D com os logos de `technologies.ts`, agrupadas por área em arco em volta de um notebook sobre
 * a mesa. Cada capítulo muda algo que informa: o notebook abre no Hero, as placas se abrem em
 * Sobre/Experiência, ganham brilho em Projetos e se recolhem no Contato, com a tela ainda aberta.
 * O texto é protegido pelo lugar da câmera e pelo degradê da coluna (`.scene-shade`), não por
 * transparência. Em Projetos, no computador, a câmera entra no monitor (`dive.ts`); onde o mergulho não
 * vale, a cena só fica discreta atrás dos cards.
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
  /** Abertura da tampa do notebook: 0 fechada, 1 aberta. */
  lid: number;
  /** Quanto a cena aparece, de 0 a 1; menor onde o conteúdo ocupa a largura. */
  presence: number;
  /** Mergulho: 1 = só as placas do projeto em foco aparecem e o cursor não move a cena. */
  focus: number;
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
    camera: { position: [0, 2.5, 13.9], target: [-3.8, -0.35, 0], fov: 40 },
    mobile: { position: [0, 0.4, 18.5], target: [0, 3.4, 0], fov: 50 },
    world: { spread: 0.85, turn: -0.18, hue: 0.05, glow: 0.75, lid: 1, presence: 1, focus: 0 },
  },
  {
    id: "about",
    camera: { position: [-4.8, 1.7, 9.8], target: [-3.9, 0, 0], fov: 40 },
    mobile: { position: [-1.8, 1.2, 18.5], target: [0, 3.4, 0], fov: 50 },
    world: { spread: 0.8, turn: 0.1, hue: 0.2, glow: 0.6, lid: 1, presence: 1, focus: 0 },
  },
  {
    id: "experience",
    camera: { position: [1.2, 1.0, 10.2], target: [-2.4, 0, 0], fov: 40 },
    mobile: { position: [2.4, 0.6, 18.5], target: [0, 3.4, 0], fov: 52 },
    world: { spread: 0.8, turn: -0.08, hue: 0.4, glow: 0.35, lid: 1, presence: 1, focus: 0 },
  },
  {
    id: "projects",
    camera: { position: [0, 2.2, 17.5], target: [-4.2, 0, 0], fov: 40 },
    mobile: { position: [0, -1, 18.5], target: [0, 3.4, 0], fov: 52 },
    world: { spread: 1, turn: -0.05, hue: 0.7, glow: 0.9, lid: 1, presence: 0.3, focus: 0 },
  },
  {
    id: "events",
    camera: { position: [-8, 2.2, 10], target: [-3.6, -0.4, 0], fov: 40 },
    mobile: { position: [-2, -0.4, 18.5], target: [0, 3.4, 0], fov: 50 },
    world: { spread: 0.8, turn: -0.2, hue: 0.85, glow: 0.55, lid: 0.9, presence: 1, focus: 0 },
  },
  {
    id: "contact",
    camera: { position: [-2.6, 1.7, 11.4], target: [-3.3, -0.1, 0], fov: 40 },
    mobile: { position: [0, 0.4, 18.5], target: [0, 3.4, 0], fov: 50 },
    world: { spread: 0.6, turn: -0.12, hue: 0.15, glow: 0.8, lid: 1, presence: 1, focus: 0 },
  },
];
