import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { getDb } from "@/db";
import { confirmEmail } from "@/lib/auth/recovery";

export const metadata: Metadata = { title: "Confirmar e-mail", robots: { index: false, follow: false } };

/** Abrir o link já confirma. Link vencido ou usado mostra como pedir outro, sem dizer de quem é. */
export default async function ConfirmEmailPage(props: PageProps<"/confirmar-email/[token]">) {
  const { token } = await props.params;
  const ok = await confirmEmail(await getDb(), token);
  return (
    <AuthShell title={ok ? "E-mail confirmado" : "Link vencido"}>
      <p className="mt-3 text-sm leading-relaxed text-ink-2">
        {ok
          ? "Pronto. Você vai receber os avisos importantes da conta neste e-mail."
          : "Este link venceu ou já foi usado. Se o seu e-mail ainda não está confirmado, peça um link novo pelo aviso no topo do painel."}
      </p>
      <Link href="/" className="btn btn-primary mt-6 w-full">Ir para o painel</Link>
    </AuthShell>
  );
}
