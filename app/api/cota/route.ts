import { NextResponse } from "next/server";
import { usuarioAtual } from "@/lib/supabase-server";
import { limites } from "@/lib/config";

// Cota atual do usuário logado: uso de hoje vs limite, por tipo, + teto
// global do site. Lê das tabelas uso_diario/uso_global — número real do
// banco, nunca inventado. Se a função ler_cota ainda não existir no banco
// (schema antigo), lê uso_diario direto (RLS permite o próprio uso) e o
// global volta null para a tela dizer que não conseguiu ler.
export async function GET() {
  const { sb, user } = await usuarioAtual();
  if (!sb) return NextResponse.json({ erro: "Site ainda não configurado." }, { status: 503 });
  if (!user) return NextResponse.json({ erro: "Faça login para ver sua cota." }, { status: 401 });

  const tetos: Record<string, number> = {
    campanha: limites.campanhasDia,
    geracao: limites.geracaoDia,
    mestre: limites.mestreDia,
    narracao: limites.narracaoDia,
  };

  let uso: Record<string, number> | null = null;
  let global: number | null = null;

  const rpc = await sb.rpc("ler_cota");
  if (!rpc.error && rpc.data) {
    uso = rpc.data.uso || {};
    global = typeof rpc.data.global === "number" ? rpc.data.global : null;
  } else {
    const hoje = new Date().toISOString().slice(0, 10);
    const { data, error } = await sb
      .from("uso_diario")
      .select("tipo,total")
      .eq("user_id", user.id)
      .eq("dia", hoje);
    if (error) {
      return NextResponse.json(
        { erro: "Não consegui ler sua cota agora. Tente recarregar a página." },
        { status: 500 }
      );
    }
    uso = {};
    for (const linha of data || []) uso[linha.tipo] = linha.total;
  }

  const itens = Object.entries(tetos).map(([tipo, limite]) => {
    const usado = uso?.[tipo] ?? 0;
    return { tipo, usado, limite, restante: Math.max(0, limite - usado) };
  });

  return NextResponse.json({
    itens,
    global: global === null ? null : { usado: global, limite: limites.globalDia, restante: Math.max(0, limites.globalDia - global) },
  });
}
