# Mergulho nos projetos Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Em Projetos, no desktop, a câmera entra no monitor, que mostra o projeto em foco e responde ao clique.

**Architecture:** O layout em coluna é decidido em CSS (variante `dive`), já no primeiro desenho. O scroll escreve o projeto em foco num store próprio, a partir dos cards do DOM. A cena desenha a tela em canvas 2D; clicar num botão da tela dispara o `click()` do link correspondente no card, então destinos, idioma e regras de confidencialidade continuam num lugar só.

**Tech Stack:** Next.js 16 (App Router), next-intl 4, R3F 9, Three 0.187, Tailwind v4, Zod, Vitest, Playwright, pnpm.

**Spec:** `docs/superpowers/specs/2026-12-05-mergulho-projetos-design.md`

## Pré-requisitos (dependem do Guilherme)

- PR #66 mergeado na `main`.
- Issue desta mudança criada no GitHub (criar só com o ok dele). Branch: `task/<n>-mergulho-projetos`, a partir da `main`. Primeiro commit: o desenho e este plano.

## Global Constraints

- Mergulho só com largura ≥ 1024 px, movimento permitido (sistema e "Reduzir efeitos") e WebGL. Fora disso, a seção e a cena ficam como hoje.
- Só dados de `src/content/` e das mensagens; linha sem dado não aparece. PT e EN.
- Nenhuma informação existe só no canvas. Um canvas, `aria-hidden`, `frameloop="demand"`; parada, não desenha.
- Rolagem nativa: nada de sequestrar o scroll.
- LCP continua sendo o título do Hero.
- Antes de escrever código Next, ler o guia correspondente em `node_modules/next/dist/docs/`.
- Commits em português, `tipo(escopo): descrição`, **sem** `Co-Authored-By: Claude` e sem "Generated with Claude Code". Um PR, com `Closes #<n>`; sem push na `main`, merge ou force push.
- Antes do PR: `pnpm lint && pnpm typecheck && pnpm test && pnpm build`.

## Review Focus

1. Janela redimensionada através de 1024 px dentro de Projetos: layout, câmera e cursor voltam juntos, sem sobra (teste na Task 6).
2. "Reduzir efeitos" ligado dentro de Projetos: volta a grade, sem cursor de ponteiro nem card destacado (Task 4 e 7).
3. Abrir `/pt#contact` direto, com e sem WebGL: Contato fica visível apesar de a seção anterior mudar de altura (Task 4).
4. Sair da Home com o cursor sobre um botão da tela: cursor e ouvintes são limpos; a página anterior, que o Next mantém escondida no DOM, não alimenta o foco (Task 7).
5. Nome e resumo longos ("Chatbot WhatsApp + Lead Intelligence"): quebram dentro da área de texto, sem passar sobre botões ou fluxo (Task 6, conferência por captura).

## Arquivos

| Arquivo | Responsabilidade |
|---|---|
| `src/lib/schemas.ts`, `src/content/projects.ts`, `src/components/home/project-card.tsx`, `src/messages/*.json` | campo `flow` e o que o card mostra |
| `src/scene/project-screen.ts` (novo) | modelo puro da tela: textos, retângulos dos botões, acerto do clique |
| `src/scene/dive.ts` (novo) | quando o mergulho vale, pose da câmera, card mais próximo |
| `src/scene/project-focus.ts` (novo) | store do projeto em foco |
| `src/scene/progress.ts`, `useScrollProgress.ts` | segurar o capítulo e publicar o foco |
| `src/app/globals.css`, `components/home/projects.tsx`, `scene/SceneLayer.tsx` | layout em coluna |
| `src/scene/screen-texture.ts`, `monitor.ts`, `workspace-world.ts`, `WorkspaceScene.tsx`, `chapters/chapters.ts` | desenho, câmera, placas e clique |

---

### Task 1: Fluxo dos projetos

**Files:**
- Modify: `src/lib/schemas.ts`, `src/content/projects.ts`, `src/components/home/project-card.tsx`, `src/messages/pt.json`, `src/messages/en.json`
- Test: `src/content/content.test.ts`

**Interfaces:**
- Produces: `Project.flow?: LocalizedText[]` (`z.array(localizedText).min(2).max(4).optional()`); mensagens `Projects.flow` ("Fluxo" / "Flow") e `Projects.team` ("Equipe: {count}" / "Team: {count}"); no card, cada link ganha `data-screen-link="caseStudy" | "repository" | "demo"`, o `<article>` ganha `data-slug={project.slug}` e o rótulo visível de cada link fica num `<span data-screen-label>`.

