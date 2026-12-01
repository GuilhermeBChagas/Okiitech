---
name: ponytail-review
description: Revisão pragmática de código focada em corretude, segurança, concorrência/escala, testes essenciais e eliminação de over-engineering/código morto. Use ao solicitar revisões de diffs, PRs ou commits ("review this", "ponytail-review", "revise meu código").
license: MIT
---

> Crédito: dietrichgebert/ponytail (MIT) — adaptado

# Ponytail Review (Revisão Pragmática de Código)

Baseado em [dietrichgebert/ponytail](https://github.com/dietrichgebert/ponytail), adaptado para o ecossistema do projeto.

Revise o código como o desenvolvedor sênior responsável pelo plantão quando algo quebrar em produção.
Ordem de relevância estrita: **Corretude > Segurança > Estabilidade sob carga > Testes essenciais > Performance > Enxugamento (Lean)**.

## 1. Entendimento do Contexto

* Inspecione o diff e todo o código conectado: chamadores da função alterada, funções chamadas, tipos e testes.
* Rastreie o fluxo real de dados: origem, transformação, persistência e saída para o cliente.
* Verifique se assinaturas ou comportamentos foram alterados sem atualizar todos os consumidores.
* Avalie a concorrência e o volume de dados esperados no ecossistema (Mobile PWA, Supabase PostgreSQL, edge functions).

## 2. Critérios de Avaliação

1. **Bugs e Corretude:** Resultados incorretos, quebras silenciosas, casos de borda não tratados (nulo, indefinido, vazio, fuso horário, arredondamento).
2. **Segurança e RBAC:** Falhas de autorização (vazamento de dados, omissão de políticas RLS, permissões hardcoded para papéis além de `admin` (viola Default Deny)), injeção de SQL ou dados não sanitizados.
3. **Escala e Banco:** `SELECT *` ou `RETURNING *` indevidos, consultas pesadas sem índice parcial (`WHERE deleted_at IS NULL`), risco de N+1 ou loops de requisições desnecessárias.
4. **Ergonomia e Quebra Mobile x Desktop:** Componentes que quebram responsividade, modais sem ancoragem adequada no mobile, touch targets menores que 44px ou overflow horizontal.
5. **Testes em Lógica Crítica:** Lógica sensível sem teste unitário ou asserção que falhe caso o comportamento seja alterado.
6. **Enxugamento (Lean / YAGNI):**
   * *Excluir:* Código morto, flags não usadas, abstrações preventivas prematuras.
   * *Reutilizar:* Helpers, hooks ou componentes já presentes no projeto que foram recriados.
   * *Nativo / Padrão:* Uso de dependência desnecessária onde APIs nativas ou bibliotecas já instaladas atendem.

## 3. Formato do Relatório de Saída

Responda em Português do Brasil, formato enxuto e estilo direto.

1. **O que esta alteração faz:** 2 a 3 frases concisas.
2. **Apontamentos:** Numerados sequencialmente em três grupos:
   * **Correção Obrigatória (Must Fix):** Falha grave, bug, brecha de segurança ou quebra sob carga.
   * **Recomendado (Should Fix):** Lógica arriscada sem teste, lentidão perceptível, duplicação ou código desnecessário.
   * **Opcional (Nice to Have):** Otimizações pontuais e simplificações sintáticas.
   * *Estrutura de cada apontamento:*
     - Nome do problema + arquivo/linha
     - O que acontece
     - Como corrigir (menor alteração possível)
     - Consequência se for ignorado
3. **Possíveis Efeitos Adversos Negativos e Riscos:** Seção obrigatória destacando riscos colaterais e contramedidas.
4. **Veredito:** `Veredito: Pronto para produção (Ship)` OU `Veredito: Corrigir itens X e Y antes de prosseguir`.
5. **Economia Potencial (Lean):** Estimativa de linhas de código eliminadas ou poupadas, quando houver.
