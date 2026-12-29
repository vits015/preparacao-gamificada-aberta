const chave = () => process.env.GEMINI_API_KEY || "";
const modelo = () => process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
// Modelo alternativo gratuito para quando o principal está sobrecarregado
// (5xx) ou recusa: a geração tenta ele antes de desistir.
const modeloFallback = () => process.env.GEMINI_MODEL_FALLBACK || "gemini-3.5-flash";
const modeloVoz = () => process.env.GEMINI_TTS_MODEL || "gemini-3.8-flash-lite-tts";

export const geminiConfigurado = () => Boolean(chave());

// Categoria real do problema, para a tela dizer o que aconteceu e o que
// fazer — nunca o texto cru em inglês do Google.
export type CategoriaErro =
  | "cota" // 429 do Google: cota gratuita por minuto/dia
  | "limite" // limite diário do site/usuário
  | "chave" // chave recusada/ausente
  | "modelo" // modelo aposentado/não suportado
  | "recusa" // filtro de segurança do modelo
  | "formato" // resposta inválida/incompleta
  | "indisponivel" // 5xx/rede: IA fora do ar ou sobrecarregada
  | "interno";

// Erro cuja mensagem (sempre em português) pode ir para a tela do usuário.
// Qualquer outra exceção é detalhe interno: vai para o log do servidor e o
// usuário recebe só a mensagem genérica em português.
export class ErroUsuario extends Error {
  categoria: CategoriaErro;
  constructor(mensagem: string, categoria: CategoriaErro = "interno") {
    super(mensagem);
    this.categoria = categoria;
  }
}

export function mensagemSegura(e: unknown, generica: string): string {
  if (e instanceof ErroUsuario) return e.message;
  console.error("[erro interno]", e);
  return generica;
}

async function chamar(body: unknown, model: string) {
  if (!chave()) throw new ErroUsuario("A chave gratuita de IA ainda não foi configurada no servidor (GEMINI_API_KEY).", "chave");
  let res: Response;
  try {
    res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": chave() },
        body: JSON.stringify(body),
      }
    );
  } catch (e) {
    console.error(`[gemini] falha de rede modelo=${model}:`, e);
    throw new ErroUsuario("Não consegui falar com a IA agora (falha de conexão). Toque em continuar para tentar de novo.", "indisponivel");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = String(data?.error?.message || "");
    // Status e mensagem reais SÓ no log do servidor — sem isso, 5xx do
    // Google virava "recusada" genérico e ninguém sabia a causa.
    console.error(`[gemini] HTTP ${res.status} modelo=${model}: ${msg.slice(0, 300)}`);
    if (res.status === 429) throw new ErroUsuario("A cota gratuita de IA acabou por agora (o plano gratuito limita chamadas por minuto e por dia). Espere um minuto e toque em continuar; se continuar, só amanhã.", "cota");
    if (/no longer available|not available to new users|is not found|not supported|deprecated|retired|shutdown/i.test(msg)) throw new ErroUsuario("O modelo de IA configurado foi aposentado pelo Google para contas novas. Atualize GEMINI_MODEL/GEMINI_TTS_MODEL na Vercel (padrões atuais: gemini-3.5-flash-lite e gemini-3.8-flash-lite-tts) e faça um novo deploy.", "modelo");
    if (res.status === 400) throw new ErroUsuario("A IA recusou o formato do pedido neste modelo. O site tenta um formato mais simples automaticamente; se repetir, toque em continuar.", "formato");
    if (res.status === 401 || res.status === 403) throw new ErroUsuario("A chave de IA foi recusada pelo Google. Confira a GEMINI_API_KEY na Vercel.", "chave");
    if (res.status >= 500) throw new ErroUsuario("A IA está indisponível ou sobrecarregada neste momento (erro do lado do Google, não do seu assunto). Toque em continuar em alguns instantes.", "indisponivel");
    throw new ErroUsuario("A IA recusou a chamada agora. Toque em continuar para tentar de novo.", "indisponivel");
  }
  // Recusa por filtro de segurança vem com HTTP 200 e sem texto: sem checar
  // isto, virava "resposta vazia" e a pessoa não sabia o que fazer.
  const bloqueio = data?.promptFeedback?.blockReason;
  const fim = data?.candidates?.[0]?.finishReason;
  if (bloqueio || fim === "SAFETY" || fim === "RECITATION" || fim === "PROHIBITED_CONTENT") {
    console.error(`[gemini] recusa de segurança modelo=${model} blockReason=${bloqueio || "-"} finishReason=${fim || "-"}`);
    throw new ErroUsuario("O filtro de segurança da IA recusou esta etapa. O site tenta de novo com um pedido mais simples; se repetir, toque em continuar ou gere a região simplificada.", "recusa");
  }
  return data;
}

