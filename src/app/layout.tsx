import type { Metadata } from "next";
import { IBM_Plex_Mono, Manrope, Space_Grotesk } from "next/font/google";
import "./globals.css";

/** As fontes do site da Solid. O next/font baixa no build e serve do próprio painel (nenhuma ida ao Google). */
const manrope = Manrope({ subsets: ["latin", "latin-ext"], variable: "--font-manrope", display: "swap" });
const spaceGrotesk = Space_Grotesk({ subsets: ["latin", "latin-ext"], variable: "--font-space-grotesk", display: "swap" });
const plexMono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-plex-mono", display: "swap" });

/**
 * Tempo máximo de cada página no servidor. Se o banco travar, a pessoa vê um erro em 1 minuto
 * em vez de a tela ficar carregando até o limite da Vercel (5 minutos).
 */
export const maxDuration = 60;

export const metadata: Metadata = {
  title: { default: "Painel Solid", template: "%s · Painel Solid" },
  description: "Painel de clientes de Google Ads com relatório pronto para o seu cliente.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${manrope.variable} ${spaceGrotesk.variable} ${plexMono.variable} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
