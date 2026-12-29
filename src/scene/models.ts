import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

import { MOBILE_BREAKPOINT, type Vec3 } from "./chapters/chapters";
import { DESK } from "./workspace-layout";

/**
 * Mesa, luminária e planta em modelos CC0 (origem em `public/models/LICENCAS.md`). Eles chegam
 * depois da cena básica, pedidos juntos e adicionados conforme chegam; o que falhar fica de fora e a cena segue com o que há
 * em código. No celular nada é baixado.
 */
export type ModelId = "desk" | "lamp" | "plant";

export type ModelSpec = {
  id: ModelId;
  url: string;
  /** Onde fica a origem do modelo (o plano em que ele se apoia). */
  position: Vec3;
  /** Altura em unidades da cena, medida pela caixa do modelo. */
  height: number;
  /** Giro em torno do eixo vertical, em radianos. */
  yaw: number;
};

const DESK_HEIGHT = 2.9;

export const MODELS: readonly ModelSpec[] = [
  // O tampo do modelo (no alto da caixa) coincide com a mesa em código que ele substitui.
  { id: "desk", url: "/models/desk.glb", position: [0, DESK.y - DESK_HEIGHT, DESK.z], height: DESK_HEIGHT, yaw: 0 },
  { id: "lamp", url: "/models/lamp.glb", position: [3.2, DESK.y, -0.75], height: 2.9, yaw: 1.2 },
  { id: "plant", url: "/models/plant.glb", position: [-3.4, DESK.y, 0.25], height: 0.85, yaw: 0.4 },
];

export type ModelSource = { scene: THREE.Object3D };
export type ModelLoader = (url: string) => Promise<ModelSource>;

const loadGltf: ModelLoader = (url) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);

/** Libera geometrias, materiais e texturas de um modelo carregado. */
export function disposeModel(object: THREE.Object3D) {
  object.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    child.geometry.dispose();
    for (const material of [child.material].flat() as THREE.Material[]) {
      for (const value of Object.values(material)) if (value instanceof THREE.Texture) value.dispose();
      material.dispose();
    }
  });
}

/** Envolve o modelo num grupo já na escala, posição e giro pedidos. */
function place(source: THREE.Object3D, spec: ModelSpec) {
  const size = new THREE.Box3().setFromObject(source).getSize(new THREE.Vector3());
  const group = new THREE.Group();
  group.add(source);
  group.scale.setScalar(spec.height / size.y);
  group.position.set(...spec.position);
  group.rotation.y = spec.yaw;
  return group;
}

/** Pede os modelos para a largura de janela dada. `onSettled`: todos chegaram ou falharam. Devolve o cancelamento. */
export function loadModels(
  width: number,
  onLoad: (id: ModelId, object: THREE.Object3D) => void,
  onSettled: () => void,
  load: ModelLoader = loadGltf,
) {
  let cancelled = false;
  const wanted = width >= MOBILE_BREAKPOINT ? MODELS : [];
  const pending = wanted.map((spec) =>
    load(spec.url).then(
      ({ scene }) => (cancelled ? disposeModel(scene) : onLoad(spec.id, place(scene, spec))),
      () => undefined, // Sem o arquivo, fica a cena em código.
    ),
  );
  void Promise.all(pending).then(() => {
    if (!cancelled) onSettled();
  });
  return () => {
    cancelled = true;
  };
}
