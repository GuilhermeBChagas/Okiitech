# Plano de Implementação — Otimizador de Chapas (Nesting 2D) e DXF Unificado Multi-Pedidos

> **Data:** 03/12/2026
> **Escopo:** Motor de Nesting 2D (MaxRects-BSSF), exportação DXF R12 unificado / ZIP, histórico de Lotes de Corte no Supabase, RBAC Default Deny e painel `/admin/planos-corte` integrado à Fila de Corte
> **Referências:** [`docs/PRD.md`](../PRD.md) e [`docs/DESIGN.md`](../DESIGN.md)
> **Status:** Implementado; testes, preflight e build aprovados. Validação visual mobile pendente.

---

## 1. Objetivo e Contexto

Hoje a Fila de Corte (`/admin`) gera e disponibiliza `.DXF` R12 individual por item de pedido. Na operação diária da oficina com corte a laser CO₂ (Papel Kraft 300g, Papelão Micro-ondulado e MDF 3 mm / 6 mm), cortar um item por vez gera desperdício de matéria-prima e exige reorganização manual no SmartCarve.

O objetivo é permitir que a oficina selecione vários pedidos de um mesmo material (ou filtre por material), aproveite automaticamente a área útil da folha/chapa — inclusive permitindo ajustar dimensões na hora para aproveitar retalhos —, visualize a distribuição das peças por chapa e exporte o `.DXF` R12 unificado pronto para o SmartCarve (por chapa ou em `.ZIP` com todas as chapas do lote), mantendo histórico persistido e controle de status dos pedidos.

### Decisões Alinhadas com o Usuário
1. **Distribuição no MDF (`rigida-mdf`):** configurável na hora, com padrão **por peça individual (`by_part`)** — desmembrando Fundo, Tampa, Frente, Trás, Laterais e eventual trava `inset` (com suas respectivas gravações acopladas) para preencher melhor qualquer vão — e opção de alternar para **caixa completa (`by_box`)** quando quiser manter todas as peças da mesma caixa juntas.
2. **Dimensões da folha/chapa:** pré-preenchidas automaticamente a partir das configurações do material em `/admin/configuracoes` (`paper_sheet_w_mm × paper_sheet_h_mm` com `paper_margin_mm`, ou `mdf_max_w_mm × mdf_max_h_mm`), porém **editáveis na hora** (`sheetWidthMm × sheetHeightMm`, `marginMm`, `partGapMm` padrão `4 mm`) para aproveitamento de retalhos.
3. **Múltiplas chapas no lote:** geração automática de **todas as chapas necessárias** para atender às quantidades dos pedidos selecionados, com prévia visual por chapa, download individual (`.DXF` via URL assinada de 60s) e pacote completo (`.ZIP` contendo todos os `.DXF` + `RESUMO_LOTE.txt`).
4. **Persistência e fluxo de trabalho:** salvar histórico de Lotes de Corte no Supabase (`cut_batches`, `cut_batch_items`, `cut_batch_sheets`) com botão para mover os pedidos incluídos para `Em Corte` (`cutting`), acessível tanto por seleção direta na **Fila de Corte** quanto na aba própria **Planos de Corte**.

---

## 2. Arquivos, Tabelas e Rotas Afetadas

### Banco de Dados (Supabase / PostgreSQL)
- `supabase/migrations/20261204000100_cut_batches_nesting.sql`
  - Tabelas `public.cut_batches`, `public.cut_batch_items` e `public.cut_batch_sheets` (com `deleted_at TIMESTAMPTZ DEFAULT NULL` em `cut_batches`, índices de FK e índice parcial `WHERE deleted_at IS NULL`).
  - Políticas RLS otimizadas usando `(select auth.uid())` e `public.has_permission(...)`.
  - Registro das novas permissões RBAC (`cut_batches.view`, `cut_batches.manage`) no módulo `Produção` (Default Deny: liberado apenas para `admin` por padrão; demais papéis via painel `/admin/permissoes`).
- `src/types/database.types.ts` — tipagem atualizada para as novas tabelas.

### Segurança & RBAC
- `src/lib/rbac/permissions.ts` — inclusão das chaves `cut_batches.view` e `cut_batches.manage` em `PermissionKey`, `ALL_PERMISSION_KEYS` e `PERMISSION_LABELS`.

