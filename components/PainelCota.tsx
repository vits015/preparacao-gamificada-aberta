"use client";
// Painel de cota gratuita: uso de hoje vs limite por usuário + teto global,
// lido de /api/cota (banco). Atualiza sozinho após cada consumo de IA
// (evento "cota-atualizar"). Sem número inventado: se não ler, diz que não leu.
import { useCallback, useEffect, useState } from "react";

type Item = { tipo: string; usado: number; limite: number; restante: number };
type Cota = { itens: Item[]; global: { usado: number; limite: number; restante: number } | null };

const ROTULOS: Record<string, string> = {
  campanha: "Campanhas novas",
  geracao: "Etapas de geração",
  mestre: "Mensagens ao Mestre",
  narracao: "Narrações de lição",
};

export default function PainelCota() {
  const [cota, setCota] = useState<Cota | null>(null);
  const [erro, setErro] = useState("");

  const carregar = useCallback(async () => {
    try {
      const r = await fetch("/api/cota");
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.erro || "Não consegui ler sua cota agora.");
      setCota(d);
      setErro("");
    } catch (e: any) {
      setErro(e.message || "Não consegui ler sua cota agora.");
    }
  }, []);

  useEffect(() => {
    carregar();
    const ouvir = () => carregar();
    window.addEventListener("cota-atualizar", ouvir);
    return () => window.removeEventListener("cota-atualizar", ouvir);
  }, [carregar]);

  return (
    <div className="cartao painel-cota">
      <h2>⚡ Sua cota gratuita de hoje</h2>
      {erro && <p className="erro">{erro}</p>}
      {!cota && !erro && <p className="suave">Lendo sua cota…</p>}
      {cota && (
        <>
          <div className="grade cota-grade">
            {cota.itens.map((i) => (
              <div key={i.tipo} className="cota-item">
                <div className="cota-cabeca">
                  <strong>{ROTULOS[i.tipo] || i.tipo}</strong>
                  <span className={i.restante === 0 ? "erro" : "ok"}>
                    {i.usado} de {i.limite} · restam {i.restante}
                  </span>
                </div>
                <div className="barra cota-barra">
                  <div style={{ width: `${Math.min(100, (i.usado / Math.max(1, i.limite)) * 100)}%` }} />
                </div>
              </div>
            ))}
          </div>
          <p className="suave" style={{ marginBottom: 0 }}>
            {cota.global
              ? `Teto do site inteiro hoje: ${cota.global.usado} de ${cota.global.limite} chamadas de IA · restam ${cota.global.restante}. `
              : "Não consegui ler o teto global do site (rode o SQL atualizado do README no Supabase para liberar essa leitura). "}
            A cota renova amanhã.
          </p>
        </>
      )}
    </div>
  );
}
