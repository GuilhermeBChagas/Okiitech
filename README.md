# CaixaLab — E-commerce de Embalagens Sob Medida Gravadas a Laser

Sistema full-stack em Next.js 15+ (App Router), TypeScript, Three.js, Supabase (Docker local / Cloud) e motor CAD próprio para geração de moldes paramétricos em **DXF R12 (mm)** calibrados para o **SmartCarve** (laser CO₂).

## Pré-requisitos
- Node.js 20+
- npm 10+
- Docker Desktop (para rodar o Supabase local em container)

## Setup Local (Com Supabase no Docker)
1. Instale as dependências:
   ```bash
   npm install
   ```
2. Suba o stack local do Supabase (Postgres, Auth, Storage, Studio `54323`, Mailpit `54324`):
   ```bash
   npm run db:start
   ```
3. Copie `.env.example` para `.env.local` e preencha `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY` com os valores exibidos em:
   ```bash
   npm run db:status
   ```
   *(Nunca commite `.env.local`.)*
4. Rode a validação completa e suba o app:
   ```bash
   npm run preflight
   npm run build
   npm run dev
   ```
   - Vitrine Pública: `http://localhost:3000`
   - Estúdio 3D Interativo: `http://localhost:3000/estudio/tampa-articulada` (ou `presente-cubo`, `rigida-mdf`)
   - Sacola & Checkout: `http://localhost:3000/sacola` e `http://localhost:3000/checkout`
   - Login / Cadastro: `http://localhost:3000/entrar`
   - Meus Pedidos (autenticado): `http://localhost:3000/meus-pedidos`
   - Painel Oficina (`/admin`, protegido por RBAC + RLS): `http://localhost:3000/admin`

## Contas Locais de Teste (`supabase/seed.sql`)
Senha padrão: **`CaixaLab123!`**
- `admin@caixalab.local` (`admin`) — Acesso total ao `/admin`.
- `operador@caixalab.local` (`operator`) — Nasce bloqueado (**403** Default Deny) até liberação dinâmica em `/admin/permissoes`.
- `cliente@caixalab.local` (`customer`) — Acessa loja pública e `/meus-pedidos` (**403** no `/admin`).

## Scripts Disponíveis
- `npm run dev` — Servidor Next.js em desenvolvimento
- `npm run check` — Verificação Biome (lint + formatação)
- `npm run typecheck` — Checagem estrita de tipos (`tsc --noEmit`)
- `npm run test` — Suíte de testes unitários (Vitest)
- `npm run preflight` — `check` + `typecheck` + `test`
- `npm run build` — Build de produção Next.js
- `npm run db:start` / `db:stop` / `db:status` / `db:reset` / `db:types` — Gestão do Supabase local em Docker

## Funcionalidades Entregues (Fases 1, 2, 3, 4 e 5)
- **Fase 1 (Motor CAD/DXF R12 + RBAC Default Deny):** Modelos paramétricos (`tampa-articulada`, `presente-cubo`, `rigida-mdf` 3mm/6mm com *finger joint* e *kerf*), `opentype.js` (`.TTF` → `POLYLINE 70=1`), folha `640×940 mm` com rotação 90°, escritor DXF R12 e bancada `/admin/cad-lab`.
- **Fase 2 (Vitrine + Estúdio 3D + Vetorizador):** Vitrine pública (`/`), Estúdio 3D `Three.js` sem distorção (`px/mm`), múltiplas personalizações nas 5 faces + *Safe Zone* (`FacePositionPad`), vetorizador `.SVG` direto e raster client-side (`smart`, `bw`, `color`), precificação/peso ao vivo e sacola local.
- **Fase 3 (Supabase Local, Auth, RBAC Dinâmico/RLS & `/admin` Completo):** Migrations SQL idempotentes, RLS com `(select auth.uid())`, Storage privado `dxf-files` com URL assinada de 60s, `/entrar`, `/meus-pedidos`, Fila de Produção (`/admin`), Calibração de Materiais (`/admin/materiais`), Configurações (`/admin/configuracoes`) e Matriz RBAC (`/admin/permissoes`).
- **Fase 4 (Sacola, Frete Desmontado & Checkout/Pagamento):** Sacola v2 (`/sacola`), cotação de pacote desmontado (*flat-pack*) via Melhor Envio ou Simulador Local (`/api/shipping`), checkout com recálculo 100% no servidor + checkbox legal obrigatório (`/checkout`), pagamento Pix/Cartão com Simulador Sandbox ou Mercado Pago (`/checkout/pedido/[id]`) e webhook HMAC idempotente (`/api/webhooks/payments`) gerando `.DXF` R12 automático no bucket privado `dxf-files`.
- **Fase 5 (Camada de IA Blindada):** Aba `Foto Estúdio (IA)` e botão `Limpar Brasão p/ Laser (IA)` via `/api/ai/studio-mockup` e `/api/ai/clean-logo` (Gemini Image API via `GEMINI_API_KEY` ou simulador local), protegidos por login, cota unificada de 3 créditos/dia, Turnstile + rate limit por IP, cache SHA-256 (`ai_cache`), circuit breaker diário e Monitor de Gastos em `/admin/configuracoes`.
