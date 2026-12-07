ALTER TABLE "workspaces" ADD COLUMN "plan" text DEFAULT 'free' NOT NULL;--> statement-breakpoint
ALTER TABLE "workspaces" ADD COLUMN "plan_until" date;--> statement-breakpoint
ALTER TABLE "workspaces" ADD COLUMN "trial_ends_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "workspaces" ADD COLUMN "brand_name" text;--> statement-breakpoint
ALTER TABLE "workspaces" ADD COLUMN "brand_color" text;--> statement-breakpoint
ALTER TABLE "workspaces" ADD COLUMN "brand_logo" text;--> statement-breakpoint
-- Contas que já existiam antes dos planos são da casa (Solid Solutions): ficam no Studio, sem vencimento,
-- com a marca e o símbolo que o relatório já mostrava. Contas novas começam no grátis, com 14 dias de Pro.
UPDATE "workspaces" SET "plan" = 'studio', "brand_name" = 'Solid Solutions', "brand_logo" = '/simbolo-solid.png';
