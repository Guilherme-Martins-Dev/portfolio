import { PROJECT_COLUMN } from "./project-screen";

/**
 * Coluna da direita da tela do projeto: um desenho de carregamento próprio por projeto, em canvas 2D,
 * que termina numa ilustração parada, própria dele. Só traço do que o projeto faz: nenhum
 * número, nome ou dado; os únicos textos são os passos de `flow`, que vêm de `src/content/`.
 */
export type ColumnScene = {
  slug: string;
  flow: readonly string[];
  fontFamily: string;
  /** Opacidade da coluna inteira (revisita). */
  alpha?: number;
};

type Box = { w: number; h: number };
/** `t` vai de 0 a 1; em 1 o desenho está completo. */
type Motif = (context: CanvasRenderingContext2D, t: number, box: Box, flow: readonly string[], fontFamily: string) => void;

const INK = "#e8eefc";
const MUTED = "#7f8db3";
const CYAN = "#4fe3f5";
const SOFT = "rgba(79,227,245,0.1)";
const LINE = "rgba(79,227,245,0.55)";

const clamp = (value: number) => Math.min(1, Math.max(0, value));
/** Andamento de uma parte que vai de `from` a `to`. Entra e sai suave, para o desenho ocupar o tempo todo. */
const part = (t: number, from: number, to: number) => (1 - Math.cos(Math.PI * clamp((t - from) / (to - from)))) / 2;

function rect(context: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, radius = 10, fill = SOFT, stroke = LINE) {
  context.beginPath();
  context.roundRect(x, y, w, h, radius);
  context.fillStyle = fill;
  context.fill();
  context.strokeStyle = stroke;
  context.stroke();
}

function dot(context: CanvasRenderingContext2D, x: number, y: number, radius: number, color = CYAN) {
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fillStyle = color;
  context.fill();
}

/** Traço de A até B, desenhado até a fração `k`. */
function line(context: CanvasRenderingContext2D, ax: number, ay: number, bx: number, by: number, k = 1, color = LINE) {
  if (k <= 0) return;
  context.beginPath();
  context.moveTo(ax, ay);
  context.lineTo(ax + (bx - ax) * k, ay + (by - ay) * k);
  context.strokeStyle = color;
  context.stroke();
}

/** Aparece crescendo a partir do centro. */
function pop(context: CanvasRenderingContext2D, k: number, x: number, y: number, draw: () => void) {
  if (k <= 0) return;
  context.save();
  context.translate(x, y);
  context.scale(k, k);
  context.translate(-x, -y);
  draw();
  context.restore();
}

/** Passo do fluxo escrito junto do desenho, que aparece com ele. */
function caption(context: CanvasRenderingContext2D, k: number, text: string | undefined, x: number, y: number, width: number, fontFamily: string) {
  if (k <= 0 || !text) return;
  context.save();
  context.globalAlpha *= k;
  context.textAlign = "center";
  context.font = `600 36px ${fontFamily}`;
  context.fillStyle = INK;
  context.fillText(text, x, y, width);
  context.restore();
}

/** QR Code real de https://fdc.itia.ia.br/ (versão 2, correção M): um "1" por módulo escuro. */
const QR_ROWS = [
  "1111111011110010001111111",
  "1000001010001110001000001",
  "1011101011110110001011101",
  "1011101001100101101011101",
  "1011101010101010001011101",
  "1000001001101000001000001",
  "1111111010101010101111111",
  "0000000000101100000000000",
  "1001111111101001110010111",
  "1100100100001111000111110",
  "0010011000011101101001001",
  "1001110110011000111101111",
  "1011111010011000101100001",
  "1000100010000111100010010",
  "1110011110011001101011111",
  "1001100101110010010101101",
  "1000011000100101111110110",
  "0000000010111011100010110",
  "1111111010010010101010001",
  "1000001010101111100010010",
  "1011101010001001111110011",
  "1011101011100111101000011",
  "1011101000101101110011111",
  "1000001001000010000110111",
  "1111111011101110110001001",
];

