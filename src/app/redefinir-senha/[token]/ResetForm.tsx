"use client";

import { useActionState } from "react";
import { resetPasswordAction, type FormState } from "@/app/actions";

export function ResetForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(resetPasswordAction, {});
  return (
    <form action={action} className="mt-6 space-y-4">
      <input type="hidden" name="token" value={token} />
      <div>
        <label htmlFor="password" className="label">Senha nova</label>
        <input id="password" name="password" type="password" autoComplete="new-password" required minLength={10} aria-describedby="password-hint" className="field" />
        <p id="password-hint" className="mt-1 text-xs text-ink-2">Pelo menos 10 caracteres. As sessões abertas em outros aparelhos serão encerradas.</p>
      </div>
      <div>
        <label htmlFor="passwordConfirm" className="label">Repita a senha nova</label>
        <input id="passwordConfirm" name="passwordConfirm" type="password" autoComplete="new-password" required minLength={10} className="field" />
      </div>
      {state.error && <p role="alert" className="rounded-lg border border-critical/40 bg-critical/10 px-3 py-2 text-sm text-critical-ink">{state.error}</p>}
      <button type="submit" disabled={pending} className="btn btn-primary w-full">{pending ? "Salvando…" : "Salvar e entrar"}</button>
    </form>
  );
}
