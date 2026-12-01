---
description: Gerar release, atualizar CHANGELOG.md e versionar com Conventional Commits.
---

# Workflow: Release e Changelog

1. Garanta que `main` está limpa e passando `npm run preflight && npm run build`.
2. Revise os commits desde a última tag (`git log --oneline <ultima-tag>..HEAD`).
3. Agrupe mudanças no `CHANGELOG.md` (Adicionado, Alterado, Corrigido, Segurança) em `pt-BR`.
4. Atualize a versão no `package.json` seguindo SemVer (`patch`, `minor`, `major`) ou deixe o workflow `release-please.yml` abrir o PR de release.
5. Só crie commit/tag local quando o usuário autorizar com a palavra **"comita"** e só faça push com autorização explícita.

