---
description: Auditoria de performance (bundle, re-renders, egress Supabase e Core Web Vitals).
---

# Workflow: Auditoria de Performance

1. **Bundle e Lazy Loading:**
   - Rode `npm run build` e inspecione o tamanho dos chunks gerados.
   - Rotas pesadas e modais grandes estão com `React.lazy`?
2. **React & Renderização:**
   - Há re-renders em cascata por contextos amplos ou objetos recriados em props?
   - Listas longas usam memoização/paginação e imagens têm `loading="lazy"` + dimensões explícitas?
3. **Rede e Supabase (Egress):**
   - Procure por `.select('*')` e queries sem `.range()`/`.limit()`.
   - Inputs de busca usam `useDebounce`?
   - Dados estruturais (permissões, config) usam cache com invalidação?
4. **Animações:**
   - Animações usam apenas `transform` e `opacity` (GPU), respeitando `prefers-reduced-motion`?
5. Documente ganhos medidos e riscos de regressão antes de aplicar otimizações.

