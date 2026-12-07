/** Marca que aparece no relatório do cliente: a do freelancer nos planos pagos; no grátis, o nome da conta e o selo do Painel Solid. */
import type { Workspace } from "@/db/schema";
import type { Plan } from "./plans";

export type ReportBrand = {
  name: string;
  /** Data URL de imagem ou caminho do próprio painel ("/arquivo.png"). */
  logo: string | null;
  /** Cor da linha de destaque (#rrggbb). */
  color: string | null;
  /** Mostra "Relatório feito com Painel Solid" no rodapé. */
  poweredBy: boolean;
};

export const LOGO_MAX_BYTES = 200 * 1024;
export const LOGO_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;

export const isHexColor = (s: string | null | undefined): s is string => !!s && /^#[0-9a-f]{6}$/i.test(s);

/** Só imagem em data URL dos tipos aceitos, ou caminho local. Evita qualquer outro esquema (javascript:, http:). */
export function isSafeLogo(s: string | null | undefined): s is string {
  if (!s) return false;
  if (/^\/[A-Za-z0-9._-]+\.(png|jpe?g|webp)$/.test(s)) return true;
  return /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(s);
}

export function brandFor(ws: Pick<Workspace, "name" | "brandName" | "brandColor" | "brandLogo">, plan: Pick<Plan, "features">): ReportBrand {
  if (!plan.features.ownBrand) return { name: ws.name, logo: null, color: null, poweredBy: true };
  return {
    name: ws.brandName?.trim() || ws.name,
    logo: isSafeLogo(ws.brandLogo) ? ws.brandLogo : null,
    color: isHexColor(ws.brandColor) ? ws.brandColor : null,
    poweredBy: false,
  };
}
