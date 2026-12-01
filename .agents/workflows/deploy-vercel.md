---
description: Checklist de deploy seguro na Vercel (variáveis de ambiente, headers, SPA fallback e smoke test).
---

# Workflow: Deploy na Vercel

1. Rode `npm run preflight && npm run build` localmente e confirme zero erros.
2. Confira `vercel.json`:
   - Rewrite de SPA (`/(.*) -> /index.html`).
   - Headers de segurança (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`).
3. Confira variáveis de ambiente no painel da Vercel (Preview e Production):
   - `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` configuradas.
   - Chaves privadas (Service Role, Gemini API) configuradas **apenas** em Edge Functions / backend, nunca como `VITE_*`.
4. Garanta que migrations pendentes foram aplicadas no projeto Supabase de produção antes do deploy do frontend.
5. Após deploy, faça smoke test em produção (login, carregamento de permissões, rota protegida e console sem erros).

