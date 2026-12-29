// Trilha sonora chiptune + efeitos sonoros via WebAudio, gerados em código
// (sem arquivos de áudio, sem custo). O navegador só libera áudio após uma
// interação do usuário: tudo aqui é preguiçoso e só nasce no primeiro clique.

type Variante = "portal" | "mapa" | "treino" | "batalha";

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let musicaGain: GainNode | null = null;
let timerMusica: number | null = null;
let varianteAtual: Variante | null = null;
let passo = 0;
let abaixada = false;

// Preferências SEPARADAS: música e efeitos ligam/desligam independentes,
// salvas no navegador. A chave antiga (som geral) vale como ponto de partida.
const CHAVE_ANTIGA = "preparacao-som-ligado";
const CHAVE_MUSICA = "preparacao-musica-ligada";
const CHAVE_EFEITOS = "preparacao-efeitos-ligados";

function preferencia(chave: string): boolean {
  if (typeof window === "undefined") return false;
  const v = window.localStorage.getItem(chave);
  if (v !== null) return v !== "nao";
  return window.localStorage.getItem(CHAVE_ANTIGA) !== "nao";
}

export function musicaLigada(): boolean { return preferencia(CHAVE_MUSICA); }
export function efeitosLigados(): boolean { return preferencia(CHAVE_EFEITOS); }
// Compatibilidade: "som" geral = qualquer um dos dois ligado
export function somLigado(): boolean { return musicaLigada() || efeitosLigados(); }

export function definirMusica(ligada: boolean) {
  window.localStorage.setItem(CHAVE_MUSICA, ligada ? "sim" : "nao");
  if (!ligada) pararMusica(true); // mantém a variante: religar retoma a trilha da tela
  else if (varianteAtual) tocarMusica(varianteAtual, true);
}

export function definirEfeitos(ligados: boolean) {
  window.localStorage.setItem(CHAVE_EFEITOS, ligados ? "sim" : "nao");
  // Não mexe na música: os dois são independentes.
}

export function definirSom(ligado: boolean) {
  definirMusica(ligado);
  definirEfeitos(ligado);
}

function garantirCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);
    musicaGain = ctx.createGain();
    musicaGain.gain.value = 0.16;
    musicaGain.connect(master);
  }
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}

// Chamar em qualquer clique/toque: destrava o áudio do navegador.
export function destravarSom() {
  if (musicaLigada() || efeitosLigados()) garantirCtx();
}

