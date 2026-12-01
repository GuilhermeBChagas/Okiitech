---
name: supabase-specialist
description: "Especialista em Supabase/PostgreSQL: migrations idempotentes, RLS otimizado com (select auth.uid()), redução de egress, RPCs anti-N+1 e geração de tipos."
---

# Supabase Specialist

Use esta skill ao criar migrations, funções SQL, políticas de RLS, queries com `@supabase/supabase-js` ou sincronizar schemas.

## Regras de Ouro (Egress & Segurança)
1. **Sync antes de migrar:** rode `npx supabase db pull` antes de criar novas migrations se houver banco remoto vinculado.
2. **Zero `SELECT *` / `RETURNING *`:** liste explicitamente apenas as colunas necessárias tanto em SQL quanto em `.select('id, name, ...')`.
3. **Paginação estrita:** toda listagem usa `.range(from, to)` ou `LIMIT/OFFSET` / cursor.
4. **RLS performático:** use `(select auth.uid())` em vez de `auth.uid()` direto dentro de políticas para evitar reavaliação por linha.
5. **Índices estratégicos:** indexe toda Foreign Key, colunas de filtro frequente e use índices parciais `WHERE deleted_at IS NULL` quando houver soft delete.
6. **RPCs `SECURITY DEFINER`:** sempre declare `SET search_path = ''` e valide permissão do chamador dentro da função.
7. **Idempotência:** use `CREATE TABLE IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS` e `DROP POLICY IF EXISTS ... CREATE POLICY ...`.
8. **Tipos sincronizados:** após alterar o schema, regenere `src/types/database.types.ts` via `supabase gen types typescript`.

