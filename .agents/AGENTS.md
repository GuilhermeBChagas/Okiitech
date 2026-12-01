<!-- AI-BRAIN:START -->
# Antigravity AI Brain — Guia Mestre de Engenharia e Agentes

> Este `AGENTS.md` é a **superfície canônica e agnóstica de ferramenta**. `CLAUDE.md`, `GEMINI.md`, `.cursorrules` e `.github/copilot-instructions.md` apenas apontam para ele — nunca duplique regras compartilhadas nesses arquivos.
> Regras específicas de caminho ficam em `AGENTS.md` aninhados (ex: `src/components/ui/AGENTS.md`, `supabase/AGENTS.md`).

## 1. Idioma e Comunicação
- **Idioma oficial:** Português do Brasil (`pt-BR`) em respostas, planos (`.md`), comentários de código e JSDoc.
- **Termos técnicos:** manter termos padrão em inglês (*deploy*, *commit*, *query*, *egress*, *cache*, *hook*).
- **Estilo Caveman (opcional, ligado por padrão em `rules/caveman.md`):** comunicação direta e ultracompacta; para desativar no projeto, altere `trigger: manual` ou remova `rules/caveman.md`.

## 2. Fluxo de Trabalho e Segurança Operacional
1. **Planejamento e Análise de Impacto (`rules/planos-e-impacto.md`):** para novas features, refatorações ou alterações arquiteturais, crie um plano `.md` (com objetivo, arquivos afetados, etapas, **Possíveis Efeitos Adversos Negativos e Riscos** nos 5 eixos — regressão, performance/egress, mobile × desktop, contratos/tipos e RBAC/segurança — com mitigação e rollback, e critérios de validação) e aguarde aprovação explícita antes de editar código.
2. **Git (`rules/git-commits.md`):**
   - **NUNCA** executar `git commit` sem autorização expressa do usuário contendo a palavra **"comita"**.
   - **NUNCA** executar `git push` automaticamente sem ordem explícita.
   - Seguir Conventional Commits detalhados.
3. **Pre-flight antes de concluir:** rode lint/format (`check`), `typecheck`, `test` e `build` antes de declarar uma entrega pronta.

## 3. Arquitetura e Código Limpo
- **Feature-First:** organize domínios em `src/features/<dominio>/{components,hooks,services,types}`.
- **UI Desacoplada:** `src/components/ui/` contém apenas componentes genéricos puros (zero imports de `services/`, contextos de domínio ou regras de negócio).
- **Services isolam I/O:** componentes e hooks nunca chamam `supabase.from(...)` ou `fetch` direto; tudo passa por `services/`.
- **Contratos nas bordas:** valide entradas externas (formulários, APIs, env vars) com `zod`.
- **TypeScript strict:** proibido `any` sem justificativa; funções pequenas com retorno antecipado; sem lógica duplicada.
- **Documentação sincronizada (`rules/documentacao.md`):** alterou código, assinatura, rota ou regra? Atualize JSDoc, tipos e `.md` no mesmo escopo.

## 4. UI/UX, Responsividade e CSS Moderno
- **Nunca comece uma tela do zero:** parta de um template/bloco ou componha `src/components/ui/` (ver `workflows/nova-tela.md`).
- **Mobile-first e dualidade Mobile × Desktop (`rules/ui-responsividade.md`):**
  - Mobile: ergonomia de toque (alvos `>= 44x44px`), bottom-sheets/tabs inferiores, sem depender de hover.
  - Desktop: densidade produtiva, sidebar, tabelas, foco por teclado e hover claro.
- **Modais padronizados:**
  - `DetailModal` (consulta): ancoragem inferior no mobile (`items-end sm:items-center`, `rounded-t-3xl sm:rounded-3xl`, `max-h-[92dvh]`).
  - `FormModal` (cadastro/edição): tela cheia no mobile (`h-[100dvh] rounded-none md:rounded-3xl md:h-auto md:max-h-[95vh]`).
