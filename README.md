# CaixaLab — E-commerce de Embalagens Sob Medida Gravadas a Laser

Sistema full-stack em Next.js 15+ (App Router), TypeScript e motor CAD próprio para geração de moldes paramétricos em **DXF R12 (mm)** calibrados para o **SmartCarve** (laser CO₂).

## Pré-requisitos
- Node.js 20+
- npm 10+

## Setup Local (Fase 1)
1. Instale as dependências:
   ```bash
   npm install
   ```
2. Copie `.env.example` para `.env.local` e defina `ADMIN_DEV_SECRET` (nunca commite `.env.local`).
3. Rode a validação completa:
   ```bash
   npm run preflight
   npm run build
   ```
4. Inicie o servidor de desenvolvimento:
   ```bash
   npm run dev
   ```
   - Vitrine inicial (pública): `http://localhost:3000`
   - Bancada Técnica CAD/DXF (privada): `http://localhost:3000/admin/cad-lab`

## Scripts Disponíveis
- `npm run dev` — Servidor Next.js em desenvolvimento
- `npm run check` — Verificação Biome (lint + formatação)
- `npm run typecheck` — Checagem estrita de tipos (`tsc --noEmit`)
- `npm run test` — Suíte de testes unitários (Vitest)
- `npm run preflight` — `check` + `typecheck` + `test`
- `npm run build` — Build de produção Next.js

## Validação no SmartCarve (Fase 1)
Na bancada `/admin/cad-lab`, gere e abra no **SmartCarve**:
1. **Caixa Tampa Articulada — Kraft 300g** (vinco contínuo + texto `.TTF` acentuado)
2. **Caixa Presente Cubo — Papelão Micro** (vinco tracejado `3mm/2mm`)
3. **Caixa Rígida — MDF 3mm Cru** (*finger joint* com `kerf = 0.15 mm`)
4. **Caixa Rígida — MDF 6mm Branco** (espessura `6.0 mm` + validação de área útil / rotação 90°)