/** O QR se monta, pode ser lido pela câmera, e acende o diagnóstico no telão. */
const qrToScreen: Motif = (context, t, { w, h }, flow, fontFamily) => {
  const side = w * 0.46;
  const x = (w - side) / 2;
  const cell = side / QR_ROWS.length;
  pop(context, part(t, 0, 0.3), w / 2, 10 + side / 2, () => {
    rect(context, x - cell * 2, 10 - cell * 2, side + cell * 4, side + cell * 4, 6, "#ffffff", CYAN);
    context.fillStyle = "#000000";
    QR_ROWS.forEach((row, y) => {
      for (let column = 0; column < row.length; column++)
        if (row[column] === "1") context.fillRect(x + column * cell, 10 + y * cell, cell + 0.5, cell + 0.5);
    });
  });
  caption(context, part(t, 0.2, 0.4), flow[0], w / 2, side + 44, w - 20, fontFamily);
  line(context, w / 2, side + 74, w / 2, h * 0.49, part(t, 0.35, 0.55), CYAN);
  const top = h * 0.5;
  const height = h * 0.3;
  pop(context, part(t, 0.45, 0.7), w / 2, top + height / 2, () => {
    rect(context, 8, top, w - 16, height, 14, "#101a38", CYAN);
    line(context, w / 2, top + height, w / 2, top + height + 40);
    line(context, w / 2 - 80, top + height + 40, w / 2 + 80, top + height + 40);
  });
  // A rede da IA acende dentro do telão, camada por camada.
  const layers = [3, 4, 2];
  const at = (layer: number, node: number): [number, number] => [70 + (layer * (w - 140)) / 2, top + (height * (node + 1)) / (layers[layer] + 1)];
  layers.forEach((nodes, layer) => {
    const k = part(t, 0.6 + layer * 0.11, 0.76 + layer * 0.11);
    for (let node = 0; node < nodes; node++) {
      if (layer > 0) for (let from = 0; from < layers[layer - 1]; from++) line(context, ...at(layer - 1, from), ...at(layer, node), k, "rgba(79,227,245,0.35)");
      if (k > 0) dot(context, ...at(layer, node), 11 * k);
    }
  });
  caption(context, part(t, 0.7, 0.92), flow[1], w / 2, top - 30, w - 20, fontFamily);
  caption(context, part(t, 0.8, 1), flow[2], w / 2, top + height + 76, w - 20, fontFamily);
};

/** Plataforma educacional genérica: capelo e três aulas que se preenchem. */
const lessons: Motif = (context, t, { w, h }) => {
  const cx = w / 2;
  const top = h * 0.2;
  pop(context, part(t, 0, 0.35), cx, top, () => {
    context.beginPath();
    context.moveTo(cx, top - 62);
    context.lineTo(cx + 130, top);
    context.lineTo(cx, top + 62);
    context.lineTo(cx - 130, top);
    context.closePath();
    context.fillStyle = SOFT;
    context.fill();
    context.strokeStyle = CYAN;
    context.stroke();
    line(context, cx - 70, top + 36, cx - 70, top + 94);
    line(context, cx + 70, top + 36, cx + 70, top + 94);
    line(context, cx - 70, top + 94, cx + 70, top + 94);
  });
  for (let row = 0; row < 3; row++) {
    const y = h * 0.45 + row * 96;
    pop(context, part(t, 0.2 + row * 0.15, 0.55 + row * 0.15), cx, y + 36, () => {
      rect(context, 24, y, w - 48, 72, 14);
      dot(context, 62, y + 36, 14, row === 2 ? MUTED : CYAN);
      line(context, 96, y + 28, w - 56, y + 28, 1, INK);
      line(context, 96, y + 48, w - 120, y + 48, 1, MUTED);
    });
  }
};

/** Grafo de ruas: a busca se espalha da origem e um caminho acende. */
const routeGraph: Motif = (context, t, { w, h }) => {
  const nodes: [number, number][] = [];
  for (let row = 0; row < 5; row++) {
    for (let column = 0; column < 4; column++) {
      const jitter = ((row * 13 + column * 29) % 17) - 8;
      nodes.push([44 + (column * (w - 88)) / 3 + jitter * 2, h * 0.14 + row * h * 0.17 - jitter]);
    }
  }
  const at = (row: number, column: number) => nodes[row * 4 + column];
  for (let row = 0; row < 5; row++) {
    for (let column = 0; column < 4; column++) {
      // A frente de busca sai do canto de baixo, à esquerda.
      const reach = (4 - row + column) / 7;
      const k = part(t, reach * 0.5, reach * 0.5 + 0.2);
      const [x, y] = at(row, column);
      if (column < 3) line(context, x, y, ...at(row, column + 1), k, "rgba(127,141,179,0.5)");
      if (row > 0) line(context, x, y, ...at(row - 1, column), k, "rgba(127,141,179,0.5)");
      if (k > 0) dot(context, x, y, 9 * k, MUTED);
    }
  }
  const path = [at(4, 0), at(3, 0), at(3, 1), at(2, 1), at(2, 2), at(1, 2), at(0, 2), at(0, 3)];
  context.save();
  context.lineWidth = 9;
  path.slice(1).forEach((to, index) => {
    const k = part(t, 0.6 + index * 0.045, 0.69 + index * 0.045);
    line(context, ...path[index], ...to, k, CYAN);
  });
  context.restore();
  dot(context, ...path[0], 16);
  if (t > 0.97) dot(context, ...path[path.length - 1], 16);
};

