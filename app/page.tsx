import Link from "next/link";
import { configurado, limites, temas } from "@/lib/config";
import Configuracao from "@/components/Configuracao";
import { Heroi, Monstro, Mestre } from "@/components/Personagens";

export default function Home() {
  if (!configurado) return <Configuracao />;
  return (
    <>
      <header className="topo">
        <div className="logo">⚔️ Preparação Gamificada Aberta<small>Qualquer assunto vira jogo.</small></div>
        <Link className="botao" href="/entrar">Entrar</Link>
      </header>
      <main className="wrap">
        <div className="cartao" style={{ textAlign: "center" }}>
          <div className="palco">
            <Heroi tamanho={210} />
            <span className="vs">VS</span>
            <Monstro semente="chefao-da-home" tamanho={240} chefe />
            <Mestre tamanho={190} />
          </div>
          <h1>Você traz o material. O jogo nasce.</h1>
          <p className="suave">
            Envie uma apostila, um link ou um texto — ou só diga o assunto que a IA pesquisa.
            Escolha o tema visual e estude com mapa, missões, lições narradas, Mestre IA e batalha contra o chefão.
          </p>
          <Link className="botao" href="/entrar">Criar conta grátis</Link>
          <p className="suave">Login com Google ou e-mail com confirmação. Para jogar, precisa de conta.</p>
        </div>

        <div className="grade">
          {temas.map((t) => (
            <div key={t.id} className="cartao cartao-tema">
              <Monstro semente={t.id} tamanho={190} />
              <div><strong>{t.nome}</strong></div>
              <p className="suave">{t.desc}</p>
            </div>
          ))}
        </div>

        <div className="cartao">
          <h2>Limites justos, para a cota gratuita durar</h2>
          <p className="suave">
            Por usuário, por dia: {limites.campanhasDia} campanhas novas, {limites.mestreDia} mensagens ao Mestre e{" "}
            {limites.narracaoDia} narrações. Existe também um teto diário total do site. Ao atingir, o site avisa
            em português e libera no dia seguinte — sem surpresa e sem custo para você.
          </p>
        </div>
      </main>
    </>
  );
}
