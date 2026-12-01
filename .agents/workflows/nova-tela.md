---
description: Criar uma nova tela partindo de templates/blocos e componentes de UI existentes (nunca do zero).
---

# Workflow: Nova Tela

1. **Identifique o padrão visual:** a tela é Dashboard (KPIs), Listagem/CRUD, Detalhe ou Formulário?
2. **Parta de um bloco existente:** use `src/features/_example/` ou `src/pages/DashboardPage.tsx` como esqueleto base. Nunca crie uma tela do zero.
3. **Verifique componentes em `src/components/ui/`:** use `PageHeader`, `StandardFilterPanel`, `DataTable`, `KpiCard`, `FormModal`, `DetailModal`, `ConfirmModal`, `EmptyState`, `Skeleton`.
4. **Defina a permissão (RBAC Default Deny):**
   - Crie uma chave de permissão específica (ex: `modulo.visualizar`) na migration/seed.
   - Proteja a rota com `<RequirePermission permission="modulo.visualizar">` e adicione o item em `src/config/navigation.ts` com `permission`.
   - Nunca libere outros papéis no código além de `admin`.
5. **Garanta dualidade Mobile × Desktop:**
   - Tabelas viram cards empilhados no mobile (`DataTable`).
   - Ações principais cabem no `PageHeader` (desktop) e `MobileActionFab` (mobile) com alvos `>= 44x44px`.
6. **Valide:** `npm run preflight` + inspeção em viewport mobile e desktop.