- [ ] **Step 1: Teste que falha** em `content.test.ts`:

```ts
it("traz os fluxos confirmados em 05/12/2026, na ordem", () => {
  const flow = (slug: string) => projects.find((p) => p.slug === slug)?.flow?.map((s) => s.pt);
  expect(flow("ai-discovery")).toEqual(["QR Code", "diagnóstico de IA", "telão"]);
  expect(flow("questum")).toEqual(["prova .docx", "IA", "Moodle"]);
  expect(flow("chatbot-whatsapp-lead-intelligence")).toEqual(["WhatsApp", "chatbot", "painel de leads"]);
  expect(flow("neurosim-3d")).toBeUndefined();
});
```

- [ ] **Step 2:** `pnpm test src/content` → FALHA.
- [ ] **Step 3:** Campo no schema e dados. EN: `QR code / AI diagnosis / big screen`, `.docx exam / AI / Moodle`, `WhatsApp / chatbot / lead dashboard`.
- [ ] **Step 4:** No card, depois do resumo: `<ol aria-label={t("flow")}>` com os passos separados por "→" (`aria-hidden`), só quando houver `flow`; atributos `data-*` da interface acima.
- [ ] **Step 5:** `pnpm test && pnpm typecheck` → PASSA.
- [ ] **Step 6:** Commit `feat(projetos): fluxo de cada projeto no card`.

---

### Task 2: Modelo da tela do projeto

**Files:**
- Create: `src/scene/project-screen.ts`, `src/scene/project-screen.test.ts`

**Interfaces:**
- Consumes: `ContentSource`, `ScreenLocale`, `screenProjects(source)` de `screen-content.ts`; `technologyNames`.
- Produces:
  - `type ProjectScreen = { path: string; position: string; title: string; summary: string; status: string; details: string[]; flow: string[]; techIds: string[] }`
  - `projectScreen(source: ContentSource, slug: string, locale: ScreenLocale): ProjectScreen | null`
  - `type UvRect = { x: number; y: number; w: number; h: number }` (origem no canto superior esquerdo, 0 a 1)
  - `buttonRects(count: number): UvRect[]`: `x = 0.05 + i * 0.21`, `y = 0.8`, `w = 0.19`, `h = 0.11`, no máximo 3
  - `hitButton(rects: readonly UvRect[], u: number, v: number): number | null`

- [ ] **Step 1: Testes que falham** (com a fonte publicada de `@/content` e fontes montadas no teste):

```ts
const s = projectScreen(published, "questum", "pt")!;
expect(s.path).toBe("projetos / questum");
expect(s.position).toBe("02/04");
expect(s.status).toBe("Em desenvolvimento");
expect(s.details).toEqual(["Moodle", "Equipe: 8"]);
expect(s.flow).toEqual(["prova .docx", "IA", "Moodle"]);
expect(projectScreen(published, "questum", "en")!.path).toBe("projects / questum");
expect(projectScreen(published, "neurosim-3d", "pt")!).toMatchObject({ details: [], flow: [] });
expect(projectScreen(published, "chatbot-whatsapp-lead-intelligence", "pt")!.details).toContain("Projeto para cliente: código privado");
expect(projectScreen(published, "nao-existe", "pt")).toBeNull();

expect(buttonRects(0)).toEqual([]);
expect(buttonRects(5)).toHaveLength(3);
expect(hitButton(buttonRects(2), 0.3, 0.85)).toBe(1);
expect(hitButton(buttonRects(2), 0.245, 0.85)).toBeNull(); // vão entre botões
expect(hitButton(buttonRects(1), 0.1, 0.5)).toBeNull();
```

- [ ] **Step 2:** `pnpm test src/scene/project-screen` → FALHA.
- [ ] **Step 3:** Implementar. `details`: tecnologias unidas por " · ", equipe, confidencialidade; cada um só se existir.
- [ ] **Step 4:** Testes → PASSA.
- [ ] **Step 5:** Commit `feat(cena): modelo da tela de cada projeto`.

---

### Task 3: Scroll, foco e condição do mergulho

**Files:**
- Create: `src/scene/dive.ts`, `src/scene/project-focus.ts`, `src/scene/dive.test.ts`
- Modify: `src/scene/progress.ts`, `src/scene/useScrollProgress.ts`
- Test: `src/scene/progress.test.ts`

