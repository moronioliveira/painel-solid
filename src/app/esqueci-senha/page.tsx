import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { ForgotForm } from "./ForgotForm";

export const metadata: Metadata = { title: "Esqueci a senha" };

export default function ForgotPage() {
  return (
    <AuthShell title="Esqueci a senha">
      <p className="mt-2 text-sm leading-relaxed text-ink-2">Informe o e-mail da sua conta. Enviamos um link para você criar uma senha nova.</p>
      <ForgotForm />
      <p className="mt-6 text-sm text-ink-2">
        Lembrou?{" "}
        <Link href="/login" className="font-medium text-ink underline underline-offset-4">Entrar</Link>
      </p>
    </AuthShell>
  );
}
