"use client";

import { useActionState } from "react";
import { resendVerificationAction, type FormState } from "@/app/actions";

/** Aviso no topo do painel enquanto o e-mail não foi confirmado, com o botão de reenviar o link. */
export function VerifyEmailBanner({ email }: { email: string }) {
  const [state, action, pending] = useActionState<FormState>(resendVerificationAction, {});
  return (
    <div className="no-print border-b border-warning/30 bg-warning/10">
      <form action={action} className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 text-sm sm:px-6">
        <span className="text-ink">
          {state.ok ?? state.error ?? (
            <>
              Confirme o seu e-mail (<strong>{email}</strong>) para receber os avisos da conta, como o fim do teste e problemas na cobrança.
            </>
          )}
        </span>
        {!state.ok && (
          <button type="submit" disabled={pending} className="tap cursor-pointer font-semibold underline underline-offset-4 disabled:opacity-60">
            {pending ? "Enviando…" : "Reenviar o link"}
          </button>
        )}
      </form>
    </div>
  );
}
