const chave = () => process.env.GEMINI_API_KEY || "";
const modelo = () => process.env.GEMINI_MODEL || "gemini-2.5-flash";
const modeloVoz = () => process.env.GEMINI_TTS_MODEL || "gemini-2.5-flash-preview-tts";

export const geminiConfigurado = () => Boolean(chave());

async function chamar(body: unknown, model: string) {
  if (!chave()) throw new Error("A chave gratuita de IA ainda não foi configurada no servidor (GEMINI_API_KEY).");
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
    const msg = data?.error?.message || `HTTP ${res.status}`;
    if (res.status === 429) throw new Error("A cota gratuita de IA de hoje acabou. Tente de novo amanhã.");
    throw new Error(`A IA recusou a chamada (${msg}). Tente de novo em instantes.`);
  }
  return data;
}

export async function gerarTexto(prompt: string, opts: { pesquisa?: boolean } = {}) {
  const body: Record<string, unknown> = {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: { temperature: 0.7, maxOutputTokens: 8192 },
  };
  if (opts.pesquisa) body.tools = [{ google_search: {} }];
  const data = await chamar(body, modelo());
  const parts = data?.candidates?.[0]?.content?.parts || [];
  const texto = parts.map((p: { text?: string }) => p.text || "").join("");
  const fontes: { titulo: string; url: string }[] = [];
  const chunks = data?.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  for (const c of chunks) {
    if (c?.web?.uri) fontes.push({ titulo: c.web.title || c.web.uri, url: c.web.uri });
  }
  if (!texto.trim()) throw new Error("A IA devolveu uma resposta vazia. Tente de novo.");
  return { texto, fontes };
}

export function extrairJson<T>(texto: string): T {
  const limpo = texto.replace(/```json|```/g, "").trim();
  const ini = limpo.indexOf("{");
  const fim = limpo.lastIndexOf("}");
  if (ini < 0 || fim < 0) throw new Error("A IA não devolveu o formato esperado. Tente de novo.");
  return JSON.parse(limpo.slice(ini, fim + 1)) as T;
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
    (p: { inlineData?: { data?: string } }) => p.inlineData?.data
  );
  if (!part) throw new Error("A narração não foi gerada agora. Tente de novo em instantes.");
  const pcm = Buffer.from(part.inlineData.data, "base64");
  return pcmParaWav(pcm, 24000).toString("base64");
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