- **CSS nativo moderno (padrão Astryx):**
  - Envolva `:hover` em `@media (hover: hover)` para não prender estado no toque.
  - Prefira `@container` a `ResizeObserver`; `@starting-style` para animação de entrada de dialogs; `:nth-child(even)` para zebra striping.
  - Use tokens semânticos de tema (`@theme`) em vez de `#hex` ou larguras fixas rígidas (`width: 800px` é proibido).
  - Todo componente público define `displayName` e usa prefixo `is`/`has` em props booleanas.

## 5. Segurança e Controle de Acesso (RBAC — Default Deny)
- **Bloqueio Padrão:** todo novo menu, submenu, módulo, rota ou ação nasce **bloqueado**.
- **Admin único em código:** a única autorização fixa permitida em código é o papel supremo `admin`.
- **Delegação Dinâmica:** é **proibido** hardcodar outros papéis/níveis no código-fonte. Outros papéis são liberados exclusivamente via dados do painel de permissões (`role_permissions`).
- **Segredos:** chaves privadas (`SERVICE_ROLE`, `GEMINI_API_KEY`, segredos OAuth) nunca usam `VITE_` e nunca vão para o cliente. `.env` real nunca é versionado.

## 6. Banco de Dados, SQL e Rede (`rules/performance-egress-sql.md`, `rules/database-sync.md`)
- Rode `npx supabase db pull` antes de criar novas migrations se houver banco remoto.
- **Proibido `SELECT *` e `RETURNING *`** (inclusive `.select('*')` no client). Liste colunas explicitamente e pague sempre com `.range()`/`LIMIT`.
- Habilite RLS em toda tabela nova e use `(select auth.uid())` nas políticas.
- Funções `SECURITY DEFINER` sempre fixam `SET search_path = ''`.
- Migrations devem ser idempotentes (`IF NOT EXISTS` / `IF EXISTS`); indexe FKs e use índices parciais `WHERE deleted_at IS NULL` em soft delete.

## 7. Roteamento Sob Demanda de Skills, Regras e Workflows
**Regra de Ouro:** Nunca carregar todas as skills de design ao mesmo tempo. Ler **somente** a(s) skill(s) que correspondem à tarefa atual, respeitando sempre a precedência `AGENTS.md do projeto > DESIGN.md (ou docs/DESIGN.md) > Skill`.

| Situação / Tarefa | Skill(s) a Ativar |
| --- | --- |
| **Criar ou refatorar tela/componente UI** | `emil-design-eng` + `mobile-native` (se tocar mobile/PWA) |
| **Notificações Toast** | `ask-sonner` |
| **Criar ou ajustar animação/transição** | `animate` (e `apple-design` se envolver física/toque/sheet) |
| **App lento, travando ou sobre-animado** | `remove-animations` ou `animation-performance` |
| **Revisar ou auditar animações** | `review-animations` (diff) / `improve-animations` (auditoria) |
| **Stress-test de layout / dados extremos** | `break-ui` |
| **Explorar alternativas visuais** | `prototype` (somente sob demanda) |
| **Consolidar correções visuais em regras** | `learn-taste` (atualiza `DESIGN.md` / `docs/DESIGN.md`) |
| **Escolher lib nova (gap de UI)** | `pick-ui-library` (somente após checar `package.json` e DS do projeto) |
| **Arquitetura / Segurança / Supabase** | `arquiteto-software`, `revisor-seguranca`, `supabase-specialist` |
| **Implementação pragmática / review / impacto** | `ponytail`, `ponytail-review`, `codegraph` |

- **Regras (`.agents/rules/`):** `idioma`, `git-commits`, `documentacao`, `ui-responsividade`, `permissoes`, `planos-e-impacto`, `performance-egress-sql`, `database-sync`, `caveman` (opcional, ligada), `governanca-guias` (opcional, desligada).
- **Índice completo de Skills:** [`skills/index.md`](skills/index.md).
- **Workflows (`.agents/workflows/`):** `setup-inicial`, `nova-tela`, `crud-supabase`, `criar-componente`, `criar-tema`, `migration-supabase`, `revisao-seguranca`, `code-review`, `auditoria-performance`, `preflight-pr`, `deploy-vercel`, `release-changelog`, `injetar-brain-em-projeto-legado`.
<!-- AI-BRAIN:END -->

