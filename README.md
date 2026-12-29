# Preparação Gamificada Aberta — site independente

Site público do jogo de estudo: para entrar precisa criar conta (Google ou
e-mail/senha com confirmação por e-mail). A IA usa chave gratuita do Gemini,
só no servidor, com limites por usuário/dia para a cota gratuita durar.

**URL de produção:** https://preparacao-gamificada-aberta.vercel.app
(se a Vercel atribuir outro domínio, troque `SITE` abaixo pelo domínio real.)

## O que já funciona sem nenhuma chave

O site abre numa tela de configuração em português explicando o que falta.
Nada quebra, nenhum erro em inglês. Login e IA só ligam depois dos passos abaixo.

## Passos do dono (uma vez só, tudo gratuito)

### 1. Supabase (contas + banco)
1. Crie um projeto em https://supabase.com/dashboard (plano Free).
2. No projeto: **SQL Editor → New query**, cole todo o conteúdo de
   `supabase/schema.sql` e clique **Run**.
3. **Authentication → Providers → Email**: deixe ativado e **Confirm email**
   ligado (é o e-mail de confirmação).
4. **Authentication → Providers → Google**: ative. Ele mostra uma
   **Callback URL** no formato `https://SEU-PROJETO.supabase.co/auth/v1/callback`.
5. **Authentication → URL Configuration**:
   - Site URL: `https://preparacao-gamificada-aberta.vercel.app`
   - Redirect URLs: adicione `https://preparacao-gamificada-aberta.vercel.app/auth/callback`
     (e `http://localhost:3000/auth/callback` se for testar local).
6. **Settings → API**: copie **Project URL** e a chave **anon public**.

### 2. Google OAuth (login com Google)
1. Em https://console.cloud.google.com/apis/credentials crie um
   **OAuth client ID** do tipo **Web application**.
2. Em **Authorized redirect URIs**, cole a Callback URL do Supabase do passo 1.4
   (`https://SEU-PROJETO.supabase.co/auth/v1/callback`).
3. Copie **Client ID** e **Client Secret** e cole no Supabase em
   Authentication → Providers → Google. Salve.

### 3. Chave gratuita de IA (Gemini)
1. Em https://aistudio.google.com/apikey crie uma API key (gratuita).
2. Ela vai **só** na variável de ambiente do servidor. Nunca cole no código
   nem no navegador. No plano gratuito o Google pode usar o conteúdo para
   melhorar os produtos deles — avise seus usuários se isso importar.

### 4. Variáveis de ambiente na Vercel
Projeto `preparacao-gamificada-aberta` → **Settings → Environment Variables**,
adicione (Production) e faça **Redeploy**:

```
NEXT_PUBLIC_SUPABASE_URL=https://SEU-PROJETO.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon public>
GEMINI_API_KEY=<chave do AI Studio>
GEMINI_MODEL=gemini-3.5-flash-lite
GEMINI_TTS_MODEL=gemini-3.8-flash-lite-tts
MAX_CAMPANHAS_POR_DIA=2
MAX_ETAPAS_GERACAO_POR_DIA=14
MAX_MESTRE_POR_DIA=20
MAX_NARRACOES_POR_DIA=12
MAX_IA_GLOBAL_POR_DIA=200
```

## Limites de uso (proteção da cota gratuita)

Contados no banco **antes** de cada chamada de IA, por usuário/dia e um teto
global/dia (`registrar_uso` no schema). Padrões conservadores:

| Uso | Limite/usuário/dia |
|---|---|
| Campanhas novas | 2 |
| Etapas de geração | 14 |
| Mensagens ao Mestre | 20 |
| Narrações | 12 |
| **Total do site (todos os usuários)** | **200 chamadas/dia** |

Ao atingir, o site responde em português e libera no dia seguinte.
Ajuste pelas variáveis `MAX_*` acima. Não crie várias contas/chaves para
fugir do limite: é caminho para banimento do provedor.

## Como funciona

- **Portal de criação**: assunto por prompt (IA pesquisa na internet, com
  fontes), upload de apostila (PDF/.txt/.md), link ou texto colado; tema por
  template (6) ou prompt livre. O jogo só começa com assunto + tema.
- **Geração em etapas salvas**: etapa 0 monta o mapa; etapas 1–4 geram uma
  região por vez (missões, lições, quiz, boss, monstros do assunto+tema).
  Cada chamada faz uma etapa e salva — não estoura timeout e dá para
  continuar de onde parou.
- **Jogo**: mapa de regiões, treino com mini vídeo narrado (voz natural via
  TTS do Gemini, lição inteira numa chamada só com cache — a cota gratuita
  de voz é apertada), trilha chiptune e efeitos por interação (WebAudio,
  botão 🔊 para desligar), personagens pixel/chibi animados e monstros
  únicos por missão, painel de cota do dia (uso vs limite por usuário), flashcards, quiz com alternativas plausíveis,
  Mestre IA, batalha de boss com 5 perguntas e dano dos dois lados,
  histórico de tentativas com resposta e correção, XP.
- **Segurança**: Row Level Security — cada usuário só vê as próprias
  campanhas. A chave de IA nunca vai ao navegador.

## Rodar local

```bash
npm install
cp .env.example .env.local   # preencha as chaves
npm run dev
```

> Atualização de schema: se o banco já existia antes do painel de cota,
> rode de novo o `supabase/schema.sql` inteiro no SQL Editor (ele é
> idempotente) para criar a função `ler_cota`, que libera a leitura do
> teto global. Sem ela, o painel mostra a cota do usuário e avisa que não
> conseguiu ler o global.
