---
description: Verificação pré-PR / pré-commit (lint, typecheck, testes, build e checklist de efeitos adversos).
---

# Workflow: Preflight de PR

1. Rode em sequência:
   ```bash
   npm run preflight && npm run build
   ```
   (`preflight` executa `biome check`, `tsc --noEmit` e `vitest run`).
2. Verifique se não há segredos ou `.env` staged:
   ```bash
   git status
   ```
3. Confirme que o checklist do `.github/PULL_REQUEST_TEMPLATE.md` está coberto:
   - Escopo único e claro.
   - Efeitos adversos negativos e mitigação descritos.
   - Testado em mobile e desktop (quando houver UI).
   - RBAC Default Deny preservado.
   - Documentação atualizada.
4. **Lembrete:** só execute `git commit` se o usuário usar a palavra **"comita"**. Nunca execute `git push` sem ordem explícita.

