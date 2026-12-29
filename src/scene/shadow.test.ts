import * as THREE from "three";
import { describe, expect, it } from "vitest";

import { createCastShadow } from "./shadow";

function setup() {
  const root = new THREE.Group();
  const light = new THREE.DirectionalLight();
  light.position.set(-3, 6, 4);
  root.add(light, light.target);
  const shadowMap = { enabled: true, autoUpdate: true, needsUpdate: false };
  const cast = createCastShadow(light, root);
  cast.attach({ shadowMap } as THREE.WebGLRenderer);
  /** O que o renderizador faz no quadro: redesenha o mapa só quando pedido. */
  const render = () => {
    if (!shadowMap.needsUpdate) return false;
    root.updateMatrixWorld(true);
    light.shadow.updateMatrices(light);
    shadowMap.needsUpdate = false;
    return true;
  };
  return { root, light, shadowMap, cast, render };
}

describe("sombra real sob demanda", () => {
  it("só redesenha o mapa quando as peças mudam", () => {
    const { shadowMap, cast, render } = setup();
    expect(shadowMap.autoUpdate).toBe(false);
    cast.update("tampa:1");
    expect(render()).toBe(true);
    cast.update("tampa:1");
    expect(render()).toBe(false);
    cast.update("tampa:0.5");
    expect(render()).toBe(true);
    cast.refresh();
    cast.update("tampa:0.5");
    expect(render()).toBe(true);
  });

  it("ao girar o conjunto, a sombra gira junto sem redesenhar", () => {
    const { root, light, cast, render } = setup();
    const point = new THREE.Vector3(1, -1, 0.5);
    const inMap = () => root.localToWorld(point.clone()).applyMatrix4(light.shadow.matrix);
    root.rotation.set(0.06, -0.18, 0);
    cast.update("a");
    render();
    const before = inMap();
    root.rotation.set(0.1, 0.3, 0);
    root.updateMatrixWorld(true);
    cast.update("a");
    expect(render()).toBe(false);
    expect(inMap().distanceTo(before)).toBeLessThan(1e-5);
  });

  it("desligada em máquina lenta, não pede mais nada", () => {
    const { shadowMap, cast } = setup();
    cast.drop();
    cast.update("a");
    expect(cast.active()).toBe(false);
    expect(shadowMap.needsUpdate).toBe(false);
  });
});