/** Blocos com cadeado que abrem um de cada vez. */
const tiles: Motif = (context, t, { w, h }) => {
  const side = (w - 90) / 2;
  for (let index = 0; index < 6; index++) {
    const x = 30 + (index % 2) * (side + 30);
    const y = h * 0.12 + Math.floor(index / 2) * (side + 30);
    const open = part(t, 0.2 + index * 0.13, 0.34 + index * 0.13);
    const unlocked = index < 4 && open > 0;
    pop(context, part(t, index * 0.04, 0.25 + index * 0.04), x + side / 2, y + side / 2, () => {
      rect(context, x, y, side, side, 16, unlocked ? `rgba(79,227,245,${0.1 + 0.22 * open})` : SOFT, unlocked ? CYAN : LINE);
      const cx = x + side / 2;
      const cy = y + side / 2 + 10;
      context.beginPath();
      context.arc(cx + (unlocked ? 14 * open : 0), cy - 18 - (unlocked ? 8 * open : 0), 20, Math.PI, Math.PI * 2);
      context.strokeStyle = unlocked ? CYAN : MUTED;
      context.stroke();
      rect(context, cx - 28, cy - 18, 56, 44, 8, unlocked ? CYAN : "rgba(127,141,179,0.5)", "transparent");
    });
  }
};

/** A prova passa pela IA e sai como questões de cinco alternativas, nenhuma marcada, dentro do Moodle. */
const examToQuestions: Motif = (context, t, { w, h }, flow, fontFamily) => {
  const cx = w / 2;
  pop(context, part(t, 0, 0.25), cx, 96, () => {
    rect(context, cx - 100, 8, 200, 180, 14);
    for (let row = 0; row < 3; row++) line(context, cx - 66, 46 + row * 28, cx + 66 - row * 24, 46 + row * 28, 1, MUTED);
  });
  caption(context, part(t, 0.1, 0.3), flow[0], cx, 156, 180, fontFamily);
  line(context, cx, 196, cx, h * 0.34, part(t, 0.2, 0.4), CYAN);
  pop(context, part(t, 0.3, 0.5), cx, h * 0.4, () => dot(context, cx, h * 0.4, 44, "rgba(79,227,245,0.22)"));
  caption(context, part(t, 0.35, 0.55), flow[1], cx, h * 0.4, 72, fontFamily);
  line(context, cx, h * 0.4 + 46, cx, h * 0.51, part(t, 0.45, 0.6), CYAN);
  pop(context, part(t, 0.5, 0.7), cx, h * 0.76, () => rect(context, 6, h * 0.52, w - 12, h * 0.47, 18, "rgba(79,227,245,0.05)", CYAN));
  caption(context, part(t, 0.6, 0.8), flow[2], cx, h * 0.52 + 36, w - 40, fontFamily);
  for (let card = 0; card < 2; card++) {
    const y = h * 0.52 + 70 + card * 122;
    const k = part(t, 0.62 + card * 0.18, 0.82 + card * 0.18);
    // Cada questão cai da IA para o lugar.
    pop(context, k, cx, y + 52 - (1 - k) * 160, () => {
      rect(context, 28, y - (1 - k) * 160, w - 56, 104, 12);
      line(context, 54, y + 32 - (1 - k) * 160, w - 80 - card * 40, y + 32 - (1 - k) * 160, 1, INK);
      for (let option = 0; option < 5; option++) {
        context.beginPath();
        context.arc(70 + option * ((w - 140) / 4), y + 72 - (1 - k) * 160, 14, 0, Math.PI * 2);
        context.strokeStyle = CYAN;
        context.stroke();
      }
    });
  }
};

