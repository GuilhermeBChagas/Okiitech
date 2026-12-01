---
trigger: manual
description: (OPCIONAL) Sincronia obrigatória Código ⇄ Central de Ajuda do projeto. Ative se o app tiver Help Center.
---

> **Regra opcional — DESLIGADA por padrão.** Para ativar em projetos com Central de Ajuda/manual in-app, troque `trigger: manual` por `trigger: always_on` e informe abaixo o caminho da fonte dos guias do seu projeto.

# Diretriz de Governança: Código ⇄ Central de Ajuda

**Fonte dos guias do projeto:** `<defina aqui, ex: src/features/help/data/guides.ts ou docs/help/>`

Sempre que uma alteração de código (criação, edição, refatoração ou exclusão) modificar o fluxo de uma tela, funcionalidade, modal, botão de ação, permissão ou regra de negócio, o agente DEVE:

1. **Atualizar o Guia Correspondente:**
   - Localizar o guia da funcionalidade na Central de Ajuda do projeto (ou criar um novo para tela/recurso novo).
   - Atualizar passos operacionais, capturas, descrições de campos e regras para refletir exatamente o novo comportamento.

2. **Alinhar Nível de Acesso (RBAC):**
   - Indicar no guia as **chaves de permissão** necessárias e os níveis/papéis definidos no painel de permissões que normalmente as recebem.
   - Declarar diferenças de visualização entre papéis, sem fixar nomes de papéis no código.

3. **Proibição de Descompasso:** proibido concluir tarefa que altera fluxo funcional sem a Central de Ajuda sincronizada no mesmo escopo/commit.
