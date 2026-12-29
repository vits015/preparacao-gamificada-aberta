import "./globals.css";
import BotaoSom from "@/components/BotaoSom";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Preparação Gamificada Aberta",
  description: "Qualquer assunto vira jogo: você traz o material, escolhe o tema e estuda enfrentando monstros e chefões.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}<BotaoSom /></body>
    </html>
  );
}
