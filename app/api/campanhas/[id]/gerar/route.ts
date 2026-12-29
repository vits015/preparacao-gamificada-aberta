import { NextRequest, NextResponse } from "next/server";
import { usuarioAtual } from "@/lib/supabase-server";
import { gerarTexto, extrairJson } from "@/lib/gemini";
import { registrarUso } from "@/lib/limites";

export const maxDuration = 60;

// Geração em ETAPAS SALVAS: etapa 0 = mapa (título, tema, regiões);
// etapas 1..4 = uma região por vez. Cada chamada faz UMA etapa e salva,
// então nunca estoura o timeout (lição do espaço Muse).
export async function POST(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const { sb, user } = await usuarioAtual();
  if (!sb) return NextResponse.json({ erro: "Site ainda não configurado." }, { status: 503 });
  if (!user) return NextResponse.json({ erro: "Faça login para continuar." }, { status: 401 });

  const { data: camp, error } = await sb.from("campanhas").select("*").eq("id", id).single();
  if (error || !camp) return NextResponse.json({ erro: "Campanha não encontrada." }, { status: 404 });
  if (camp.status === "pronta") return NextResponse.json({ pronta: true, etapa: 5, totalEtapas: 5 });

  const etapa = camp.estado_geracao?.etapa ?? 0;
  const temaDesc = camp.tema?.prompt || camp.tema?.template || "RPG";
  const material = String(camp.material || "").slice(0, 18000);

  try {
    await registrarUso(sb, "geracao");

    if (etapa === 0) {
      const { texto } = await gerarTexto(
        `Você cria um jogo de estudo RPG em português. Assunto: "${camp.assunto}". Tema visual: "${temaDesc}".\n` +
          `Material de base:\n${material}\n\n` +
          `Responda SOMENTE com JSON válido neste formato:\n` +
          `{"titulo":"título da campanha no tema","tema":{"nome":"nome do tema","corPrimaria":"#hex","corFundo":"#hex","vocabulario":{"missao":"como chamar missão","boss":"como chamar o chefão","xp":"como chamar XP"}},` +
          `"regioes":[{"nome":"nome da região no tema","descricao":"1 frase","habilidades":["habilidade 1","habilidade 2","habilidade 3"]}]}\n` +
          `Exatamente 4 regiões, cada uma com exatamente 3 habilidades do assunto, em ordem de dificuldade crescente.`
      );
      const mapa = extrairJson<any>(texto);
      if (!Array.isArray(mapa.regioes) || mapa.regioes.length !== 4) throw new Error("Mapa gerado incompleto. Toque em continuar para tentar de novo.");
      const conteudo = { titulo: mapa.titulo, temaGerado: mapa.tema, regioes: mapa.regioes.map((r: any) => ({ ...r, missoes: [] })) };
      await sb.from("campanhas").update({
        titulo: mapa.titulo || camp.assunto,
        conteudo,
        estado_geracao: { etapa: 1, totalEtapas: 5 },
        atualizado_em: new Date().toISOString(),
      }).eq("id", id);
      return NextResponse.json({ pronta: false, etapa: 1, totalEtapas: 5, rotulo: "Mapa pronto. Gerando região 1 de 4…" });
    }

    const idx = etapa - 1;
    const regiao = camp.conteudo?.regioes?.[idx];
    if (!regiao) throw new Error("Estado de geração inconsistente. Recrie a campanha.");
    const habilidades: string[] = regiao.habilidades || [];

    const { texto } = await gerarTexto(
      `Jogo de estudo RPG em português. Assunto: "${camp.assunto}". Tema visual: "${temaDesc}". Região: "${regiao.nome}".\n` +
        `Material de base:\n${material}\n\n` +
        `Para CADA habilidade desta lista, na ordem: ${JSON.stringify(habilidades)}\n` +
        `Responda SOMENTE com JSON válido:\n` +
        `{"missoes":[{"habilidade":"nome exato","monstro":{"nome":"nome do monstro ligado ao assunto E ao tema","descricao":"aparência em 1 frase","emoji":"um emoji que represente o monstro"},` +
        `"licao":{"conceito":"explicação didática em 3-5 frases","passos":["passo 1","passo 2","passo 3"],"exemplo":"exemplo concreto","armadilhas":["erro comum 1","erro comum 2"],"frase":"frase pronta para falar numa prova/entrevista",` +
        `"cenas":[{"titulo":"cena 1","narracao":"texto narrado da cena, 2-3 frases"},{"titulo":"cena 2","narracao":"..."},{"titulo":"cena 3","narracao":"..."},{"titulo":"cena 4","narracao":"..."}],` +
        `"flashcards":[{"frente":"pergunta curta","verso":"resposta curta"},{"frente":"...","verso":"..."},{"frente":"...","verso":"..."}]},` +
        `"quiz":[{"pergunta":"...","alternativas":["a","b","c","d"],"correta":0,"explicacao":"por que a certa é certa e as outras não"},` +
        `{"pergunta":"...","alternativas":["a","b","c","d"],"correta":1,"explicacao":"..."},{"pergunta":"...","alternativas":["a","b","c","d"],"correta":2,"explicacao":"..."}],` +
        `"boss":{"nome":"chefão ligado ao assunto e ao tema","perguntas":[{"pergunta":"...","alternativas":["a","b","c","d"],"correta":0,"explicacao":"..."},` +
        `{"pergunta":"...","alternativas":["a","b","c","d"],"correta":1,"explicacao":"..."},{"pergunta":"...","alternativas":["a","b","c","d"],"correta":2,"explicacao":"..."},` +
        `{"pergunta":"...","alternativas":["a","b","c","d"],"correta":3,"explicacao":"..."},{"pergunta":"...","alternativas":["a","b","c","d"],"correta":0,"explicacao":"..."}]}}]}\n` +
        `Regras: exatamente 3 missões; alternativas plausíveis do mesmo assunto (nada de alternativa absurda); boss com exatamente 5 perguntas; monstros NUNCA genéricos — nome e aparência nascem do assunto específico da habilidade combinado com o tema.`
    );
    const detalhe = extrairJson<any>(texto);
    if (!Array.isArray(detalhe.missoes) || detalhe.missoes.length !== 3) throw new Error("Região gerada incompleta. Toque em continuar para tentar de novo.");

    const conteudo = camp.conteudo;
    conteudo.regioes[idx] = { ...regiao, missoes: detalhe.missoes };
    const proxima = etapa + 1;
    const pronta = proxima >= 5;
    await sb.from("campanhas").update({
      conteudo,
      estado_geracao: { etapa: proxima, totalEtapas: 5 },
      status: pronta ? "pronta" : "gerando",
      atualizado_em: new Date().toISOString(),
    }).eq("id", id);
    return NextResponse.json({
      pronta,
      etapa: proxima,
      totalEtapas: 5,
      rotulo: pronta ? "Campanha pronta!" : `Região ${idx + 1} pronta. Gerando região ${idx + 2} de 4…`,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "A geração falhou nesta etapa.";
    await sb.from("campanhas").update({ erro: msg }).eq("id", id);
    return NextResponse.json({ erro: `${msg} Seu material e o progresso estão salvos — toque em continuar para retomar de onde parou.` }, { status: 500 });
  }
}

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const { sb, user } = await usuarioAtual();
  if (!sb) return NextResponse.json({ erro: "Site ainda não configurado." }, { status: 503 });
  if (!user) return NextResponse.json({ erro: "Faça login para continuar." }, { status: 401 });
  const { data, error } = await sb.from("campanhas").select("*").eq("id", id).single();
  if (error || !data) return NextResponse.json({ erro: "Campanha não encontrada." }, { status: 404 });
  const { material: _m, ...semMaterial } = data;
  return NextResponse.json({ campanha: semMaterial });
}
