import { NextRequest, NextResponse } from "next/server";
import { usuarioAtual } from "@/lib/supabase-server";
import { narrar, mensagemSegura } from "@/lib/gemini";
import { registrarUso } from "@/lib/limites";

export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const { sb, user } = await usuarioAtual();
  if (!sb) return NextResponse.json({ erro: "Site ainda não configurado." }, { status: 503 });
  if (!user) return NextResponse.json({ erro: "Faça login para continuar." }, { status: 401 });
  const body = await req.json().catch(() => null);
  const texto = String(body?.texto || "").trim().slice(0, 4000);
  if (!texto) return NextResponse.json({ erro: "Texto vazio para narrar." }, { status: 400 });
  try {
    await registrarUso(sb, "narracao");
    const audioBase64 = await narrar(texto);
    return NextResponse.json({ audioBase64, mime: "audio/wav" });
  } catch (e) {
    return NextResponse.json({ erro: mensagemSegura(e, "A narração falhou agora. Tente de novo em instantes.") }, { status: 500 });
  }
}