// Filtro só no nível alto: assunto inocente (ex.: gatinhos) não pode ser
// recusado por falso positivo dos filtros padrão.
const seguranca = [
  "HARM_CATEGORY_HARASSMENT",
  "HARM_CATEGORY_HATE_SPEECH",
  "HARM_CATEGORY_SEXUALLY_EXPLICIT",
  "HARM_CATEGORY_DANGEROUS_CONTENT",
].map((category) => ({ category, threshold: "BLOCK_ONLY_HIGH" }));

export async function gerarTexto(prompt: string, opts: { pesquisa?: boolean } = {}) {
  const body: Record<string, unknown> = {
    contents: [{ parts: [{ text: prompt }] }],
    safetySettings: seguranca,
    generationConfig: { temperature: 0.7, maxOutputTokens: 8192 },
  };
  if (opts.pesquisa) body.tools = [{ google_search: {} }];
  let data;
  try {
    data = await chamar(body, modelo());
  } catch (e) {
    if (!opts.pesquisa) throw e;
    // Sem pesquisa disponível nesta chave/plano: gera do conhecimento do
    // modelo em vez de travar a campanha. Fontes voltam vazias.
    delete body.tools;
    data = await chamar(body, modelo());
  }
  const parts = data?.candidates?.[0]?.content?.parts || [];
  const texto = parts.map((p: { text?: string }) => p.text || "").join("");
  const fontes: { titulo: string; url: string }[] = [];
  const chunks = data?.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  for (const c of chunks) {
    if (c?.web?.uri) fontes.push({ titulo: c.web.title || c.web.uri, url: c.web.uri });
  }
  if (!texto.trim()) throw new ErroUsuario("A IA devolveu uma resposta vazia. Tente de novo.");
  return { texto, fontes };
}

