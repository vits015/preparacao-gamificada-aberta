// Sprites pixel art desenhados em código numa grade 48x48: arquétipos com
// contorno, sombreamento por luz, cores ricas e emblema do assunto.
// Sem imagem externa e sem custo. Cada camada vira um grupo animável no SVG
// (asas, braços, corpo, olhos) para o efeito gif: idle, ataque, dano,
// vitória e derrota.

export type Camada = { nome: string; pixels: [number, number, string][] };
export type Sprite = { largura: number; altura: number; camadas: Camada[] };

const LARG = 48;
const ALT = 48;

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function rng(semente: string) {
  let h = hash(semente) || 1;
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822519);
    h ^= h >>> 13;
    return ((h >>> 0) % 10000) / 10000;
  };
}

type Cor = string | ((x: number, y: number) => string);

class Tela {
  mapa = new Map<string, string>();
  set(x: number, y: number, cor: Cor) {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= LARG || y >= ALT) return;
    this.mapa.set(`${x},${y}`, typeof cor === "function" ? cor(x, y) : cor);
  }
  get(x: number, y: number) { return this.mapa.get(`${x},${y}`); }
  elipse(cx: number, cy: number, rx: number, ry: number, cor: Cor) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const dx = (x - cx) / rx, dy = (y - cy) / ry;
        if (dx * dx + dy * dy <= 1) this.set(x, y, cor);
      }
  }
  ret(x: number, y: number, w: number, h: number, cor: Cor) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, cor);
  }
  retArredondado(x: number, y: number, w: number, h: number, r: number, cor: Cor) {
    for (let j = y; j < y + h; j++)
      for (let i = x; i < x + w; i++) {
        const cx = Math.min(Math.max(i, x + r), x + w - 1 - r);
        const cy = Math.min(Math.max(j, y + r), y + h - 1 - r);
        if ((i - cx) ** 2 + (j - cy) ** 2 <= r * r + r) this.set(i, j, cor);
      }
  }
  linha(x1: number, y1: number, x2: number, y2: number, esp: number, cor: Cor) {
    const passos = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1), 1) * 2;
    for (let i = 0; i <= passos; i++) {
      const t = i / passos;
      this.elipse(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, esp / 2, esp / 2, cor);
    }
  }
  // Curva com espessura que afina (chifre, cauda, tentáculo)
  curva(pontos: [number, number][], espIni: number, espFim: number, cor: Cor) {
    for (let s = 0; s < pontos.length - 1; s++) {
      const [x1, y1] = pontos[s], [x2, y2] = pontos[s + 1];
      const passos = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1), 1) * 2;
      for (let i = 0; i <= passos; i++) {
        const t = i / passos;
        const gt = (s + t) / (pontos.length - 1);
        const esp = espIni + (espFim - espIni) * gt;
        this.elipse(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, esp / 2, esp / 2, cor);
      }
    }
  }
  triangulo(x1: number, y1: number, x2: number, y2: number, x3: number, y3: number, cor: Cor) {
    const minX = Math.floor(Math.min(x1, x2, x3)), maxX = Math.ceil(Math.max(x1, x2, x3));
    const minY = Math.floor(Math.min(y1, y2, y3)), maxY = Math.ceil(Math.max(y1, y2, y3));
    const area = (x2 - x1) * (y3 - y1) - (x3 - x1) * (y2 - y1);
    if (!area) return;
    for (let y = minY; y <= maxY; y++)
      for (let x = minX; x <= maxX; x++) {
        const a = ((x2 - x) * (y3 - y) - (x3 - x) * (y2 - y)) / area;
        const b = ((x3 - x) * (y1 - y) - (x1 - x) * (y3 - y)) / area;
        const c = 1 - a - b;
        if (a >= 0 && b >= 0 && c >= 0) this.set(x, y, cor);
      }
  }
  // Contorno escuro em volta de tudo que já foi desenhado nesta tela
  contorno(cor: string) {
    const novos: [number, number][] = [];
    for (const chave of this.mapa.keys()) {
      const [x, y] = chave.split(",").map(Number);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const)
        if (!this.get(x + dx, y + dy)) novos.push([x + dx, y + dy]);
    }
    for (const [x, y] of novos) if (!this.get(x, y)) this.set(x, y, cor);
  }
  camada(nome: string): Camada {
    return { nome, pixels: [...this.mapa.entries()].map(([k, cor]) => {
      const [x, y] = k.split(",").map(Number);
      return [x, y, cor] as [number, number, string];
    }) };
  }
}

