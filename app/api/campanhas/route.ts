import { NextRequest, NextResponse } from "next/server";
import { usuarioAtual } from "@/lib/supabase-server";
import { gerarTexto, geminiConfigurado, mensagemSegura } from "@/lib/gemini";
import { registrarUso } from "@/lib/limites";

export const maxDuration = 60;

function erro(msg: string, status = 400) {
  return NextResponse.json({ erro: msg }, { status });
}

export async function GET() {
  const { sb, user } = await usuarioAtual();
  if (!sb) return erro("Site ainda não configurado: faltam as chaves do Supabase.", 503);
  if (!user) return erro("Faça login para continuar.", 401);
  const { data, error } = await sb
    .from("campanhas")
    .select("id,titulo,assunto,tema,status,xp,criado_em,estado_geracao")
    .order("criado_em", { ascending: false });
  if (error) return erro("Não consegui carregar suas campanhas. O SQL do README já foi rodado no Supabase?", 500);
  return NextResponse.json({ campanhas: data });
}

export async function POST(req: NextRequest) {
  const { sb, user } = await usuarioAtual();
  if (!sb) return erro("Site ainda não configurado: faltam as chaves do Supabase.", 503);
  if (!user) return erro("Faça login para continuar.", 401);
  if (!geminiConfigurado()) return erro("A chave gratuita de IA ainda não foi configurada no servidor (GEMINI_API_KEY).", 503);

  const body = await req.json().catch(() => null);
  if (!body) return erro("Pedido inválido.");
  const modo = body.modo as string; // prompt | texto | link | arquivo
  const entrada = String(body.entrada || "").trim();
  const temaTemplate = String(body.temaTemplate || "");
  const temaPrompt = String(body.temaPrompt || "").trim();
  if (!entrada && modo !== "arquivo") return erro("Informe o assunto: prompt, texto ou link.");
  if (!temaTemplate && !temaPrompt) return erro("Escolha um tema visual ou descreva um tema.");

  try {
    await registrarUso(sb, "campanha");

    let material = "";
    let fontes: { titulo: string; url: string }[] = [];
    let assunto = entrada.slice(0, 160);

    if (modo === "prompt") {
      const r = await gerarTexto(
        `Pesquise na internet e monte um material de estudo completo e didático em português sobre: "${entrada}". ` +
          `Cubra conceitos centrais, definições, exemplos, armadilhas comuns e perguntas prováveis de prova/entrevista. ` +
          `Escreva texto corrido organizado em seções, sem inventar fatos.`,
        { pesquisa: true }
      );
      material = r.texto;
      fontes = r.fontes;
    } else if (modo === "texto") {
      material = entrada;
      assunto = entrada.slice(0, 80);
    } else if (modo === "link") {
      const res = await fetch(entrada, { headers: { "User-Agent": "Mozilla/5.0" } });
      if (!res.ok) return erro("Não consegui abrir esse link. Confira o endereço ou cole o texto.");
      const html = await res.text();
      material = html
        .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 30000);
      if (material.length < 200) return erro("Esse link não trouxe texto suficiente. Cole o conteúdo como texto.");
    } else if (modo === "arquivo") {
      const nome = String(body.nomeArquivo || "apostila");
      const base64 = String(body.arquivoBase64 || "");
      if (!base64) return erro("Arquivo não recebido.");
      const buf = Buffer.from(base64, "base64");
      if (buf.length > 8 * 1024 * 1024) return erro("Arquivo maior que 8 MB. Envie um menor.");
      if (nome.toLowerCase().endsWith(".pdf")) {
        const { extractText } = await import("unpdf");
        const { text } = await extractText(new Uint8Array(buf), { mergePages: true });
        material = String(text).slice(0, 30000);
      } else {
        material = buf.toString("utf-8").slice(0, 30000);
      }
      assunto = nome.replace(/\.[^.]+$/, "");
      if (material.trim().length < 100) return erro("Não consegui ler texto desse arquivo. Tente PDF com texto, .txt ou .md.");
    } else {
      return erro("Modo de entrada inválido.");
    }

    const { data, error } = await sb
      .from("campanhas")
      .insert({
        user_id: user.id,
        titulo: "Gerando campanha…",
        assunto,
        tema: { template: temaTemplate, prompt: temaPrompt },
        material: material.slice(0, 30000),
        fontes,
        status: "gerando",
        estado_geracao: { etapa: 0, totalEtapas: 5 },
      })
      .select("id")
      .single();
    if (error) return erro("Não consegui salvar a campanha. O SQL do README já foi rodado no Supabase?", 500);
    return NextResponse.json({ id: data.id, caracteres: material.length, fontes: fontes.length });
  } catch (e) {
    return erro(mensagemSegura(e, "Algo falhou ao criar a campanha. Tente de novo em instantes."), 500);
  }
}