// Parse defensivo da resposta da IA: tira cercas de código e texto ao redor,
// escapa quebras de linha literais dentro de strings, remove vírgulas
// sobrando e fecha estruturas truncadas (string/colchete/chave abertos)
// quando o reparo é seguro. Se mesmo assim não der, lança ErroUsuario em
// português — o detalhe cru nunca vai para a tela.
export function extrairJson<T>(texto: string): T {
  const limpo = texto.replace(/```(?:json)?/gi, "").trim();
  const ini = limpo.search(/[{[]/);
  if (ini < 0) throw new ErroUsuario("A IA não devolveu o formato esperado. Toque em continuar para tentar de novo.", "formato");
  const bruto = limpo.slice(ini);
  const candidatos = [bruto, repararJson(bruto)];
  for (const c of candidatos) {
    try {
      return JSON.parse(c) as T;
    } catch {
      // tenta o próximo candidato (reparado)
    }
  }
  console.error("[extrairJson] resposta da IA não parseou:", bruto.slice(0, 500));
  throw new ErroUsuario("A IA devolveu uma resposta incompleta. Toque em continuar para tentar de novo.", "formato");
}

function repararJson(bruto: string): string {
  let saida = "";
  const pilha: string[] = [];
  let emString = false;
  let escapado = false;
  for (const ch of bruto) {
    if (emString) {
      if (escapado) {
        saida += ch;
        escapado = false;
      } else if (ch === "\\") {
        saida += ch;
        escapado = true;
      } else if (ch === '"') {
        saida += ch;
        emString = false;
      } else if (ch === "\n") {
        saida += "\\n";
      } else if (ch === "\r") {
        saida += "\\r";
      } else if (ch === "\t") {
        saida += "\\t";
      } else if (ch < " ") {
        // caractere de controle cru dentro de string: descarta
      } else {
        saida += ch;
      }
      continue;
    }
    if (ch === '"') {
      emString = true;
      saida += ch;
    } else if (ch === "{" || ch === "[") {
      pilha.push(ch === "{" ? "}" : "]");
      saida += ch;
    } else if (ch === "}" || ch === "]") {
      if (pilha[pilha.length - 1] === ch) {
        pilha.pop();
        saida += ch;
        if (pilha.length === 0) break; // JSON completo; ignora texto depois
      }
      // fechamento sem abertura correspondente: descarta
    } else {
      saida += ch;
    }
  }
  if (escapado) saida = saida.slice(0, -1);
  if (emString) saida += '"';
  // Remove restos de truncamento no fim: vírgula, dois-pontos ou chave sem valor
  saida = saida.replace(/,\s*([}\]])/g, "$1");
  saida = saida.replace(/[{,]\s*"[^"]*"\s*:?\s*$/, (m) => (m.startsWith("{") ? "{" : ""));
  saida = saida.replace(/[,\s]+$/, "");
  while (pilha.length) saida += pilha.pop();
  return saida.replace(/,\s*([}\]])/g, "$1");
}

// Chamada que espera JSON: pede saída estruturada ao Gemini
// (responseMimeType + responseSchema), parseia defensivamente e valida/
// normaliza. Se falhar, a cadeia de fallback tenta, nesta ordem e sem
// cobrar a etapa de novo do usuário:
//   1. prompt normal no modelo principal;
//   2. prompt SIMPLIFICADO (opts.promptSimples) no modelo principal —
//      destrava recusa de filtro, formato e saída longa demais;
//   3. prompt simplificado no modelo alternativo gratuito
//      (GEMINI_MODEL_FALLBACK) — destrava sobrecarga 5xx do principal.
// Entre tentativas espera alguns segundos (5xx/cota por minuto não
// melhoram repetindo no mesmo instante). Cota/chave não repetem: não
// adianta e só queimaria a cota gratuita.
export async function gerarJson<T>(
  prompt: string,
  schema: unknown,
  validar: (bruto: any) => T,
  opts: { maxTokens?: number; promptSimples?: string; schemaSimples?: unknown } = {}
): Promise<T> {
  const simples =
    opts.promptSimples ||
    prompt + "\n\nATENÇÃO: responda de forma curta e simples, SOMENTE com o JSON completo e válido no formato pedido, sem texto fora do JSON.";
  const tentativas = [
    { textoPrompt: prompt, schema, model: modelo(), maxTokens: opts.maxTokens ?? 16384 },
    { textoPrompt: simples, schema: opts.schemaSimples ?? schema, model: modelo(), maxTokens: Math.min(opts.maxTokens ?? 16384, 8192) },
    { textoPrompt: simples, schema: opts.schemaSimples ?? schema, model: modeloFallback(), maxTokens: Math.min(opts.maxTokens ?? 16384, 8192) },
  ];
  let ultimoErro: unknown = null;
  for (let i = 0; i < tentativas.length; i++) {
    const t = tentativas[i];
    if (i > 0) await new Promise((r) => setTimeout(r, i * 2500));
    try {
      const data = await chamar(
        {
          contents: [{ parts: [{ text: t.textoPrompt }] }],
          safetySettings: seguranca,
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: t.maxTokens,
            responseMimeType: "application/json",
            responseSchema: t.schema,
          },
        },
        t.model
      );
      const parts = data?.candidates?.[0]?.content?.parts || [];
      const texto = parts.map((p: { text?: string }) => p.text || "").join("");
      if (!texto.trim()) throw new ErroUsuario("A IA devolveu uma resposta vazia. Toque em continuar para tentar de novo.", "formato");
      return validar(extrairJson<any>(texto));
    } catch (e) {
      ultimoErro = e;
      console.error(`[gerarJson] tentativa ${i + 1}/${tentativas.length} (modelo=${t.model}) falhou:`, e instanceof ErroUsuario ? `[${e.categoria}] ${e.message}` : e);
      // Cota/chave não melhoram repetindo; modelo aposentado no principal
      // ainda pode funcionar no alternativo, então só desiste na última.
      if (e instanceof ErroUsuario && (e.categoria === "cota" || e.categoria === "chave")) throw e;
    }
  }
  throw ultimoErro instanceof ErroUsuario
    ? ultimoErro
    : new ErroUsuario("A IA não conseguiu gerar esta etapa agora. Toque em continuar para tentar de novo.", "indisponivel");
}

// Narração natural (TTS neural do Gemini). Devolve WAV em base64.
export async function narrar(texto: string): Promise<string> {
  const data = await chamar(
    {
      contents: [{ parts: [{ text: `Leia em português brasileiro, com voz natural e didática: ${texto}` }] }],
      generationConfig: {
        responseModalities: ["AUDIO"],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: process.env.GEMINI_TTS_VOICE || "Kore" } } },
      },
    },
    modeloVoz()
  );
  const part = (data?.candidates?.[0]?.content?.parts || []).find(
    (p: { inlineData?: { data?: string; mimeType?: string } }) => p.inlineData?.data
  );
  if (!part) throw new ErroUsuario("A narração não foi gerada agora. Tente de novo em instantes.");
  const pcm = Buffer.from(part.inlineData.data, "base64");
  if (pcm.length < 1000) throw new ErroUsuario("A narração voltou vazia. Tente de novo em instantes.");
  // O Gemini devolve PCM cru (audio/L16;rate=24000). Lê a taxa do mimeType
  // em vez de chutar, senão a voz sai acelerada/lenta ou muda.
  const taxa = Number(/rate=(\d+)/.exec(part.inlineData.mimeType || "")?.[1] || 24000);
  return pcmParaWav(pcm, taxa).toString("base64");
}

function pcmParaWav(pcm: Buffer, sampleRate: number) {
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}
