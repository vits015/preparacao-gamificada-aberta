"use client";
// Personagens pixel art/chibi animados estilo gif. Os sprites nascem em
// lib/sprites.ts (grade 48x48, arquétipos com contorno e sombreamento,
// emblema do assunto); aqui cada camada vira um grupo SVG animável:
// idle respirando e piscando, ataque, dano, vitória e derrota.
import { useMemo } from "react";
import { efeito } from "@/lib/som";
import { spriteHeroi, spriteMestre, spriteMonstro, Sprite } from "@/lib/sprites";

export type EstadoPersonagem = "idle" | "atacando" | "dano" | "vitoria" | "derrota";

// Funde pixels vizinhos da mesma cor em retângulos horizontais (SVG leve)
function retangulos(pixels: [number, number, string][]) {
  const porLinha = new Map<string, [number, number, string][]>();
  for (const p of pixels) {
    const chave = `${p[1]}|${p[2]}`;
    if (!porLinha.has(chave)) porLinha.set(chave, []);
    porLinha.get(chave)!.push(p);
  }
  const saida: { x: number; y: number; w: number; cor: string }[] = [];
  for (const lista of porLinha.values()) {
    lista.sort((a, b) => a[0] - b[0]);
    let inicio = lista[0][0], anterior = lista[0][0];
    for (let i = 1; i <= lista.length; i++) {
      if (i === lista.length || lista[i][0] !== anterior + 1) {
        saida.push({ x: inicio, y: lista[0][1], w: anterior - inicio + 1, cor: lista[0][2] });
        if (i < lista.length) { inicio = lista[i][0]; anterior = lista[i][0]; }
      } else {
        anterior = lista[i][0];
      }
    }
  }
  return saida;
}

function Desenho({ sprite, estado, tamanho, rotulo, chefe, aoPassarMouse, classe = "" }: {
  sprite: Sprite; estado: EstadoPersonagem; tamanho: number; rotulo: string; classe?: string;
  chefe?: boolean; aoPassarMouse?: () => void;
}) {
  const camadas = useMemo(
    () => sprite.camadas.map((c) => ({ nome: c.nome, rects: retangulos(c.pixels) })),
    [sprite]
  );
  return (
    <svg
      className={`personagem ${classe} estado-${estado} ${chefe ? "chefe" : ""}`}
      width={tamanho} height={tamanho} viewBox={`0 0 ${sprite.largura} ${sprite.altura}`}
      shapeRendering="crispEdges" role="img" aria-label={rotulo}
      onMouseEnter={aoPassarMouse}
    >
      <g className="corpo">
        {camadas.map((c) => (
          <g key={c.nome} className={c.nome === "corpo" ? "camada-corpo" : c.nome}>
            {c.rects.map((r, i) => (
              <rect key={i} x={r.x} y={r.y} width={r.w} height={1.02} fill={r.cor} />
            ))}
          </g>
        ))}
      </g>
    </svg>
  );
}

export function Heroi({ estado = "idle", tamanho = 120 }: { estado?: EstadoPersonagem; tamanho?: number }) {
  const sprite = useMemo(() => spriteHeroi(), []);
  return <Desenho sprite={sprite} estado={estado} tamanho={tamanho} rotulo="Herói programador" classe="heroi" />;
}

export function Mestre({ estado = "idle", tamanho = 110 }: { estado?: EstadoPersonagem; tamanho?: number }) {
  const sprite = useMemo(() => spriteMestre(), []);
  return <Desenho sprite={sprite} estado={estado} tamanho={tamanho} rotulo="O Mestre" />;
}

export function Monstro({
  semente, estado = "idle", tamanho = 120, chefe = false, rosnar = true,
}: {
  semente: string; estado?: EstadoPersonagem; tamanho?: number; chefe?: boolean; rosnar?: boolean;
}) {
  const sprite = useMemo(() => spriteMonstro(semente, chefe), [semente, chefe]);
  return (
    <Desenho
      sprite={sprite} estado={estado} tamanho={tamanho} rotulo="Monstro da missão" chefe={chefe}
      aoPassarMouse={() => { if (rosnar) efeito("monstro", semente); }}
    />
  );
}