function nota(freq: number, dur: number, tipo: OscillatorType, vol: number, quando = 0, destino?: GainNode) {
  const c = garantirCtx();
  if (!c || !master) return;
  const t = c.currentTime + quando;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = tipo;
  osc.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(destino || master);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function desliza(de: number, para: number, dur: number, tipo: OscillatorType, vol: number, quando = 0) {
  const c = garantirCtx();
  if (!c || !master) return;
  const t = c.currentTime + quando;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = tipo;
  osc.frequency.setValueAtTime(de, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, para), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

// ---- Trilha: loops chiptune por tela (melodia + baixo) ----
const TRILHAS: Record<Variante, { bpm: number; melodia: number[]; baixo: number[] }> = {
  // Lá menor aventureiro
  portal: {
    bpm: 112,
    melodia: [440, 0, 523.25, 659.25, 0, 587.33, 523.25, 0, 440, 0, 392, 440, 523.25, 0, 0, 0,
              349.23, 0, 440, 523.25, 0, 493.88, 440, 0, 392, 0, 329.63, 392, 440, 0, 0, 0],
    baixo: [110, 0, 110, 0, 130.81, 0, 130.81, 0, 87.31, 0, 87.31, 0, 98, 0, 98, 0],
  },
  // Dó maior explorador
  mapa: {
    bpm: 124,
    melodia: [523.25, 0, 659.25, 783.99, 0, 659.25, 587.33, 0, 523.25, 0, 587.33, 659.25, 783.99, 0, 0, 0,
              880, 0, 783.99, 659.25, 0, 587.33, 659.25, 0, 523.25, 0, 493.88, 523.25, 587.33, 0, 0, 0],
    baixo: [130.81, 0, 196, 0, 174.61, 0, 196, 0, 130.81, 0, 196, 0, 146.83, 0, 196, 0],
  },
  // Calmo de estudo
  treino: {
    bpm: 92,
    melodia: [392, 0, 0, 493.88, 0, 0, 587.33, 0, 493.88, 0, 0, 440, 0, 0, 0, 0,
              349.23, 0, 0, 440, 0, 0, 523.25, 0, 440, 0, 0, 392, 0, 0, 0, 0],
    baixo: [98, 0, 0, 0, 110, 0, 0, 0, 87.31, 0, 0, 0, 98, 0, 0, 0],
  },
  // Tenso de batalha
  batalha: {
    bpm: 148,
    melodia: [220, 220, 0, 261.63, 220, 0, 196, 220, 233.08, 0, 220, 0, 164.81, 0, 196, 0,
              220, 220, 0, 261.63, 329.63, 0, 311.13, 293.66, 261.63, 0, 246.94, 0, 220, 0, 0, 0],
    baixo: [55, 55, 0, 55, 65.41, 0, 55, 0, 58.27, 0, 55, 0, 41.2, 0, 49, 0],
  },
};

export function tocarMusica(variante: Variante, forcar = false) {
  varianteAtual = variante;
  if (!musicaLigada()) return;
  if (timerMusica !== null && !forcar && passo >= 0 && (tocarMusica as any)._v === variante) return;
  pararMusica(true);
  varianteAtual = variante;
  (tocarMusica as any)._v = variante;
  const c = garantirCtx();
  if (!c || !musicaGain) return;
  const trilha = TRILHAS[variante];
  const durPasso = 60 / trilha.bpm / 2; // colcheias
  passo = 0;
  const tocarPasso = () => {
    if (!musicaLigada() || !musicaGain) return;
    const m = trilha.melodia[passo % trilha.melodia.length];
    const b = trilha.baixo[passo % trilha.baixo.length];
    if (m) nota(m, durPasso * 0.92, "square", 0.5, 0, musicaGain);
    if (b) nota(b, durPasso * 0.95, "triangle", 0.9, 0, musicaGain);
    passo++;
  };
  tocarPasso();
  timerMusica = window.setInterval(tocarPasso, durPasso * 1000);
}

export function pararMusica(manterVariante = false) {
  if (timerMusica !== null) {
    window.clearInterval(timerMusica);
    timerMusica = null;
  }
  if (!manterVariante) varianteAtual = null;
}

// Abaixa a trilha enquanto a narração toca.
export function abaixarMusica(abaixar: boolean) {
  abaixada = abaixar;
  if (ctx && musicaGain) {
    musicaGain.gain.linearRampToValueAtTime(abaixar ? 0.04 : 0.16, ctx.currentTime + 0.3);
  }
}
export const musicaAbaixada = () => abaixada;

// ---- Efeitos por interação ----
export type Efeito =
  | "clique" | "abrir" | "virar" | "enviar" | "acerto" | "erro" | "dano"
  | "espada" | "vitoria" | "derrota" | "xp" | "monstro" | "mestre" | "gerando";

export function efeito(nome: Efeito, semente = "") {
  if (!efeitosLigados()) return;
  garantirCtx();
  switch (nome) {
    case "clique": nota(660, 0.07, "square", 0.12); break;
    case "abrir": nota(523.25, 0.09, "square", 0.12); nota(783.99, 0.12, "square", 0.12, 0.07); break;
    case "virar": desliza(300, 700, 0.14, "sine", 0.16); break;
    case "enviar": desliza(500, 1000, 0.16, "sine", 0.16); break;
    case "acerto": [523.25, 659.25, 783.99].forEach((f, i) => nota(f, 0.16, "square", 0.16, i * 0.08)); break;
    case "erro": desliza(220, 110, 0.28, "sawtooth", 0.14); break;
    case "espada": desliza(1400, 300, 0.14, "sawtooth", 0.12); nota(180, 0.12, "square", 0.18, 0.1); break;
    case "dano": desliza(160, 60, 0.3, "sawtooth", 0.22); nota(90, 0.25, "square", 0.2, 0.03); break;
    case "vitoria": [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => nota(f, 0.28, "square", 0.18, i * 0.13)); break;
    case "derrota": [392, 349.23, 311.13, 261.63].forEach((f, i) => nota(f, 0.32, "triangle", 0.2, i * 0.18)); break;
    case "xp": nota(987.77, 0.1, "sine", 0.18); nota(1318.5, 0.18, "sine", 0.18, 0.08); break;
    case "mestre": nota(329.63, 0.2, "sine", 0.18); nota(493.88, 0.3, "sine", 0.16, 0.12); break;
    case "gerando": [440, 554.37, 659.25].forEach((f, i) => nota(f, 0.14, "sine", 0.14, i * 0.1)); break;
    case "monstro": {
      // Rosnado com tom próprio de cada monstro (semente = nome).
      let h = 0;
      for (let i = 0; i < semente.length; i++) h = (h * 31 + semente.charCodeAt(i)) >>> 0;
      const base = 70 + (h % 90);
      desliza(base * 1.6, base, 0.32, "sawtooth", 0.16);
      desliza(base * 1.2, base * 0.8, 0.3, "square", 0.1, 0.1);
      break;
    }
  }
}
