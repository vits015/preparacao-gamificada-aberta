const chave = () => process.env.GEMINI_API_KEY || "";
const modelo = () => process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const modeloVoz = () => process.env.GEMINI_TTS_MODEL || "gemini-3.8-flash-lite-tts";

export const geminiConfigurado = () => Boolean(chave());

// Erro cuja mensagem (sempre em português) pode ir para a tela do usuário.
// Qualquer outra exceção é detalhe interno: vai para o log do servidor e o
// usuário recebe só a mensagem genérica em português.
export class ErroUsuario extends Error {}

export function mensagemSegura(e: unknown, generica: string): string {
  if (e instanceof ErroUsuario) return e.message;
  console.error("[erro interno]", e);
  return generica;
}

async function chamar(body: unknown, model: string) {
  if (!chave()) throw new ErroUsuario("A chave gratuita de IA ainda não foi configurada no servidor (GEMINI_API_KEY).");
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": chave() },
      body: JSON.stringify(body),
    }
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = String(data?.error?.message || "");
    if (res.status === 429) throw new ErroUsuario("A cota gratuita de IA acabou por agora (o plano gratuito limita chamadas por minuto e por dia). Espere um minuto e tente de novo; se continuar, só amanhã.");
    if (/no longer available|not available to new users|is not found|not supported|deprecated|retired|shutdown/i.test(msg)) throw new ErroUsuario("O modelo de IA configurado foi aposentado pelo Google para contas novas. Atualize GEMINI_MODEL/GEMINI_TTS_MODEL na Vercel (padrões atuais: gemini-3.5-flash-lite e gemini-3.8-flash-lite-tts) e faça um novo deploy.");
    if (res.status === 400) throw new ErroUsuario("A IA recusou o pedido (formato ou recurso não suportado neste modelo). Tente de novo; se repetir, confira os modelos configurados na Vercel.");
    if (res.status === 401 || res.status === 403) throw new ErroUsuario("A chave de IA foi recusada pelo Google. Confira a GEMINI_API_KEY na Vercel.");
    throw new ErroUsuario("A IA recusou a chamada agora. Tente de novo em instantes.");
  }
  return data;
}

export async function gerarTexto(prompt: string, opts: { pesquisa?: boolean } = {}) {
  const body: Record<string, unknown> = {
    contents: [{ parts: [{ text: prompt }] }],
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
  if (ini < 0) throw new ErroUsuario("A IA não devolveu o formato esperado. Toque em continuar para tentar de novo.");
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
  throw new ErroUsuario("A IA devolveu uma resposta incompleta. Toque em continuar para tentar de novo.");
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
// (responseMimeType + responseSchema), parseia defensivamente, valida/
// normaliza e, se a resposta vier inválida ou incompleta, repete a chamada
// UMA vez automaticamente. Quem chama registra o uso uma única vez, então a
// repetição por falha nossa não cobra a etapa duas vezes do usuário.
export async function gerarJson<T>(
  prompt: string,
  schema: unknown,
  validar: (bruto: any) => T,
  opts: { maxTokens?: number } = {}
): Promise<T> {
  let ultimoErro: unknown = null;
  for (let tentativa = 0; tentativa < 2; tentativa++) {
    const textoPrompt =
      tentativa === 0
        ? prompt
        : prompt +
          "\n\nATENÇÃO: a resposta anterior veio inválida ou incompleta. Responda SOMENTE com o JSON completo e válido, exatamente no formato pedido, sem texto fora do JSON.";
    try {
      const data = await chamar(
        {
          contents: [{ parts: [{ text: textoPrompt }] }],
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: opts.maxTokens ?? 16384,
            responseMimeType: "application/json",
            responseSchema: schema,
          },
        },
        modelo()
      );
      const parts = data?.candidates?.[0]?.content?.parts || [];
      const texto = parts.map((p: { text?: string }) => p.text || "").join("");
      if (!texto.trim()) throw new ErroUsuario("A IA devolveu uma resposta vazia. Toque em continuar para tentar de novo.");
      return validar(extrairJson<any>(texto));
    } catch (e) {
      ultimoErro = e;
      console.error(`[gerarJson] tentativa ${tentativa + 1} falhou:`, e);
      // Cota/chave/modelo aposentado não melhoram repetindo na hora.
      if (e instanceof ErroUsuario && /cota gratuita|chave de IA foi recusada|aposentado|ainda não foi configurada/.test(e.message)) throw e;
    }
  }
  throw ultimoErro instanceof ErroUsuario
    ? ultimoErro
    : new ErroUsuario("A IA não conseguiu gerar esta etapa agora. Toque em continuar para tentar de novo.");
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
