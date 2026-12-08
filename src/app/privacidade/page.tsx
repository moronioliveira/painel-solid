import type { Metadata } from "next";
import { LegalDocument } from "@/components/LegalDocument";
import { PRIVACY } from "@/content/legal";

export const metadata: Metadata = { title: "Política de privacidade", robots: { index: true, follow: true } };

export default function PrivacyPage() {
  return <LegalDocument doc={PRIVACY} other={{ href: "/termos", label: "Termos de uso" }} />;
}
