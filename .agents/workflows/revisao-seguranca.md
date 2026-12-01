---
description: Auditoria de segurança focada em RBAC Default Deny, RLS, segredos e validação de bordas.
---

# Workflow: Revisão de Segurança

1. Carregue a skill `revisor-seguranca`.
2. **RBAC Default Deny:**
   - Verifique rotas, menus (`navigation.ts`) e ações: existe algum papel além de `admin` hardcoded no código? Se sim, remova e mova para `role_permissions`.
   - Itens sem `permission` exigem `admin`.
3. **Exposição de segredos:**
   - Busque por `SERVICE_ROLE`, `GEMINI_API_KEY`, `OPENAI`, `sk-`, `eyJ` ou chaves em arquivos `src/` e `VITE_*`.
   - Confirme que `.env` está no `.gitignore` e não está rastreado (`git ls-files .env`).
4. **SQL e RLS:**
   - Toda tabela em `supabase/migrations/` tem `ENABLE ROW LEVEL SECURITY`?
   - Políticas evitam `USING (true)` permissivo demais?
   - Funções `SECURITY DEFINER` têm `SET search_path = ''`?
5. **XSS e Inputs:**
   - Payloads passam por `zod`?
   - Existe `dangerouslySetInnerHTML` sem sanitização?
6. Gere um relatório curto com achados por severidade e correções aplicadas.

