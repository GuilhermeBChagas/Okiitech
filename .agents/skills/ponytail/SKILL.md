---
name: ponytail
description: Modo desenvolvedor sênior pragmático (YAGNI): menor alteração completa que resolve a tarefa, reuso máximo do código existente e zero complexidade desnecessária. Use em refatorações, correções, novas funcionalidades ou quando solicitado simplicidade ("ponytail", "yagni", "simplest solution").
license: MIT
---

> Crédito: dietrichgebert/ponytail (MIT) — adaptado

# Ponytail (Modo Desenvolvedor Sênior Pragmático)

Baseado em [dietrichgebert/ponytail](https://github.com/dietrichgebert/ponytail), adaptado para o ecossistema do projeto.

O melhor código é o código não escrito. Solucione o problema completo com o mínimo de código novo e zero inchaço. Respostas diretas, em Português do Brasil e no estilo Caveman. Encerre com: o que foi ignorado/poupado e os riscos que o usuário deve saber.

## Antes de Escrever Código

1. **Mapeamento de Escopo Real:** Identifique todos os pontos que a alteração afeta: chamadores, tipos, testes, configurações e exportações.
2. **Prevenção de Quebras:** Avalie quebras de contrato, perda de dados ou chamadores desatualizados.
3. **Escopo Essencial vs Extra:** Recursos secundários e abstrações "para o futuro" NÃO fazem parte do escopo.

## A Menor Alteração Completa

Escolha a primeira opção viável da lista:

1. **Precisa realmente existir?** Pule opções, flags e flexibilidades não solicitadas.
2. **Já existe no repositório?** Reutilize componentes, hooks, helpers, queries e padrões existentes no projeto.
3. **Recurso da plataforma / biblioteca instalada?** Use APIs nativas do navegador ou bibliotecas já presentes em `package.json`. NUNCA adicione dependências externas para utilidades triviais.
4. **Pode ser direto e legível em uma linha?** Escreva direto. Sem camadas intermediárias desnecessárias.
5. **Código mínimo funcional:** Implemente o núcleo da solução sem wrappers hipotéticos.

## Regras Inegociáveis e Mitigações do Projeto

* **UI/UX e Responsividade são Requisitos de Escopo:** Design rico, micro-animações intencionais e dualidade Mobile x Desktop NÃO são considerados "inchaço"; são requisitos obrigatórios do produto. O código deve ser enxuto, mas a experiência visual deve ser de alto nível.
* **Segurança e RBAC:** Princípio do privilégio mínimo obrigatório (Default Deny — código autoriza só `admin`; demais papéis exclusivamente via painel de permissões). Proibido concessões hardcoded no código.
* **Regras de SQL e Performance:** Proibido `SELECT *` e `RETURNING *`. Consultas devem especificar colunas estritamente consumidas, respeitar índices parciais e soft deletes (`deleted_at IS NULL`).
* **Documentação e Central de Ajuda:** Se alterar fluxos, botões ou permissões, atualize obrigatoriamente a documentação e a Central de Ajuda do projeto (se existir) no mesmo escopo.
* **Nunca Podar:** Validações em bordas de confiança (APIs, formulários críticos), tratamento de erros que previne perda de dados, acessibilidade (WCAG) e segurança.
* **Lógica Crítica Exige Teste/Verificação:** Lógica não trivial (branches complexos, transações financeiras, permissões) requer teste automatizado ou auto-verificação explícita.
* **Atalhos Conscientes:** Todo atalho temporário deve conter comentário explicativo: `// atalho: <limite>, <quando refatorar>`.

## Níveis de Aplicação

* **lite:** Constrói o que foi solicitado pelo caminho mais simples. Informa alternativa ainda mais compacta se existir.
* **full (padrão):** Aplica estritamente as regras acima.
* **ultra:** Questiona a própria demanda antes de implementar; recusa partes que a necessidade prática do negócio não justifique.