**Interfaces:**
- Produces:
  - `DIVE_BREAKPOINT = 1024`; `diveActive(width: number, reducedMotion: boolean): boolean`; `nearestIndex(centers: readonly number[], y: number): number` (−1 se vazio)
  - `chapterValue(tops, anchorY, holds: Readonly<Record<number, number>> = {}): number`: o capítulo `i` fica em `i` até `holds[i]` e só então interpola até `tops[i + 1]`; valor fora de `[tops[i], tops[i+1])` é ignorado
  - `type ScreenButton = { kind: "caseStudy" | "repository" | "demo"; label: string }`
  - `type ProjectFocus = { slug: string; links: ScreenButton[] } | null`
  - `projectFocus: { get(): ProjectFocus; set(next: ProjectFocus): void; subscribe(l: () => void): () => void }`; `set` não avisa se slug e links forem iguais
  - `useScrollProgress(reducedMotion: boolean, route: string, width: number)`

- [ ] **Step 1: Testes que falham**

```ts
const tops = [0, 1000, 4000, 5000];
const holds = { 1: 3400 };
expect(chapterValue(tops, 500, holds)).toBe(0.5);
expect(chapterValue(tops, 2000, holds)).toBe(1);
expect(chapterValue(tops, 3400, holds)).toBe(1);
expect(chapterValue(tops, 3700, holds)).toBe(1.5);
expect(chapterValue(tops, 4000, holds)).toBe(2);
expect(chapterValue(tops, 2500, { 1: 9999 })).toBe(1.5); // hold inválido: como sem hold
expect(diveActive(1024, false)).toBe(true);
expect(diveActive(1023, false)).toBe(false);
expect(diveActive(1920, true)).toBe(false);
expect([480, 520, 5000].map((y) => nearestIndex([100, 900, 1700], y))).toEqual([0, 1, 2]);
expect(nearestIndex([], 0)).toBe(-1);
```

Mais um teste do store: dois `set` iguais avisam uma vez.

- [ ] **Step 2:** `pnpm test src/scene` → FALHA.
- [ ] **Step 3:** Implementar as funções e o store (mesmo padrão de `scroll-store.ts`).
- [ ] **Step 4:** Em `useScrollProgress`, quando `diveActive(width, reducedMotion)`: `holds[P] = tops[P+1] - innerHeight * 0.6`; entre os `article[data-slug]` da seção **visível**, o de centro mais próximo de `scrollY + innerHeight * 0.5` vira o foco e recebe `data-focused`; `focusin` num card o coloca em foco até a próxima rolagem; os links vêm de `[data-screen-link]` + `[data-screen-label]`. Fora do mergulho, na limpeza ou fora da Home: `projectFocus.set(null)` e nenhum `data-focused`.
- [ ] **Step 5:** `pnpm test && pnpm typecheck` → PASSA.
- [ ] **Step 6:** Commit `feat(cena): projeto em foco e câmera presa em Projetos`.

---

### Task 4: Layout em coluna

**Files:**
- Modify: `src/app/globals.css`, `src/components/home/projects.tsx`, `src/components/home/project-card.tsx`, `src/scene/SceneLayer.tsx`
- Create: `e2e/project-dive.spec.ts`, `e2e/scene-ready.ts` (mover `sceneReady`, `hasWebGL` e `frames` de `scene.spec.ts`)

**Interfaces:**
- Consumes: `data-focused` (Task 3).
- Produces: variante Tailwind `dive:`; atributo `data-no-scene` no `<html>` quando não há WebGL ou o contexto se perde.

- [ ] **Step 1: Testes e2e que falham** (1280×720):
  - `"em Projetos os cards ficam numa coluna à esquerda"`: todos os cards com `box.x + box.width <= 1280 * 0.46`, e cada `li` com altura ≥ `720 * 0.75`.
  - `"sem WebGL fica a grade de hoje"` (com `withoutScene`): os dois cards de "Em desenvolvimento" na mesma linha ou grupo em duas colunas; `html[data-no-scene]`.
  - `"com Reduzir efeitos volta a grade"`: ligar o botão do cabeçalho; mesma verificação; nenhum `[data-focused]`.
  - `"abrir direto em #contact mostra Contato"`, com e sem WebGL: `section#contact` no viewport 3 s depois do carregamento.
  - No projeto `chromium-reduced-motion`, os testes do mergulho são pulados e o da grade roda.
- [ ] **Step 2:** `pnpm exec playwright test e2e/project-dive.spec.ts` → FALHA.
- [ ] **Step 3:** Em `globals.css`:

