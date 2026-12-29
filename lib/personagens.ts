// Personagens chibi 3D originais (assets em public/personagens/*.webp,
// gerados em folhas e recortados com fundo transparente). A escolha do
// monstro usa palavras do assunto/tema quando reconhece; senão, uma
// variação estável pela semente — mesma missão, mesmo monstro.
export const TODOS = [
  "dragao", "slime", "robo", "fantasma", "cogumelo", "olho", "pirata",
  "mago", "cowboy", "astronauta", "cyberpunk", "marinheiro", "kraken",
  "golem", "gato-mago", "fenix", "esqueleto-pirata", "alien", "vampiro",
  "mumia", "yeti", "abobora", "abelha", "coruja", "cientista", "chef",
  "musico", "atleta", "detetive", "jardineiro", "ferreiro",
  "bibliotecaria", "super-heroi",
] as const;

const POR_TEMA: Record<string, string> = {
  "porto-rpg": "marinheiro",
  "academia-magia": "mago",
  "cyberpunk": "cyberpunk",
  "espacial": "astronauta",
  "piratas": "pirata",
  "faroeste": "cowboy",
};

// Palavra no nome/habilidade/assunto -> personagem que combina
const POR_PALAVRA: [RegExp, string][] = [
  [/drag[aã]o|wyvern/i, "dragao"],
  [/slime|gelatina|gosma/i, "slime"],
  [/rob[oô]|android|m[aá]quina|automa/i, "robo"],
  [/fantasma|esp[ií]rito|assombra/i, "fantasma"],
  [/cogumelo|fungo/i, "cogumelo"],
  [/olho|tent[aá]culo|polvo/i, "olho"],
  [/pirata|cors[aá]rio/i, "pirata"],
  [/mago|magia|feitice|brux|grim[oó]rio|arcano/i, "mago"],
  [/cowboy|faroeste|xerife|deserto/i, "cowboy"],
  [/astronauta|espa[cç]o|planeta|[oó]rbita|nave/i, "astronauta"],
  [/cyber|hacker|neon|digital|c[oó]digo|programa|software|computa/i, "cyberpunk"],
  [/marinheiro|porto|navio|doca|capit[aã]o/i, "marinheiro"],
  [/kraken|lula|mar\b|oceano|praia/i, "kraken"],
  [/golem|pedra|rocha|montanha/i, "golem"],
  [/gatinh|gato|gata|felino|bichano/i, "gato-mago"],
  [/cachorro|cao|cão|pet|animal/i, "gato-mago"],
  [/f[eê]nix|fogo|chama|inc[eê]ndio/i, "fenix"],
  [/esqueleto|ossos|caveira/i, "esqueleto-pirata"],
  [/alien|extraterrestre|ufo|ovni/i, "alien"],
  [/vampiro|sangue/i, "vampiro"],
  [/m[uú]mia|egito|pir[aâ]mide|fara[oó]/i, "mumia"],
  [/yeti|neve|gelo|inverno|frio/i, "yeti"],
  [/ab[oó]bora|halloween/i, "abobora"],
  [/abelha|mel|inseto/i, "abelha"],
  [/coruja|hist[oó]ria|filosofia/i, "coruja"],
  [/cientista|qu[ií]mica|biologia|f[ií]sica|labora|experimento|c[eé]lula|dna|reprodu/i, "cientista"],
  [/chef|culin[aá]ria|receita|cozinha|comida|confeita/i, "chef"],
  [/m[uú]sica|viol[aã]o|guitarra|ritmo/i, "musico"],
  [/esporte|atleta|futebol|treino f[ií]sico|corrida/i, "atleta"],
  [/detetive|mist[eé]rio|investiga|crime/i, "detetive"],
  [/jardim|planta|bot[aâ]nica|fotoss[ií]ntese|natureza/i, "jardineiro"],
  [/ferreiro|metal|forja|engenharia/i, "ferreiro"],
  [/livro|leitura|literatura|biblioteca|portugu[eê]s|gram[aá]tica/i, "bibliotecaria"],
  [/super|her[oó]i|poder/i, "super-heroi"],
  [/matem[aá]tica|c[aá]lculo|[aá]lgebra|geometria/i, "coruja"],
  [/sa[uú]de|corpo|anatomia|medicina/i, "cientista"],
  [/dinheiro|finan[cç]|economia|vendas|marketing/i, "detetive"],
];

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return Math.abs(h);
}

export function personagemDoMonstro(semente: string, chefe = false): string {
  const s = (semente || "").trim();
  if (POR_TEMA[s]) return POR_TEMA[s];
  if (s === "chefao-da-home" || s === "portal-nova-campanha") return "boss-dragao";
  // Semente em segmentos separados por "|" em ordem de prioridade:
  // assunto | habilidade | nome do chefão/monstro | tema. O assunto manda:
  // campanha de gatinhos tem chefão felino mesmo com tema de piratas, e
  // nunca cai num dragão genérico fixo.
  const segmentos = s.split("|").map((x) => x.trim()).filter(Boolean);
  for (const seg of segmentos) {
    for (const [re, nome] of POR_PALAVRA) if (re.test(seg)) return nome;
    if (POR_TEMA[seg]) return POR_TEMA[seg];
  }
  // Sem palavra conhecida: variação estável derivada do contexto inteiro
  // (mesma campanha/missão, mesmo chefão; assuntos diferentes variam).
  return TODOS[hash(s) % TODOS.length];
}

export const caminhoPersonagem = (nome: string) => `/personagens/${nome}.webp`;
