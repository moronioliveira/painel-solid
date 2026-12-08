import { NextResponse, type NextRequest } from "next/server";

/**
 * Quem abre "/" sem estar logado vê a página de venda (/site); quem está logado vê o painel.
 * O endereço continua "/" para o visitante. A sessão em si é conferida pelo painel.
 */
export function proxy(request: NextRequest) {
  if (!request.cookies.has("ps_session")) return NextResponse.rewrite(new URL("/site", request.url));
  return NextResponse.next();
}

export const config = { matcher: "/" };
