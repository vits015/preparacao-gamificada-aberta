"use client";
// Personagens chibi 3D grandes (assets originais em public/personagens),
// animados por CSS estilo gif: flutuar/respirar, ataque avançando,
// dano tremendo, vitória pulando, derrota caindo.
import { efeito } from "@/lib/som";
import { caminhoPersonagem, personagemDoMonstro } from "@/lib/personagens";

export type EstadoPersonagem = "idle" | "atacando" | "dano" | "vitoria" | "derrota";

function Figura({ nome, estado, tamanho, rotulo, chefe, classe = "", aoPassarMouse }: {
  nome: string; estado: EstadoPersonagem; tamanho: number; rotulo: string;
  chefe?: boolean; classe?: string; aoPassarMouse?: () => void;
}) {
  return (
    <span
      className={`personagem3d ${classe} estado-${estado} ${chefe ? "chefe" : ""}`}
      style={{ width: tamanho, height: tamanho }}
      onMouseEnter={aoPassarMouse}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={caminhoPersonagem(nome)} alt={rotulo} width={tamanho} height={tamanho} draggable={false} />
      <span className="sombra-personagem" aria-hidden />
    </span>
  );
}

export function Heroi({ estado = "idle", tamanho = 180 }: { estado?: EstadoPersonagem; tamanho?: number }) {
  return <Figura nome="heroi" estado={estado} tamanho={tamanho} rotulo="Herói programador" classe="heroi" />;
}

export function Mestre({ estado = "idle", tamanho = 170 }: { estado?: EstadoPersonagem; tamanho?: number }) {
  return <Figura nome="mestre" estado={estado} tamanho={tamanho} rotulo="O Mestre" />;
}

export function Monstro({
  semente, estado = "idle", tamanho = 180, chefe = false, rosnar = true,
}: {
  semente: string; estado?: EstadoPersonagem; tamanho?: number; chefe?: boolean; rosnar?: boolean;
}) {
  const nome = personagemDoMonstro(semente, chefe);
  return (
    <Figura
      nome={nome} estado={estado} tamanho={tamanho} rotulo="Monstro da missão" chefe={chefe}
      aoPassarMouse={() => { if (rosnar) efeito("monstro", semente); }}
    />
  );
}