```css
@custom-variant dive {
  @media (min-width: 1024px) and (prefers-reduced-motion: no-preference) {
    &:where(:root:not([data-reduce-motion], [data-no-scene]) *) {
      @slot;
    }
  }
}
```

- [ ] **Step 4:** Grupos: uma coluna com `max-width` de 40% da seção; `li` com `min-h-[80svh]` e conteúdo centrado; `dive:[&>li]:transform-none!` para anular o parallax. Card em foco: borda `ring` e brilho; os outros só com fundo mais leve (**sem** opacidade no texto).
- [ ] **Step 5:** `SceneLayer`: detectar WebGL logo no efeito de montagem para marcar `data-no-scene` cedo; o canvas continua entrando no `requestIdleCallback`. `failed` também marca o atributo. Se o teste de `#contact` sem WebGL falhar pelo salto, rolar de novo até o hash depois de marcar.
- [ ] **Step 6:** e2e novos + `navigation.spec.ts`, `motion.spec.ts`, `scene.spec.ts` → PASSAM.
- [ ] **Step 7:** Commit `feat(projetos): coluna de cards no mergulho`.

---

### Task 5: Câmera e placas

**Files:**
- Modify: `src/scene/dive.ts`, `src/scene/chapters/chapters.ts`, `src/scene/progress.ts`, `src/scene/workspace-world.ts`
- Test: `src/scene/dive.test.ts`

**Interfaces:**
- Produces:
  - `WorldState.focus: number` (0 em todos os capítulos; incluído em `lerpWorld`)
  - `divePose(width: number, height: number): CameraPose` (fov 40)
  - `DIVE_WORLD: Partial<WorldState> = { presence: 1, turn: 0, spread: 1, glow: 0.9, focus: 1 }`
  - `world.highlight(techIds: readonly string[]): void`

- [ ] **Step 1: Teste que falha:** para 1920×900, 1280×720 e 1024×768, montar uma `THREE.PerspectiveCamera` com `divePose`, projetar os 4 cantos do monitor (`MONITOR`, com `ROOT_TILT` e `turn = 0`) e exigir, em fração da janela: `x` mínimo ≥ 0.48, `x` máximo ≤ 0.95, largura ≥ 0.40, `y` entre 0.1 e 0.9.
- [ ] **Step 2:** `pnpm test src/scene/dive` → FALHA.
- [ ] **Step 3:** Implementar. Algoritmo: `c` = posição do monitor girada por `ROOT_TILT`; `n` = normal girada por `MONITOR.yaw` e depois `ROOT_TILT`; largura visível `V = MONITOR.width / 0.44`; distância `d = V / (2 · tan(20°) · aspecto)`; `alvo = c − direita · 0.215 · V`; `posição = alvo + n · d`.
- [ ] **Step 4:** No mundo: dois materiais irmãos para corpo e contorno das placas fora do projeto, com opacidade multiplicada por `1 - 0.85 * focus`; faces idem. `highlight` troca o material por placa (`panel.techId`). Parallax do cursor multiplicado por `1 - focus`.
- [ ] **Step 5:** `pnpm test && pnpm typecheck` → PASSA.
- [ ] **Step 6:** Commit `feat(cena): pose do mergulho e placas do projeto em destaque`.

---

### Task 6: Tela do projeto na cena

**Files:**
- Modify: `src/scene/screen-texture.ts`, `src/scene/monitor.ts`, `src/scene/workspace-world.ts`, `src/scene/WorkspaceScene.tsx`
- Test: `e2e/project-dive.spec.ts`

**Interfaces:**
- Consumes: Tasks 2, 3 e 5.
- Produces:
  - `projectTexture(screen: ProjectScreen, buttons: ScreenButton[], hovered: number | null, aspect: number, fontFamily: string): THREE.CanvasTexture`
  - `world.showProject(screen, buttons, hovered, fontFamily): void`; `FrameInput.reveal: number` (opacidade do conteúdo do monitor, 0 a 1)
  - `window.__sceneProject?: string` (slug desenhado; `undefined` fora do mergulho)

- [ ] **Step 1: Testes e2e que falham:**
  - `"o card em foco e a tela mostram o mesmo projeto"`: para cada `article[data-slug]`, centralizar e esperar `__sceneProject` igual ao slug; repetir de baixo para cima; repetir o primeiro em `/en`.
  - `"em Projetos, parada, a cena não desenha"`: depois de assentar, `__sceneFrames` igual após 1,5 s.
  - `"abaixo de 1024 px não há mergulho"`: redimensionar de 1280 para 900 dentro de Projetos → `__sceneProject` indefinido, nenhum `[data-focused]`; voltar a 1280 → volta a valer.
