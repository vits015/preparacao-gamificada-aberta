"use client";
// Personagens animados estilo gif, desenhados em SVG pixel/chibi em código
// (sem imagem paga, sem arquivo externo). Cada monstro nasce de uma semente
// (nome + habilidade + assunto): cor, chifres, olhos, corpo e acessório
// mudam por missão, então nenhum monstro é igual ao outro.
import { efeito } from "@/lib/som";

export type EstadoPersonagem = "idle" | "atacando" | "dano" | "vitoria" | "derrota";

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

const PALETAS: [string, string, string][] = [
  ["#7c3aed", "#a78bfa", "#f5b301"], ["#059669", "#34d399", "#fde68a"],
  ["#dc2626", "#f87171", "#fde68a"], ["#2563eb", "#60a5fa", "#f5b301"],
  ["#db2777", "#f472b6", "#fde68a"], ["#d97706", "#fbbf24", "#7c2d12"],
  ["#0891b2", "#22d3ee", "#f5b301"], ["#65a30d", "#a3e635", "#fef9c3"],
  ["#9333ea", "#e879f9", "#22d3ee"], ["#0f766e", "#2dd4bf", "#fda4af"],
];

function Pixel({ x, y, w = 1, h = 1, cor }: { x: number; y: number; w?: number; h?: number; cor: string }) {
  return <rect x={x} y={y} width={w} height={h} fill={cor} />;
}

// Herói programador chibi: fone, óculos, notebook, espada de luz.
export function Heroi({ estado = "idle", tamanho = 120 }: { estado?: EstadoPersonagem; tamanho?: number }) {
  return (
    <svg className={`personagem heroi estado-${estado}`} width={tamanho} height={tamanho} viewBox="0 0 24 24" shapeRendering="crispEdges" role="img" aria-label="Herói programador">
      <g className="corpo">
        {/* pernas e botas */}
        <Pixel x={9} y={19} w={2} h={3} cor="#1e3a5f" /><Pixel x={13} y={19} w={2} h={3} cor="#1e3a5f" />
        <Pixel x={8} y={22} w={3} h={1} cor="#111827" /><Pixel x={13} y={22} w={3} h={1} cor="#111827" />
        {/* tronco */}
        <Pixel x={8} y={13} w={8} h={6} cor="#2563eb" />
        <Pixel x={11} y={14} w={2} h={2} cor="#f5b301" />
        {/* braços */}
        <g className="braco-esq"><Pixel x={6} y={13} w={2} h={5} cor="#1d4ed8" /><Pixel x={6} y={18} w={2} h={1} cor="#f2c79b" /></g>
        <g className="braco-dir">
          <Pixel x={16} y={13} w={2} h={5} cor="#1d4ed8" /><Pixel x={16} y={18} w={2} h={1} cor="#f2c79b" />
          {/* espada */}
          <Pixel x={17} y={8} w={1} h={5} cor="#e5f6ff" /><Pixel x={17} y={7} w={1} h={1} cor="#ffffff" />
          <Pixel x={16} y={13} w={3} h={1} cor="#f5b301" />
        </g>
        {/* cabeça */}
        <Pixel x={7} y={4} w={10} h={9} cor="#f2c79b" />
        <Pixel x={7} y={3} w={10} h={2} cor="#3b2314" />
        <Pixel x={7} y={5} w={1} h={2} cor="#3b2314" /><Pixel x={16} y={5} w={1} h={2} cor="#3b2314" />
        {/* fone */}
        <Pixel x={6} y={3} w={12} h={1} cor="#111827" />
        <Pixel x={5} y={6} w={2} h={4} cor="#dc2626" /><Pixel x={17} y={6} w={2} h={4} cor="#dc2626" />
        {/* óculos e olhos */}
        <Pixel x={8} y={8} w={3} h={3} cor="#111827" /><Pixel x={13} y={8} w={3} h={3} cor="#111827" />
        <Pixel x={11} y={9} w={2} h={1} cor="#111827" />
        <g className="olhos"><Pixel x={9} y={9} w={1} h={1} cor="#ffffff" /><Pixel x={14} y={9} w={1} h={1} cor="#ffffff" /></g>
        {/* boca */}
        <Pixel x={11} y={12} w={2} h={1} cor="#9a3412" />
      </g>
    </svg>
  );
}

