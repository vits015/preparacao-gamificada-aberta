import { NextRequest, NextResponse } from "next/server";
import { usuarioAtual } from "@/lib/supabase-server";
import { gerarJson, ErroUsuario, mensagemSegura } from "@/lib/gemini";
import { registrarUso, devolverUso } from "@/lib/limites";

export const maxDuration = 60;

// Schemas de saída estruturada do Gemini (responseSchema). Junto com o
// parse defensivo e a repetição automática em gerarJson, acabam com o
// JSON inválido/truncado que quebrava a geração do mapa.
const str = { type: "STRING" };
const arrStr = { type: "ARRAY", items: str };
const pergunta = {
  type: "OBJECT",
  properties: { pergunta: str, alternativas: arrStr, correta: { type: "INTEGER" }, explicacao: str },
  required: ["pergunta", "alternativas", "correta", "explicacao"],
};
const schemaMapa = {
  type: "OBJECT",
  properties: {
    titulo: str,
    tema: {
      type: "OBJECT",
      properties: {
        nome: str,
        corPrimaria: str,
        corFundo: str,
        vocabulario: {
          type: "OBJECT",
          properties: { missao: str, boss: str, xp: str },
          required: ["missao", "boss", "xp"],
        },
      },
      required: ["nome", "corPrimaria", "corFundo", "vocabulario"],
    },
    regioes: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: { nome: str, descricao: str, habilidades: arrStr },
        required: ["nome", "descricao", "habilidades"],
      },
    },
  },
  required: ["titulo", "tema", "regioes"],
};
const schemaRegiao = {
  type: "OBJECT",
  properties: {
    missoes: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          habilidade: str,
          monstro: {
            type: "OBJECT",
            properties: { nome: str, descricao: str, emoji: str },
            required: ["nome", "descricao", "emoji"],
          },
          licao: {
            type: "OBJECT",
            properties: {
              conceito: str,
              passos: arrStr,
              exemplo: str,
              armadilhas: arrStr,
              frase: str,
              cenas: {
                type: "ARRAY",
                items: {
                  type: "OBJECT",
                  properties: { titulo: str, narracao: str },
                  required: ["titulo", "narracao"],
                },
              },
              flashcards: {
                type: "ARRAY",
                items: {
                  type: "OBJECT",
                  properties: { frente: str, verso: str },
                  required: ["frente", "verso"],
                },
              },
            },
            required: ["conceito", "passos", "exemplo", "armadilhas", "frase", "cenas", "flashcards"],
          },
          quiz: { type: "ARRAY", items: pergunta },
          boss: {
            type: "OBJECT",
            properties: { nome: str, perguntas: { type: "ARRAY", items: pergunta } },
            required: ["nome", "perguntas"],
          },
        },
        required: ["habilidade", "monstro", "licao", "quiz", "boss"],
      },
    },
  },
  required: ["missoes"],
};

const texto = (v: unknown, padrao: string) => (typeof v === "string" && v.trim() ? v : padrao);
const listaTexto = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x) => typeof x === "string" && x.trim()) : [];

function normalizarPergunta(q: any) {
  const alternativas = listaTexto(q?.alternativas).slice(0, 4);
  while (alternativas.length < 4) alternativas.push("Nenhuma das anteriores");
  const correta = Math.min(Math.max(Number(q?.correta) || 0, 0), 3);
  return {
    pergunta: texto(q?.pergunta, "Pergunta de revisão"),
    alternativas,
    correta,
    explicacao: texto(q?.explicacao, "Revise a lição e tente de novo."),
  };
}

