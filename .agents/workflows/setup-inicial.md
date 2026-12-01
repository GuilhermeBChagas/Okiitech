---
description: Setup inicial de novo projeto a partir do antigravity-app-template + injeção do AI Brain.
---

# Workflow: Setup Inicial de Projeto

1. Crie o repositório a partir do template (`antigravity-app-template`) ou clone-o.
2. Instale dependências: `npm install`.
3. Copie `.env.example` para `.env` e preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`. **Nunca** commite `.env`.
4. Injete/atualize `.agents/` com o `antigravity-ai-brain` (ver `README.md`).
5. Se usar Supabase local: `npm run supabase:start` e aplique as migrations (`npm run db:push` ou `npx supabase db reset`).
6. Gere os tipos do banco: `npm run db:types`.
7. Rode `npm run preflight` (Biome + TypeScript + Vitest) e `npm run build` para validar o ambiente antes da primeira feature.
8. Personalize `src/config/app.ts` e `src/styles/index.css` (tokens `@theme`).