// Sombreamento: luz vindo do canto superior esquerdo
function luz(cx: number, cy: number, rx: number, ry: number, claro: string, base: string, escuro: string): Cor {
  return (x, y) => {
    const t = (x - cx) / rx * 0.55 + (y - cy) / ry * 0.75;
    if (t < -0.55) return claro;
    if (t > 0.62) return escuro;
    return base;
  };
}

// [claro, base, escuro, barriga, detalhe, detalheEscuro, contorno]
const PALETAS: string[][] = [
  ["#c4b5fd", "#8b5cf6", "#6d28d9", "#ede9fe", "#f5b301", "#b45309", "#2e1065"],
  ["#6ee7b7", "#10b981", "#047857", "#d1fae5", "#f59e0b", "#b45309", "#022c22"],
  ["#fca5a5", "#ef4444", "#b91c1c", "#fee2e2", "#fbbf24", "#d97706", "#450a0a"],
  ["#93c5fd", "#3b82f6", "#1d4ed8", "#dbeafe", "#f5b301", "#b45309", "#172554"],
  ["#f9a8d4", "#ec4899", "#be185d", "#fce7f3", "#fde68a", "#d97706", "#500724"],
  ["#fcd34d", "#f59e0b", "#b45309", "#fef3c7", "#ef4444", "#991b1b", "#451a03"],
  ["#67e8f9", "#06b6d4", "#0e7490", "#cffafe", "#f472b6", "#be185d", "#083344"],
  ["#bef264", "#84cc16", "#4d7c0f", "#ecfccb", "#f97316", "#c2410c", "#1a2e05"],
  ["#f0abfc", "#d946ef", "#a21caf", "#fae8ff", "#22d3ee", "#0e7490", "#4a044e"],
  ["#5eead4", "#14b8a6", "#0f766e", "#ccfbf1", "#fb7185", "#be123c", "#042f2e"],
  ["#fdba74", "#f97316", "#c2410c", "#ffedd5", "#38bdf8", "#0369a1", "#431407"],
  ["#a5b4fc", "#6366f1", "#4338ca", "#e0e7ff", "#facc15", "#a16207", "#1e1b4b"],
];

function olho(t: Tela, cx: number, cy: number, r: number, iris: string) {
  t.elipse(cx, cy, r, r * 1.25, "#ffffff");
  t.elipse(cx, cy + r * 0.15, r * 0.62, r * 0.78, iris);
  t.elipse(cx, cy + r * 0.2, r * 0.34, r * 0.45, "#111827");
  t.elipse(cx - r * 0.3, cy - r * 0.35, r * 0.22, r * 0.22, "#ffffff");
  t.set(cx + r * 0.35, cy + r * 0.45, "#ffffff");
}

function bocaAberta(t: Tela, cx: number, cy: number, rx: number, dentes: number) {
  t.elipse(cx, cy, rx, rx * 0.62, "#7f1d1d");
  t.elipse(cx, cy + rx * 0.32, rx * 0.62, rx * 0.3, "#f472b6"); // língua
  for (let i = 0; i < dentes; i++) {
    const x = cx - rx + 1 + (i * (2 * rx - 2)) / Math.max(dentes - 1, 1);
    t.triangulo(x - 1, cy - rx * 0.55, x + 1, cy - rx * 0.55, x, cy - rx * 0.55 + 2.6, "#ffffff");
  }
  // presas laterais
  t.triangulo(cx - rx, cy - 1, cx - rx + 2, cy - 1, cx - rx + 1, cy + 2.4, "#ffffff");
  t.triangulo(cx + rx - 2, cy - 1, cx + rx, cy - 1, cx + rx - 1, cy + 2.4, "#ffffff");
}