### Motor CAD, Nesting 2D e Empacotamento ZIP (Puro / Zero dependências externas)
- `src/lib/cad/models/mdf-finger-joint.ts` — exportar metadados por painel (`panels: MdfPanelPiece[]`) vinculando cada polilinha de `cut` à sua face gravável (`FaceKey | 'base' | 'inset'`), sem quebrar assinaturas existentes.
- `src/lib/cad/nesting.ts` *(novo)* — extração de peças posicionáveis (`extractNestableParts`), algoritmo **MaxRects-BSSF** com multi-ordenação (área, maior lado, largura, altura) e rotação automática `90°`, geração de `placements`, cálculo de aproveitamento (%) e montagem do `.DXF` R12 unificado (`buildSheetUnifiedDxf`, preservando camadas `GRAVACAO`, `VINCO` e `CORTE`).
- `src/lib/cad/zip-builder.ts` *(novo)* — empacotador `.ZIP` padrão PKZIP 2.0 usando `node:zlib` (`deflateRawSync`) + CRC-32 nativo, sem adicionar dependências ao `package.json`.
- `src/lib/cad/index.ts` — re-exports públicos do módulo de nesting.

### Backend & APIs Privadas (`/api/admin/cut-batches/*`)
- `src/features/admin/types.ts` — schemas Zod (`cutBatchPreviewSchema`, `createCutBatchSchema`, `updateCutBatchSchema`) e interfaces de lote/chapa/posicionamento.
- `src/features/admin/services/cut-batch-service.ts` *(novo)* — reconstrução CAD dos `order_items`, execução de nesting, upload privado dos `.DXF`s em `dxf-files/batches/<batchId>/CHAPA_<n>.dxf`, criação de URL assinada de 60s e montagem do pacote `.ZIP` com `RESUMO_LOTE.txt`.
- `src/features/admin/services/cut-batch-service.ts` — propaga explicitamente falhas ao consultar itens e chapas de um lote, em vez de responder com listas vazias.
- `src/app/api/admin/cut-batches/preview/route.ts` *(novo)* — `POST`: simulação em memória (permissão `cut_batches.view`).
- `src/app/api/admin/cut-batches/route.ts` *(novo)* — `GET` (listagem paginada com `.range()` e colunas explícitas; permissão `cut_batches.view`) e `POST` (criação do lote + upload dos `.DXF`s + atualização opcional de pedidos para `cutting`; permissão `cut_batches.manage`).
- `src/app/api/admin/cut-batches/[id]/route.ts` *(novo)* — `GET` (detalhes do lote e chapas) e `PATCH` (atualização de status do lote / mover pedidos para `cutting`).
- `src/app/api/admin/cut-batches/[id]/sheets/[sheetIndex]/download/route.ts` *(novo)* — `GET`: gera URL assinada temporária (60s) para `.DXF` da chapa (permissões `cut_batches.view` + `dxf.download`).
- `src/app/api/admin/cut-batches/[id]/zip/route.ts` *(novo)* — `GET`: download do `.ZIP` completo do lote (permissões `cut_batches.view` + `dxf.download`, `Cache-Control: no-store`).

### Interface Administrativa (`/admin`)
- `src/features/admin/services/admin-api.ts` — clientes HTTP tipados para preview, criação, listagem, atualização, download assinado e ZIP de lotes.
- `src/features/admin/components/admin-shell.tsx` — item `Planos de Corte` no menu lateral/mobile protegido por `hasPermission(actor, 'cut_batches.view')`.
- `src/features/admin/components/order-queue-panel.tsx` — seleção múltipla por checkbox na Fila de Corte + barra contextual `"Otimizar Chapas (N)"` agrupando/validando material único.
- `src/features/admin/components/sheet-nesting-preview.tsx` *(novo)* — prévia visual SVG responsiva em `mm` com legenda colorida por pedido, rótulos das peças, detalhamento ao selecionar/passar o ponteiro e métricas de aproveitamento/sobra.
- `src/features/admin/components/cut-batch-planner-panel.tsx` *(novo)* — abas *Novo Plano de Corte* e *Histórico de Lotes*, edição de chapa/margem/espaçamento para retalhos, seletor MDF `Por Peça` vs `Caixa Completa`, download individual `.DXF` / `.ZIP` e botão `"Marcar pedidos como Em Corte"`.
- `src/app/admin/planos-corte/page.tsx` *(novo)* — Server Component protegido por `requirePagePermission('cut_batches.view')`.

