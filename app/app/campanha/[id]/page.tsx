"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { configurado } from "@/lib/config";
import Configuracao from "@/components/Configuracao";

export default function CampanhaPage() {
  const { id } = useParams<{ id: string }>();
  const [camp, setCamp] = useState<any>(null);
  const [erro, setErro] = useState("");
  const [aba, setAba] = useState<"mapa" | "treino" | "registro">("mapa");
  const [missaoSel, setMissaoSel] = useState<any>(null);
  const [tentativas, setTentativas] = useState<any[]>([]);

  const carregar = useCallback(async () => {
    const r = await fetch(`/api/campanhas/${id}/gerar`);
    const d = await r.json().catch(() => ({}));
    if (!r.ok) setErro(d.erro || "Não consegui carregar a campanha.");
    else setCamp(d.campanha);
    const rt = await fetch(`/api/tentativas?campanhaId=${id}`);
    const dt = await rt.json().catch(() => ({}));
    if (rt.ok) setTentativas(dt.tentativas || []);
  }, [id]);

  useEffect(() => { if (configurado) carregar(); }, [carregar]);
  if (!configurado) return <Configuracao />;
  if (erro) return <main className="wrap"><div className="cartao"><p className="erro">{erro}</p><Link href="/app">← Voltar</Link></div></main>;
  if (!camp) return <main className="wrap"><p>Carregando campanha…</p></main>;

  const regioes = camp.conteudo?.regioes || [];
  const missoes = regioes.flatMap((r: any) => (r.missoes || []).map((m: any) => ({ ...m, regiao: r.nome })));

  return (
    <>
      <header className="topo">
        <div className="logo">{camp.titulo}<small>{camp.assunto} · {camp.xp} XP</small></div>
        <Link className="botao secundario" href="/app">Biblioteca</Link>
      </header>
      <main className="wrap">
        <div className="abas">
          {([["mapa", "🗺️ Mapa"], ["treino", "🏋️ Treino"], ["registro", "📜 Registro"]] as const).map(([a, r]) => (
            <button key={a} className={`aba ${aba === a ? "ativa" : ""}`} onClick={() => { setAba(a); setMissaoSel(null); }}>{r}</button>
          ))}
        </div>

        {missaoSel ? (
          <Missao campanhaId={id} missao={missaoSel} voltar={() => { setMissaoSel(null); carregar(); }} />
        ) : aba === "registro" ? (
          <div className="cartao">
            <h2>Histórico de tentativas</h2>
            {tentativas.length === 0 && <p className="suave">Nenhuma tentativa ainda. Enfrente uma missão!</p>}
            {tentativas.map((t) => (
              <div key={t.id} style={{ borderBottom: "1px solid var(--borda)", padding: "10px 0" }}>
                <strong>{t.correta ? "✅" : "❌"} {t.tipo}</strong> — {t.pergunta}
                <p className="suave" style={{ margin: "4px 0" }}>Sua resposta: {t.resposta}</p>
                <p style={{ margin: "4px 0" }}>{t.correcao}</p>
              </div>
            ))}
            {camp.fontes?.length > 0 && (
              <>
                <h3>Fontes da pesquisa</h3>
                <ul>{camp.fontes.map((f: any, i: number) => <li key={i}><a href={f.url} target="_blank" rel="noreferrer">{f.titulo}</a></li>)}</ul>
              </>
            )}
          </div>
        ) : (
          regioes.map((r: any, ri: number) => (
            <div key={ri} className="cartao">
              <h2>{ri + 1}. {r.nome}</h2>
              <p className="suave">{r.descricao}</p>
              <div className="grade">
                {(r.missoes || []).map((m: any, mi: number) => (
                  <div key={mi} className="tema" onClick={() => setMissaoSel({ ...m, regiao: r.nome })}>
                    <div className="monstro" style={{ fontSize: 44 }}>{m.monstro?.emoji || "👾"}</div>
                    <strong>{m.habilidade}</strong>
                    <p className="suave" style={{ margin: "4px 0" }}>{m.monstro?.nome}</p>
                    <span className="botao" style={{ padding: "8px 14px", fontSize: 14 }}>{aba === "treino" ? "Treinar" : "Enfrentar"}</span>
                  </div>
                ))}
              </div>
            </div>
          ))
        )}
        {aba !== "registro" && missoes.length === 0 && <p className="suave">Campanha ainda gerando. Volte à biblioteca e toque em continuar.</p>}
      </main>
    </>
  );
}

