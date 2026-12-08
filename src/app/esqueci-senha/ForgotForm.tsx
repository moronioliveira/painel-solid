"use client";

import { useActionState } from "react";
import { requestResetAction, type FormState } from "@/app/actions";

export function ForgotForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(requestResetAction, {});
  if (state.ok) {
    return <p role="status" className="mt-6 rounded-lg border border-good/40 bg-good/10 px-3 py-3 text-sm leading-relaxed text-good-ink">{state.ok}</p>;
  }
  return (
    <form action={action} className="mt-6 space-y-4">
      <div>
        <label htmlFor="email" className="label">E-mail</label>
        <input id="email" name="email" type="email" autoComplete="username" required defaultValue={state.values?.email} className="field" />
      </div>
      {state.error && <p role="alert" className="rounded-lg border border-critical/40 bg-critical/10 px-3 py-2 text-sm text-critical-ink">{state.error}</p>}
      <button type="submit" disabled={pending} className="btn btn-primary w-full">{pending ? "Enviando…" : "Enviar o link"}</button>
    </form>
  );
}