### Testes e Documentação
- `src/lib/cad/__tests__/nesting.test.ts` *(novo)*
- `src/lib/cad/__tests__/zip-builder.test.ts` *(novo)*
- `src/features/admin/__tests__/schemas.test.ts` *(atualização)* e `src/features/admin/__tests__/cut-batch-service.test.ts` *(novo)*
- `src/app/api/admin/cut-batches/__tests__/routes.test.ts` *(novo; RBAC Default Deny)*
- `docs/DESIGN.md` e `docs/PRD.md` *(atualização sincronizada)*

---

## 3. Etapas Detalhadas de Implementação

1. **Banco de Dados e RBAC (Default Deny):**
   - Criar `supabase/migrations/20261204000100_cut_batches_nesting.sql` de forma idempotente (`IF NOT EXISTS`), com `cut_batches`, `cut_batch_items` e `cut_batch_sheets`, FKs indexadas, RLS habilitado e permissões `cut_batches.view` / `cut_batches.manage`.
   - Atualizar `src/lib/rbac/permissions.ts` e `src/types/database.types.ts`.

2. **Extração de Painéis MDF + Motor de Nesting 2D (`MaxRects-BSSF`):**
   - Estender `src/lib/cad/models/mdf-finger-joint.ts` com `panels: MdfPanelPiece[]` mapeando cada peça do MDF à sua face gravável.
   - Implementar `src/lib/cad/nesting.ts`:
     - `extractNestableParts`: extrai peças unitárias (`by_part` para MDF desmembrando as peças com suas respectivas gravações; `by_box` para Kraft/Papelão ou MDF em bloco completo).
     - `nestPartsMaxRects`: testa múltiplas heurísticas de ordenação e escolhe a configuração com menor número de chapas e maior aproveitamento da área útil; permite rotação `90°` quando respeitar a chapa; respeita margem de borda e `partGapMm` entre peças; retorna erro claro se alguma peça isolada exceder a chapa informada.
     - `buildSheetUnifiedDxf`: translada e rotaciona cada peça para a coordenada exata na chapa e gera o DXF R12 unificado via `writeDxfR12` mantendo separação estrita das camadas `GRAVACAO`, `VINCO` e `CORTE`.
   - Re-exportar via `src/lib/cad/index.ts`.

3. **Empacotador `.ZIP` Nativo:**
   - Criar `src/lib/cad/zip-builder.ts` usando `node:zlib` (`deflateRawSync`) e tabela CRC-32 padrão PKZIP 2.0, garantindo compatibilidade com Windows Explorer, macOS e Linux sem pacotes terceiros.

4. **Serviço de Lotes e Armazenamento Privado:**
   - Criar `src/features/admin/services/cut-batch-service.ts` para simular lotes em memória, persistir lote/itens/chapas no Supabase, gerar e subir `.DXF`s no bucket privado `dxf-files`, emitir URL assinada (60s) e montar o `.ZIP` contendo todas as chapas + `RESUMO_LOTE.txt` (lista de chapas, pedidos, dimensões em mm e quantidades por peça).

5. **Endpoints Privados com Zod + RBAC:**
   - Implementar `/api/admin/cut-batches/preview`, `/api/admin/cut-batches`, `/api/admin/cut-batches/[id]`, `/api/admin/cut-batches/[id]/sheets/[sheetIndex]/download` e `/api/admin/cut-batches/[id]/zip`, todos validando payloads com Zod, aplicando `assertPermission` no servidor e evitando `SELECT *` (colunas explícitas + `.range()`).

6. **Painel `/admin/planos-corte` e Integração com Fila de Corte:**
   - Atualizar `admin-shell.tsx` com o link `Planos de Corte` (visível somente com `cut_batches.view`).
   - Adicionar seleção múltipla e barra contextual `"Otimizar Chapas (N)"` em `order-queue-panel.tsx`.
   - Construir `sheet-nesting-preview.tsx` (SVG responsivo com cores por pedido, legenda e aproveitamento %) e `cut-batch-planner-panel.tsx` (configuração de chapa/retalho, toggle MDF `by_part`/`by_box`, preview multi-chapa, downloads `.DXF`/`.ZIP`, histórico paginado e ação `"Marcar pedidos como Em Corte"`).

7. **Testes, Documentação e Pre-flight:**
   - Criar testes unitários para nesting (`nesting.test.ts`), integridade do ZIP (`zip-builder.test.ts`) e schemas (`schemas.test.ts`).
   - Atualizar `docs/PRD.md` e `docs/DESIGN.md`.
   - Rodar `npm run format`, `npm run preflight` (`biome check .`, `tsc --noEmit`, `vitest run`) e `npm run build`.

