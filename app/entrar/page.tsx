"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase-client";
import { configurado } from "@/lib/config";
import Configuracao from "@/components/Configuracao";
import { Heroi } from "@/components/Personagens";

export default function Entrar() {
  const router = useRouter();
  const [modo, setModo] = useState<"entrar" | "criar">("criar");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [msg, setMsg] = useState("");
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);

  if (!configurado) return <Configuracao />;

  async function google() {
    setErro("");
    const sb = supabaseBrowser();
    const { error } = await sb.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) setErro("Não consegui abrir o login do Google. Tente de novo em instantes.");
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setErro(""); setMsg(""); setOcupado(true);
    const sb = supabaseBrowser();
    try {
      if (modo === "criar") {
        const { error } = await sb.auth.signUp({
          email, password: senha,
          options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
        });
        if (error) throw error;
        setMsg("Conta criada! Enviamos um e-mail de confirmação — abra sua caixa de entrada (e o spam) e clique no link para ativar. Depois é só entrar.");
      } else {
        const { error } = await sb.auth.signInWithPassword({ email, password: senha });
        if (error) throw error;
        router.push("/app");
        router.refresh();
      }
    } catch (err: any) {
      const m = String(err?.message || "");
      if (m.includes("Invalid login")) setErro("E-mail ou senha incorretos. Se acabou de criar a conta, confirme pelo e-mail primeiro.");
      else if (m.includes("already registered")) setErro("Esse e-mail já tem conta. Use a aba Entrar.");
      else if (m.includes("Password")) setErro("A senha precisa ter pelo menos 6 caracteres.");
      else setErro("Não consegui concluir agora. Confira os dados e tente de novo.");
    } finally {
      setOcupado(false);
    }
  }

  return (
    <main className="wrap" style={{ maxWidth: 520 }}>
      <div className="cartao">
        <div className="palco"><Heroi tamanho={200} estado="vitoria" /></div>
        <h1 style={{ textAlign: "center" }}>{modo === "criar" ? "Criar conta" : "Entrar"}</h1>
        <button className="botao google" onClick={google}>Continuar com Google</button>
        <p className="suave" style={{ textAlign: "center" }}>ou com e-mail e senha</p>
        <div className="abas" style={{ justifyContent: "center" }}>
          <button className={`aba ${modo === "criar" ? "ativa" : ""}`} onClick={() => setModo("criar")}>Criar conta</button>
          <button className={`aba ${modo === "entrar" ? "ativa" : ""}`} onClick={() => setModo("entrar")}>Entrar</button>
        </div>
        <form onSubmit={enviar}>
          <label>E-mail</label>
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@email.com" />
          <label>Senha</label>
          <input type="password" required minLength={6} value={senha} onChange={(e) => setSenha(e.target.value)} placeholder="mínimo 6 caracteres" />
          {erro && <p className="erro">{erro}</p>}
          {msg && <p className="ok">{msg}</p>}
          <button className="botao" style={{ width: "100%" }} disabled={ocupado}>
            {ocupado ? "Aguarde…" : modo === "criar" ? "Criar conta e receber confirmação" : "Entrar"}
          </button>
        </form>
      </div>
    </main>
  );
}
