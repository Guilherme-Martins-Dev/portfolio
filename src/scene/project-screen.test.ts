import { describe, expect, it } from "vitest";

import { events, experience, profile, projects, technologies } from "@/content";
import { buttonRects, hitButton, projectScreen } from "./project-screen";

const published = { profile, projects, technologies, events, experience };

describe("tela do projeto em foco", () => {
  it("mostra os dados do projeto", () => {
    const screen = projectScreen(published, "questum", "pt")!;
    expect(screen.path).toBe("projetos / questum");
    expect(screen.status).toBe("Em desenvolvimento");
    expect(screen.details).toEqual(["TypeScript · Python · SQL · Moodle", "Equipe: 8"]);
    // As placas na mesa: o que é próprio do projeto antes das linguagens, no máximo três.
    expect(screen.techIds).toEqual(["moodle", "typescript", "python"]);
    expect(screen.flow).toEqual(["prova .docx", "IA", "Moodle"]);
    expect(projectScreen(published, "questum", "en")!).toMatchObject({ path: "projects / questum", flow: [".docx exam", "AI", "Moodle"] });
  });

  it("a Bancada 4WD e o portfólio feito para a Forevit chegam ao monitor", () => {
    expect(projectScreen(published, "bancada-4wd", "pt")!.title).toBe("Bancada 4WD");
    expect(projectScreen(published, "portfolio-forevit", "en")!).toMatchObject({ title: "Portfólio Forevit", status: "Completed" });
  });

  it("linha sem dado não aparece, e projeto que não está na Home não tem tela", () => {
    expect(projectScreen(published, "neurosim-3d", "pt")!).toMatchObject({ details: ["TypeScript · Python"], flow: [] });
    expect(projectScreen(published, "chatbot-whatsapp-lead-intelligence", "pt")!.details).toContain("Projeto para cliente: código privado");
    expect(projectScreen(published, "portfolio", "pt")).toBeNull();
    expect(projectScreen(published, "nao-existe", "pt")).toBeNull();
  });
});

describe("botões da tela", () => {
  it("um retângulo por link, no máximo três", () => {
    expect(buttonRects(0)).toEqual([]);
    expect(buttonRects(5)).toHaveLength(3);
    const [details, repository] = buttonRects(2);
    expect(details.w).toBeGreaterThan(repository.w);
    expect(repository.x).toBeGreaterThan(details.x + details.w);
  });

  it("acha o botão sob o ponto; vão e fora não contam", () => {
    expect(hitButton(buttonRects(2), 0.4, 0.85)).toBe(1);
    expect(hitButton(buttonRects(2), 0.34, 0.85)).toBeNull();
    expect(hitButton(buttonRects(1), 0.1, 0.5)).toBeNull();
  });
});