---

## 4. Possíveis Efeitos Adversos Negativos e Riscos

| Eixo | Risco Identificado | Contramedida Preventiva | Estratégia de Rollback |
| :--- | :--- | :--- | :--- |
| **1. Regressão e Efeitos Colaterais** | Alterar `mdf-finger-joint.ts` ou `order-queue-panel.tsx` quebrar geração de DXF individual existente ou fluxo de atualização de status. | Manter assinatura/retorno atual de `buildMdfFingerJointModel` adicionando `panels` de forma retrocompatível; checkboxes na Fila de Corte são puramente aditivos sem alterar fluxo do modal de pedido. | Reverter apenas `panels` em `mdf-finger-joint.ts` e remover barra de seleção em `order-queue-panel.tsx`; rotas individuais de `.DXF` permanecem intactas. |
| **2. Performance, Banco e Egress** | Lotes com dezenas de pedidos e centenas de peças podem gerar payload grande (`placements`) ou consumo elevado de CPU/memória ao montar DXFs e ZIP em uma requisição; queries listando histórico podem vazar egress. | Limitar prévia/geração por lote a teto seguro no schema Zod; guardar somente resumo/coordenadas (`placements_json`) e gerar `.DXF` sob demanda ou em paralelo controlado; listar histórico com `.range()` e colunas explícitas (proibido `SELECT *`). | Desativar rota `/api/admin/cut-batches` ou limitar quantidade máxima de peças por lote no schema Zod sem afetar checkout nem loja. |
| **3. Dualidade Mobile vs Desktop** | Visualizador SVG de chapas grandes (ex.: MDF `1200×900 mm`) e checkboxes na Fila de Corte causarem overflow horizontal ou alvos pequenos no mobile. | Usar `viewBox` SVG responsivo com `w-full h-auto`, barras de ação com `flex-wrap`, alvos de toque `>= 44×44px` e modal/cards empilháveis em telas estreitas. | Ajustar classes responsivas no `SheetNestingPreview` e `CutBatchPlannerPanel` sem impacto no backend. |
| **4. Contratos e Dependências** | Incompatibilidade do ZIP gerado em diferentes sistemas operacionais ou divergência de orientação entre peças MDF (`by_part`) e suas gravações. | Usar `node:zlib` (`deflateRawSync`) padrão PKZIP 2.0 com teste automatizado de descompressão; testar pareamento `panel <-> face` em `nesting.test.ts`. | Remover `zip-builder.ts` e manter download individual por chapa (`.DXF`), preservando 100% da funcionalidade de nesting. |
| **5. Segurança e Permissões (RBAC)** | Exposição de `.DXF`s privados de múltiplos clientes ou acesso indevido ao módulo por papéis não autorizados. | Default Deny estrito via `cut_batches.view` e `cut_batches.manage` + `dxf.download` para exportação; RLS no Supabase via `public.has_permission(...)`; URLs assinadas de 60s em bucket privado `dxf-files` e `Cache-Control: no-store` no ZIP. | Revogar permissões no painel `/admin/permissoes` ou reverter migration das tabelas `cut_batches*`; acesso continua bloqueado por padrão para não-admins. |

---

## 5. Critérios de Validação e Testes

- [x] **Nesting 2D (`nesting.test.ts`):** testes cobrem sobreposição, margem/espaçamento, rotação, MDF `by_part`/`by_box`, múltiplas chapas e peça que excede a chapa.
- [x] **ZIP (`zip-builder.test.ts`):** assinatura PKZIP, nomes/conteúdo e descompressão íntegra via `node:zlib`; suíte completa passou.
- [x] **DXF R12 SmartCarve:** teste confirma `AC1009`, `$INSUNITS = 4`, `$MEASUREMENT = 1` e entidades na ordem `GRAVACAO` → `VINCO` → `CORTE`.
- [x] **RBAC Default Deny:** testes confirmam respostas `403` em preview, criação, download DXF e ZIP sem permissões; guard padrão também coberto.
- [ ] **Responsividade:** revisar visualmente em desktop e mobile e confirmar ausência de rolagem horizontal (`overflow-x`).
- [x] **Pre-flight e build:** `npm run preflight` e `npm run build` concluídos com exit code `0`; os arquivos alterados também passaram pela verificação Biome. `npm run format` global não foi executado porque grava formatação em todo o repositório, que contém alterações fora deste escopo.
