import { limites } from "./config";
import { ErroUsuario } from "./gemini";
import type { SupabaseClient } from "@supabase/supabase-js";

const tetoPorTipo: Record<string, number> = {
  campanha: limites.campanhasDia,
  geracao: limites.geracaoDia,
  mestre: limites.mestreDia,
  narracao: limites.narracaoDia,
};

const nomeAmigavel: Record<string, string> = {
  campanha: "campanhas novas",
  geracao: "etapas de geração",
  mestre: "mensagens ao Mestre",
  narracao: "narrações",
};

// Conta o uso ANTES de chamar a IA, no banco (por usuário/dia + global/dia),
// para nunca estourar a cota gratuita. Lança erro em português ao atingir.
export async function registrarUso(sb: SupabaseClient, tipo: string) {
  const { data, error } = await sb.rpc("registrar_uso", {
    p_tipo: tipo,
    p_limite_usuario: tetoPorTipo[tipo] ?? 10,
    p_limite_global: limites.globalDia,
  });
  if (error) {
    throw new ErroUsuario("Não consegui conferir seu limite de uso. Se o banco ainda não foi configurado, rode o SQL do README.");
  }
  if (!data?.ok) {
    if (data?.motivo === "global") {
      throw new ErroUsuario("O limite diário total do site foi atingido para proteger a cota gratuita de IA. Volte amanhã.", "limite");
    }
    throw new ErroUsuario(
      `Você atingiu seu limite de hoje: ${tetoPorTipo[tipo]} ${nomeAmigavel[tipo] || tipo} por dia. Volte amanhã para continuar.`,
      "limite"
    );
  }
  return data as { ok: boolean; usado: number; limite: number };
}

// Devolve 1 uso quando a etapa falhou por recusa/erro da IA: falha nossa
// não consome o limite do usuário (antes, cada clique em "continuar"
// cobrava e a pessoa ficava sem poder continuar no mesmo dia). Best-effort:
// se a função ainda não existe no banco (schema antigo), só loga — o site
// não quebra, e rodar o schema.sql atualizado liga a devolução.
export async function devolverUso(sb: SupabaseClient, tipo: string) {
  try {
    const { error } = await sb.rpc("devolver_uso", { p_tipo: tipo });
    if (error) console.error("[devolverUso] não devolveu (rode o schema.sql atualizado):", error.message);
  } catch (e) {
    console.error("[devolverUso] falhou:", e);
  }
}
