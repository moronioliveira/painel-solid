import { cookies } from "next/headers";

/** Tema do painel. Escuro é o padrão (o visual do site da Solid); a pessoa escolhe o claro pelo botão do topo. */
export type Theme = "light" | "dark";
export const THEME_COOKIE = "ps_theme";

export async function getTheme(): Promise<Theme> {
  return (await cookies()).get(THEME_COOKIE)?.value === "light" ? "light" : "dark";
}

/** Classe que liga o tema escuro (as cores ficam em globals.css). */
export const themeClass = (t: Theme) => (t === "dark" ? "theme-dark" : "");
