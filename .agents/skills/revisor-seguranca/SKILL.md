---
name: revisor-seguranca
description: "Auditoria de segurança, RBAC Default Deny, Row Level Security (RLS), prevenção de vazamento de segredos, XSS/injection e revisão de bordas."
---

# Revisor de Segurança

Use esta skill ao revisar PRs, criar novas rotas, configurar autenticação, editar permissões ou integrar APIs externas/IA.

## Checklist Obrigatório

### 1. RBAC — Bloqueio Padrão (Default Deny)
- Todo novo menu, submenu, módulo, rota ou ação restrita nasce **bloqueado**.
- Em código, a única autorização fixa permitida é o papel supremo `admin` (bypass).
- **Proibido** `if (role === 'gestor')` ou qualquer papel/nível hardcoded. Outros papéis são liberados exclusivamente via dados do painel de permissões (`role_permissions`).
- Menus sem `permission` explícito só aparecem para `admin`.

### 2. Segredos e Variáveis de Ambiente
- Chaves privadas (`SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, tokens de webhook, segredos OAuth) **nunca** usam prefixo `VITE_` nem rodam no navegador.
- `.env` real nunca vai para o Git; apenas `.env.example` com placeholders.
- Chamadas a LLMs e APIs pagas passam por Edge Function ou backend autenticado.

### 3. Banco e RLS (Supabase/Postgres)
- Toda tabela nova tem `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;`.
- Nenhuma política usa `USING (true)` para escrita sem justificativa explícita.
- Funções `SECURITY DEFINER` sempre fixam `SET search_path = ''`.

### 4. Fronteira de Entrada e XSS
- Inputs validados com `zod` no cliente e no servidor/banco.
- Proibido `dangerouslySetInnerHTML` sem sanitização estrita (ex: DOMPurify).
- Headers de segurança configurados no deploy (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`).