/** Cabeça em anéis de contorno, montada anel a anel, com um ponto de exame. */
const headRings: Motif = (context, t, { w, h }) => {
  const cx = w / 2;
  const cy = h * 0.46;
  const radius = w * 0.4;
  const turn = 0.5 + 0.45 * (1 - part(t, 0, 1));
  for (let ring = 0; ring < 11; ring++) {
    const level = -0.9 + ring * 0.18;
    const k = part(t, ring * 0.05, 0.3 + ring * 0.05);
    if (k <= 0) continue;
    // Mais estreita embaixo, como um crânio.
    const width = radius * Math.sqrt(1 - level * level) * (level > 0.3 ? 1 - (level - 0.3) * 0.35 : 1);
    context.beginPath();
    context.ellipse(cx, cy + level * radius * 1.25, width, width * 0.2, 0, 0, Math.PI * 2 * k);
    context.strokeStyle = LINE;
    context.stroke();
  }
  for (let meridian = 0; meridian < 4; meridian++) {
    const k = part(t, 0.4, 0.8);
    if (k <= 0) continue;
    context.beginPath();
    context.ellipse(cx, cy, radius * Math.abs(Math.cos(turn + meridian * 0.8)), radius * 1.2, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k);
    context.strokeStyle = "rgba(127,141,179,0.45)";
    context.stroke();
  }
  line(context, cx - radius * 0.28, cy + radius * 1.15, cx - radius * 0.28, cy + radius * 1.55, part(t, 0.55, 0.8));
  line(context, cx + radius * 0.28, cy + radius * 1.15, cx + radius * 0.28, cy + radius * 1.55, part(t, 0.55, 0.8));
  const k = part(t, 0.7, 1);
  if (k <= 0) return;
  dot(context, cx + radius * 0.42, cy - radius * 0.38, 13 * k);
  context.beginPath();
  context.arc(cx + radius * 0.42, cy - radius * 0.38, 28 * k, 0, Math.PI * 2);
  context.strokeStyle = CYAN;
  context.stroke();
};

/** Balões no WhatsApp, o chatbot digitando e a conversa virando fileiras do painel de leads. */
const chatToPanel: Motif = (context, t, { w, h }, flow, fontFamily) => {
  caption(context, part(t, 0, 0.2), flow[0], w / 2, 26, w - 20, fontFamily);
  const bubbles: [number, number, number][] = [
    [24, 62, w * 0.66],
    [w - 24 - w * 0.6, 152, w * 0.6],
  ];
  bubbles.forEach(([x, y, width], index) => {
    pop(context, part(t, index * 0.18, 0.22 + index * 0.18), x + width / 2, y + 36, () => {
      rect(context, x, y, width, 72, 34, index === 1 ? "rgba(79,227,245,0.24)" : SOFT);
      line(context, x + 34, y + 36, x + width - 40, y + 36, 1, INK);
    });
  });
  caption(context, part(t, 0.3, 0.45), flow[1], w * 0.72, 276, w * 0.45, fontFamily);
  pop(context, part(t, 0.3, 0.45), 100, 276, () => {
    rect(context, 24, 244, 160, 64, 30);
    for (let i = 0; i < 3; i++) dot(context, 68 + i * 36, 276, 9, t > 0.42 + i * 0.07 ? CYAN : MUTED);
  });
  pop(context, part(t, 0.55, 0.75), w / 2, h * 0.73, () => rect(context, 12, h * 0.48, w - 24, h * 0.51, 16, "#101a38", CYAN));
  caption(context, part(t, 0.65, 0.85), flow[2], w / 2, h * 0.48 + 34, w - 40, fontFamily);
  line(context, 12, h * 0.48 + 66, w - 12, h * 0.48 + 66, part(t, 0.65, 0.85));
  for (let row = 0; row < 4; row++) {
    const y = h * 0.48 + 104 + row * (h * 0.09);
    const k = part(t, 0.7 + row * 0.07, 0.79 + row * 0.07);
    if (k > 0) dot(context, 56, y, 13 * k);
    line(context, 90, y, w - 50, y, k, row % 2 ? MUTED : INK);
  }
};