// O Mestre: barba branca, faixa na cabeça, cajado.
export function Mestre({ estado = "idle", tamanho = 110 }: { estado?: EstadoPersonagem; tamanho?: number }) {
  return (
    <svg className={`personagem mestre estado-${estado}`} width={tamanho} height={tamanho} viewBox="0 0 24 24" shapeRendering="crispEdges" role="img" aria-label="O Mestre">
      <g className="corpo">
        <Pixel x={8} y={14} w={8} h={9} cor="#5b21b6" />
        <Pixel x={11} y={14} w={2} h={9} cor="#7c3aed" />
        <Pixel x={6} y={14} w={2} h={6} cor="#4c1d95" />
        <g className="braco-dir">
          <Pixel x={16} y={14} w={2} h={6} cor="#4c1d95" />
          <Pixel x={19} y={5} w={1} h={18} cor="#92400e" />
          <Pixel x={18} y={3} w={3} h={3} cor="#22d3ee" />
          <Pixel x={19} y={4} w={1} h={1} cor="#ffffff" />
        </g>
        <Pixel x={7} y={4} w={10} h={8} cor="#e8b98a" />
        {/* faixa */}
        <Pixel x={7} y={3} w={10} h={2} cor="#dc2626" />
        <Pixel x={16} y={5} w={2} h={4} cor="#b91c1c" />
        {/* sobrancelhas e olhos */}
        <Pixel x={8} y={7} w={3} h={1} cor="#f8fafc" /><Pixel x={13} y={7} w={3} h={1} cor="#f8fafc" />
        <g className="olhos"><Pixel x={9} y={8} w={1} h={1} cor="#111827" /><Pixel x={14} y={8} w={1} h={1} cor="#111827" /></g>
        {/* barba */}
        <Pixel x={7} y={10} w={10} h={3} cor="#f8fafc" />
        <Pixel x={8} y={13} w={8} h={3} cor="#e2e8f0" />
        <Pixel x={10} y={16} w={4} h={3} cor="#f8fafc" />
        <Pixel x={11} y={11} w={2} h={1} cor="#9a3412" />
      </g>
    </svg>
  );
}

