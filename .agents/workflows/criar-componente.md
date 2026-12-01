---
description: Criar um novo componente genérico em src/components/ui (inspirado no Astryx create-component).
---

# Workflow: Criar Componente de UI

1. **Verifique se já existe ou pode ser composto** a partir de componentes em `src/components/ui/`.
2. **Spec curta (se componente complexo):** crie `docs/specs/<Nome>.spec.md` definindo props, estados, variantes e acessibilidade.
3. **Crie o componente em `src/components/ui/<Nome>.tsx`:**
   - Zero imports de `services/`, contextos de domínio ou regras de negócio.
   - Props booleanas com prefixo `is`/`has` (ex: `isLoading`, `isDisabled`).
   - Defina `Nome.displayName = 'Nome'`.
   - Use tokens de tema (`src/styles/index.css`) e `cn()`, nunca cores `#hex` fixas.
   - Envolva `:hover` em `@media (hover: hover)` ou classes utilitárias que respeitem toque; alvos `>= 44x44px` no mobile.
   - JSDoc em pt-BR para o componente e props públicas.
4. **Exporte** em `src/components/ui/index.ts`.
5. **Escreva teste** em `src/components/ui/__tests__/<Nome>.test.tsx` (render, interação, acessibilidade básica).
6. **Valide:** `npm run preflight`.

