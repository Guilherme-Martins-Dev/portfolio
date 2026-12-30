import { z } from "zod";

import { defineCollection, projectSchema } from "@/lib/schemas";

// Fonte: docs/pesquisa/02-conteudo.md §2.3 (só o que é público). Datas, links e stack completa
// ainda não estão documentados no repositório e por isso ficam ausentes (não aparecem no site).
// TODO(guilherme): para cada projeto, informar início/fim, links (repositório, demo) e a stack completa.
// TODO(guilherme): conferir os passos e a ordem de `flow`; o NeuroSim 3D fica sem fluxo até haver um.
// `languages`: API de linguagens do GitHub, só os nomes. Só projeto com repositório público tem `links.repository`.
// O "Portfólio Forevit", feito para um cliente, entrou a pedido do Guilherme, só com o que o repositório público diz (README e título de um PR).
export const projects = defineCollection("projects", z.array(projectSchema), [
  {
    slug: "questum",
    title: "Questum",
    summary: {
      pt: "Converte provas em .docx para o Moodle com IA, com questões no padrão ENEM. Projeto de extensão com 8 integrantes.",
      en: "Uses AI to convert .docx exams into Moodle, with questions in the ENEM format. University extension project with 8 members.",
    },
    status: "em-desenvolvimento",
    featured: true,
    languages: ["typescript", "python", "sql"],
    technologies: ["moodle"],
    teamSize: 8,
    flow: [
      { pt: "prova .docx", en: ".docx exam" },
      { pt: "IA", en: "AI" },
      { pt: "Moodle", en: "Moodle" },
    ],
  },
  {
    slug: "neurosim-3d",
    title: "NeuroSim 3D",
    summary: {
      pt: "Simulador 3D de exame neurológico.",
      en: "3D simulator of a neurological examination.",
    },
    // TODO(guilherme): confirmar a situação do resumo para a AMEE (submetido/aceito) antes de citá-lo.
    status: "em-desenvolvimento",
    featured: true,
    languages: ["typescript", "python"],
    media: {
      videoCaption: { pt: "O paciente virtual atende aos comandos do exame: enrugar a testa, fechar os olhos, sorrir e inflar as bochechas. É observando cada movimento que o estudante decide o tipo e o lado da paralisia.", en: "The virtual patient follows the exam commands: wrinkle the forehead, close the eyes, smile and puff the cheeks. The student decides the type and side of the palsy by watching each movement." },
      gallery: [
        { src: "/projetos/neurosim-testa.webp", shape: "quadrado", caption: { pt: "Enrugar a testa", en: "Wrinkle the forehead" } },
        { src: "/projetos/neurosim-olhos.webp", shape: "quadrado", caption: { pt: "Fechar os olhos", en: "Close the eyes" } },
        { src: "/projetos/neurosim-sorriso.webp", shape: "quadrado", caption: { pt: "Sorrir", en: "Smile" } },
        { src: "/projetos/neurosim-bochechas.webp", shape: "quadrado", caption: { pt: "Inflar as bochechas", en: "Puff the cheeks" } },
      ],
      image: "/projetos/neurosim-3d.webp",
      alt: {
        pt: "Tela do exame: o paciente virtual responde \"Dos dois lados, doutor.\" ao lado dos comandos de movimento.",
        en: "Exam screen: the virtual patient answers next to the movement commands.",
      },
      video: "/projetos/neurosim-paciente.webm",
      poster: "/projetos/neurosim-paciente.webp",
    },
  },
  {
    slug: "ai-discovery",
    title: "AI Discovery",
    summary: {
      pt: "Diagnóstico de IA por QR Code e telão, apresentado na Feira do Conhecimento.",
      en: "AI diagnosis via QR code and a big screen, presented at the Feira do Conhecimento.",
    },
    links: { demo: "https://fdc.itia.ia.br/", screen: "https://fdc.itia.ia.br/telao" },
    status: "concluido",
    featured: false,
    languages: ["typescript"],
    flow: [
      { pt: "QR Code", en: "QR code" },
      { pt: "diagnóstico de IA", en: "AI diagnosis" },
      { pt: "telão", en: "big screen" },
    ],
    media: {
      gallery: [
        { src: "/projetos/ai-discovery-celular.webp", shape: "celular", caption: { pt: "No celular, depois de ler o QR Code", en: "On the phone, after scanning the QR code" } },
      ],
      image: "/projetos/ai-discovery.webp",
      alt: {
        pt: "Página inicial do AI Discovery, com o QR Code que abre o site.",
        en: "AI Discovery home page, with the QR code that opens the site.",
      },
    },
  },
  {
    slug: "chatbot-whatsapp-lead-intelligence",
    title: "Chatbot WhatsApp + Lead Intelligence",
    summary: {
      pt: "Chatbot no WhatsApp e painel de inteligência de leads para um cliente.",
      en: "WhatsApp chatbot and lead intelligence dashboard for a client.",
    },
    status: "em-desenvolvimento",
    featured: true,
    languages: ["typescript"],
    confidential: true,
    technologies: ["whatsapp"],
    flow: [
      { pt: "WhatsApp", en: "WhatsApp" },
      { pt: "chatbot", en: "chatbot" },
      { pt: "painel de leads", en: "lead dashboard" },
    ],
  },
  {
    slug: "bancada-4wd",
    title: "Bancada 4WD",
    summary: {
      pt: "Montagem 3D de um carro robô Arduino no navegador.",
      en: "In-browser 3D assembly of an Arduino robot car.",
    },
    status: "em-desenvolvimento",
    featured: true,
    languages: ["typescript", "python"],
    technologies: ["react-three-fiber", "cadquery", "arduino"],
  },
  {
    slug: "biblioteca-itia",
    title: "Biblioteca ITIA",
    summary: {
      pt: "Plataforma educacional em produção.",
      en: "Educational platform in production.",
    },
    // TODO(guilherme): a pesquisa diz "concluído / em evolução"; confirmar o status.
    status: "concluido",
    featured: false,
    languages: ["typescript", "sql"],
    media: {
      gallery: [
        { src: "/projetos/biblioteca-itia-celular.webp", shape: "celular", caption: { pt: "Página inicial no celular", en: "Home page on a phone" } },
      ],
      image: "/projetos/biblioteca-itia.webp",
      alt: {
        pt: "Página inicial da plataforma do ITIA.",
        en: "Home page of the ITIA platform.",
      },
    },
  },
  // TODO(guilherme): confirmar a situação e o texto do portfólio feito para a Forevit.
  {
    slug: "portfolio-forevit",
    title: "Portfólio Forevit",
    summary: {
      pt: "Portfólio profissional de infraestrutura, redes e tecnologia, redesenhado com Next.js e React.",
      en: "Professional portfolio for infrastructure, networking and technology, redesigned with Next.js and React.",
    },
    status: "concluido",
    featured: false,
    languages: ["typescript"],
    links: { demo: "https://eduardoferreira.space/" },
  },
  // Os três abaixo têm código público: o resumo vem só do README de cada repositório.
  // TODO(guilherme): confirmar a situação e a autoria (sozinho ou em equipe) de cada um.
  {
    slug: "mapa-rota-tonton",
    title: "Mapa Rota Tonton",
    summary: {
      pt: "Rotas em Messejana, Fortaleza: as ruas viram um grafo do OpenStreetMap, a TomTom informa o trânsito e o algoritmo de Dijkstra escolhe o caminho mais curto, mais rápido ou mais econômico.",
      en: "Routes in Messejana, Fortaleza: streets become an OpenStreetMap graph, TomTom provides the traffic and Dijkstra's algorithm picks the shortest, fastest or most fuel-efficient path.",
    },
    status: "concluido",
    featured: false,
    languages: ["python", "typescript"],
    links: { repository: "https://github.com/Guilherme-Martins-Dev/mapa-rota-tonton" },
    media: {
      gallery: [
        { src: "/projetos/mapa-percurso.webp", shape: "tela", caption: { pt: "O carro percorre a rota entre os prédios", en: "The car drives the route between the buildings" } },
        { src: "/projetos/mapa-rotas.webp", shape: "tela", caption: { pt: "Três pesos, três rotas: distância, tempo e combustível", en: "Three weights, three routes: distance, time and fuel" } },
        { src: "/projetos/mapa-combustivel.webp", shape: "tela", caption: { pt: "Como o consumo depende da velocidade", en: "How fuel use depends on speed" } },
      ],
      image: "/projetos/mapa-rota-tonton.webp",
      alt: {
        pt: "Mapa de Messejana com uma rota traçada entre as ruas.",
        en: "Map of Messejana with a route drawn across the streets.",
      },
    },
  },
  {
    slug: "moodle-tiles-liberacao-exata",
    title: "Moodle Tiles: liberação exata",
    summary: {
      pt: "Banners animados e um script para o Moodle 3.11 com formato Tiles que libera cada seção do curso no dia exato, sem plugin novo nem acesso de administrador.",
      en: "Animated banners and a script for Moodle 3.11 with the Tiles format that unlocks each course section on the exact day, with no new plugin or administrator access.",
    },
    status: "concluido",
    featured: false,
    languages: ["javascript"],
    technologies: ["moodle"],
    links: { repository: "https://github.com/Guilherme-Martins-Dev/moodle-tiles-liberacao-exata" },
    media: {
      image: "/projetos/moodle-banner.webp",
      alt: { pt: "Banner animado de um curso de exemplo, com dados fictícios.", en: "Animated banner of a sample course, with fictional data." },
      gallery: [
        { src: "/projetos/moodle-disciplina.webp", shape: "tela", caption: { pt: "Banner de disciplina, com o prazo de liberação (dados fictícios)", en: "Subject banner with the release date (fictional data)" } },
        { src: "/projetos/moodle-banners.webp", shape: "tela", caption: { pt: "Prévia dos banners de uma sala de exemplo", en: "Preview of the banners of a sample course" } },
      ],
    },
  },
  {
    slug: "portfolio",
    title: "Portfólio",
    summary: {
      pt: "Este site: portfólio pessoal em português e inglês, com cena 3D e animações orientadas à rolagem.",
      en: "This website: a personal portfolio in Portuguese and English, with a 3D scene and scroll-driven animations.",
    },
    status: "em-desenvolvimento",
    featured: false,
    languages: ["typescript"],
    links: { repository: "https://github.com/Guilherme-Martins-Dev/portfolio" },
    media: {
      gallery: [
        { src: "/projetos/portfolio-monitor.webp", shape: "tela", caption: { pt: "Os projetos aparecem no monitor da mesa em 3D", en: "Projects appear on the monitor of the 3D desk" } },
        { src: "/projetos/portfolio-lista.webp", shape: "tela", caption: { pt: "Lista com filtros por situação e tecnologia", en: "List with filters by status and technology" } },
      ],
      image: "/projetos/portfolio.webp",
      alt: {
        pt: "Página inicial deste portfólio, com a mesa em 3D.",
        en: "Home page of this portfolio, with the 3D desk.",
      },
    },
  },
]);
