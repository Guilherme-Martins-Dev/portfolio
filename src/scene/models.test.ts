import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";

import { loadModels, MODELS, type ModelSource } from "./models";

const publicPath = (url: string) => join(process.cwd(), "public", url);
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const cube = (): ModelSource => ({ scene: new THREE.Mesh(new THREE.BoxGeometry(1, 2, 1), new THREE.MeshStandardMaterial()) });

describe("modelos CC0", () => {
  it("todos os arquivos existem e somam no máximo 1,5 MB", () => {
    for (const model of MODELS) expect(existsSync(publicPath(model.url)), model.url).toBe(true);
    expect(MODELS.reduce((total, model) => total + statSync(publicPath(model.url)).size, 0)).toBeLessThanOrEqual(1_500_000);
  });

  it("cada arquivo tem origem e licença registradas", () => {
    const lines = readFileSync(publicPath("models/LICENCAS.md"), "utf8").split("\n");
    for (const model of MODELS) {
      const line = lines.find((text) => text.includes(`${model.id}.glb`));
      expect(line, model.id).toMatch(/https:\/\/polyhaven\.com\/a\/\S+.*CC0/);
    }
  });
});

describe("loadModels", () => {
  it("no celular não pede nenhum arquivo", async () => {
    const load = vi.fn(async () => cube());
    const onSettled = vi.fn();
    loadModels(390, vi.fn(), onSettled, load);
    await flush();
    expect(onSettled).toHaveBeenCalledOnce();
    expect(load).not.toHaveBeenCalled();
  });

  it("no desktop entrega cada modelo na posição e na altura pedidas", async () => {
    const received = new Map<string, THREE.Object3D>();
    loadModels(1280, (id, object) => received.set(id, object), vi.fn(), async () => cube());
    await flush();
    expect([...received.keys()].sort()).toEqual(MODELS.map((model) => model.id).sort());
    for (const model of MODELS) {
      const object = received.get(model.id)!;
      expect(object.position.toArray()).toEqual([...model.position]);
      expect(new THREE.Box3().setFromObject(object).getSize(new THREE.Vector3()).y).toBeCloseTo(model.height, 3);
    }
  });

  it("a falha de um não derruba os outros, e o aviso final sai do mesmo jeito", async () => {
    const received: string[] = [];
    const onSettled = vi.fn();
    loadModels(1280, (id) => received.push(id), onSettled, async (url) => {
      if (url.includes("desk")) throw new Error("404");
      return cube();
    });
    await flush();
    expect(received.sort()).toEqual(["lamp", "plant"]);
    expect(onSettled).toHaveBeenCalledOnce();
  });

  it("cancelado, não entrega e libera o que chegar depois", async () => {
    const source = cube();
    const mesh = source.scene as THREE.Mesh;
    const disposed = vi.spyOn(mesh.geometry, "dispose");
    const onLoad = vi.fn();
    const onSettled = vi.fn();
    loadModels(1280, onLoad, onSettled, async () => source)();
    await flush();
    expect(onSettled).not.toHaveBeenCalled();
    expect(onLoad).not.toHaveBeenCalled();
    expect(disposed).toHaveBeenCalled();
  });
});
