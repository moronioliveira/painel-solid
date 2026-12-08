import type { Metadata } from "next";
import { LegalDocument } from "@/components/LegalDocument";
import { TERMS } from "@/content/legal";

export const metadata: Metadata = { title: "Termos de uso", robots: { index: true, follow: true } };

export default function TermsPage() {
  return <LegalDocument doc={TERMS} other={{ href: "/privacidade", label: "Política de privacidade" }} />;
}
