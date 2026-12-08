import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { getDb } from "@/db";
import { isEmailTokenValid } from "@/lib/auth/tokens";
import { ResetForm } from "./ResetForm";

export const metadata: Metadata = { title: "Criar senha nova", robots: { index: false, follow: false } };

export default async function ResetPage(props: PageProps<"/redefinir-senha/[token]">) {
  const { token } = await props.params;
  const valid = await isEmailTokenValid(await getDb(), token, "reset");
  return (
    <AuthShell title={valid ? "Criar senha nova" : "Link vencido"}>
      {valid ? (
        <ResetForm token={token} />
      ) : (
        <>
          <p className="mt-3 text-sm leading-relaxed text-ink-2">Este link venceu ou já foi usado. Por segurança, cada link vale uma vez e por 1 hora.</p>
          <Link href="/esqueci-senha" className="btn btn-primary mt-6 w-full">Pedir um link novo</Link>
        </>
      )}
    </AuthShell>
  );
}