// Emblema do assunto desenhado na barriga/testa, a partir do texto da semente
function emblema(t: Tela, cx: number, cy: number, semente: string, cor: string, cor2: string) {
  const s = semente.toLowerCase();
  const tem = (...palavras: string[]) => palavras.some((p) => s.includes(p));
  if (tem("código", "codigo", "programa", "api", "banco", "sql", "software", "dev", "algoritmo", "java", "python", ".net", "delphi", "angular", "web")) {
    // </> 
    t.linha(cx - 4, cy - 3, cx - 6, cy, 1.6, cor); t.linha(cx - 6, cy, cx - 4, cy + 3, 1.6, cor);
    t.linha(cx + 4, cy - 3, cx + 6, cy, 1.6, cor); t.linha(cx + 6, cy, cx + 4, cy + 3, 1.6, cor);
    t.linha(cx + 1, cy - 4, cx - 1, cy + 4, 1.6, cor2);
  } else if (tem("reprodu", "célula", "celula", "dna", "biolog", "feto", "genét", "genet", "corpo", "saúde", "saude", "anatomia")) {
    // hélice de DNA
    for (let i = 0; i <= 8; i++) {
      const y = cy - 4 + i;
      const dx = Math.sin((i / 8) * Math.PI * 2) * 3;
      t.elipse(cx + dx, y, 1, 1, cor);
      t.elipse(cx - dx, y, 1, 1, cor2);
      if (i % 2 === 0) t.linha(cx - dx, y, cx + dx, y, 0.8, cor);
    }
  } else if (tem("dinheiro", "financ", "invest", "venda", "marketing", "negócio", "negocio", "economia", "contab")) {
    t.elipse(cx, cy, 4, 4, cor); t.elipse(cx, cy, 3, 3, cor2);
    t.ret(cx, cy - 2, 1, 5, cor); t.ret(cx - 1, cy - 2, 3, 1, cor); t.ret(cx - 1, cy + 1, 3, 1, cor);
  } else if (tem("música", "musica", "som", "violão", "guitarra", "piano")) {
    t.elipse(cx - 2, cy + 3, 2, 1.6, cor); t.ret(cx, cy - 4, 1, 7, cor);
    t.triangulo(cx, cy - 4, cx + 4, cy - 3, cx, cy, cor2);
  } else if (tem("planta", "fotossíntese", "fotossintese", "natureza", "folha", "árvore", "arvore")) {
    t.elipse(cx, cy - 1, 3, 4, cor); t.linha(cx, cy + 4, cx, cy - 4, 1, cor2);
    t.linha(cx, cy, cx + 2, cy - 2, 0.8, cor2); t.linha(cx, cy + 1, cx - 2, cy - 1, 0.8, cor2);
  } else if (tem("quím", "quim", "frasco", "laborat", "molécula", "molecula", "átomo", "atomo", "física", "fisica")) {
    t.ret(cx - 1, cy - 5, 3, 2, cor2);
    t.triangulo(cx - 1, cy - 3, cx + 2, cy - 3, cx + 4, cy + 4, cor);
    t.triangulo(cx - 1, cy - 3, cx - 4, cy + 4, cx + 4, cy + 4, cor);
    t.elipse(cx - 1, cy + 2, 1, 1, "#ffffff"); t.elipse(cx + 2, cy + 1, 0.8, 0.8, "#ffffff");
  } else if (tem("livro", "história", "historia", "leitura", "português", "portugues", "literatura", "redação", "redacao")) {
    t.ret(cx - 4, cy - 3, 4, 7, cor); t.ret(cx + 1, cy - 3, 4, 7, cor2);
    t.ret(cx, cy - 3, 1, 7, "#ffffff");
    t.ret(cx - 3, cy - 1, 2, 1, "#ffffff"); t.ret(cx + 2, cy - 1, 2, 1, "#ffffff");
  } else if (tem("engrenagem", "máquina", "maquina", "mecân", "mecan", "motor", "indústria", "industria")) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      t.elipse(cx + Math.cos(a) * 4, cy + Math.sin(a) * 4, 1.2, 1.2, cor);
    }
    t.elipse(cx, cy, 3.4, 3.4, cor); t.elipse(cx, cy, 1.6, 1.6, cor2);
  } else if (tem("espaço", "espaco", "estrela", "planeta", "astronom", "universo", "lua")) {
    t.triangulo(cx, cy - 5, cx - 1.6, cy - 1, cx + 1.6, cy - 1, cor);
    t.triangulo(cx - 5, cy - 1, cx + 5, cy - 1, cx, cy + 2, cor);
    t.triangulo(cx - 3, cy + 4, cx, cy + 1, cx - 1, cy + 5, cor);
    t.triangulo(cx + 3, cy + 4, cx, cy + 1, cx + 1, cy + 5, cor2);
  } else if (tem("fogo", "chama", "calor", "energia", "raio", "elétr", "eletr")) {
    t.triangulo(cx + 1, cy - 5, cx - 3, cy + 1, cx, cy + 1, cor);
    t.triangulo(cx, cy + 1, cx + 3, cy + 1, cx - 1, cy + 5, cor2);
  } else if (tem("água", "agua", "mar", "oceano", "rio", "chuva")) {
    t.triangulo(cx, cy - 5, cx - 3, cy + 1, cx + 3, cy + 1, cor);
    t.elipse(cx, cy + 2, 3.2, 2.6, cor); t.elipse(cx - 1, cy + 1, 1, 1.4, "#ffffff");
  } else if (tem("matemát", "matemat", "número", "numero", "cálculo", "calculo", "geometr", "álgebra", "algebra")) {
    // π
    t.ret(cx - 4, cy - 4, 9, 2, cor);
    t.ret(cx - 3, cy - 2, 2, 6, cor); t.ret(cx + 2, cy - 2, 2, 6, cor2);
  } else {
    // estrela genérica do tema
    t.triangulo(cx, cy - 4, cx - 1.4, cy - 1, cx + 1.4, cy - 1, cor);
    t.triangulo(cx - 4, cy - 1, cx + 4, cy - 1, cx, cy + 2, cor);
    t.triangulo(cx - 2.4, cy + 3.4, cx, cy + 1, cx - 0.8, cy + 4, cor2);
    t.triangulo(cx + 2.4, cy + 3.4, cx, cy + 1, cx + 0.8, cy + 4, cor2);
  }
}

