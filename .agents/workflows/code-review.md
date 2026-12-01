---
description: Revisão técnica completa de código/PR antes de aprovar ou commitar.
---

# Workflow: Code Review

1. Inspecione o diff completo (`git diff` ou arquivos alterados).
2. **Arquitetura e Limpeza:**
   - Regras de negócio vazaram para `src/components/ui/`?
   - Há lógica duplicada que deveria ser helper ou hook?
   - Há `any` desnecessário, funções gigantes ou nesting profundo?
3. **UI/UX e Responsividade:**
   - Funciona em mobile (`< 640px`) e desktop?
   - `FormModal` usa tela cheia no mobile e `DetailModal` usa bottom-sheet?
   - `:hover` está protegido para dispositivos de toque?
4. **Egress e Rede:**
   - Há `.select('*')`, query sem paginação ou N+1?
5. **Documentação e Testes:**
   - JSDoc, tipos e `.md` foram atualizados junto?
   - Novos comportamentos têm testes?
6. **Possíveis Efeitos Adversos Negativos e Riscos:** liste os riscos encontrados antes de concluir.

