# Supabase Local & Migração para Nuvem — CaixaLab

Este diretório contém a configuração local em Docker (`config.jsonc`), as migrations SQL idempotentes (`migrations/`) e o seed de desenvolvimento (`seed.sql`).

## Comandos Locais (Docker Desktop obrigatório)

1. Subir o stack local (Postgres, Auth, Storage, Studio `54323`, Mailpit `54324`):
   ```bash
   npm run db:start
   ```
2. Conferir URL e chaves locais geradas pelo Supabase CLI:
   ```bash
   npm run db:status
   ```
   Copie `API URL`, `anon key` e `service_role key` para o arquivo `.env.local` (baseado em `.env.example`).
3. Resetar o banco aplicando migrations + `seed.sql` do zero:
   ```bash
   npm run db:reset
   ```
4. Regenerar os tipos TypeScript após alterar migrations:
   ```bash
   npm run db:types
   ```
5. Parar os containers:
   ```bash
   npm run db:stop
   ```

## Contas Locais de Teste (`seed.sql`)

Todas as contas locais usam a senha padrão **`CaixaLab123!`**:

- **`admin@caixalab.local`** (`role: 'admin'`) — Acesso total ao `/admin`, materiais, configurações, bancada CAD e matriz de permissões.
- **`operador@caixalab.local`** (`role: 'operator'`) — Nasce com **0 permissões** (RBAC Default Deny, recebe 403 até que o admin libere permissões em `/admin/permissoes`).
- **`cliente@caixalab.local`** (`role: 'customer'`) — Acessa a loja pública e `/meus-pedidos`; recebe **403** em `/admin` e `/api/dxf/*`.

## Migração Futura para Supabase Cloud (Produção)

As mesmas migrations funcionam sem alteração de código:
```bash
npx supabase login
npx supabase link --project-ref <SEU_PROJECT_REF>
npx supabase db push
```
Depois, basta atualizar `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY` nas variáveis de ambiente de produção.
