# Regras do Projeto — CaixaLab

E-commerce brasileiro de embalagens físicas sob medida cortadas e gravadas a laser CO₂ (Papel Kraft 300g, Papelão Micro-ondulado e MDF 3 mm / 6 mm), com exportação privada de `.DXF` R12 calibrado para **SmartCarve**.

- **Stack:** Next.js 15+ (App Router), React 19, TypeScript (`strict`), Tailwind CSS v4 (`@theme`), Biome, Vitest, Zod, `opentype.js`, `sonner`.
- **Referências:** [`docs/PRD.md`](docs/PRD.md) e [`docs/DESIGN.md`](docs/DESIGN.md).
- **Comandos:**
  - `npm run dev` — servidor de desenvolvimento
  - `npm run check` — Biome lint + format check
  - `npm run typecheck` — `tsc --noEmit`
  - `npm run test` — `vitest run`
  - `npm run preflight` — `check` + `typecheck` + `test`
  - `npm run build` — build de produção Next.js
  - `npm run db:start` / `db:stop` / `db:reset` / `db:types` — Supabase local (Docker)
- **Regras de Domínio:**
  - Cliente final vê e digita sempre em **centímetros (cm)**; motor CAD e `/admin` operam em **milímetros (mm)**.
  - Arquivos `.DXF` são estritamente privados (nunca expostos na loja pública; bucket `dxf-files` privado com URL assinada 60s).
  - O link para `/admin` **nunca** deve aparecer no menu público.
  - Segredos (`SUPABASE_SERVICE_ROLE_KEY`, `MELHOR_ENVIO_TOKEN`, `MERCADOPAGO_ACCESS_TOKEN`, `PAYMENT_WEBHOOK_SECRET`, `GEMINI_API_KEY`, `TURNSTILE_SECRET_KEY`, `UPSTASH_REDIS_REST_TOKEN`) ficam exclusivamente em `.env.local` (server-side).

<!-- AI-BRAIN:START -->
Leia e siga [.agents/AGENTS.md](.agents/AGENTS.md) como superfÃ­cie canÃ´nica de arquitetura, UI/UX, RBAC, SQL, commits e workflows.
Consulte tambÃ©m o Ã­ndice de skills em [.agents/skills/index.md](.agents/skills/index.md) e o AGENTS.md aninhado mais prÃ³ximo da pasta editada.
<!-- AI-BRAIN:END -->