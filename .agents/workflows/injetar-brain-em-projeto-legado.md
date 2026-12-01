---
description: Injetar ou atualizar o antigravity-ai-brain em um projeto legado sem sobrescrever regras locais.
---

# Workflow: Injetar Brain em Projeto Legado

1. Faça backup ou garanta que o working tree do projeto alvo está limpo (`git status`).
2. Execute o script de injeção apontando para o projeto legado:
   - Windows (PowerShell):
     ```powershell
     .\scripts\inject.ps1 -Target "C:\caminho\do\projeto"
     ```
   - Linux/macOS (Bash):
     ```bash
     ./scripts/inject.sh /caminho/do/projeto
     ```
3. O script faz backup de `.agents/` anterior (se existir) em `.agents.bak-<timestamp>`, copia `AGENTS.md`, `rules/`, `skills/` e `workflows/` para `<projeto>/.agents/` e atualiza apenas o bloco `<!-- AI-BRAIN:START --> ... <!-- AI-BRAIN:END -->` do `AGENTS.md` raiz.
4. Revise as regras opcionais em `.agents/rules/`:
   - `caveman.md`: ligada por padrão (`trigger: always_on`). Mude para `manual` se preferir respostas longas.
   - `governanca-guias.md`: desligada por padrão (`trigger: manual`). Ative se o projeto tiver Central de Ajuda.
5. Se o projeto não usar Supabase, remova ou mude `database-sync.md` e `performance-egress-sql.md` para `manual`.
6. Rode os checks do projeto para confirmar que nada quebrou.

