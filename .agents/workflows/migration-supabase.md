---
description: Criar e aplicar uma migration segura e idempotente no Supabase.
---

# Workflow: Migration Supabase

1. **Sincronize primeiro:** rode `npm run db:pull` (ou `npx supabase db pull`) se houver banco remoto vinculado.
2. **Crie o arquivo:** `npx supabase migration new <nome_descritivo>`.
3. **Escreva SQL seguindo `rules/performance-egress-sql.md`:**
   - Idempotência (`IF NOT EXISTS`, `IF EXISTS`, `DROP POLICY IF EXISTS`).
   - Tipos compactos (`uuid`, `timestamptz`, `smallint`, `boolean`).
   - Índices em todas as FKs e índices parciais (`WHERE deleted_at IS NULL`) quando houver soft delete.
   - `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;`.
   - Políticas com `(select auth.uid())` e `has_permission(...)`.
   - Funções `SECURITY DEFINER` com `SET search_path = ''`.
   - Proibido `SELECT *` e `RETURNING *`.
4. **Teste localmente:** `npx supabase db reset`.
5. **Regenere tipos:** `npm run db:types`.
6. **Atualize `supabase/seed.sql`** se adicionou permissões ou dados de referência (sem dados sensíveis).

