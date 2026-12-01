---
trigger: always_on
description: Mobile-first, dualidade mobile x desktop, DetailModal vs FormModal, CSS nativo moderno e tokens.
---

# Diretrizes de UI/UX e Responsividade

Ao planejar e implementar componentes visuais, o agente deve seguir obrigatoriamente:

* **Nunca começar do zero:** toda tela nova parte de um template/bloco existente (ver `workflows/nova-tela.md`). Compor componentes de `components/ui` antes de criar novos.
* **Dualidade Mobile vs Desktop:** todo design é concebido e otimizado para ambos, respeitando diferenças de densidade, hierarquia e navegação (abas/sheets inferiores no mobile × sidebar/tabelas expandidas no desktop).
* **Ergonomia por meio de entrada:** mobile focado em toque (zona do polegar, **touch targets ≥ 44×44px**, sem depender de hover); desktop focado em densidade produtiva, hover claro, foco por teclado e uso do espaço horizontal. Proibido degradar qualquer ambiente.
* **Mobile-First:** layouts começam na menor resolução viável e escalam com media queries progressivas (`min-width`, `sm:`/`md:`/`lg:`).
* **Sem larguras fixas:** proibido `width: 800px` e similares que gerem rolagem horizontal. Prever dados dinâmicos de tamanho variável; proteger contra sobreposição (*overlapping*) com `truncate`, `break-words`, `min-w-0`. Rigor extra em dashboards e views exportadas como imagem/PDF.
* **Flex/Grid defensivos:** `flex-wrap` por padrão em contêineres de dados; grids com `minmax()` / `auto-fit` para empilhar graciosamente.
* **Componentização fluida:** mídia com `max-width: 100%`; `position: absolute` apenas para overlays, modais e tooltips ancorados — nunca para estruturar layout principal.
* **CSS nativo moderno:**
  - `:hover` somente dentro de `@media (hover: hover)` (Tailwind v4 já faz isso com `hover:`; em CSS puro, envolver manualmente).
  - `@container` (container queries) em vez de `ResizeObserver` para adaptar componentes ao espaço do pai.
  - `@starting-style` + `transition` para animações de entrada de `dialog`/popover, em vez de JS.
  - Zebra de tabelas via `:nth-child`, não por índice em JS.
* **Tokens, não valores crus:** cores, espaçamentos, raios e sombras vêm do tema (`@theme` no Tailwind v4 / CSS variables). Proibido `#hex` e `px` soltos em componentes.
* **Modais no mobile:**
  - **`DetailModal` (detalhe/consulta):** bottom-sheet adaptativo — `items-end sm:items-center`, `rounded-t-3xl sm:rounded-3xl`, `max-h-[92dvh] sm:max-h-[90vh]`, altura ajustada ao conteúdo real.
  - **`FormModal` (formulário/cadastro):** **tela cheia no mobile** — `h-[100dvh] max-h-[100dvh] rounded-none md:rounded-3xl md:h-auto md:max-h-[95vh] border-0 md:border` (via `fullScreenMobile = true`), para ergonomia com teclado virtual.
* **Estados obrigatórios:** loading (skeleton), vazio (`EmptyState`), erro (com ação de retry) e sucesso (toast via `sonner`).
* **Acessibilidade:** contraste WCAG AA+, rótulos ARIA, foco visível, respeitar `prefers-reduced-motion`.
* **Leis de UX Fundamentais:**
  - **Jakob:** preservar padrões mentais consolidados de navegação, busca e ícones.
  - **Fitts:** ações primárias acessíveis (zona do polegar no mobile, alvos ≥ `44×44px`).
  - **Hick:** 1 ação primária clara por tela/modal; usar progressive disclosure e filtros estruturados.
  - **Miller:** agrupar dados em blocos visuais curtos e escaneáveis (chunking).
  - **Postel:** entradas tolerantes (máscaras/normalização nos bastidores) e feedback claro de erro.
* **Disciplina de Motion:** ações frequentes (teclado, filtros, trocas rápidas de aba, linhas de tabela) não recebem animações lentas ou decorativas; preferir `transform`/`opacity`, `ease-out` nas entradas e duração `< 300ms`.
