# Registro de decisões

Cada decisão traz a origem (**PDF**, o planejamento original, ou **Pesquisa**, este levantamento de 15/11/2026) e o motivo.

## Produto

| # | Decisão | Origem | Motivo |
|---|---|---|---|
| D01 | O site é uma plataforma de apresentação profissional, não um currículo online | PDF | Precisa responder a três perguntas: quem sou, o que já construí e o que estou fazendo agora |
| D02 | Posicionamento híbrido (carreira + técnica) | PDF | O público inclui recrutadores, clientes e outros desenvolvedores |
| D03 | Seis áreas: Sobre, Experiência, Projetos, Eventos (participação e organização), Estudos, Contato | PDF | Cobrem toda a trajetória |
| D04 | Home em narrativa híbrida: Hero → Sobre → Indicadores → Projetos → Trajetória/Eventos → Contato | PDF | Primeiro a pessoa, depois as provas |
| D05 | Indicadores calculados a partir dos dados cadastrados, nunca números decorativos | PDF | Adicionar um projeto ou evento atualiza os números sozinho |
| D06 | Seção "Em desenvolvimento", separada dos projetos concluídos | PDF | Mostra iniciativas em andamento (Questum, Chatbot WhatsApp, NeuroSim 3D...) |
| D07 | Cada projeto principal tem página própria de estudo de caso | PDF + Pesquisa | Recrutadores preferem de 3 a 5 projetos aprofundados a muitos rasos ([02-conteudo](pesquisa/02-conteudo.md)) |
| D08 | Regra do conteúdo: só fatos reais; campo vazio não aparece | Pesquisa | Padrão já validado em um portfólio Next.js feito para cliente |
| D26 | Seção ou página sem conteúdo some da Home, do menu, do rodapé, do indicador lateral, da cena e do sitemap, e a página responde 404; volta sozinha com o primeiro item cadastrado (29/12/2026) | Auditoria de qualidade | A D08 prevalece sobre os seis `id` fixos do briefing: um aviso de "em preparação" não informa nada a quem visita. A regra fica só em `src/lib/visibility.ts` |
| D27 | Abaixo de 768 px a mesa é uma imagem no Hero, sem canvas e sem baixar o 3D (29/12/2026). **Aguarda o ok do Guilherme:** contraria a §7 do desenho de 04/12, que previa a cena simples no celular. O commit é isolado, para poder sair sem conflito | Auditoria de qualidade | Montar o 3D travava a página por cerca de 1,8 s num celular médio, e a cena atrás do texto foi lida como ilegível |
| D28 | Todo projeto cadastrado tem ficha em `/projetos/<slug>`, com ou sem estudo de caso publicado, e o card inteiro leva a ela (29/12/2026) | Pedido do Guilherme | Quem se interessa precisa de um lugar para analisar cada projeto. A D08 continua valendo dentro da ficha: campo vazio não aparece. Rascunho de estudo de caso segue fora do ar |
| D29 | As linguagens de cada projeto são as do código atual dele, só os nomes (pela API do GitHub quando ele está lá); link de repositório, só nos projetos de código público (29/12/2026) | Pedido do Guilherme | Mostra com o que cada projeto foi feito sem expor a stack interna de projeto privado |
| D30 | No mergulho, a troca de projeto não tem varredura nem tela vazia: o texto do projeto entra completo no mesmo quadro e só a coluna da direita se anima, com um desenho próprio por projeto, do começo ao fim (até 700 ms, só na primeira visita; na revisita, esmaecer de 180 ms). Em rolagem rápida a tela fica no último projeto completo e entra só o projeto em que a rolagem parou (30/12/2026) | Pedido do Guilherme + Q/A | A varredura cortava o texto e a tela piscava. Os desenhos não têm número, nome nem dado; o da Biblioteca ITIA é genérico de plataforma educacional |
| D31 | A mesa tem notebook sobre suporte, teclado externo e mouse com fio, em escala próxima da real (30/12/2026) | Pedido do Guilherme | O notebook era maior que o monitor |
| D32 | O monitor mostra também a Bancada 4WD (destaque em desenvolvimento, no lugar da marca de destaque do AI Discovery, que por estar concluído aparece de todo modo) e o Portfólio Forevit, projeto para cliente com código público, escrito só com o que o README público diz. O `portfolio` (este site) continua fora do monitor (30/12/2026). **TODO(guilherme):** confirmar a situação e o texto do Portfólio Forevit | Pedido do Guilherme | Máximo de 4 destaques em desenvolvimento |
| D33 | Tela de abertura na Home, uma vez por sessão: a mesa se desenha em traço (SVG com as mesmas medidas e a mesma câmera da cena, sem Three.js no pacote inicial) no ritmo dos marcos reais do carregamento, o monitor acende com o nome e a camada se dissolve sobre a mesa em 3D. Dura no mínimo cerca de 1,5 s e no máximo 4 s; "Pular", Esc, rolagem ou foco fora dela a fecham. No celular e sem WebGL, versão curta que não espera o 3D. Sem JavaScript, com movimento reduzido ou "Reduzir efeitos", não existe. Não há percentual nem log. A métrica de LCP não muda (o título é pintado por baixo), mas na primeira visita da sessão ele só é visto quando a camada sai (#73) | Pedido do Guilherme | Uma espera própria deste projeto, que mostra a mesa se montando em vez de uma barra |

## Identidade

| # | Decisão | Origem | Motivo |
|---|---|---|---|
| D09 | Marca "Guilherme Martins Bezerra" com logomarca própria; o GMB é provisório | PDF | Identidade pessoal e profissional |
| D10 | Paleta-base #0B132B, #00E5FF e #7B2CBF, com superfícies neutras | PDF | Visual tecnológico sem parecer um painel de monitoramento |
| D11 | Para texto, usar tons ajustados: roxo `#A66BE0` sobre o azul-marinho e ciano `#007A8C` sobre branco | Pesquisa | `#7B2CBF` sobre `#0B132B` dá 2,59:1 e `#00E5FF` sobre branco dá 1,54:1; os dois reprovam no WCAG AA ([05-marca](pesquisa/05-marca.md)) |
| D12 | Tipografia: serifa editorial nos títulos + sans neutra no corpo + mono nos elementos técnicos | PDF + Pesquisa | O PDF pede editorial + mono; a pesquisa sugeriu Instrument Serif/Fraunces + Geist + Geist Mono |
| D13 | Foto profissional integrada à composição | PDF | Identidade pessoal |

## Técnica

| # | Decisão | Origem | Motivo |
|---|---|---|---|
| D14 | Next.js 16 (App Router, 16.4.6 no npm em 15/11/2026) + TypeScript | PDF + Pesquisa | Linha estável atual, com lançamentos de segurança mensais |
| D15 | i18n com next-intl 4.x em `app/[locale]`; o roteamento fica em `src/proxy.ts`, que substituiu o `middleware.ts` no Next 16 | PDF + Pesquisa | Doc oficial do next-intl ([03-stack](pesquisa/03-stack.md)) |
| D16 | Tailwind v4 (configuração em CSS com `@theme`) + shadcn/ui | PDF + Pesquisa | O shadcn/ui já suporta Tailwind v4 e React 19 |
| D17 | Motion (`motion/react`) para microinterações; GSAP + ScrollTrigger para a coreografia do scroll | PDF + Pesquisa | O GSAP inteiro é gratuito desde a compra pela Webflow, inclusive SplitText e ScrollSmoother |
| D18 | 3D com React Three Fiber v9 + Drei, só nos momentos de destaque, carregado sob demanda | PDF + Pesquisa | Economia de GPU em celulares; boas práticas oficiais do R3F |
| D19 | ~~Lenis para smooth scroll~~ **Revogada na fase 0:** o scroll continua nativo, sem suavização que o sequestre (nem Lenis nem Locomotive) | Briefing | Os capítulos da cena são dirigidos pelo scroll nativo; trocá-lo quebra o ScrollTrigger, a navegação por âncora e a rolagem por teclado |
| D20 | Toda animação respeita `prefers-reduced-motion` e o site tem fallback 2D sem WebGL | PDF + Pesquisa | Acessibilidade e alcance |
| D21 | Conteúdo em TS tipado com Zod; estudos de caso em MDX (Velite ou `@next/mdx`, a decidir no scaffold) | PDF + Pesquisa | Validação no build; o Contentlayer está abandonado |
| D22 | Testes com Vitest (unidade) + Playwright (e2e e acessibilidade) | PDF | Qualidade verificável |

## Infra

| # | Decisão | Origem | Motivo |
|---|---|---|---|
| D23 | Vercel (plano Hobby) | PDF + Pesquisa | Um portfólio pessoal sem venda de serviços cabe no uso não comercial do Hobby |
| D24 | DNS na Cloudflare com os registros da Vercel em **DNS only** (nuvem cinza) | PDF + Pesquisa | A própria Vercel desaconselha o proxy (KB atualizada em 13/11/2026) |
| D25 | Repositório público no GitHub, com `.env.example` e push protection | PDF + Pesquisa | O push protection é gratuito e vem ligado por padrão em repositórios públicos |

## Pendentes

| # | Decisão | Opções | Onde está a análise |
|---|---|---|---|
| P01 | Domínio | `.com` ou `.dev` (Cloudflare Registrar, a preço de custo) × `.com.br` (Registro.br, ~R$ 40/ano) | [06-infra-dominio](pesquisa/06-infra-dominio.md) |
| P02 | Camada de MDX | Velite × `@next/mdx` | [03-stack](pesquisa/03-stack.md) |
| P03 | Formulário de contato | Server Action + Resend + Zod + Turnstile × só links/e-mail | [07-qualidade](pesquisa/07-qualidade.md) |
| P04 | Analytics | Vercel Web Analytics × Umami | [07-qualidade](pesquisa/07-qualidade.md) |
| P05 | Fontes definitivas | Instrument Serif ou Fraunces + Geist + Geist Mono | [05-marca](pesquisa/05-marca.md) |
| P06 | Conceito da cena 3D do Hero | ~~Núcleo digital/rede neural~~ **Revisada (21/11 e 04/12/2026):** Digital Workspace + Tech Ecosystem como mesa de trabalho em cena escura: mesa, luminária e planta CC0 do Poly Haven; notebook e monitor em código com conteúdo real; placas com os logos das tecnologias; câmera por seção. Origem: documento de planejamento do Guilherme com o ChatGPT e as referências escolhidas depois; a rede de nós não agradou. Em 05/12/2026 entrou o mergulho em Projetos: a câmera entra no monitor, que mostra o projeto em foco ([desenho](superpowers/specs/2026-12-05-mergulho-projetos-design.md)). Implementação em #57 e #60 ([storyboard](storyboard.md#cena-3d-atual)) | [04-3d-e-scroll](pesquisa/04-3d-e-scroll.md) |
