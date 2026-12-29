import { NextRequest, NextResponse } from "next/server";
import { usuarioAtual } from "@/lib/supabase-server";

export async function GET(req: NextRequest) {
  const { sb, user } = await usuarioAtual();
  if (!sb) return NextResponse.json({ erro: "Site ainda não configurado." }, { status: 503 });
  if (!user) return NextResponse.json({ erro: "Faça login para continuar." }, { status: 401 });
  const campanhaId = req.nextUrl.searchParams.get("campanhaId") || "";
  const { data, error } = await sb
    .from("tentativas")
    .select("*")
    .eq("campanha_id", campanhaId)
    .order("criado_em", { ascending: false })
    .limit(200);
  if (error) return NextResponse.json({ erro: "Não consegui carregar o histórico." }, { status: 500 });
  return NextResponse.json({ tentativas: data });
}

export async function POST(req: NextRequest) {
  const { sb, user } = await usuarioAtual();
  if (!sb) return NextResponse.json({ erro: "Site ainda não configurado." }, { status: 503 });
  if (!user) return NextResponse.json({ erro: "Faça login para continuar." }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (!body?.campanhaId) return NextResponse.json({ erro: "Campanha não informada." }, { status: 400 });
  const { error } = await sb.from("tentativas").insert({
    user_id: user.id,
    campanha_id: body.campanhaId,
    tipo: String(body.tipo || "quiz"),
    pergunta: String(body.pergunta || "").slice(0, 1000),
    resposta: String(body.resposta || "").slice(0, 1000),
    correta: Boolean(body.correta),
    correcao: String(body.correcao || "").slice(0, 2000),
  });
  if (error) return NextResponse.json({ erro: "Não consegui salvar a tentativa." }, { status: 500 });
  if (body.correta && Number(body.xp) > 0) {
    const { data: camp } = await sb.from("campanhas").select("xp").eq("id", body.campanhaId).single();
    if (camp) await sb.from("campanhas").update({ xp: camp.xp + Math.min(100, Number(body.xp)) }).eq("id", body.campanhaId);
  }
  return NextResponse.json({ ok: true });
}
