---
trigger: always_on
description: RBAC Default Deny — código só autoriza admin; demais papéis exclusivamente via painel de permissões (dados).
---

# Diretriz de Gestão de Permissões, Segurança e Acesso (RBAC / RLS)

1. **Bloqueio Padrão (Default Deny / Privilégio Mínimo):**
   - Todo novo menu, submenu, módulo, rota, painel administrativo ou ação restrita nasce com acesso **estritamente bloqueado**.
   - A autorização padrão em código e banco (RLS) é concedida **exclusivamente** ao papel supremo de administrador (ex: `role: 'admin'`) ou permissão global equivalente.
   - **Proibido** inserir validações fixas (*hardcoded*) para liberar quaisquer outros papéis/cargos/níveis. A concessão a outros papéis é **dado dinâmico**, gerenciado única e exclusivamente pelo painel de permissões do sistema (tabelas `roles`, `permissions`, `role_permissions` ou equivalentes).
   - Níveis/papéis existentes são os definidos no painel — nunca assumir nomes ou hierarquias fixas no código.

2. **Permissão Específica para Funcionalidades Importantes:**
   - Toda funcionalidade nova ou importante ganha uma chave de permissão própria (ex: `feature.acao`), registrada via migration/seed e consumida por `usePermissions()` / `can('feature.acao')`.
   - Evitar granularidade excessiva: criar permissões apenas para módulos, telas, ações críticas e itens que precisam ser filtrados, restritos ou delegados.

3. **Segurança no Backend (Supabase RLS):**
   - Ocultar no frontend é UX, **não** segurança. Toda ação sensível (exclusão, gestão de usuários, alteração de dados de terceiros) é validada no banco via RLS ou funções `SECURITY DEFINER` com `SET search_path = ''`.
   - RLS habilitado em toda tabela; políticas usam `(select auth.uid())` e uma função de checagem de permissão (ex: `public.has_permission('feature.acao')`).

4. **Idioma de Planos:** todo plano envolvendo permissões é redigido em Português do Brasil.
