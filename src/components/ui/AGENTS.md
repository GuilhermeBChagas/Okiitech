# Regras dos Componentes UI Base (`src/components/ui`)

1. **Puros e Desacoplados:** Zero imports de `src/features/`, `src/lib/cad/`, `services/`, contextos de negócio ou chamadas de rede.
2. **Tokens Semânticos (`@theme`):** Usar apenas classes de tokens definidas em `src/app/globals.css`. Proibido `#hex` ou larguras rígidas (`w-[800px]`).
3. **Convenções React/TypeScript:**
   - Todo componente público define `displayName`.
   - Props booleanas usam prefixo `is` ou `has` (ex: `isDisabled`, `isLoading`, `hasError`).
4. **Ergonomia Mobile × Desktop:**
   - Alvos de toque mínimos `min-h-11` / `min-w-11` (`44×44px`) em botões e controles interativos.
   - Proteger estados `:hover` com `@media (hover: hover)` (padrão Tailwind v4) para não prender toque no mobile.