export function spriteMonstro(semente: string, chefe = false): Sprite {
  const r = rng(semente + (chefe ? "|chefe" : ""));
  const pal = PALETAS[Math.floor(r() * PALETAS.length)];
  const [claro, base, escuro, barriga, detalhe, detalheEscuro, contorno] = pal;
  const arquetipo = Math.floor(r() * 6); // 0 dragão 1 slime 2 olho 3 cogumelo 4 robô 5 fantasma
  const iris = ["#dc2626", "#7c3aed", "#0891b2", "#d97706", "#db2777"][Math.floor(r() * 5)];

  const tras = new Tela();   // asas/cauda/tentáculos
  const bracoE = new Tela();
  const bracoD = new Tela();
  const corpo = new Tela();
  const olhosT = new Tela();

  // sombra no chão
  corpo.elipse(24, 45, 13, 2.4, "rgba(0,0,0,0.28)");

  const corpoLuz = luz(24, 29, 13, 15, claro, base, escuro);

  if (arquetipo === 0) {
    // asas de dragão com membrana e ossos
    for (const lado of [-1, 1]) {
      const x0 = 24 + lado * 9;
      tras.triangulo(x0, 22, x0 + lado * 13, 8, x0 + lado * 12, 20, detalheEscuro);
      tras.triangulo(x0, 24, x0 + lado * 12, 20, x0 + lado * 8, 27, detalhe);
      tras.triangulo(x0, 26, x0 + lado * 8, 27, x0 + lado * 3, 30, detalheEscuro);
      tras.linha(x0, 22, x0 + lado * 13, 8, 2, escuro);
      tras.linha(x0, 24, x0 + lado * 12, 20, 1.6, escuro);
    }
    // cauda
    tras.curva([[33, 38], [41, 40], [45, 34]], 6, 2.5, corpoLuz);
    tras.triangulo(45, 30, 41, 36, 47, 37, detalhe);
  }
  if (arquetipo === 2) {
    // tentáculos com ventosas
    for (const dx of [-11, -6, 0, 6, 11]) {
      tras.curva([[24 + dx, 38], [24 + dx * 1.25, 43], [24 + dx * 1.45, 41]], 4.5, 2, corpoLuz);
      tras.elipse(24 + dx * 1.25, 42, 1.2, 1.2, barriga);
    }
  }
  if (arquetipo === 5) {
    // cauda de fantasma ondulada
    for (const dx of [-9, -4.5, 0, 4.5, 9])
      tras.triangulo(24 + dx - 2.6, 38, 24 + dx + 2.6, 38, 24 + dx, 45, corpoLuz);
  }

  // pés com garras (menos slime/fantasma/olho)
  if (![1, 2, 5].includes(arquetipo)) {
    for (const lado of [-1, 1]) {
      corpo.elipse(24 + lado * 7.5, 42.5, 5, 3, luz(24 + lado * 7.5, 42, 5, 3, base, escuro, contorno));
      for (const g of [-3, 0, 3])
        corpo.triangulo(24 + lado * 7.5 + g - 1, 44, 24 + lado * 7.5 + g + 1, 44, 24 + lado * 7.5 + g, 46.4, "#fef9c3");
    }
  }

  // corpo principal por arquétipo
  if (arquetipo === 1) {
    // slime: cúpula gelatinosa com pingos
    corpo.elipse(24, 32, 15, 12.5, corpoLuz);
    corpo.elipse(15, 41, 4, 3.4, corpoLuz);
    corpo.elipse(33, 41, 4.4, 3.8, corpoLuz);
    corpo.elipse(24, 43, 6, 2.6, corpoLuz);
    corpo.elipse(17, 23, 4.5, 2.6, "rgba(255,255,255,0.55)"); // brilho gelatinoso
    corpo.elipse(31, 30, 1.8, 1.8, "rgba(255,255,255,0.4)");  // bolhas
    corpo.elipse(15, 34, 1.3, 1.3, "rgba(255,255,255,0.4)");
    corpo.elipse(35, 37, 1.1, 1.1, "rgba(255,255,255,0.35)");
  } else if (arquetipo === 3) {
    // cogumelo: caule creme + chapéu pintado
    corpo.elipse(24, 34, 10.5, 10, luz(24, 34, 10, 10, "#fff7ed", "#fde8c8", "#e7c491"));
    corpo.elipse(24, 19, 16, 9.5, luz(24, 19, 16, 9.5, claro, base, escuro));
    corpo.ret(8, 19, 33, 2, escuro);
    for (const [x, y, raio] of [[15, 15, 3], [26, 12.5, 3.6], [35, 16, 2.6], [21, 18, 2], [31, 20, 1.7]] as const)
      corpo.elipse(x, y, raio, raio * 0.75, "#fff7ed");
  } else if (arquetipo === 4) {
    // robô: caixa arredondada metálica
    const metal = luz(24, 29, 13, 15, "#e2e8f0", "#94a3b8", "#64748b");
    corpo.retArredondado(11, 14, 27, 29, 7, metal);
    corpo.retArredondado(14, 17, 21, 15, 5, "#0f172a"); // tela do rosto
    corpo.retArredondado(17, 35, 15, 6, 2, "#334155");  // painel
    corpo.elipse(20, 38, 1.6, 1.6, detalhe);
    corpo.elipse(24.5, 38, 1.6, 1.6, "#22c55e");
    corpo.elipse(29, 38, 1.6, 1.6, "#ef4444");
    // orelhas/discos e antena
    corpo.elipse(10, 24, 2.6, 4, detalhe); corpo.elipse(38, 24, 2.6, 4, detalhe);
    if (!chefe) {
      corpo.ret(23, 6, 2, 8, "#64748b");
      corpo.elipse(24, 5, 3, 3, detalhe); corpo.elipse(23, 4, 1.1, 1.1, "#ffffff");
    }
  } else if (arquetipo === 5) {
    // fantasma: lençol com topo redondo
    corpo.elipse(24, 26, 13.5, 15, luz(24, 26, 13, 15, "#ffffff", claro, base));
    corpo.ret(11, 26, 27, 13, luz(24, 32, 13, 10, claro, claro, base));
  } else {
    // dragão / olho: corpo chibi redondo
    corpo.elipse(24, 29, 13.5, 15, corpoLuz);
    // manchas nas laterais
    corpo.elipse(14.5, 24, 2.4, 3.2, escuro);
    corpo.elipse(34, 27, 2, 2.8, escuro);
    corpo.elipse(15.5, 34, 1.8, 2.4, claro);
    // barriga segmentada
    corpo.elipse(24, 35.5, 7.6, 8, luz(24, 35, 7.6, 8, "#ffffff", barriga, claro));
    for (const y of [31.5, 35, 38.5]) corpo.linha(18.5, y, 29.5, y, 1, claro);
  }

  // braços com garras / pinças / luvas
  const braco = (t: Tela, lado: number) => {
    if (arquetipo === 4) {
      t.curva([[24 + lado * 13, 27], [24 + lado * 18, 32], [24 + lado * 17, 38]], 4.5, 3.5, "#94a3b8");
      t.elipse(24 + lado * 17, 39, 3.4, 3.4, detalhe);
      t.triangulo(24 + lado * 15, 41, 24 + lado * 17, 41, 24 + lado * 15.4, 44, "#e2e8f0");
      t.triangulo(24 + lado * 17, 41, 24 + lado * 19.4, 41, 24 + lado * 19, 44, "#e2e8f0");
    } else if (arquetipo === 1 || arquetipo === 5) {
      t.curva([[24 + lado * 12, 33], [24 + lado * 17, 36], [24 + lado * 18, 32]], 5, 3.4, corpoLuz);
    } else if (arquetipo !== 2) {
      const esp = arquetipo === 3 ? 4.2 : 6;
      t.curva([[24 + lado * 12, 28], [24 + lado * 17.5, 33], [24 + lado * 16.5, 39]], esp, esp - 1.4, arquetipo === 3 ? escuro : corpoLuz);
      for (const g of [-2.4, 0, 2.4])
        t.triangulo(24 + lado * 16.5 + g - 1, 40.5, 24 + lado * 16.5 + g + 1, 40.5, 24 + lado * 16.5 + g, 43.4, "#fef9c3");
    }
  };
  braco(bracoE, -1); braco(bracoD, 1);

  // topo da cabeça: chifres / orelhas / antenas / coroa do chefão
  if (arquetipo === 0 || arquetipo === 2) {
    for (const lado of [-1, 1]) {
      corpo.curva([[24 + lado * 8, 17], [24 + lado * 12, 10], [24 + lado * 11, 4]], 5, 1.6,
        luz(24 + lado * 10, 10, 4, 7, "#fef9c3", detalhe, detalheEscuro));
      corpo.triangulo(24 + lado * 11, 20, 24 + lado * 16, 15, 24 + lado * 12.5, 24, escuro); // orelha
      corpo.triangulo(24 + lado * 12, 20.4, 24 + lado * 14.6, 17.4, 24 + lado * 12.6, 22.6, "#f9a8d4");
    }
    // crista de espinhos
    for (const [x, y] of [[20, 13.5], [24, 12.5], [28, 13.5]] as const)
      corpo.triangulo(x - 2.2, y + 2, x + 2.2, y + 2, x, y - 3.4, detalhe);
  } else if (arquetipo === 1) {
    corpo.curva([[24, 20], [23, 14], [26, 11]], 3.4, 2, claro); // brotinho do slime
    corpo.elipse(27.5, 10.5, 3, 2, detalhe);
    corpo.elipse(21.5, 12, 2.4, 1.6, detalhe);
  } else if (arquetipo === 5) {
    for (const lado of [-1, 1]) {
      corpo.triangulo(24 + lado * 9, 15, 24 + lado * 14, 8, 24 + lado * 13, 18, claro);
      corpo.triangulo(24 + lado * 10.4, 15, 24 + lado * 12.8, 11, 24 + lado * 12.4, 16.6, "#f9a8d4");
    }
  }
  if (chefe) {
    const dy = arquetipo === 1 ? 10 : arquetipo === 3 ? -3.5 : arquetipo === 4 ? -2 : 0;
    corpo.ret(15, 6 + dy, 19, 4, "#f5b301");
    for (const x of [15, 21, 27, 33]) corpo.triangulo(x, 6 + dy, x + 4, 6 + dy, x + 2, 1.5 + dy, "#f5b301");
    corpo.elipse(24, 8 + dy, 2, 2, "#dc2626");
    corpo.elipse(18.5, 8 + dy, 1.4, 1.4, "#22d3ee");
    corpo.elipse(29.5, 8 + dy, 1.4, 1.4, "#22c55e");
    corpo.ret(15, 9 + dy, 19, 1.4, "#b45309");
  }

  // rosto
  if (arquetipo === 2) {
    olho(olhosT, 24, 25, 7.5, iris); // olho gigante
    corpo.linha(17, 16.5, 22, 18.5, 2.2, contorno); // sobrancelha brava
    corpo.linha(31, 16.5, 26, 18.5, 2.2, contorno);
    bocaAberta(corpo, 24, 37.5, 5.5, 4);
  } else if (arquetipo === 4) {
    olho(olhosT, 19.5, 24, 2.6, detalhe);
    olho(olhosT, 28.5, 24, 2.6, detalhe);
    corpo.ret(20, 29, 9, 1.6, detalhe); // boca LED
    corpo.ret(21.5, 27.6, 1.4, 1.4, detalhe); corpo.ret(26, 27.6, 1.4, 1.4, detalhe);
  } else {
    const cyOlho = arquetipo === 3 ? 29 : arquetipo === 1 ? 27.5 : 24;
    olho(olhosT, 18.5, cyOlho, 3.1, iris);
    olho(olhosT, 29.5, cyOlho, 3.1, iris);
    corpo.linha(15.5, cyOlho - 5.4, 20.5, cyOlho - 3.8, 2, contorno);
    corpo.linha(32.5, cyOlho - 5.4, 27.5, cyOlho - 3.8, 2, contorno);
    corpo.elipse(14.8, cyOlho + 4.6, 2.6, 1.7, "rgba(244,114,182,0.65)"); // bochechas
    corpo.elipse(33.2, cyOlho + 4.6, 2.6, 1.7, "rgba(244,114,182,0.65)");
    bocaAberta(corpo, 24, cyOlho + 6.8, 5.2, 4);
  }

  // emblema do assunto (barriga ou testa)
  if (arquetipo === 0) emblema(corpo, 24, 39, semente, detalheEscuro, detalhe);
  else if (arquetipo === 3) emblema(corpo, 24, 41, semente, detalheEscuro, detalhe);
  else if (arquetipo === 1 || arquetipo === 5) emblema(corpo, 24, 39.5, semente, detalheEscuro, detalhe);

  tras.contorno(contorno);
  bracoE.contorno(contorno);
  bracoD.contorno(contorno);
  corpo.contorno(contorno);

  return {
    largura: LARG, altura: ALT,
    camadas: [tras.camada("tras"), bracoE.camada("braco-esq"), bracoD.camada("braco-dir"), corpo.camada("corpo"), olhosT.camada("olhos")],
  };
}

