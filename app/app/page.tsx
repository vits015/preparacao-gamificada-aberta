"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { configurado, temas } from "@/lib/config";
import Configuracao from "@/components/Configuracao";
import { supabaseBrowser } from "@/lib/supabase-client";
import { Heroi, Monstro } from "@/components/Personagens";
import PainelCota from "@/components/PainelCota";
import { avisarConsumoCota } from "@/components/BotaoSom";
import { efeito, tocarMusica } from "@/lib/som";

type Campanha = { id: string; titulo: string; assunto: string; status: string; xp: number; estado_geracao: any };

export default function AppPage() {
  const router = useRouter();
  const [campanhas, setCampanhas] = useState<Campanha[]>([]);
  const [modo, setModo] = useState<"prompt" | "texto" | "link" | "arquivo">("prompt");
  const [entrada, setEntrada] = useState("");
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [temaTemplate, setTemaTemplate] = useState(temas[1].id);
  const [temaPrompt, setTemaPrompt] = useState("");
  const [progresso, setProgresso] = useState("");
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [falha, setFalha] = useState<{ id: string; podeSimplificar: boolean } | null>(null);

  const carregar = useCallback(async () => {
    const r = await fetch("/api/campanhas");
    const d = await r.json().catch(() => ({}));
    if (r.ok) setCampanhas(d.campanhas || []);
  }, []);

  useEffect(() => { if (configurado) { carregar(); tocarMusica("portal"); } }, [carregar]);
  if (!configurado) return <Configuracao />;

  async function sair() {
    await supabaseBrowser().auth.signOut();
    router.push("/");
  }

  async function gerarEtapas(id: string, simplificado = false) {
    for (let i = 0; i < 8; i++) {
      const r = await fetch(`/api/campanhas/${id}/gerar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ simplificado }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        // Falhas repetidas da IA: a tela oferece gerar sem IA em vez de
        // deixar a campanha travada no botão "continuar" para sempre.
        setFalha({ id, podeSimplificar: Boolean(d.podeSimplificar) });
        throw new Error(d.erro || "A geração falhou nesta etapa.");
      }
      setFalha(null);
      setProgresso(`${d.rotulo} (etapa ${d.etapa} de ${d.totalEtapas})`); avisarConsumoCota();
      if (d.pronta) return;
    }
    throw new Error("A geração demorou mais que o esperado. Abra a campanha e toque em continuar.");
  }

  async function criar(e: React.FormEvent) {
    e.preventDefault();
    setErro(""); setOcupado(true); setProgresso("Preparando seu material…");
    try {
      let body: any = { modo, entrada, temaTemplate: temaPrompt ? "" : temaTemplate, temaPrompt };
      if (modo === "arquivo") {
        if (!arquivo) throw new Error("Escolha um arquivo (PDF, .txt ou .md).");
        const buf = await arquivo.arrayBuffer();
        let bin = "";
        const bytes = new Uint8Array(buf);
        for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
        body = { ...body, entrada: arquivo.name, nomeArquivo: arquivo.name, arquivoBase64: btoa(bin) };
      }
      const r = await fetch("/api/campanhas", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const d = await r.json().catch(() => ({}));
      avisarConsumoCota(); if (!r.ok) throw new Error(d.erro || "Não consegui criar a campanha."); efeito("gerando");
      setProgresso(`Material pronto (${d.caracteres} caracteres). Gerando o mapa…`);
      await gerarEtapas(d.id);
      router.push(`/app/campanha/${d.id}`);
    } catch (err: any) {
      setErro(err.message || "Algo falhou.");
      carregar();
    } finally {
      setOcupado(false);
    }
  }

  async function continuar(id: string, simplificado = false) {
    setErro(""); setOcupado(true);
    try {
      await gerarEtapas(id, simplificado);
      router.push(`/app/campanha/${id}`);
    } catch (err: any) {
      setErro(err.message || "Algo falhou.");
    } finally {
      setOcupado(false);
    }
  }

  return (
    <>
      <header className="topo">
        <div className="logo">⚔️ Preparação Gamificada Aberta<small>Sua biblioteca de campanhas</small></div>
        <button className="botao secundario" onClick={sair}>Sair</button>
      </header>
      <main className="wrap">
        <div className="palco"><Heroi tamanho={190} /><span className="vs">VS</span><Monstro semente="portal-nova-campanha" tamanho={210} /></div>
        <PainelCota />
        <form className="cartao" onSubmit={criar}>
          <h2>Nova preparação</h2>
          <div className="abas">
            {([["prompt", "✨ Assunto (IA pesquisa)"], ["arquivo", "📄 Apostila"], ["link", "🔗 Link"], ["texto", "📝 Texto"]] as const).map(([m, rotulo]) => (
              <button type="button" key={m} className={`aba ${modo === m ? "ativa" : ""}`} onClick={() => setModo(m)}>{rotulo}</button>
            ))}
          </div>
          {modo === "prompt" && (<><label>Qual assunto você quer estudar?</label><input value={entrada} onChange={(e) => setEntrada(e.target.value)} placeholder="Ex.: fotossíntese para o ENEM" required /></>)}
          {modo === "texto" && (<><label>Cole o conteúdo</label><textarea rows={6} value={entrada} onChange={(e) => setEntrada(e.target.value)} required /></>)}
          {modo === "link" && (<><label>Link do conteúdo</label><input type="url" value={entrada} onChange={(e) => setEntrada(e.target.value)} placeholder="https://…" required /></>)}
          {modo === "arquivo" && (<><label>Apostila (PDF, .txt ou .md, até 8 MB)</label><input type="file" accept=".pdf,.txt,.md,.csv" onChange={(e) => setArquivo(e.target.files?.[0] || null)} required /></>)}

          <label>Tema visual do jogo</label>
          <div className="grade" style={{ margin: "10px 0" }}>
            {temas.map((t) => (
              <div key={t.id} className={`tema ${!temaPrompt && temaTemplate === t.id ? "ativo" : ""}`} onClick={() => { setTemaTemplate(t.id); setTemaPrompt(""); }}>
                <Monstro semente={t.id} tamanho={180} />
                <div><strong>{t.nome}</strong></div><p className="suave" style={{ margin: "4px 0 0" }}>{t.desc}</p>
              </div>
            ))}
          </div>
          <label>…ou descreva seu próprio tema</label>
          <input value={temaPrompt} onChange={(e) => setTemaPrompt(e.target.value)} placeholder="Ex.: reino de doces e confeitaria" />

          {progresso && <p className="ok">{progresso}</p>}
          {erro && <p className="erro">{erro}</p>}
          {falha?.podeSimplificar && (
            <button type="button" className="botao secundario" disabled={ocupado}
              onClick={() => continuar(falha.id, true)} style={{ width: "100%", marginBottom: 10 }}>
              🛟 Gerar região simplificada sem IA e continuar o jogo
            </button>
          )}
          <button className="botao" disabled={ocupado} style={{ width: "100%" }}>
            {ocupado ? "Gerando seu jogo…" : "🎮 Criar campanha e jogar"}
          </button>
          <p className="suave">O jogo só começa com assunto e tema definidos. A geração anda em etapas salvas — se algo travar, dá para continuar de onde parou.</p>
        </form>

        <h2>Suas campanhas</h2>
        {campanhas.length === 0 && <p className="suave">Nenhuma ainda. Crie a primeira acima.</p>}
        <div className="grade">
          {campanhas.map((c) => (
            <div key={c.id} className="cartao">
              <Monstro semente={c.titulo + c.assunto} tamanho={170} chefe={c.status === "pronta"} />
              <div><strong>{c.titulo}</strong></div>
              <p className="suave">{c.assunto} · {c.xp} XP · {c.status === "pronta" ? "pronta" : `gerando (etapa ${c.estado_geracao?.etapa ?? 0} de 5)`}</p>
              {c.status === "pronta"
                ? <Link className="botao" href={`/app/campanha/${c.id}`}>▶ Jogar</Link>
                : <>
                    <button className="botao" disabled={ocupado} onClick={() => continuar(c.id)}>Continuar geração</button>
                    {(c.estado_geracao?.falhas ?? 0) >= 2 && (
                      <button className="botao secundario" disabled={ocupado} onClick={() => continuar(c.id, true)}>
                        🛟 Gerar simplificado sem IA
                      </button>
                    )}
                  </>}
            </div>
          ))}
        </div>
      </main>
    </>
  );
}
