"use client";
// Dois botões globais e independentes, visíveis em todas as telas:
// 🎵 Música (trilha) e 🔊 Efeitos. Desligar um não mata o outro; a
// preferência fica salva no navegador. A narração das lições tem o
// próprio play/pause e não é afetada por estes botões.
import { useEffect, useState } from "react";
import {
  definirEfeitos, definirMusica, destravarSom, efeito,
  efeitosLigados, musicaLigada, tocarMusica,
} from "@/lib/som";

export function avisarConsumoCota() {
  window.dispatchEvent(new Event("cota-atualizar"));
}

export default function BotaoSom() {
  const [musica, setMusica] = useState(true);
  const [efeitos, setEfeitos] = useState(true);

  useEffect(() => {
    setMusica(musicaLigada());
    setEfeitos(efeitosLigados());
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

  function alternarMusica() {
    const novo = !musica;
    setMusica(novo);
    definirMusica(novo);
    if (novo) {
      destravarSom();
      tocarMusica("portal");
    }
  }

  function alternarEfeitos() {
    const novo = !efeitos;
    setEfeitos(novo);
    definirEfeitos(novo);
    if (novo) {
      destravarSom();
      efeito("abrir");
    }
  }

  return (
    <div className="botoes-som">
      <button
        className={`botao secundario botao-som ${musica ? "" : "desligado"}`}
        data-sem-som="1"
        onClick={alternarMusica}
        aria-pressed={musica}
        aria-label={musica ? "Desligar a música" : "Ligar a música"}
        title={musica ? "Música ligada — toque para desligar (efeitos continuam)" : "Música desligada — toque para ligar"}
      >
        {musica ? "🎵 Música" : "🔇 Música"}
      </button>
      <button
        className={`botao secundario botao-som ${efeitos ? "" : "desligado"}`}
        data-sem-som="1"
        onClick={alternarEfeitos}
        aria-pressed={efeitos}
        aria-label={efeitos ? "Desligar os efeitos sonoros" : "Ligar os efeitos sonoros"}
        title={efeitos ? "Efeitos ligados — toque para desligar (música continua)" : "Efeitos desligados — toque para ligar"}
      >
        {efeitos ? "🔊 Efeitos" : "🔇 Efeitos"}
      </button>
    </div>
  );
}
