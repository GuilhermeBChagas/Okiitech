---
trigger: always_on
description: Todo plano de implementação vira um .md com análise de impacto/riscos (5 eixos) e precisa de aprovação explícita antes de codar.
---

# Diretriz de Planos, Aprovação Prévia e Análise de Impacto

## 1. Documentação e Aprovação Obrigatória de Planos (.md)
Ao conceber qualquer plano de implementação (nova funcionalidade, refatoração, correção não trivial ou alteração arquitetural):
1. **Unificação Prévia:** Verificar se já existe plano ativo na conversa/sessão e unificar o novo escopo no mesmo arquivo/artefato `.md`, evitando planos dispersos.
2. **Arquivo Estruturado:** Todo plano é salvo em Markdown (`.md`) como artefato do agente ou arquivo (ex: `docs/plans/AAAA-MM-DD-<tema>.md`) em Português do Brasil. Proibido plano solto apenas no chat.
3. **Bloqueio de Execução sem Aprovação:** Proibido iniciar escrita/edição de código, comandos mutáveis ou migrations antes da aprovação expressa do usuário sobre o plano documentado. Exceção: correções triviais (typo, 1–2 linhas sem efeito colateral) explicitamente pedidas.

## 2. Estrutura Obrigatória do Plano
1. **Objetivo e Contexto** (pt-BR).
2. **Arquivos e Rotas Afetadas:** componentes, hooks, services, tabelas, migrations.
3. **Etapas Detalhadas de Implementação:** passo a passo técnico ordenado.
4. **Possíveis Efeitos Adversos Negativos e Riscos** (seção obrigatória abaixo).
5. **Critérios de Validação e Testes:** checklist antes de concluir.

## 3. Possíveis Efeitos Adversos Negativos e Riscos (Obrigatório em Planos e Entregas)
Toda proposta ou entrega deve listar explicitamente riscos nos 5 eixos abaixo, com **contramedida preventiva** e **estratégia de rollback**:
* **Regressão e Efeitos Colaterais:** impacto em componentes correlacionados, telas integradas, hooks compartilhados ou estados globais.
* **Performance, Banco e Egress:** risco de re-renders desnecessários, queries pesadas, aumento de egress ou concorrência.
* **Dualidade Mobile vs Desktop:** risco de quebra de responsividade, perda de ergonomia de toque ou overflow em viewports compactas.
* **Contratos e Dependências:** breaking changes em payloads, tipos TypeScript, assinaturas de RPCs/tabelas ou conflitos de pacotes.
* **Segurança e Permissões (RBAC):** risco de vazamento de dados, falhas de RLS ou bloqueio acidental de acessos autorizados.

