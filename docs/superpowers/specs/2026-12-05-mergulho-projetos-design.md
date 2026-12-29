# Desenho: mergulho nos projetos

> Status: **aprovada pelo Guilherme**, com os fluxos da seção 5.5. Data: 05/12/2026.
> Parte da cena "mesa de trabalho" (#60, PR #66). Referência: seção de projetos do [erdem](https://erdem-portfolio-phi.vercel.app).

## 1. Intenção

Ligar as informações do site à cena 3D, para a navegação ficar mais animada e interativa e o portfólio ter um diferencial. A primeira ligação é em **Projetos**: a câmera entra no monitor, a tela mostra o projeto que está sendo lido e responde ao clique.

## 2. Objetivos e limites

**Objetivos**

- Em Projetos, o monitor vira o elemento principal ao lado do texto.
- Um projeto em foco por vez: o card na página e a tela do monitor mostram sempre o mesmo.
- Botões na tela que levam aos mesmos destinos dos links do card.
- Só dados de `src/content/`, em PT e EN.

**Fora do escopo**

- As outras seções (um objeto por área e mesa clicável ficam para depois).
- Mergulho no celular e no tablet.
- Modelos 3D novos, som, capturas de projetos.

**Seria um fracasso se:** a tela mostrasse algo que não está cadastrado; uma informação existisse só no canvas; a rolagem fosse sequestrada; o texto ficasse menos legível; ou a cena continuasse desenhando parada.

## 3. Restrições

- Valem as regras do `CLAUDE.md`: só fatos reais, movimento reduzido respeitado, 3D sob demanda com fallback 2D.
- Um canvas só, atrás do conteúdo, `aria-hidden`, `frameloop="demand"`.
- O LCP continua sendo o título do Hero.
- Hoje nenhum projeto em destaque tem link de repositório ou demo, e o único estudo de caso (Questum) é rascunho, que não aparece em produção. **Até haver links, os botões não aparecem no site publicado.**

## 4. Abordagens

| | Como é | A favor | Contra |
|---|---|---|---|
| **A. Textura na tela + cliques detectados (escolhida)** | a tela é desenhada em canvas 2D, como hoje; o clique é localizado sobre o monitor | usa o que já existe; os links reais continuam no card, em HTML | os botões da tela precisam de detecção de clique própria; o texto na tela não é selecionável |
| B. HTML dentro da cena (`Html` do Drei) | DOM real preso à tela | botões e texto nativos | o canvas fica atrás da página e é decorativo; o conteúdo dentro dele perde idioma e rotas do Next e tende a ficar borrado |
| C. HTML sobreposto, alinhado ao monitor a cada quadro | o card "cola" na tela | nítido e acessível | frágil com o monitor inclinado, sincronia a cada quadro, quebra em larguras diferentes |

Escolha minha: **A**.

## 5. Como funciona

### 5.1 Quando o mergulho vale

Largura a partir de 1024 px, movimento permitido (sistema e botão "Reduzir efeitos") e WebGL funcionando. Fora disso, a seção continua como hoje: grade de cards e cena discreta ao fundo.

### 5.2 A página

```
┌──────────────────────┬───────────────────────────────┐
│ Projetos             │   ┌─────────────────────────┐ │
│ CONCLUÍDOS           │   │ projetos / ai-discovery │ │
│ ┌──────────────────┐ │   │ 01/04                   │ │
│ │ AI Discovery  ●  │ │   │ AI DISCOVERY    QR Code │ │
│ │ resumo           │ │   │ resumo             ↓    │ │
│ └──────────────────┘ │   │ ● Concluído   diagnóstico│ │
│                      │   │                    ↓    │ │
│ EM DESENVOLVIMENTO   │   │ [Demo →]         telão  │ │
│ ┌ ─ ─ ─ ─ ─ ─ ─ ─ ┐  │   └────────────┬────────────┘ │
│   Questum            │          ══════╧══════        │
└──────────────────────┴───────────────────────────────┘
```

- Os cards ficam em uma coluna à esquerda, cada um com perto de uma tela de altura. Os dois grupos e seus títulos continuam.
- O card em foco ganha destaque; os outros ficam atenuados, sem perder contraste mínimo.
- A rolagem é a normal do navegador. O indicador lateral e a âncora `#projects` continuam valendo.

### 5.3 A cena

1. Ao chegar em Projetos, a câmera voa até a frente do monitor, que passa a ocupar a metade direita.
2. A câmera fica ali durante toda a seção. As placas de tecnologia se apagam, menos as do projeto em foco.
3. Ao trocar de projeto, a tela faz uma transição curta (cerca de 0,3 s) e a cena para de desenhar.
4. Ao sair, a câmera recua para o capítulo seguinte.

### 5.4 O que a tela mostra

Cada linha só aparece se o dado existir.

- Caminho e posição (`projetos / questum`, `02/04`).
- Nome, resumo e status.
- Tecnologias e tamanho da equipe.
- "Projeto para cliente", quando for confidencial (sem botão de código).
- Botões: estudo de caso, repositório, demo.
- À direita, o **fluxo do projeto**: três caixas ligadas por setas. Sem fluxo cadastrado, o nome ocupa a tela.

### 5.5 Campo novo: `flow`

Campo opcional em `projects.ts`, com passos em PT e EN. Proposta tirada dos resumos e do estudo de caso do Questum; **o Guilherme precisa confirmar os passos e a ordem**:

| Projeto | Fluxo proposto |
|---|---|
| AI Discovery | QR Code → diagnóstico de IA → telão |
| Questum | prova .docx → IA → Moodle |
| Chatbot WhatsApp | WhatsApp → chatbot → painel de leads |
| NeuroSim 3D | sem fluxo (o repositório não documenta) |

O fluxo também aparece no card, como texto.

### 5.6 Interação

- Mouse sobre um botão da tela: o botão acende e o cursor vira ponteiro. O clique faz o mesmo que o link do card.
- Teclado e leitor de tela usam os links do card. Focar um card traz o projeto para a tela.
- Links e textos da página têm prioridade: o clique só vale para a tela quando não há elemento do HTML sob o cursor.

## 6. Critérios de aceite

- Em 1920×900, 1280×720 e 1024×768, o texto da tela é legível e o monitor não encobre os cards.
- Card em foco e tela mostram o mesmo projeto, rolando para baixo e para cima, em PT e EN.
- Abrir direto em `#projects` ou `#contact` cai no lugar certo, sem salto quando o 3D termina de carregar.
- Com movimento reduzido, sem WebGL ou abaixo de 1024 px: grade de hoje, sem espaço vazio.
- Parada, a cena não desenha.
- `pnpm lint && pnpm typecheck && pnpm test && pnpm build` e os testes de navegador passam.

## 7. Entrega

Issue e PR próprios, depois do merge do #66 (a mudança depende da cena dele).

## 8. A cargo de quem implementa

Pose da câmera e tamanho da textura; como segurar a câmera durante a seção alta (hoje o valor do capítulo interpola entre os topos das seções); como fazer a troca de layout já no primeiro desenho; o efeito da transição da tela.

## 9. Pendências do Guilherme

- `TODO(guilherme)`: links de repositório e demo dos projetos (o AI Discovery está no ar) ou o texto real dos estudos de caso.
- Confirmar os fluxos da seção 5.5.
- Confirmar a situação do NeuroSim 3D e o que dá para mostrar dele.