// Valida o essencial e completa o resto com defaults seguros. Se faltar o
// essencial (regiões/missões), lança em português e gerarJson repete a
// chamada uma vez antes de desistir.
function normalizarMapa(bruto: any, assunto: string) {
  const regioesBrutas = Array.isArray(bruto?.regioes) ? bruto.regioes : [];
  if (regioesBrutas.length < 4) throw new ErroUsuario("Mapa gerado incompleto. Toque em continuar para tentar de novo.");
  const regioes = regioesBrutas.slice(0, 4).map((r: any, i: number) => {
    const habilidades = listaTexto(r?.habilidades).slice(0, 3);
    while (habilidades.length < 3) habilidades.push(`Fundamentos de ${assunto} ${habilidades.length + 1}`);
    return {
      nome: texto(r?.nome, `Região ${i + 1}`),
      descricao: texto(r?.descricao, ""),
      habilidades,
    };
  });
  const tema = bruto?.tema || {};
  const voc = tema.vocabulario || {};
  return {
    titulo: texto(bruto?.titulo, assunto),
    tema: {
      nome: texto(tema.nome, "RPG"),
      corPrimaria: texto(tema.corPrimaria, "#7c3aed"),
      corFundo: texto(tema.corFundo, "#0f172a"),
      vocabulario: {
        missao: texto(voc.missao, "missão"),
        boss: texto(voc.boss, "chefão"),
        xp: texto(voc.xp, "XP"),
      },
    },
    regioes,
  };
}

function normalizarRegiao(bruto: any, habilidades: string[]) {
  const missoesBrutas = Array.isArray(bruto?.missoes) ? bruto.missoes : [];
  if (missoesBrutas.length < 3) throw new ErroUsuario("Região gerada incompleta. Toque em continuar para tentar de novo.");
  const missoes = missoesBrutas.slice(0, 3).map((m: any, i: number) => {
    const habilidade = texto(m?.habilidade, habilidades[i] || `Habilidade ${i + 1}`);
    const licao = m?.licao || {};
    const quiz = (Array.isArray(m?.quiz) ? m.quiz : []).slice(0, 3).map(normalizarPergunta);
    const perguntasBoss = (Array.isArray(m?.boss?.perguntas) ? m.boss.perguntas : []).slice(0, 5).map(normalizarPergunta);
    while (perguntasBoss.length < 5 && quiz.length) perguntasBoss.push(quiz[perguntasBoss.length % quiz.length]);
    return {
      habilidade,
      monstro: {
        nome: texto(m?.monstro?.nome, `Guardião de ${habilidade}`),
        descricao: texto(m?.monstro?.descricao, ""),
        emoji: texto(m?.monstro?.emoji, "👾"),
      },
      licao: {
        conceito: texto(licao.conceito, ""),
        passos: listaTexto(licao.passos),
        exemplo: texto(licao.exemplo, ""),
        armadilhas: listaTexto(licao.armadilhas),
        frase: texto(licao.frase, ""),
        cenas: (Array.isArray(licao.cenas) ? licao.cenas : [])
          .filter((c: any) => texto(c?.narracao, ""))
          .map((c: any, j: number) => ({ titulo: texto(c?.titulo, `Cena ${j + 1}`), narracao: c.narracao })),
        flashcards: (Array.isArray(licao.flashcards) ? licao.flashcards : [])
          .filter((f: any) => texto(f?.frente, "") && texto(f?.verso, ""))
          .map((f: any) => ({ frente: f.frente, verso: f.verso })),
      },
      quiz,
      boss: { nome: texto(m?.boss?.nome, `Chefão de ${habilidade}`), perguntas: perguntasBoss },
    };
  });
  return { missoes };
}

// Região SIMPLIFICADA gerada localmente, sem IA: é a saída de emergência
// quando a IA recusa/falha repetidamente — a campanha nunca fica travada
// para sempre esperando um serviço fora do ar. Conteúdo montado das
// habilidades e de trechos do material já salvo.
function regiaoSimplificada(assunto: string, habilidades: string[], material: string) {
  const trechos = material.replace(/\s+/g, " ").split(/(?<=[.!?])\s+/).filter((t) => t.length > 40);
  const missoes = habilidades.slice(0, 3).map((habilidade, i) => {
    const trecho = trechos[i % Math.max(trechos.length, 1)] || `Estude os fundamentos de ${habilidade} dentro de ${assunto}.`;
    const pergunta = {
      pergunta: `Qual é o foco principal de "${habilidade}"?`,
      alternativas: [
        `Entender e aplicar ${habilidade} em ${assunto}`,
        "Decorar sem entender",
        "Ignorar o assunto",
        "Pular direto para o chefão",
      ],
      correta: 0,
      explicacao: `O foco é entender e aplicar ${habilidade}.`,
    };
    return {
      habilidade,
      monstro: { nome: `Guardião de ${habilidade}`, descricao: `Guarda os segredos de ${habilidade}.`, emoji: "👾" },
      licao: {
        conceito: trecho.slice(0, 600),
        passos: [`Leia o conceito de ${habilidade}.`, "Relacione com um exemplo do seu dia a dia.", "Responda ao quiz e enfrente o chefão."],
        exemplo: trecho.slice(0, 300),
        armadilhas: ["Decorar sem entender o conceito.", "Pular a lição e ir direto ao chefão."],
        frase: `${habilidade}: entender, relacionar e aplicar.`,
        cenas: [
          { titulo: "O conceito", narracao: trecho.slice(0, 280) },
          { titulo: "Na prática", narracao: `Agora pense em como ${habilidade} aparece em ${assunto} no dia a dia.` },
        ],
        flashcards: [{ frente: `O que é ${habilidade}?`, verso: trecho.slice(0, 200) }],
      },
      quiz: [pergunta],
      boss: { nome: `Chefão de ${habilidade}`, perguntas: [pergunta, pergunta, pergunta, pergunta, pergunta] },
    };
  });
  while (missoes.length < 3) missoes.push(missoes[missoes.length - 1]);
  return { missoes };
}