- [ ] **Step 2:** Rodar → FALHA.
- [ ] **Step 3:** `projectTexture`: canvas de 1536 px de largura; nenhuma fonte abaixo de 44 px; texto à esquerda em `x` 0.05–0.62 (nome em até 2 linhas, resumo em até 4, com reticências); botões em `buttonRects`, `hovered` preenchido; fluxo à direita em `x` 0.68–0.96, caixas com setas. Sem fluxo, o texto usa a largura toda e o nome cresce.
- [ ] **Step 4:** `WorkspaceScene`: com `diveActive` e capítulo `projects`, usar `divePose` no lugar de `poseFor` e aplicar `DIVE_WORLD` sobre o mundo desse capítulo; assinar `projectFocus`; redesenhar quando mudar slug, idioma ou botão sob o cursor; `reveal` zera na troca de slug e chega a 1 em 0,3 s (`reveal + dt / 0.3`), sem declarar a cena assentada antes. Fora disso, o comportamento atual.
- [ ] **Step 5:** e2e → PASSA. Capturas em 1920×900, 1280×720 e 1024×768, com o Chatbot e o NeuroSim em foco; conferir legibilidade, quebra de texto e sobreposição; ajustar.
- [ ] **Step 6:** Commit `feat(cena): mergulho no monitor com o projeto em foco`.

---

### Task 7: Clique na tela

**Files:**
- Create: `src/scene/useScreenPointer.ts`
- Modify: `src/scene/monitor.ts`, `src/scene/workspace-world.ts`, `src/scene/WorkspaceScene.tsx`
- Test: `e2e/project-dive.spec.ts`

**Interfaces:**
- Consumes: `buttonRects`, `hitButton`, `projectFocus`.
- Produces:
  - `world.screenUv(raycaster: THREE.Raycaster): { u: number; v: number } | null` (`v` já com origem no topo)
  - `useScreenPointer(world, active: boolean): React.RefObject<number | null>` (botão sob o cursor)
  - `window.__sceneButtons?: { x: number; y: number }[]` (centro de cada botão em px da janela, com a cena assentada)

- [ ] **Step 1: Testes e2e que falham.** Nenhum projeto publicado tem link, então o teste injeta no primeiro card um `<a data-screen-link="demo" href="#contact"><span data-screen-label>Ver online</span></a>` e rola para recalcular o foco.
  - `"clicar no botão da tela segue o link do card"`: clicar em `__sceneButtons[0]` → URL termina em `#contact`; cursor era `pointer` sobre o botão.
  - `"elemento da página tem prioridade sobre a tela"`: clique no título do card em foco não muda a URL.
  - `"o cursor é limpo ao sair"`: com o cursor sobre o botão, navegar para `/pt/projetos` e, em outro caso, ligar "Reduzir efeitos" → `document.body.style.cursor === ""`.
- [ ] **Step 2:** Rodar → FALHA.
- [ ] **Step 3:** Implementar com ouvintes `pointermove` e `click` na janela, ativos só com mergulho e valor do capítulo a menos de 0,15 de Projetos. Ignorar quando `target.closest("a, button, input, textarea, select, summary, article, header, footer, nav, dialog, [role='dialog']")`. O clique chama `.click()` no `[data-screen-link=<kind>]` do `article[data-slug]` visível. Na limpeza, cursor `""`.
- [ ] **Step 4:** e2e → PASSA.
- [ ] **Step 5:** Commit `feat(cena): botões clicáveis na tela do monitor`.

---

### Task 8: Documentação, verificação e PR

**Files:**
- Modify: `docs/storyboard.md` (seção "Cena 3D atual"), `docs/decisoes.md` (P06)

- [ ] **Step 1:** Registrar o mergulho: quando vale, o que a tela mostra, `flow` e os `TODO(guilherme)` (links, estudos de caso, NeuroSim).
- [ ] **Step 2:** `pnpm lint && pnpm typecheck && pnpm test && pnpm build` → tudo passa.
- [ ] **Step 3:** `pnpm exec playwright test --workers=2` → tudo passa.
- [ ] **Step 4:** Commit `docs(cena): mergulho nos projetos`.
- [ ] **Step 5:** Com o ok do Guilherme: push da branch e PR com `Closes #<n>`, dizendo o que foi e o que não foi verificado (placa de vídeo real, botões com links reais, Core Web Vitals) e que nenhum botão aparece em produção enquanto não houver links.
