---
trigger: always_on
description: Toda alteração de código atualiza JSDoc, tipos e .md relacionados no mesmo escopo.
---

# Diretriz de Atualização Obrigatória de Documentação

Sempre que qualquer elemento do sistema (código-fonte, componentes, hooks, contextos, rotas, serviços, migrations, tipos ou configurações) for alterado, modificado ou refatorado, o agente deve atualizar e corrigir toda a documentação relacionada **no mesmo escopo/commit**:

* **Documentação Inline & Types:** comentários JSDoc (pt-BR), descrições de interfaces, tipos, parâmetros e retornos.
* **Documentação de Projeto:** `README.md`, `supabase/README.md`, `docs/`, specs (`docs/specs/*.spec.md`), ADRs e `CHANGELOG.md` afetados.
* **Instruções para agentes:** se a mudança altera convenção ou caminho, atualizar o `AGENTS.md` (raiz ou aninhado) correspondente.
* **Central de Ajuda (se existir):** mudanças de fluxo, formulário, permissão ou comportamento visível atualizam o guia correspondente — ver `rules/governanca-guias.md` (opcional).
* **Sincronia Absoluta:** nenhuma alteração de comportamento, schema de banco ou assinatura de código pode permanecer desalinhada com a documentação existente.