/** Vista explodida do carro robô: placa, chassi e quatro rodas se encaixam. */
const explodedCar: Motif = (context, t, { w, h }) => {
  const cx = w / 2;
  const cy = h * 0.48;
  /** Projeção isométrica de um retângulo deitado, na altura `lift`. */
  const plate = (width: number, depth: number, lift: number, fill: string) => {
    context.beginPath();
    context.moveTo(cx, cy - depth - lift);
    context.lineTo(cx + width, cy - lift);
    context.lineTo(cx, cy + depth - lift);
    context.lineTo(cx - width, cy - lift);
    context.closePath();
    context.fillStyle = fill;
    context.fill();
    context.strokeStyle = CYAN;
    context.stroke();
  };
  const assemble = part(t, 0.3, 0.9);
  const gap = 1 - assemble;
  const wheels: [number, number][] = [[-1, -0.1], [0.1, 1], [-0.1, -1], [1, 0.1]];
  const wheel = ([x, y]: [number, number]) => {
    const out = 1 + gap * 0.45;
    pop(context, part(t, 0, 0.3), cx + x * 140 * out, cy + y * 100 * out + 20, () => {
      context.beginPath();
      context.ellipse(cx + x * 140 * out, cy + y * 100 * out + 20, 30, 44, -0.45, 0, Math.PI * 2);
      context.fillStyle = "#101a38";
      context.fill();
      context.strokeStyle = INK;
      context.stroke();
      dot(context, cx + x * 140 * out, cy + y * 100 * out + 20, 8);
    });
  };
  wheels.slice(2).forEach(wheel);
  pop(context, part(t, 0.05, 0.35), cx, cy, () => plate(150, 90, 0, SOFT));
  wheels.slice(0, 2).forEach(wheel);
  pop(context, part(t, 0.15, 0.45), cx, cy - 46 - gap * 150, () => {
    plate(84, 50, 46 + gap * 150, "rgba(79,227,245,0.28)");
    for (let pin = 0; pin < 4; pin++) dot(context, cx - 36 + pin * 24, cy - 46 - gap * 150 - 6 + pin * 6, 6, INK);
  });
  for (const x of [-60, 60]) line(context, cx + x, cy - 4, cx + x, cy - 46 - gap * 150 + 10, part(t, 0.3, 0.5), MUTED);
};

/** Rede (servidor, equipamentos) que desce para uma página com os cartões de repositório. */
const networkToPage: Motif = (context, t, { w, h }) => {
  const cx = w / 2;
  const hub: [number, number] = [cx, h * 0.2];
  const peers: [number, number][] = [[58, 46], [w - 58, 46], [58, h * 0.34], [w - 58, h * 0.34]];
  peers.forEach(([x, y], index) => {
    line(context, ...hub, x, y, part(t, 0.1 + index * 0.07, 0.35 + index * 0.07));
    pop(context, part(t, 0.25 + index * 0.07, 0.45 + index * 0.07), x, y, () => {
      rect(context, x - 34, y - 26, 68, 52, 10);
      dot(context, x, y, 8);
    });
  });
  pop(context, part(t, 0, 0.25), ...hub, () => {
    rect(context, cx - 46, hub[1] - 58, 92, 116, 12, "#101a38", CYAN);
    for (let slot = 0; slot < 3; slot++) {
      line(context, cx - 26, hub[1] - 28 + slot * 28, cx + 8, hub[1] - 28 + slot * 28, 1, MUTED);
      dot(context, cx + 24, hub[1] - 28 + slot * 28, 5);
    }
  });
  line(context, cx, hub[1] + 62, cx, h * 0.45, part(t, 0.45, 0.6), CYAN);
  pop(context, part(t, 0.5, 0.75), cx, h * 0.72, () => {
    rect(context, 16, h * 0.46, w - 32, h * 0.5, 16);
    for (let i = 0; i < 3; i++) dot(context, 46 + i * 26, h * 0.46 + 28, 7, MUTED);
    line(context, 16, h * 0.46 + 54, w - 16, h * 0.46 + 54);
    const card = (w - 92) / 2;
    for (let index = 0; index < 4; index++) {
      const x = 36 + (index % 2) * (card + 20);
      const y = h * 0.46 + 76 + Math.floor(index / 2) * 112;
      pop(context, part(t, 0.65 + index * 0.06, 0.82 + index * 0.06), x + card / 2, y + 46, () => {
        rect(context, x, y, card, 92, 10);
        line(context, x + 20, y + 30, x + card - 30, y + 30, 1, INK);
        line(context, x + 20, y + 56, x + card - 54, y + 56, 1, MUTED);
        dot(context, x + 24, y + 76, 7);
      });
    }
  });
};

