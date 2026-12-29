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

/** Sombra de contato: textura sob cada objeto, sem cálculo de sombra em tempo real. */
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