function Missao({ campanhaId, missao, voltar }: { campanhaId: string; missao: any; voltar: () => void }) {
  const [cena, setCena] = useState(0);
  const [tocando, setTocando] = useState(false);
  const [erro, setErro] = useState("");
  const [quizResp, setQuizResp] = useState<Record<number, number>>({});
  const [flash, setFlash] = useState<Record<number, boolean>>({});
  const [mestreMsg, setMestreMsg] = useState("");
  const [mestreResp, setMestreResp] = useState("");
  const [batalha, setBatalha] = useState<null | { pergunta: number; vidaBoss: number; vidaHeroi: number; feedback: string; dano: string }>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const cenas = missao.licao?.cenas || [];

  async function registrar(tipo: string, pergunta: string, resposta: string, correta: boolean, correcao: string, xp = 0) {
    await fetch("/api/tentativas", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ campanhaId, tipo, pergunta, resposta, correta, correcao, xp }),
    }).catch(() => {});
  }

  async function tocarCena(i: number) {
    setErro(""); setTocando(true); setCena(i);
    try {
      const r = await fetch("/api/narrar", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ texto: cenas[i]?.narracao || "" }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.erro || "A narração falhou.");
      const audio = new Audio(`data:${d.mime};base64,${d.audioBase64}`);
      audioRef.current = audio;
      audio.onended = () => {
        if (i + 1 < cenas.length) tocarCena(i + 1);
        else setTocando(false);
      };
      await audio.play();
    } catch (e: any) {
      setErro(e.message); setTocando(false);
    }
  }

  function parar() {
    audioRef.current?.pause();
    setTocando(false);
  }

  async function perguntarMestre() {
    if (!mestreMsg.trim()) return;
    setErro(""); setMestreResp("O Mestre está pensando…");
    const r = await fetch("/api/mestre", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ campanhaId, licao: missao.habilidade, mensagem: mestreMsg }),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { setMestreResp(""); setErro(d.erro || "O Mestre não respondeu."); return; }
    setMestreResp(d.resposta);
  }

  function responderBoss(idx: number) {
    if (!batalha) return;
    const q = missao.boss.perguntas[batalha.pergunta];
    const acertou = idx === q.correta;
    const vidaBoss = Math.max(0, batalha.vidaBoss - (acertou ? 20 : 0));
    const vidaHeroi = Math.max(0, batalha.vidaHeroi - (acertou ? 0 : 20));
    registrar("boss", q.pergunta, q.alternativas[idx], acertou,
      `${acertou ? "Acertou!" : `Errou. Certa: ${q.alternativas[q.correta]}.`} ${q.explicacao}`, acertou ? 20 : 0);
    setBatalha({
      pergunta: batalha.pergunta + 1,
      vidaBoss, vidaHeroi,
      feedback: `${acertou ? "⚔️ Você deu 20 de dano no chefão!" : "💥 O chefão revidou: você tomou 20 de dano."} ${q.explicacao}`,
      dano: acertou ? "boss" : "heroi",
    });
  }

  const fimBatalha = batalha && (batalha.pergunta >= 5 || batalha.vidaBoss <= 0 || batalha.vidaHeroi <= 0);

  return (
    <div>
      <button className="botao secundario" onClick={() => { parar(); voltar(); }}>← Voltar ao mapa</button>
      <div className="cartao" style={{ textAlign: "center" }}>
        <div className="monstro">{missao.monstro?.emoji || "👾"}</div>
        <h2>{missao.habilidade}</h2>
        <p className="suave">{missao.monstro?.nome} — {missao.monstro?.descricao}</p>
      </div>

      <div className="cartao">
        <h3>🎬 Mini vídeo da lição</h3>
        {cenas[cena] && (
          <>
            <strong>Cena {cena + 1} de {cenas.length}: {cenas[cena].titulo}</strong>
            <p style={{ fontSize: 18 }}>{cenas[cena].narracao}</p>
          </>
        )}
        {erro && <p className="erro">{erro}</p>}
        {!tocando
          ? <button className="botao" onClick={() => tocarCena(0)}>▶ Assistir com narração natural</button>
          : <button className="botao secundario" onClick={parar}>⏸ Pausar</button>}
        <p className="suave">A narração é gerada na hora, cena a cena, e conta no seu limite diário.</p>
      </div>

      <div className="cartao">
        <h3>📚 Conceito</h3>
        <p>{missao.licao?.conceito}</p>
        <ol>{(missao.licao?.passos || []).map((p: string, i: number) => <li key={i}>{p}</li>)}</ol>
        <p><strong>Exemplo:</strong> {missao.licao?.exemplo}</p>
        <p><strong>Armadilhas:</strong></p>
        <ul>{(missao.licao?.armadilhas || []).map((a: string, i: number) => <li key={i}>{a}</li>)}</ul>
        <p><strong>Frase pronta:</strong> “{missao.licao?.frase}”</p>
        <div className="grade">
          {(missao.licao?.flashcards || []).map((f: any, i: number) => (
            <div key={i} className="tema" onClick={() => setFlash({ ...flash, [i]: !flash[i] })}>
              <strong>{flash[i] ? f.verso : f.frente}</strong>
              <p className="suave" style={{ margin: "4px 0 0" }}>toque para virar</p>
            </div>
          ))}
        </div>
      </div>

      <div className="cartao">
        <h3>✏️ Quiz de treino</h3>
        {(missao.quiz || []).map((q: any, qi: number) => (
          <div key={qi} style={{ marginBottom: 18 }}>
            <strong>{qi + 1}. {q.pergunta}</strong>
            {q.alternativas.map((alt: string, ai: number) => (
              <button key={ai} className="alternativa" disabled={quizResp[qi] !== undefined}
                onClick={() => {
                  setQuizResp({ ...quizResp, [qi]: ai });
                  registrar("quiz", q.pergunta, alt, ai === q.correta,
                    `${ai === q.correta ? "Acertou!" : `Errou. Certa: ${q.alternativas[q.correta]}.`} ${q.explicacao}`, ai === q.correta ? 10 : 0);
                }}>
                {alt} {quizResp[qi] !== undefined && ai === q.correta ? "✅" : quizResp[qi] === ai ? "❌" : ""}
              </button>
            ))}
            {quizResp[qi] !== undefined && <p className="suave">{q.explicacao}</p>}
          </div>
        ))}
      </div>

      <div className="cartao">
        <h3>🧙 O Mestre</h3>
        <p className="suave">Explique com suas palavras o que entendeu, ou tire uma dúvida.</p>
        <textarea rows={3} value={mestreMsg} onChange={(e) => setMestreMsg(e.target.value)} placeholder="Mestre, eu entendi que…" />
        <button className="botao" onClick={perguntarMestre}>Enviar ao Mestre</button>
        {mestreResp && <p style={{ whiteSpace: "pre-wrap" }}>{mestreResp}</p>}
      </div>

      <div className="cartao">
        <h3>🐉 Batalha: {missao.boss?.nome}</h3>
        {!batalha && <button className="botao" onClick={() => setBatalha({ pergunta: 0, vidaBoss: 100, vidaHeroi: 100, feedback: "", dano: "" })}>⚔️ Enfrentar o chefão (5 perguntas)</button>}
        {batalha && (
          <>
            <p>Chefão — {batalha.vidaBoss} HP</p>
            <div className={`barra vida-boss ${batalha.dano === "boss" ? "dano" : ""}`}><div style={{ width: `${batalha.vidaBoss}%` }} /></div>
            <p>Você — {batalha.vidaHeroi} HP</p>
            <div className={`barra vida-heroi ${batalha.dano === "heroi" ? "dano" : ""}`}><div style={{ width: `${batalha.vidaHeroi}%` }} /></div>
            {batalha.feedback && <p>{batalha.feedback}</p>}
            {fimBatalha ? (
              <>
                <h3>{batalha.vidaBoss <= 0 || batalha.vidaBoss < batalha.vidaHeroi ? "🏆 Vitória! Chefão derrotado." : "💀 Você caiu. Treine e tente de novo."}</h3>
                <button className="botao" onClick={() => setBatalha({ pergunta: 0, vidaBoss: 100, vidaHeroi: 100, feedback: "", dano: "" })}>Revanche</button>
              </>
            ) : (
              <>
                <strong>Pergunta {batalha.pergunta + 1} de 5: {missao.boss.perguntas[batalha.pergunta].pergunta}</strong>
                {missao.boss.perguntas[batalha.pergunta].alternativas.map((alt: string, ai: number) => (
                  <button key={ai} className="alternativa" onClick={() => responderBoss(ai)}>{alt}</button>
                ))}
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