export function spriteHeroi(): Sprite {
  const tras = new Tela(), bracoE = new Tela(), bracoD = new Tela(), corpo = new Tela(), olhosT = new Tela();
  const pele = luz(24, 18, 10, 10, "#ffd9b3", "#f2c79b", "#d99a63");
  corpo.elipse(24, 45, 12, 2.4, "rgba(0,0,0,0.28)");
  // pernas e tênis
  corpo.ret(17, 36, 5, 7, "#1e3a5f"); corpo.ret(26, 36, 5, 7, "#1e3a5f");
  corpo.retArredondado(15, 42, 8, 3.4, 1.6, "#dc2626"); corpo.retArredondado(25, 42, 8, 3.4, 1.6, "#dc2626");
  corpo.ret(15, 44.4, 8, 1.2, "#ffffff"); corpo.ret(25, 44.4, 8, 1.2, "#ffffff");
  // moletom
  corpo.retArredondado(14, 25, 21, 13, 4, luz(24, 31, 10, 7, "#60a5fa", "#2563eb", "#1e40af"));
  corpo.ret(20, 33, 9, 4, "#1d4ed8"); // bolso
  emblema(corpo, 24, 29.5, "código", "#f5b301", "#ffffff");
  // braços
  bracoE.curva([[15, 27], [10.5, 32], [11, 38]], 5.4, 4.4, "#1d4ed8");
  bracoE.elipse(11, 39, 2.8, 2.8, pele);
  bracoD.curva([[33, 27], [37.5, 31], [38, 26]], 5.4, 4.4, "#1d4ed8");
  bracoD.elipse(38, 25, 2.8, 2.8, pele);
  // espada de luz na mão direita
  bracoD.linha(38, 25, 43, 10, 3, "#e0f2fe");
  bracoD.linha(38, 25, 43, 10, 1.4, "#ffffff");
  bracoD.linha(35.4, 22.6, 40.6, 24.4, 2.2, "#f5b301");
  bracoD.ret(37, 25, 2.4, 3.4, "#92400e");
  // cabeça chibi grande
  corpo.elipse(24, 16, 11, 10.5, pele);
  corpo.elipse(15.6, 21, 2.6, 1.7, "rgba(244,114,182,0.55)");
  corpo.elipse(32.4, 21, 2.6, 1.7, "rgba(244,114,182,0.55)");
  // cabelo espetado
  for (const [x, y, h] of [[15, 9, 5], [19, 7.5, 6], [24, 7, 6.4], [29, 7.5, 6], [33, 9, 5]] as const)
    corpo.triangulo(x - 3, y + 4, x + 3, y + 4, x, y + 4 - h, "#3b2314");
  corpo.elipse(24, 10.5, 10.6, 4.6, luz(24, 10, 10, 4, "#5b3a1e", "#3b2314", "#241305"));
  // fone de ouvido
  corpo.curva([[14, 15], [15, 6.5], [24, 4.5], [33, 6.5], [34, 15]], 2.6, 2.6, "#111827");
  corpo.retArredondado(11.4, 13, 4.6, 8, 2, "#dc2626");
  corpo.retArredondado(32, 13, 4.6, 8, 2, "#dc2626");
  corpo.elipse(13.7, 17, 1.3, 2.2, "#fca5a5"); corpo.elipse(34.3, 17, 1.3, 2.2, "#fca5a5");
  // óculos + olhos
  olho(olhosT, 19.5, 17.5, 2.5, "#3b2314");
  olho(olhosT, 28.5, 17.5, 2.5, "#3b2314");
  corpo.ret(15.8, 14.6, 7.6, 1.1, "#111827"); corpo.ret(24.6, 14.6, 7.6, 1.1, "#111827");
  corpo.ret(15.8, 14.6, 1.1, 5.8, "#111827"); corpo.ret(31.1, 14.6, 1.1, 5.8, "#111827");
  corpo.ret(15.8, 19.4, 7.6, 1.1, "#111827"); corpo.ret(24.6, 19.4, 7.6, 1.1, "#111827");
  corpo.ret(23.2, 16.2, 1.8, 1.1, "#111827");
  // sorriso confiante
  corpo.curva([[20.5, 23], [24, 25], [27.5, 23]], 1.7, 1.7, "#9a3412");
  tras.contorno("#1c0f08"); bracoE.contorno("#1c0f08"); bracoD.contorno("#1c0f08"); corpo.contorno("#1c0f08");
  return { largura: LARG, altura: ALT, camadas: [tras.camada("tras"), bracoE.camada("braco-esq"), bracoD.camada("braco-dir"), corpo.camada("corpo"), olhosT.camada("olhos")] };
}

