---
description: Criar ou customizar tema (tokens de cor, tipografia, raio, sombra e dark mode) no Tailwind v4.
---

# Workflow: Criar ou Ajustar Tema

1. **Centralize tokens em `src/styles/index.css`:** use `@theme` do Tailwind v4 para `--color-*`, `--radius-*`, `--shadow-*` e `--font-*`.
2. **Suporte Light e Dark mode:** defina variáveis semânticas (`--color-surface`, `--color-surface-elevated`, `--color-text`, `--color-text-muted`, `--color-border`, `--color-primary`) sob `:root` e `.dark`.
3. **Contraste e Acessibilidade:** garanta contraste mínimo WCAG AA (4.5:1 para texto normal, 3:1 para texto grande e bordas de input).
4. **Proibido valores soltos:** substitua `#hex` ou `rgb(...)` espalhados em componentes pelos tokens semânticos.
5. **Respeite `prefers-reduced-motion`:** mantenha transições de tema suaves quando permitido e instantâneas com movimento reduzido.
6. **Valide** visualmente em light/dark e rode `npm run preflight && npm run build`.

