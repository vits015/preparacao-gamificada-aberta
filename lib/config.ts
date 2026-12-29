export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
export const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
export const configurado = Boolean(supabaseUrl && supabaseAnonKey);

export const limites = {
  campanhasDia: Number(process.env.MAX_CAMPANHAS_POR_DIA || 2),
  geracaoDia: Number(process.env.MAX_ETAPAS_GERACAO_POR_DIA || 14),
  mestreDia: Number(process.env.MAX_MESTRE_POR_DIA || 20),
  narracaoDia: Number(process.env.MAX_NARRACOES_POR_DIA || 12),
  globalDia: Number(process.env.MAX_IA_GLOBAL_POR_DIA || 200),
};

export const temas = [
  { id: "porto-rpg", nome: "Porto RPG", desc: "Docas, navios e guildas de aventureiros" },
  { id: "academia-magia", nome: "Academia de Magia", desc: "Grimórios, feitiços e torres arcanas" },
  { id: "cyberpunk", nome: "Cyberpunk Neon", desc: "Cidade neon, hackers e corporações" },
  { id: "espacial", nome: "Expedição Espacial", desc: "Planetas, naves e estações orbitais" },
  { id: "piratas", nome: "Piratas do Saber", desc: "Tesouros, ilhas e batalhas navais" },
  { id: "faroeste", nome: "Faroeste", desc: "Deserto, saloons e duelos ao meio-dia" },
];
