---
description: Criar um CRUD completo com Supabase (migration, RLS, service, hook, UI e permissão Default Deny).
---

# Workflow: CRUD Completo com Supabase

1. **Planejar antes de codar:** crie um plano `.md` curto listando tabela, colunas, permissões, efeitos adversos e aguarde aprovação.
2. **Sync remoto (se aplicável):** `npm run db:pull`.
3. **Migration idempotente (`supabase/migrations/`):**
   - `CREATE TABLE IF NOT EXISTS ...` com `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`, `created_at`, `updated_at`, `deleted_at` (se soft delete).
   - Índices em FKs e `WHERE deleted_at IS NULL`.
   - `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;`.
   - Políticas usando `public.has_permission('<recurso>.<acao>')` e `(select auth.uid())`.
   - Inserir as permissões novas na tabela `permissions` (acesso inicial só `admin`).
4. **Regenerar tipos:** `npm run db:types`.
5. **Service (`src/features/<dom>/services/`):**
   - Definir constante `SELECT_COLUMNS = 'id, ...'` (proibido `*`).
   - Paginação com `.range(from, to)`.
   - Validação de payload com `zod`.
6. **Hook (`src/features/<dom>/hooks/`):** estado de loading/erro, refetch e mutações com toast (`sonner`).
7. **UI (`src/features/<dom>/components/`):** `DataTable` + `FormModal` (tela cheia no mobile) + `DetailModal` (bottom-sheet no mobile) + `ConfirmModal`.
8. **Testes e Preflight:** teste unitário do schema/service e `npm run preflight`.

