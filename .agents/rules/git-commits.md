---
trigger: always_on
description: Conventional Commits detalhados; nunca commitar sem a palavra "comita"; nunca push sem ordem explícita.
---

# Diretriz de Commits (Changelog Precision) e Controle de Git

## 1. Bloqueios Obrigatórios
* **Commit local:** NUNCA executar `git commit` sem autorização expressa do usuário contendo a palavra **"comita"** (ex: "comita essas alterações", "pode comitar", "comita").
* **Push:** NUNCA executar `git push` (nem `--force`) sem autorização explícita e separada. Commits permanecem locais até a ordem de envio.
* **Operações destrutivas** (`reset --hard`, `clean -fd`, `rebase` em branch compartilhada, `branch -D`): só com confirmação explícita.

## 2. Estrutura Padrão
```
<tipo>(<escopo>): <descrição curta no imperativo>

<corpo detalhado: o que mudou e por quê (itens em lista)>

[opcional: BREAKING CHANGE / notas de rodapé]
```

## 3. Tipos Permitidos
* `feat`: nova funcionalidade para o usuário.
* `fix`: correção de bug ou comportamento incorreto.
* `refactor`: mudança sem alterar comportamento externo nem corrigir bug.
* `perf`: otimização de performance (queries, renderizações, compressão de imagens, egress).
* `ui`: ajustes exclusivamente visuais, responsividade, animações, espaçamento, CSS/Tailwind.
* `docs`: documentação, README, manuais, JSDoc.
* `security`: RBAC, RLS, autenticação, proteção de dados.
* `test`: criação/ajuste de testes.
* `chore`: dependências, build, configuração de ambiente.

## 4. Escopo e Descrição
* **Escopo específico:** módulo/feature exata alterada (ex: `auth`, `rbac`, `database`, `rls`, `ui`, nome da feature em `src/features/<x>`).
* **Título:** em português, verbo no imperativo/infinitivo, sem ponto final, máx. 72 caracteres.
* **Corpo analítico:** listar mudanças arquivo a arquivo ou fluxo a fluxo; explicar **o que mudou** e **qual problema foi resolvido**. Proibido genérico ("ajustes gerais", "correções diversas").

## 5. Procedimento ao Receber "comita"
1. Inspecionar `git status` e `git diff`.
2. Confirmar que nenhum segredo (`.env`, chaves, tokens) está no stage.
3. Identificar impactos reais no código e nas regras de negócio.
4. Formatar a mensagem completa em Conventional Commits.
5. Executar o commit localmente e aguardar novas instruções (sem push).
