import * as THREE from "three";

type Keep = <T extends { dispose: () => void }>(item: T) => T;

const SIZE = 128;

/** Mancha radial: escura no centro, some nas bordas. */
function radialTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const context = canvas.getContext("2d")!;
  const gradient = context.createRadialGradient(SIZE / 2, SIZE / 2, 0, SIZE / 2, SIZE / 2, SIZE / 2);
  gradient.addColorStop(0, "rgba(0,0,0,1)");
  gradient.addColorStop(0.55, "rgba(0,0,0,0.65)");
  gradient.addColorStop(1, "rgba(0,0,0,0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, SIZE, SIZE);
  return new THREE.CanvasTexture(canvas);
}

/** Sombra de contato: textura sob cada objeto. É a única sombra em tablet e em máquina lenta. */
export function createShadows(keep: Keep, spots: readonly { x: number; y: number; z: number; width: number; depth: number }[]) {
  const group = new THREE.Group();
  const map = keep(radialTexture());
  const materials: THREE.MeshBasicMaterial[] = [];
  const plane = keep(new THREE.PlaneGeometry(1, 1));
  for (const spot of spots) {
    const material = keep(new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }));
    materials.push(material);
    const mesh = new THREE.Mesh(plane, material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(spot.x, spot.y + 0.006, spot.z);
    mesh.scale.set(spot.width, spot.depth, 1);
    mesh.renderOrder = 1;
    group.add(mesh);
  }
  return {
    group,
    /** Na ordem de `spots`. */
    setOpacity(opacity: (index: number) => number) {
      materials.forEach((material, index) => (material.opacity = opacity(index)));
    },
  };
}

/**
 * Sombra real da luz principal, refeita só quando as peças mudam (`update` com outra chave, ou `refresh`):
 * com a cena parada ou só girando, não custa nenhuma passada. O giro do conjunto leva a luz junto, então o
 * mapa continua valendo; o que muda é a conversão das posições, corrigida aqui a cada quadro.
 */
export function createCastShadow(light: THREE.DirectionalLight, root: THREE.Object3D) {
  const { shadow } = light;
  light.castShadow = true;
  shadow.mapSize.set(1024, 1024);
  shadow.bias = -0.0005;
  shadow.normalBias = 0.02;
  shadow.radius = 4;
  Object.assign(shadow.camera, { left: -4.6, right: 4.6, top: 3.4, bottom: -3.4, near: 1, far: 14 });

  let renderer: THREE.WebGLRenderer | null = null;
  let drawn = "";
  /** Conversão do mapa (posição no conjunto -> sombra), lida depois do quadro que o desenhou. */
  let captured = true;
  const map = new THREE.Matrix4();
  const place = new THREE.Matrix4();

  const active = () => light.castShadow && !!renderer?.shadowMap.enabled;

  return {
    active,

    attach(next: THREE.WebGLRenderer) {
      renderer = next;
      renderer.shadowMap.autoUpdate = false;
      drawn = "";
    },

    refresh() {
      drawn = "";
    },

    drop() {
      light.castShadow = false;
    },

    update(key: string) {
      if (!renderer || !active()) return;
      root.updateMatrix();
      if (key !== drawn) {
        drawn = key;
        captured = false;
        place.copy(root.matrix);
        renderer.shadowMap.needsUpdate = true;
        return;
      }
      if (!captured) {
        captured = true;
        map.copy(shadow.matrix).multiply(place);
      }
      shadow.matrix.copy(map).multiply(place.copy(root.matrix).invert());
    },
  };
}
