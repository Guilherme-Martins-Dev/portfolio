import { describe, expect, it } from "vitest";

import { chapters, type Vec3 } from "./chapters/chapters";
import { lerpWorld, poseFor } from "./progress";
import { projectPoint } from "./projection";
import { MONITOR, NOTEBOOK, ROOT_TILT } from "./workspace-layout";

const chapter = (id: string) => chapters.find((item) => item.id === id)!;
const notebook: Vec3 = [NOTEBOOK.x, NOTEBOOK.hingeY + NOTEBOOK.height / 2, 0];

const onScreen = (id: string, point: Vec3) => {
  const target = chapter(id);
  return projectPoint(point, poseFor(target, 1280, 720), 16 / 9, target.world.turn, ROOT_TILT);
};
const distanceTo = (id: string, point: Vec3) => Math.hypot(...chapter(id).camera.position.map((value, axis) => value - point[axis]));

describe("câmera por capítulo", () => {
  it("a tela em foco fica à direita do texto e dentro da janela", () => {
    for (const [id, point] of [["about", notebook], ["experience", MONITOR.position], ["events", notebook], ["contact", notebook]] as const) {
      const { x, y } = onScreen(id, point);
      expect(x, id).toBeGreaterThan(0.05);
      expect(x, id).toBeLessThan(0.75);
      expect(Math.abs(y), id).toBeLessThan(0.6);
    }
  });

  it("Sobre e Contato aproximam do notebook; Experiência, do monitor; Projetos recua", () => {
    expect(distanceTo("about", notebook)).toBeLessThan(distanceTo("hero", notebook) - 2);
    expect(distanceTo("contact", notebook)).toBeLessThan(distanceTo("hero", notebook) - 2);
    expect(distanceTo("experience", MONITOR.position)).toBeLessThan(distanceTo("hero", MONITOR.position) - 2);
    expect(distanceTo("projects", notebook)).toBeGreaterThan(distanceTo("hero", notebook) + 2);
  });

  it("a cena fica inteira no Hero e mais discreta atrás dos cartões de projeto", () => {
    expect(chapter("hero").world.presence).toBe(1);
    for (const item of chapters) {
      expect(item.world.presence).toBeGreaterThan(0);
      expect(item.world.presence).toBeLessThanOrEqual(1);
      if (item.id !== "projects") expect(item.world.presence).toBeGreaterThan(chapter("projects").world.presence);
    }
    expect(lerpWorld(chapter("hero").world, chapter("projects").world, 0.5).presence).toBeCloseTo((1 + chapter("projects").world.presence) / 2);
  });
});
