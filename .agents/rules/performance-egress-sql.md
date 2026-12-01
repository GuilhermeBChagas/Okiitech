---
trigger: always_on
description: Otimização de egress, paginação, cache client-side e boas práticas SQL/Supabase (sem SELECT *, RLS otimizado, índices parciais, idempotência).
---

# Diretriz de Performance, Egress e Otimização SQL

## 1. Otimização de Rede, Paginação e Cache (Frontend / Backend)
* **Minimização de Egress:** Priorizar fluxos que reduzam transferência de dados backend → cliente, evitando over-fetching e trafegando apenas colunas estritamente consumidas.
* **Paginação Estrita:** Implementar paginação nativa (`.range()` / `LIMIT`) em listagens.
* **Cache Client-Side:** Fazer cache inteligente em React/TypeScript de dados estruturais, configurações e baixa volatilidade para evitar requisições repetidas.
* **Cláusula de Proteção (Zero Impacto):** Otimização de egress é prioritária em infraestrutura, mas secundária à estabilidade. Nenhuma otimização pode degradar UX, introduzir lentidão inaceitável ou comprometer integridade.

## 2. Regras Obrigatórias para SQL (Migrations, Views, RPCs e Queries)
* **Eliminação Total de `SELECT *` e `RETURNING *`:** Inclusive `.select('*')` no client. Declarar explicitamente apenas colunas consumidas; limitar `RETURNING` ao mínimo necessário (ex: `RETURNING id`).
* **Índices Estratégicos e Parciais:**
  * Indexar obrigatoriamente Foreign Keys (`user_id`, `created_by`, `tenant_id`) e colunas frequentes em `WHERE` / `ORDER BY`.
  * Usar índices parciais (`WHERE deleted_at IS NULL`, `WHERE is_read = false`, `WHERE status = 'pending'`), índices compostos na ordem exata de `WHERE` + `ORDER BY`, e `GIN` para `tsvector` / `JSONB`.
* **Soft Delete Padronizado:** Usar `deleted_at TIMESTAMPTZ DEFAULT NULL` com índices de busca e unicidade filtrados por `WHERE deleted_at IS NULL`.
* **Purge de Dados Efêmeros:** Prever limpeza/expurgo periódico (`pg_cron`, triggers controlados ou rotinas agendadas) para logs, notificações lidas, webhooks e dados temporários.
* **Políticas de RLS Otimizadas:** Habilitar RLS em toda nova tabela (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY`) e usar `(select auth.uid())` ou subqueries escalares indexadas para evitar reavaliação por linha.
* **RPCs e Anti N+1:** Encapsular agregações e joins em RPCs/views com `json_build_object` / `json_agg`. Em funções `SECURITY DEFINER`, fixar sempre `SET search_path = ''`.
* **Modelagem Enxuta e Idempotência:** Preferir tipos compactos (`UUID`, `TIMESTAMPTZ`, `SMALLINT`/`INT`, `BOOLEAN`), evitar duplicar campos relacionais em `JSONB` e garantir idempotência com `IF NOT EXISTS` / `IF EXISTS`.

