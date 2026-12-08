# Desenho: cena "mesa de trabalho" (issue #60)

> Status: **revisão 2, aprovada pelo Guilherme**. Data: 04/12/2026.
> A revisão 1 (aprovada no mesmo dia) previa tudo modelado em código. A etapa 1 dela foi implementada e serve de base.

## 1. Intenção

Aproximar a cena do nível das referências que o Guilherme escolheu ([erdem](https://erdem-portfolio-phi.vercel.app) e [Divya](https://3d-developer-portfolio-delta.vercel.app)): uma mesa de trabalho realista, em ambiente escuro, com telas legíveis e câmera que se aproxima delas. A estrutura da versão local (placas de tecnologia em volta) continua.

## 2. Objetivos e limites

**Objetivos**

- Ambiente com profundidade: luz principal, brilho das telas e sombra suave.
- Objetos reais de mesa, com modelos CC0.
- Telas com conteúdo de `src/content/`, legíveis.
- Câmera que vai de um ponto a outro da mesa, uma parada por seção.
- Texto da página sempre legível, em 1920, 1280 e 390 px.

**Fora do escopo**

- Pós-processamento (bloom, profundidade de campo) e sombras em tempo real.
- Intro de "boot", tela de login e formulário dentro do monitor.
- Capturas de projetos, até o Guilherme enviá-las (`TODO(guilherme)`).
- Foto (#4), grafo de competências (#20 a #22) e conteúdo real (#23).

**Seria um fracasso se:** a cena competisse com o texto, mostrasse algo inventado, travasse no celular, atrasasse o título ou continuasse desenhando parada.

## 3. Como fica (Hero)

```
 ░ escuro ░░░░░░░░░░░░░░░░  ·placas menores, ao fundo·          [luminária]
   Guilherme                  ┌───────────────┐  ┌────────┐          •
   Martins          [planta]  │  notebook:    │  │monitor │          01
   Bezerra                    │  código real  │  │projeto │          ○
   [Ver projetos]             └───────────────┘  └───┬────┘          ○
 ═══════════════════ mesa que atravessa a tela ═══════╧═══════════   ○
```

## 4. Objetos

| Objeto | Origem | Observação |
|---|---|---|
| Mesa | [Poly Haven](https://polyhaven.com/license) `metal_office_desk` (CC0) | substitui o tampo liso |
| Luminária | Poly Haven `desk_lamp_arm_01` (CC0) | acompanha a luz quente principal |
| Planta | Poly Haven `potted_plant_04` (CC0) | profundidade em primeiro plano |
| Notebook | o modelado em código, em grafite | o único notebook CC0 do Poly Haven é um modelo antigo |
| Segundo monitor | modelado em código | não há monitor atual no Poly Haven |
| Fones e caneca | ficam de fora | não há versão realista no Poly Haven; um modelo estilizado destoaria |
| Porta-retrato | Poly Haven `standing_picture_frame_01`, só quando houver foto (#4) | campo vazio não aparece |
| Placas de tecnologia | as atuais, menores e mais ao fundo | mantêm a estrutura que o Guilherme preferiu |
| Janelas de gráficos | removidas | o segundo monitor assume os indicadores |

## 5. Ambiente

- **Tema escuro:** fundo mais profundo, derivado do navy da marca, com vinheta em CSS. Luz principal quente (luminária), contraluz ciano/roxo e as telas iluminando a mesa.
- **Tema claro:** a mesma mesa com luz de dia. *(Decisão minha: o site continua com os dois temas.)*
- **Sombra:** textura suave sob os objetos, sem cálculo em tempo real.
- **Tela cheia:** a cena ocupa toda a janela; um degradê atrás do texto garante o contraste. A mesa pode passar atrás do texto; telas e placas, não.

## 6. Capítulos

| Seção | Câmera | Telas |
|---|---|---|
| Hero | mesa inteira, à direita do texto | notebook: nome e tecnologias em editor com cores de sintaxe |
| Sobre | aproxima do notebook pela esquerda | áreas de foco |
| Experiência | desliza para o segundo monitor | itens de experiência |
| Projetos | recua e escurece, porque os cartões ocupam a largura | monitor: um projeto por vez, com status e tecnologias |
| Eventos | vista do lado da planta | eventos cadastrados |
| Contato | fecha no notebook | chamada de contato |

- Seção sem dados repete o conteúdo do Hero.
- Telas em PT ou EN, conforme a página.
- **Indicador de seção** na lateral (a partir de 1280 px): links reais, com foco por teclado.

## 7. Celular, acessibilidade e fallback

- Menos de 768 px: notebook e mesa simples em código, **sem baixar modelos**, abaixo dos botões.
- Movimento reduzido: sem abertura animada nem parallax; a câmera salta.
- Sem WebGL: ilustração 2D com a grade de tecnologias.
- Canvas decorativo (`aria-hidden`): tudo o que as telas mostram está no HTML.

## 8. Técnica e peso

- Um canvas só, sob demanda, `frameloop="demand"`.
- Modelos em `public/models/`, comprimidos uma vez (texturas de 512 px em WebP e geometria Meshopt), carregados com `GLTFLoader` **depois** que a cena básica aparece. Se um modelo falhar, a cena segue com a mesa em código.
- **Orçamento:** os modelos somam no máximo 1,5 MB. Se não couber, a planta sai primeiro. (Na origem, mesa e luminária pesam cerca de 4,5 MB em 1k.)
- Origem e licença de cada arquivo registradas em `public/models/LICENCAS.md`.
- Telas em textura de canvas 2D, redesenhadas só quando muda capítulo, projeto, idioma ou tema.
- Das referências, só ideias: os dois repositórios não declaram licença.

## 9. Abordagens consideradas

| Abordagem | Troca | Escolha |
|---|---|---|
| Tudo em código (revisão 1) | leve, mas visual estilizado, longe das referências | substituída |
| **Modelos CC0 para mobília e objetos, telas em código** | realismo com licença livre; página mais pesada no desktop | **escolhida** |
| Modelos próprios no Blender | exclusivo; exige modelagem e muito mais tempo | pode vir depois |

## 10. Etapas

Cada etapa termina com capturas para o Guilherme ver.

1. ~~Notebook em código e novo arranjo~~ (implementada).
2. Ambiente escuro, luz, sombra, tela cheia, modelos CC0 e segundo monitor.
3. Telas com conteúdo real, PT/EN e temas.
4. Câmera por seção, indicador, celular e fallback.
5. Testes, `docs/storyboard.md`, P06 em `docs/decisoes.md` e PR com `Closes #60`.

## 11. Pronto quando

- Em 1920×900, 1280×720 e 390×844 nenhuma placa ou tela encobre outra nem invade o texto no Hero.
- Todo texto mantém contraste AA sobre a cena.
- Parada, a cena não desenha; o LCP continua sendo o título.
- No celular nenhum modelo é baixado; no desktop os modelos somam até 1,5 MB.
- `pnpm lint && pnpm typecheck && pnpm test && pnpm build` e os testes e2e passam.

## 12. A cargo de quem implementa

Posições, intensidades de luz, tempos e estilo das telas. Dependências novas, só de desenvolvimento e para comprimir os modelos.

O PR #65 não é fechado nem alterado sem pedido do Guilherme.
