import * as THREE from "three";

/** Painel de luz do estúdio: tamanho, posição, intensidade e cor. Vira sempre para o centro. */
type Panel = { size: [number, number]; position: [number, number, number]; power: number; color: string };

const PANELS: readonly Panel[] = [
  // Janela grande à esquerda, faixa estreita no alto e um recorte ciano fraco à direita.
  { size: [5, 6], position: [-5.2, 3.4, 6], power: 6, color: "#fff4e6" },
  { size: [10, 1.8], position: [0, 7, -2], power: 4, color: "#ffffff" },
  { size: [1.2, 5], position: [7, 1.5, -1], power: 1.2, color: "#00e5ff" },
];

/**
 * Ambiente refletido pela mesa: uma caixa escura com três painéis de luz, para o metal mostrar reflexos
 * alongados. Feito em código e convertido uma vez em PMREM: nenhum arquivo HDR.
 */
export function createStudio() {
  const scene = new THREE.Scene();
  const box = new THREE.Mesh(new THREE.BoxGeometry(18, 18, 18), new THREE.MeshBasicMaterial({ color: "#5d636f", side: THREE.BackSide }));
  scene.add(box);
  for (const { size, position, power, color } of PANELS) {
    const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    material.color.set(color).multiplyScalar(power);
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(...size), material);
    panel.position.set(...position);
    panel.lookAt(0, 0, 0);
    scene.add(panel);
  }
  return {
    scene,
    dispose() {
      scene.traverse((child) => {
        if (!(child instanceof THREE.Mesh)) return;
        child.geometry.dispose();
        child.material.dispose();
      });
    },
  };
}