// Monstro temático único por semente, com rosnado próprio no hover.
export function Monstro({
  semente, estado = "idle", tamanho = 120, chefe = false, rosnar = true,
}: {
  semente: string; estado?: EstadoPersonagem; tamanho?: number; chefe?: boolean; rosnar?: boolean;
}) {
  const r = rng(semente);
  const [corpo, claro, detalhe] = PALETAS[Math.floor(r() * PALETAS.length)];
  const olhos = 1 + Math.floor(r() * 3); // 1, 2 ou 3 olhos
  const chifres = Math.floor(r() * 3); // 0, 1 ou 2
  const asas = r() > 0.55;
  const antenas = !asas && r() > 0.5;
  const barriga = r() > 0.4;
  const dentes = 2 + Math.floor(r() * 3);
  const escamas = r() > 0.5;

  const posOlhos = olhos === 1 ? [11] : olhos === 2 ? [8, 14] : [7, 11, 15];

  return (
    <svg
      className={`personagem monstro-svg estado-${estado} ${chefe ? "chefe" : ""}`}
      width={tamanho} height={tamanho} viewBox="0 0 24 24" shapeRendering="crispEdges"
      role="img" aria-label="Monstro da missão"
      onMouseEnter={() => { if (rosnar) efeito("monstro", semente); }}
    >
      <g className="corpo">
        {asas && (
          <>
            <g className="asa-esq"><Pixel x={1} y={8} w={5} h={2} cor={claro} /><Pixel x={2} y={10} w={4} h={2} cor={corpo} /><Pixel x={3} y={12} w={3} h={2} cor={claro} /></g>
            <g className="asa-dir"><Pixel x={18} y={8} w={5} h={2} cor={claro} /><Pixel x={18} y={10} w={4} h={2} cor={corpo} /><Pixel x={18} y={12} w={3} h={2} cor={claro} /></g>
          </>
        )}
        {/* pés com garras */}
        <Pixel x={7} y={21} w={4} h={2} cor={corpo} /><Pixel x={13} y={21} w={4} h={2} cor={corpo} />
        <Pixel x={7} y={23} w={1} h={1} cor={detalhe} /><Pixel x={10} y={23} w={1} h={1} cor={detalhe} />
        <Pixel x={13} y={23} w={1} h={1} cor={detalhe} /><Pixel x={16} y={23} w={1} h={1} cor={detalhe} />
        {/* corpo */}
        <Pixel x={6} y={7} w={12} h={14} cor={corpo} />
        <Pixel x={6} y={7} w={12} h={2} cor={claro} />
        {barriga && <><Pixel x={9} y={14} w={6} h={6} cor={claro} /><Pixel x={10} y={15} w={4} h={1} cor={corpo} /><Pixel x={10} y={17} w={4} h={1} cor={corpo} /></>}
        {escamas && <><Pixel x={7} y={12} w={2} h={1} cor={claro} /><Pixel x={15} y={12} w={2} h={1} cor={claro} /><Pixel x={7} y={18} w={2} h={1} cor={claro} /><Pixel x={15} y={18} w={2} h={1} cor={claro} /></>}
        {/* braços com garras */}
        <g className="braco-esq"><Pixel x={3} y={11} w={3} h={6} cor={corpo} /><Pixel x={3} y={17} w={1} h={2} cor={detalhe} /><Pixel x={5} y={17} w={1} h={2} cor={detalhe} /></g>
        <g className="braco-dir"><Pixel x={18} y={11} w={3} h={6} cor={corpo} /><Pixel x={18} y={17} w={1} h={2} cor={detalhe} /><Pixel x={20} y={17} w={1} h={2} cor={detalhe} /></g>
        {/* chifres */}
        {chifres >= 1 && <><Pixel x={6} y={3} w={2} h={4} cor={detalhe} /><Pixel x={5} y={2} w={1} h={2} cor={detalhe} /></>}
        {chifres === 2 && <><Pixel x={16} y={3} w={2} h={4} cor={detalhe} /><Pixel x={18} y={2} w={1} h={2} cor={detalhe} /></>}
        {chifres === 1 && <><Pixel x={11} y={2} w={2} h={5} cor={detalhe} /></>}
        {antenas && (
          <>
            <Pixel x={8} y={3} w={1} h={4} cor={claro} /><Pixel x={7} y={2} w={3} h={2} cor={detalhe} />
            <Pixel x={15} y={3} w={1} h={4} cor={claro} /><Pixel x={14} y={2} w={3} h={2} cor={detalhe} />
          </>
        )}
        {chefe && <><Pixel x={8} y={1} w={8} h={2} cor="#f5b301" /><Pixel x={8} y={0} w={1} h={1} cor="#f5b301" /><Pixel x={11} y={0} w={2} h={1} cor="#f5b301" /><Pixel x={15} y={0} w={1} h={1} cor="#f5b301" /><Pixel x={11} y={1} w={2} h={1} cor="#dc2626" /></>}
        {/* olhos */}
        <g className="olhos">
          {posOlhos.map((x, i) => (
            <g key={i}>
              <Pixel x={x} y={10} w={2} h={2} cor="#ffffff" />
              <Pixel x={x + (i % 2)} y={11} w={1} h={1} cor="#dc2626" />
            </g>
          ))}
        </g>
        {/* boca com dentes */}
        <Pixel x={8} y={13} w={8} h={1} cor="#111827" />
        {Array.from({ length: dentes }).map((_, i) => (
          <Pixel key={i} x={8 + i * 2} y={14} w={1} h={1} cor="#ffffff" />
        ))}
      </g>
    </svg>
  );
}
