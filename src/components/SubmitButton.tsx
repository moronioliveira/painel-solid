"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useFormStatus } from "react-dom";

/**
 * Botão de envio que aceita um único clique: trava assim que o formulário é enviado e mostra o andamento.
 * O servidor também ignora pedidos repetidos (ver src/lib/idempotency.ts); isto evita o segundo envio na origem.
 */
export function SubmitButton({ children, pendingLabel, className = "btn btn-quiet" }: { children: ReactNode; pendingLabel: string; className?: string }) {
  const { pending } = useFormStatus();
  // Trava imediata: entre o clique e o React marcar "enviando" ainda caberia um segundo clique.
  const locked = useRef(false);
  const wasPending = useRef(false);
  useEffect(() => {
    // Terminou sem sair da tela (por exemplo, erro): libera para tentar de novo.
    if (wasPending.current && !pending) locked.current = false;
    wasPending.current = pending;
  }, [pending]);
  return (
    <button
      type="submit"
      disabled={pending}
      className={className}
      onClick={(e) => {
        if (locked.current) {
          e.preventDefault();
          return;
        }
        locked.current = true;
      }}
    >
      {pending ? pendingLabel : children}
    </button>
  );
}
