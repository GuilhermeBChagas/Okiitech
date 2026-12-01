---
trigger: glob
globs: "supabase/**"
description: Sincronizar schema remoto → local (supabase db pull) antes de novas migrations; seed sanitizado.
---

# Diretriz de Sincronização Obrigatória: Banco Remoto ➔ Banco Local

Para assegurar paridade entre ambientes e prevenir regressões de schema ou falhas em migrations locais:

* **Sincronização de Estrutura:** antes de criar migrations ou implementar recursos dependentes de banco, incorporar alterações do remoto com `npx supabase db pull` (ou script equivalente do projeto, ex: `npm run db:sync:remote`).
* **Versionamento de Migrations:** toda alteração vinda do remoto é consolidada em `supabase/migrations/` com timestamp cronológico válido e testada localmente com `npx supabase db reset`.
* **Proibição de Divergência:** vedado desenvolver localmente com schema descompassado do projeto remoto vinculado (`linked project`).
* **Dados de Teste:** `supabase/seed.sql` alinhado ao schema atual (ex: `npx supabase db dump --data-only --linked -f supabase/seed.sql`), **expurgando dados pessoais, confidenciais ou sensíveis antes de versionar**.
* **Tipos gerados:** após mudanças de schema, regenerar tipos (`npx supabase gen types typescript --linked > src/types/database.ts` ou caminho do projeto).
* **Nunca** aplicar migrations no remoto (`db push`) sem ordem explícita do usuário.
