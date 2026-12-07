"use client";

import { useActionState, useState } from "react";
import { saveBrandAction, type FormState } from "@/app/actions";

const DEFAULT_COLOR = "#ff8a1f";

/** Marca do relatório: nome, cor e logo, com a prévia do topo do relatório que o cliente vê. */
export function BrandForm({ name, color, logo, fallbackName }: { name: string | null; color: string | null; logo: string | null; fallbackName: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveBrandAction, {});
  const [previewName, setPreviewName] = useState(name ?? "");
  const [previewColor, setPreviewColor] = useState(color ?? DEFAULT_COLOR);
  const [previewLogo, setPreviewLogo] = useState<string | null>(logo);
  const [removeLogo, setRemoveLogo] = useState(false);

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <form action={action} className="space-y-5">
        <div>
          <label htmlFor="brandName" className="label">Nome no relatório</label>
          <input
            id="brandName"
            name="brandName"
            maxLength={80}
            placeholder={fallbackName}
            defaultValue={state.values?.brandName ?? name ?? ""}
            onChange={(e) => setPreviewName(e.target.value)}
            className="field"
          />
          <p className="hint">Vazio, o relatório usa o nome da sua conta.</p>
        </div>
        <div>
          <label htmlFor="brandColor" className="label">Cor de destaque</label>
          <div className="flex items-center gap-3">
            <input
              id="brandColor"
              name="brandColor"
              type="color"
              defaultValue={color ?? DEFAULT_COLOR}
              onChange={(e) => setPreviewColor(e.target.value)}
              className="h-11 w-16 cursor-pointer rounded-lg border border-line-strong bg-field p-1"
            />
            <span className="num font-mono text-sm text-ink-2">{previewColor}</span>
          </div>
        </div>
        <div>
          <label htmlFor="logo" className="label">Logo</label>
          <input
            id="logo"
            name="logo"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              setRemoveLogo(false);
              const reader = new FileReader();
              reader.onload = () => setPreviewLogo(typeof reader.result === "string" ? reader.result : null);
              reader.readAsDataURL(file);
            }}
            className="field file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-surface-2 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-ink"
          />
          <p className="hint">PNG, JPG ou WebP com até 200 KB. Fundo transparente fica melhor sobre a faixa escura do relatório.</p>
          {previewLogo && (
            <label className="mt-2 inline-flex items-center gap-2 text-sm text-ink-2">
              <input type="checkbox" name="removeLogo" value="1" checked={removeLogo} onChange={(e) => setRemoveLogo(e.target.checked)} />
              Remover a logo
            </label>
          )}
        </div>
        {state.error && <p role="alert" className="rounded-lg border border-critical/40 bg-critical/10 px-3 py-2 text-sm text-critical-ink">{state.error}</p>}
        {state.ok && <p role="status" className="rounded-lg border border-good/40 bg-good/10 px-3 py-2 text-sm text-good-ink">{state.ok}</p>}
        <button type="submit" disabled={pending} className="btn btn-primary">{pending ? "Salvando…" : "Salvar marca"}</button>
      </form>

      <figure>
        <figcaption className="eyebrow">Prévia do topo do relatório</figcaption>
        <div className="mt-3 overflow-hidden rounded-xl border border-line bg-white text-[#141414] shadow-xl">
          <div className="flex items-center gap-3 bg-black px-5 py-3.5 text-white">
            {previewLogo && !removeLogo && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={previewLogo} alt="" className="h-8 w-auto max-w-[150px] object-contain" />
            )}
            <span className="text-[15px] font-semibold">{previewName.trim() || fallbackName}</span>
          </div>
          <div className="h-[3px]" style={{ background: previewColor }} />
          <div className="px-5 py-6">
            <p className="text-[13px] text-[#52514e]">Relatório de anúncios no Google</p>
            <p className="mt-1 font-display text-[22px] font-semibold">Nome do seu cliente</p>
            <p className="mt-4 font-display text-[48px] leading-none font-semibold">24</p>
            <p className="mt-1 text-[15px]">contatos pelos anúncios no Google</p>
            <p className="mt-4 text-[12px] text-[#52514e]">Exemplo de prévia, com números ilustrativos.</p>
          </div>
        </div>
      </figure>
    </div>
  );
}
