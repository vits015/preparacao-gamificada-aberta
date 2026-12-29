export default function Configuracao() {
  return (
    <div className="wrap">
      <div className="cartao">
        <div className="monstro">🛠️</div>
        <h1>Quase lá: falta configurar as chaves</h1>
        <p>
          O site está no ar, mas ainda não tem as chaves gratuitas ligadas. Sem elas não dá para criar conta
          nem gerar campanhas — e nenhuma chave é inventada ou embutida no código.
        </p>
        <ol>
          <li>Crie um projeto gratuito no <a href="https://supabase.com/dashboard" target="_blank" rel="noreferrer">Supabase</a> e rode o SQL de <code>supabase/schema.sql</code>.</li>
          <li>Ative Email e Google em Authentication → Providers, com confirmação de e-mail ligada.</li>
          <li>Crie uma chave gratuita no <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">Google AI Studio</a>.</li>
          <li>Coloque as variáveis de ambiente na Vercel (lista completa no README do projeto) e faça um novo deploy.</li>
        </ol>
        <p className="suave">Passo a passo detalhado, com URLs de callback exatas, está no README do repositório do site.</p>
      </div>
    </div>
  );
}
