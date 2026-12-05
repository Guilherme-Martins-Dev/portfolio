# Cena "notebook no workspace" Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transformar a versão local do Digital Workspace numa mesa de trabalho realista, em ambiente escuro, com telas legíveis e uma parada de câmera por seção.

**Architecture:** A composição continua só em números (`workspace-layout.ts`, testável) e o Three.js continua fora do React (`workspace-world.ts` + `notebook.ts`). O que a tela mostra virá de um módulo puro a partir de `src/content/`.

**Tech Stack:** Next.js 16, R3F 9, Three.js, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-04-cena-notebook-workspace-design.md`

## Global Constraints

- Um canvas só, sob demanda, `frameloop="demand"`; parada, a cena não desenha.
- Modelos só CC0, em `public/models/`, somando no máximo 1,5 MB; nenhum baixado abaixo de 768 px.
- Sem pós-processamento, sombra em tempo real nem material de transmissão.
- Só fatos de `src/content/`; campo vazio não aparece.
- Cores pelos tokens da marca; movimento reduzido sem abertura animada nem parallax.
- Commits em português `tipo(escopo): descrição`, sem Co-Authored-By; sem push antes da etapa 4.

## Review Focus

1. Janela larga e baixa ou estreita (1440×900, 1280×720, 1920×900): nenhuma peça entra na coluna do texto nem sai da tela (Task 1).
2. Mais tecnologias que posições no arco: todas continuam com placa, sem id repetido (Task 1).
3. Nenhuma tecnologia cadastrada: o notebook e as janelas continuam (Task 1).
4. Projeto sem tecnologias ou seção sem dados na tela do notebook: mostra o conteúdo do Hero, nada vazio (Task 3).
5. Troca de idioma ou tema com a cena parada: a tela redesenha um quadro (Task 3).

---

## Etapa 1

### Task 1: Composição em números

**Files:** Modify `src/scene/workspace-layout.ts`, `src/scene/workspace-layout.test.ts`; Create `src/scene/projection.ts`.

**Interfaces — Produces:**
- `NOTEBOOK = { width: 3.6, height: 2.25, depth: 2.3, thickness: 0.12, hingeY: -1.1 }`
- `DESK = { width: 7, depth: 3.4, y: -1.28, z: 0.8 }`
- `PanelKind = "ui" | "tech"` (a tela passa a ser o notebook); `buildWorkspace(items): WorkspacePanel[]`
- `projectPoint(point: Vec3, pose: CameraPose, aspect: number, turn?: number, tilt?: number): { x: number; y: number }` em NDC.

- [ ] Testes: (a) uma placa por tecnologia, inclusive com 20 itens, ids únicos; (b) até 3 janelas e nenhuma com logo/nome; sem tecnologias há 3 janelas; (c) com `technologies` reais, na pose do Hero e aspectos 1.6, 16/9 e 1920/897, os retângulos projetados das placas, janelas e tela do notebook não se sobrepõem, ficam com `x ∈ [-0.08, 1]` e `y ∈ [-1, 0.84]`; (d) mesma área fica mais perto; destaque é maior; empilhadas atrás do notebook (`stack[2] < 0`). Remover os testes de `buildModules`.
- [ ] Rodar `pnpm exec vitest run src/scene` e ver falhar.
- [ ] Implementar: arco de 8 posições `[(-2.65,-0.35),(-2.65,0.95),(-2.2,2.25),(-0.75,2.35),(0.75,2.35),(2.2,2.25),(2.65,0.95),(2.65,-0.35)]`; placas agrupadas por área, uma janela depois de cada grupo (máx. 3); excedentes numa segunda camada (x e y ×1.25, z −1.4). Lado 0.9, destaque 1.15. Remover `PLATFORM` e `buildModules`.
- [ ] Rodar e ver passar.

### Task 2: Notebook, mesa e materiais

**Files:** Create `src/scene/notebook.ts`; Modify `src/scene/workspace-world.ts`, `chapters/chapters.ts`, `progress.ts`, `progress.test.ts`, `WorkspaceScene.tsx`, `src/components/home/hero.tsx`.

**Interfaces — Consumes:** `NOTEBOOK`, `DESK`. **Produces:** `createNotebook(keep): { group: THREE.Group; screen: THREE.MeshBasicMaterial; setLid(open: number): void; setPalette(p: Palette, opacity): void }`; `WorldState.lid` (0 fechado, 1 aberto) no lugar de `build`.

- [ ] Trocar `build` por `lid` no teste de `lerpWorld` e nos capítulos (hero 1, about 1, experience 1, projects 1, events 0.9, contact 0.55); câmera do Hero `[0, 2.4, 12]` → `[-3.6, 0.2, 0]`.
- [ ] Notebook: tampa com dobradiça em `hingeY` (fechada ≈ +1.54 rad, aberta −0.12 rad), tela com a textura de linhas atual, base com teclado instanciado e touchpad, corpo opaco fosco.
- [ ] Mesa fosca no lugar da plataforma; placas com menos reflexo (`envMapIntensity` ≤ 0.6) para tirar o cinza lavado.
- [ ] Hero: retirar as bordas tracejadas, mantendo os tamanhos reservados.
- [ ] `pnpm lint && pnpm typecheck && pnpm test`; capturas em 1920×900, 1280×720 e 390×844, claro e escuro, e na seção Projetos.
- [ ] Commit `feat(cena): notebook 3D sobre a mesa e novo arranjo do workspace`; mostrar ao Guilherme.

## Etapa 2 — ambiente e modelos (revisão 2 do desenho)

### Task 3: Modelos CC0

**Files:** Create `public/models/{desk,lamp,plant}.glb`, `public/models/LICENCAS.md`, `src/scene/models.ts`, `src/scene/models.test.ts`.

**Interfaces — Produces:** `MODELS: readonly { id: "desk" | "lamp" | "plant"; url: string; position: Vec3; height: number; yaw: number }[]`; `loadModels(width: number, onLoad: (id, object) => void): () => void` (nada abaixo de `MOBILE_BREAKPOINT`; falha de um não derruba os outros).

- [ ] Testes: arquivos existem; soma ≤ 1_500_000 bytes; cada um citado em `LICENCAS.md` com origem e "CC0"; `loadModels(390, …)` não pede nenhum.
- [ ] Comprimir uma vez com `pnpm dlx @gltf-transform/cli optimize` (WebP 512, Meshopt); registrar o comando em `LICENCAS.md`.
- [ ] Carregar com `GLTFLoader` + `MeshoptDecoder` depois da cena básica; escalar pela altura; a mesa em código sai quando `desk` chega; descartar geometrias e texturas no `dispose`.
- [ ] Commit `feat(cena): mesa, luminária e planta com modelos CC0`.

### Task 4: Ambiente, tela cheia e segundo monitor

**Files:** Create `src/scene/monitor.ts`, `src/scene/shadow.ts`; Modify `workspace-layout.ts` (+ teste), `workspace-world.ts`, `notebook.ts`, `SceneLayer.tsx`, `chapters/chapters.ts`.

**Interfaces — Produces:** `MONITOR = { width, height, position: Vec3, yaw }`; `createMonitor(keep)` com `screen: THREE.MeshBasicMaterial` e `setLook(...)`, como o notebook; `buildWorkspace` sem janelas (`PanelKind` só `"tech"`), lado 0.65, destaque 0.8, `z ≤ -1`.

- [ ] Testes de enquadramento do Hero nos mesmos aspectos: placas, tela do notebook e tela do monitor sem sobreposição e fora da coluna do texto (a mesa pode passar atrás).
- [ ] Notebook grafite; luz quente na posição da luminária, contraluz ciano/roxo, luz das telas; sombra em textura radial.
- [ ] `SceneLayer`: fundo mais profundo no escuro, vinheta e degradê atrás do texto; claro com luz de dia.
- [ ] Capturas 1920×897, 1280×720, 390×844, claro e escuro; conferir contraste do texto; commit; mostrar ao Guilherme.

## Etapa 3

### Task 5: Conteúdo real nas telas

**Files:** Create `src/scene/screen-content.ts` (+ teste), `src/scene/screen-texture.ts`; Modify `workspace-world.ts`, `WorkspaceScene.tsx`.

**Interfaces — Produces:** `screenFor(chapterId: string, locale: "pt" | "en", projectIndex?: number): { notebook: ScreenText; monitor: ScreenText; techIds: string[] }`, `ScreenText = { title: string; lines: string[] }` (puro, só `src/content/`); indicadores reutilizando o cálculo da Home.

- [ ] Testes: cada capítulo em PT e EN; projeto sem tecnologias; seção vazia cai no Hero; nenhum texto vazio.
- [ ] Editor com cores de sintaxe no notebook; projeto e indicadores no monitor.
- [ ] Textura redesenhada só quando muda capítulo, projeto, idioma ou tema; um quadro pedido a cada troca.
- [ ] Capturas; commit.

## Etapa 4

### Task 6: Câmera, indicador, celular e fallback

**Files:** Modify `chapters/chapters.ts`, `progress.ts` (+ teste), `workspace-world.ts`, `SceneLayer.tsx`, `SceneFallback.tsx`; Create `src/components/layout/section-dots.tsx`.

**Interfaces — Produces:** `WorldState.presence` (0 a 1); `SectionDots` com links para `HOME_SECTIONS`, visível a partir de 1280 px, `aria-current` na seção atual.

- [ ] Testes de interpolação de `presence`; Projetos com presença menor que o Hero; e2e do indicador por teclado.
- [ ] Poses por capítulo e celular; fallback 2D; pausa fora da tela trazida do PR #65.
- [ ] Capturas nas 6 seções; commit.

## Etapa 5

### Task 7: Fechamento

- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm test:e2e`.
- [ ] Atualizar `docs/storyboard.md` e P06 em `docs/decisoes.md`.
- [ ] Push e PR com `Closes #60`, sem a linha de ferramenta, dizendo o que foi e o que não foi verificado.