export function spriteMestre(): Sprite {
  const tras = new Tela(), bracoE = new Tela(), bracoD = new Tela(), corpo = new Tela(), olhosT = new Tela();
  const pele = luz(24, 16, 10, 9, "#ffd9b3", "#e8b98a", "#c98d54");
  corpo.elipse(24, 45, 12, 2.4, "rgba(0,0,0,0.28)");
  // manto longo
  corpo.triangulo(15, 24, 33, 24, 37, 45, luz(24, 34, 11, 11, "#8b5cf6", "#5b21b6", "#3b0764"));
  corpo.triangulo(15, 24, 11, 45, 37, 45, luz(24, 34, 11, 11, "#8b5cf6", "#5b21b6", "#3b0764"));
  corpo.ret(22.6, 24, 2.8, 21, "#7c3aed");
  corpo.ret(15, 32, 18, 2.4, "#f5b301"); // cinto
  corpo.elipse(24, 33.2, 2, 2, "#dc2626");
  emblema(corpo, 24, 40, "estrela", "#f5b301", "#fde68a");
  // braços nas mangas
  bracoE.curva([[16, 26], [11, 32], [12, 38]], 6, 5, "#4c1d95");
  bracoE.elipse(12, 39, 2.8, 2.8, pele);
  bracoD.curva([[32, 26], [37, 31], [38, 35]], 6, 5, "#4c1d95");
  bracoD.elipse(38, 36, 2.8, 2.8, pele);
  // cajado com cristal
  bracoD.ret(40.4, 12, 2.2, 33, "#92400e");
  bracoD.ret(40.4, 12, 1, 33, "#b45309");
  bracoD.triangulo(41.5, 2.5, 37.6, 9, 41.5, 13, "#22d3ee");
  bracoD.triangulo(41.5, 2.5, 45.4, 9, 41.5, 13, "#0891b2");
  bracoD.elipse(40, 6.5, 1.2, 2, "#ffffff");
  // cabeça
  corpo.elipse(24, 15, 10.5, 9.5, pele);
  // faixa vermelha com nó
  corpo.ret(13.6, 8.6, 20.8, 3.6, luz(24, 10, 10, 2, "#f87171", "#dc2626", "#991b1b"));
  corpo.elipse(24, 10.4, 2, 2, "#f5b301");
  corpo.triangulo(34, 10, 38.5, 8.5, 36, 15, "#b91c1c");
  corpo.triangulo(34, 12, 38, 15, 35, 17.5, "#dc2626");
  // sobrancelhas brancas grossas + olhos sábios
  corpo.linha(16.5, 15, 21.5, 15.8, 2.4, "#f8fafc");
  corpo.linha(31.5, 15, 26.5, 15.8, 2.4, "#f8fafc");
  olho(olhosT, 19.5, 18, 2.3, "#3b2314");
  olho(olhosT, 28.5, 18, 2.3, "#3b2314");
  // barba longa e fofa
  corpo.elipse(24, 24, 9.5, 6.5, luz(24, 24, 9, 6, "#ffffff", "#f1f5f9", "#cbd5e1"));
  corpo.triangulo(16.5, 26, 31.5, 26, 24, 38, luz(24, 30, 8, 6, "#ffffff", "#f1f5f9", "#cbd5e1"));
  corpo.curva([[20, 27], [21, 32], [20.5, 35]], 1.4, 1.4, "#cbd5e1");
  corpo.curva([[28, 27], [27, 32], [27.5, 35]], 1.4, 1.4, "#cbd5e1");
  corpo.elipse(24, 21.6, 2.6, 1.6, "#9a3412"); // boca no meio da barba
  corpo.elipse(24, 20.4, 3.4, 1.4, "#ffffff"); // bigode
  tras.contorno("#1c0f08"); bracoE.contorno("#1c0f08"); bracoD.contorno("#1c0f08"); corpo.contorno("#1c0f08");
  return { largura: LARG, altura: ALT, camadas: [tras.camada("tras"), bracoE.camada("braco-esq"), bracoD.camada("braco-dir"), corpo.camada("corpo"), olhosT.camada("olhos")] };
}
