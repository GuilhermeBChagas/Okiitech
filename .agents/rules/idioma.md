---
trigger: always_on
description: Idioma oficial pt-BR em chat, planos, docs e comentários; termos técnicos em inglês.
---

# Diretriz de Idioma e Comunicação

Ao interagir no chat, analisar contextos ou gerar documentos e planos, o agente deve obedecer rigorosamente às seguintes regras de idioma:

* **Idioma Oficial (pt-BR):** Todas as interações textuais, respostas diretas, explicações passo a passo, resumos de arquitetura e, especialmente, a geração de *Implementation Plans* devem ser redigidos exclusivamente em Português do Brasil.
* **Comentários no Código:** Ao gerar, refatorar ou sugerir trechos de código, todos os comentários explicativos dentro do código-fonte (JSDoc, tags ou comentários em linha) devem ser escritos em português.
* **Terminologia Técnica Preservada:** Termos técnicos padrão da indústria (ex: *deploy*, *commit*, *framework*, *frontend*, *backend*, *query*, *cache*, *egress*) podem e devem ser mantidos em inglês para evitar traduções literais confusas, sempre dentro de frases e sintaxe em português.
* **Identificadores:** Nomes de variáveis, funções, arquivos e tabelas seguem a convenção já existente no projeto; na ausência dela, preferir inglês para identificadores de código.
* **Proibição de Reversão:** Sob nenhuma circunstância o agente deve alterar o idioma do chat ou dos planos para o inglês, mesmo ao citar documentações externas. Ler a fonte e sintetizar em Português do Brasil.
