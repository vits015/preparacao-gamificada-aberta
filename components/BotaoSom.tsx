"use client";
// Botão global de som + destrave do áudio na primeira interação +
// clique sonoro em botões/links. A trilha de cada tela é pedida pelas
// páginas via tocarMusica(); aqui só ligamos/desligamos e destravamos.
import { useEffect, useState } from "react";
import { definirSom, destravarSom, efeito, somLigado, tocarMusica } from "@/lib/som";

export function avisarConsumoCota() {
  window.dispatchEvent(new Event("cota-atualizar"));
}

export default function BotaoSom() {
  const [ligado, setLigado] = useState(true);

  useEffect(() => {
    setLigado(somLigado());
    const destravar = () => destravarSom();
    const clique = (e: MouseEvent) => {
      destravarSom();
      const alvo = (e.target as HTMLElement)?.closest("button, a, .tema, .aba");
      if (alvo && !(alvo as HTMLElement).dataset.semSom) efeito("clique");
    };
    window.addEventListener("pointerdown", destravar);
    window.addEventListener("click", clique);
    return () => {
      window.removeEventListener("pointerdown", destravar);
      window.removeEventListener("click", clique);
    };
  }, []);

  function alternar() {
    const novo = !ligado;
    setLigado(novo);
    definirSom(novo);
    if (novo) {
      destravarSom();
      tocarMusica("portal");
      efeito("abrir");
    }
  }

  return (
    <button
      className="botao secundario botao-som"
      data-sem-som="1"
      onClick={alternar}
      aria-label={ligado ? "Desligar som" : "Ligar som"}
      title={ligado ? "Som ligado — toque para desligar" : "Som desligado — toque para ligar"}
    >
      {ligado ? "🔊 Som" : "🔇 Som"}
    </button>
  );
}
