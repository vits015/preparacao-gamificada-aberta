import { NextRequest, NextResponse } from "next/server";
import { usuarioAtual } from "@/lib/supabase-server";
import { gerarTexto, mensagemSegura } from "@/lib/gemini";
import { registrarUso } from "@/lib/limites";

export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const { sb, user } = await usuarioAtual();
  if (!sb) return NextResponse.json({ erro: "Site ainda não configurado." }, { status: 503 });
  if (!user) return NextResponse.json({ erro: "Faça login para continuar." }, { status: 401 });
  const body = await req.json().catch(() => null);
  const campanhaId = String(body?.campanhaId || "");
  const licao = String(body?.licao || "");
  const mensagem = String(body?.mensagem || "").trim().slice(0, 2000);
  if (!campanhaId || !mensagem) return NextResponse.json({ erro: "Escreva sua dúvida ou explicação." }, { status: 400 });

  const { data: camp } = await sb.from("campanhas").select("assunto,material").eq("id", campanhaId).single();
  if (!camp) return NextResponse.json({ erro: "Campanha não encontrada." }, { status: 404 });

  try {
    await registrarUso(sb, "mestre");
    await sb.from("mensagens_mestre").insert({ user_id: user.id, campanha_id: campanhaId, licao, autor: "aluno", texto: mensagem });
    const { texto } = await gerarTexto(
      `Você é "o Mestre", treinador sábio e direto de um jogo de estudo em português. Assunto: "${camp.assunto}". Lição atual: "${licao}".\n` +
        `Material de base (resumo): ${String(camp.material || "").slice(0, 6000)}\n\n` +
        `O aluno disse: "${mensagem}"\n\n` +
        `Responda em português, curto e didático: se ele explicou o que entendeu, diga o que acertou, o que faltou ou errou, dê uma nota de domínio de 0 a 10 e termine com UMA pergunta para ele responder. Se for dúvida, explique com exemplo e termine com uma pergunta de verificação. Nunca invente fato fora do material.`
    );
    await sb.from("mensagens_mestre").insert({ user_id: user.id, campanha_id: campanhaId, licao, autor: "mestre", texto });
    return NextResponse.json({ resposta: texto });
  } catch (e) {
    return NextResponse.json({ erro: mensagemSegura(e, "O Mestre não respondeu agora. Tente de novo em instantes.") }, { status: 500 });
  }
}