/** A própria mesa em traço: monitor (com um monitor dentro), notebook e teclado. */
const deskOutline: Motif = (context, t, { w, h }) => {
  pop(context, part(t, 0, 0.35), w * 0.62, h * 0.34, () => {
    rect(context, w * 0.3, h * 0.2, w * 0.64, h * 0.22, 8);
    rect(context, w * 0.52, h * 0.26, w * 0.3, h * 0.1, 4);
    line(context, w * 0.62, h * 0.42, w * 0.62, h * 0.52);
  });
  pop(context, part(t, 0.25, 0.6), w * 0.25, h * 0.48, () => {
    rect(context, w * 0.08, h * 0.38, w * 0.36, h * 0.14, 8, "#101a38", CYAN);
    line(context, w * 0.03, h * 0.54, w * 0.5, h * 0.54);
  });
  pop(context, part(t, 0.5, 0.85), w * 0.4, h * 0.62, () => {
    rect(context, w * 0.1, h * 0.59, w * 0.46, h * 0.06, 6);
    rect(context, w * 0.64, h * 0.59, w * 0.1, h * 0.06, 14);
  });
  line(context, w * 0.02, h * 0.68, w * 0.98, h * 0.68, part(t, 0.6, 1), CYAN);
};

/** Projeto sem desenho próprio: uma moldura que se monta. */
export const genericMotif: Motif = (context, t, { w, h }) => {
  pop(context, part(t, 0, 0.5), w / 2, h / 2, () => rect(context, 24, h * 0.25, w - 48, h * 0.5, 16));
  for (let row = 0; row < 4; row++) line(context, 60, h * 0.36 + row * 56, w - 60 - (row % 2) * 60, h * 0.36 + row * 56, part(t, 0.3 + row * 0.12, 0.6 + row * 0.12));
};

export const MOTIFS: Record<string, Motif> = {
  "ai-discovery": qrToScreen,
  "biblioteca-itia": lessons,
  "mapa-rota-tonton": routeGraph,
  "moodle-tiles-liberacao-exata": tiles,
  questum: examToQuestions,
  "neurosim-3d": headRings,
  "chatbot-whatsapp-lead-intelligence": chatToPanel,
  "bancada-4wd": explodedCar,
  "portfolio-forevit": networkToPage,
  portfolio: deskOutline,
};

/** Os passos do fluxo em caixas ligadas por setas, de cima para baixo. */
function drawFlow(context: CanvasRenderingContext2D, flow: readonly string[], { w, h }: Box, fontFamily: string) {
  const gap = 64;
  const boxHeight = Math.min(130, (h - 20 - gap * (flow.length - 1)) / flow.length);
  context.textAlign = "center";
  context.font = `600 44px ${fontFamily}`;
  flow.forEach((step, index) => {
    const top = 4 + index * (boxHeight + gap);
    if (index > 0) {
      line(context, w / 2, top - gap + 10, w / 2, top - 12, 1, CYAN);
      line(context, w / 2 - 12, top - 26, w / 2, top - 12, 1, CYAN);
      line(context, w / 2 + 12, top - 26, w / 2, top - 12, 1, CYAN);
    }
    rect(context, 4, top, w - 8, boxHeight, 18, "rgba(79,227,245,0.08)");
    context.fillStyle = INK;
    context.fillText(step, w / 2, top + boxHeight / 2 + 2, w - 36);
  });
}

/** Desenha a coluna no instante `t` (0 a 1). Projeto sem desenho próprio termina no fluxo, se tiver um. */
export function drawColumn(context: CanvasRenderingContext2D, box: Box, { slug, flow, fontFamily, alpha = 1 }: ColumnScene, t: number) {
  context.clearRect(0, 0, box.w, box.h);
  context.globalAlpha = alpha;
  context.lineWidth = 3;
  context.lineCap = "round";
  context.textBaseline = "middle";
  const motif = MOTIFS[slug];
  if (motif) return motif(context, t, box, flow, fontFamily);
  if (flow.length === 0 || t < 1) return genericMotif(context, t, box, flow, fontFamily);
  drawFlow(context, flow, box, fontFamily);
}

/** Tamanho do canvas da coluna, na mesma densidade da textura da tela (1536 px de largura). */
export const columnSize = (screenWidth: number, aspect: number): Box => ({
  w: Math.round(screenWidth * PROJECT_COLUMN.w),
  h: Math.round((screenWidth / aspect) * PROJECT_COLUMN.h),
});
