/**
 * Ledger dos capítulos da cena (briefing): um por seção da Home, na mesma ordem e com os
 * mesmos ids. É só dado: câmera e estado do mundo de cada capítulo. A cena interpola entre
 * capítulos vizinhos; nada aqui cria ou recria recurso 3D.
 */
export type Vec3 = readonly [number, number, number];

export type CameraPose = { position: Vec3; target: Vec3; fov: number };

export type WorldState = {
  /** Afastamento entre as colunas de placas (1 = layout base; maior = mesa aberta). */
  spread: number;
  /** Inclinação da mesa no eixo X, em radianos (negativo = vista de cima). */
  tilt: number;
  /** Intensidade das placas (opacidade do vidro, das bordas e dos logos), de 0 a 1. */
  glow: number;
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

// Desktop: o alvo fica à esquerda do centro da mesa, então as placas aparecem à direita do texto.
// Mobile: o alvo fica acima, então as placas aparecem abaixo do texto, mais longe e menores.
export const chapters: readonly SceneChapter[] = [
  {
    id: "hero",
    camera: { position: [0.4, 0.3, 9.5], target: [-2.3, 0, 0], fov: 42 },
    mobile: { position: [0, 0.4, 12], target: [0, 2.4, 0], fov: 50 },
    world: { spread: 1, tilt: 0, glow: 1 },
  },
  {
    id: "about",
    camera: { position: [-1.2, 1.4, 10], target: [-2.6, -0.2, 0], fov: 40 },
    mobile: { position: [-1.2, 1.2, 12.5], target: [0, 2.6, 0], fov: 50 },
    world: { spread: 0.85, tilt: -0.12, glow: 0.6 },
  },
  {
    id: "experience",
    camera: { position: [1.8, 0.4, 12], target: [-3, 0, 0], fov: 44 },
    mobile: { position: [2.4, 0.4, 13], target: [0, 2.6, 0], fov: 52 },
    world: { spread: 1.6, tilt: 0.05, glow: 0.3 },
  },
  {
    id: "projects",
    camera: { position: [0, -1.8, 9.5], target: [-2.1, 0.3, 0], fov: 46 },
    mobile: { position: [0, -1.4, 12], target: [0, 2.4, 0], fov: 52 },
    world: { spread: 1.15, tilt: 0.18, glow: 0.55 },
  },
  {
    id: "events",
    camera: { position: [1.4, -0.6, 9], target: [-2, 0, 0], fov: 44 },
    mobile: { position: [-2, -0.4, 11.5], target: [0, 2.4, 0], fov: 50 },
    world: { spread: 1.3, tilt: -0.08, glow: 0.45 },
  },
  {
    id: "contact",
    camera: { position: [0, 0.2, 11], target: [-2.3, 0, 0], fov: 40 },
    mobile: { position: [0, 0.2, 13], target: [0, 2.4, 0], fov: 48 },
    world: { spread: 0.75, tilt: 0, glow: 0.85 },
  },
];