// Geração em ETAPAS SALVAS: etapa 0 = mapa (título, tema, regiões);
// etapas 1..4 = uma região por vez. Cada chamada faz UMA etapa e salva,
// então nunca estoura o timeout (lição do espaço Muse). O uso é registrado
// UMA vez por etapa; repetições/fallbacks internos não recobram, e etapa
// que falha por recusa/erro da IA DEVOLVE o uso — "continuar" nunca morre
// por cota queimada em falha nossa.
export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const { sb, user } = await usuarioAtual();
  if (!sb) return NextResponse.json({ erro: "Site ainda não configurado." }, { status: 503 });
  if (!user) return NextResponse.json({ erro: "Faça login para continuar." }, { status: 401 });

  const { data: camp, error } = await sb.from("campanhas").select("*").eq("id", id).single();
  if (error || !camp) return NextResponse.json({ erro: "Campanha não encontrada." }, { status: 404 });
  if (camp.status === "pronta") return NextResponse.json({ pronta: true, etapa: 5, totalEtapas: 5 });

  const etapa = camp.estado_geracao?.etapa ?? 0;
  const falhasAntes = Number(camp.estado_geracao?.falhas ?? 0);
  const temaDesc = camp.tema?.prompt || camp.tema?.template || "RPG";
  const material = String(camp.material || "").slice(0, 12000);
  const corpo = await req.json().catch(() => ({}));
  const simplificado = corpo?.simplificado === true && etapa >= 1;
  let cobrou = false;

  try {
    // Região simplificada é local, sem IA: não cobra cota nenhuma.
    if (!simplificado) {
      await registrarUso(sb, "geracao");
      cobrou = true;
    }

    if (etapa === 0) {
      const mapa = await gerarJson(
        `Você cria um jogo de estudo RPG em português, conteúdo educativo e familiar. Assunto: "${camp.assunto}". Tema visual: "${temaDesc}".\n` +
          `Material de base:\n${material.slice(0, 8000)}\n\n` +
          `Monte o mapa da campanha: título no tema, tema com cores em hexadecimal e vocabulário próprio, ` +
          `e exatamente 4 regiões, cada uma com nome no tema, descrição de 1 frase e exatamente 3 habilidades do assunto, em ordem de dificuldade crescente.`,
        schemaMapa,
        (bruto) => normalizarMapa(bruto, camp.assunto),
        {
          maxTokens: 4096,
          promptSimples:
            `Jogo de estudo em português sobre "${camp.assunto}", tema "${temaDesc}". ` +
            `Responda só o JSON: título, tema (nome, corPrimaria, corFundo, vocabulario com missao/boss/xp) e 4 regiões, ` +
            `cada uma com nome, descrição curta e 3 habilidades do assunto.`,
        }
      );
      const conteudo = { titulo: mapa.titulo, temaGerado: mapa.tema, regioes: mapa.regioes.map((r: any) => ({ ...r, missoes: [] })) };
      await sb.from("campanhas").update({
        titulo: mapa.titulo || camp.assunto,
        conteudo,
        estado_geracao: { etapa: 1, totalEtapas: 5, falhas: 0 },
        erro: null,
        atualizado_em: new Date().toISOString(),
      }).eq("id", id);
      return NextResponse.json({ pronta: false, etapa: 1, totalEtapas: 5, rotulo: "Mapa pronto. Gerando região 1 de 4…" });
    }

    const idx = etapa - 1;
    const regiao = camp.conteudo?.regioes?.[idx];
    if (!regiao) throw new ErroUsuario("Estado de geração inconsistente. Recrie a campanha.", "interno");
    const habilidades: string[] = regiao.habilidades || [];

    const detalhe = simplificado
      ? regiaoSimplificada(camp.assunto, habilidades, material)
      : await gerarJson(
          `Jogo de estudo RPG em português, conteúdo educativo e familiar. Assunto: "${camp.assunto}". Tema visual: "${temaDesc}". Região: "${regiao.nome}".\n` +
            `Material de base:\n${material}\n\n` +
            `Para CADA habilidade desta lista, na ordem: ${JSON.stringify(habilidades)}\n` +
            `Gere exatamente 3 missões curtas. Cada missão: monstro fofo com nome ligado à habilidade e ao tema, descrição de 1 frase e um emoji; ` +
            `lição breve: conceito em 3 frases, 3 passos curtos, 1 exemplo, 2 armadilhas, 1 frase de revisão, 3 cenas com narração de 2 frases e 2 flashcards; ` +
            `quiz com 3 perguntas de 4 alternativas plausíveis, índice da correta e explicação curta; ` +
            `boss com nome ligado ao assunto e 5 perguntas no mesmo formato. Seja conciso em todos os textos.`,
          schemaRegiao,
          (bruto) => normalizarRegiao(bruto, habilidades),
          {
            maxTokens: 12288,
            promptSimples:
              `Jogo de estudo em português sobre "${camp.assunto}". Habilidades: ${JSON.stringify(habilidades)}.\n` +
              `Responda só o JSON com 3 missões, uma por habilidade, textos bem curtos: monstro (nome, descrição, emoji), ` +
              `lição (conceito curto, 3 passos, exemplo, 2 armadilhas, frase, 2 cenas com narração curta, 2 flashcards), ` +
              `quiz com 2 perguntas de 4 alternativas e boss com 5 perguntas.`,
          }
        );

    const conteudo = camp.conteudo;
    conteudo.regioes[idx] = { ...regiao, missoes: detalhe.missoes };
    const proxima = etapa + 1;
    const pronta = proxima >= 5;
    await sb.from("campanhas").update({
      conteudo,
      estado_geracao: { etapa: proxima, totalEtapas: 5, falhas: 0 },
      status: pronta ? "pronta" : "gerando",
      erro: null,
      atualizado_em: new Date().toISOString(),
    }).eq("id", id);
    return NextResponse.json({
      pronta,
      etapa: proxima,
      totalEtapas: 5,
      rotulo: pronta
        ? "Campanha pronta!"
        : `Região ${idx + 1} pronta${simplificado ? " (simplificada, sem IA)" : ""}. Gerando região ${idx + 2} de 4…`,
    });
  } catch (e) {
    // Falha de IA não consome o limite do usuário: devolve o uso cobrado.
    // (Limite/cota estourados não chegam aqui cobrados: registrarUso lança
    // antes de cobrar, e cobrou continua falso.)
    if (cobrou) await devolverUso(sb, "geracao");
    const falhas = falhasAntes + 1;
    const msg = mensagemSegura(e, "A geração falhou nesta etapa. Toque em continuar para tentar de novo.");
    const categoria = e instanceof ErroUsuario ? e.categoria : "interno";
    await sb.from("campanhas").update({
      erro: msg,
      estado_geracao: { etapa, totalEtapas: 5, falhas },
    }).eq("id", id);
    return NextResponse.json(
      {
        erro: `${msg} Seu material e o progresso estão salvos, e esta falha não gastou seu limite do dia.`,
        categoria,
        etapa,
        falhas,
        // Depois de 2 falhas seguidas, a tela oferece a saída sem IA.
        podeSimplificar: etapa >= 1 && falhas >= 2,
      },
      { status: 500 }
    );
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
