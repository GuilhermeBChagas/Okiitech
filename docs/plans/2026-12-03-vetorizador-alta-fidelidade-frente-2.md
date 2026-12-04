# Plano de Implementação — Vetorizador de Alta Fidelidade para Logos e Brasões Complexos (Frente 2)

## 1. Objetivo e Contexto

Elevar a fidelidade geométrica e tipográfica na vetorização de logotipos e brasões complexos (brasões bordados/3D com degradês metálicos, fundo escuro, textos curvos pequenos e símbolos detalhados) no Estúdio 3D e no CAD Lab do **CaixaLab**, mantendo a produção em **1 único arquivo `.DXF` R12** calibrado para o **SmartCarve** — sem alterações em schema de banco, checkout ou storage.

### Causas Raiz Atacadas
1. **Despeckle agressivo (`minArea`):** em `src/features/studio/lib/raster-vectorizer.ts`, `rawBw * rawBh * 0.00018` em `640×640` descarta qualquer contorno `< ~74 px²`, apagando letras pequenas (`ARAPONGAS`, `- PR`), janelas e miolos de letras (`A`, `R`, `O`, `P`).
2. **Resolução baixa (`maxDim = 640`) + suavização destrutiva:** funde traços finos e derrete quinas de letras e engrenagens; além disso, `chainAndSmoothSegments` caminha apenas em uma direção e não desambigua células de sela (casos `5` e `10` do Marching Squares), podendo abrir anéis externos.
3. **Segmentação frágil em brasões escuros/3D:** `estimateBorderBackground` compara todos os pixels da imagem contra a cor da borda (apagando detalhes internos escuros quando o fundo externo é preto) e o modo `'color'` gera 4 máscaras sobrepostas que produzem contornos duplicados.
4. **Acabamento padrão `'line'` em logos raster:** transforma letras cheias em contorno duplo oco na prévia 3D em vez de gravação preenchida (`fill` / `evenodd`, equivalente ao modo *Scan* do SmartCarve).
5. **Alucinação na Limpeza IA + falta de reversão:** `buildCleanLogoPrompt` mistura `"line-art e preenchimento sólido"` e `clean-logo/route.ts` não versiona o hash de cache; se a IA alterar dígitos/textos (ex.: `2026` → `2025`), o cliente não consegue reverter em 1 clique.

---

## 2. Arquivos e Rotas Afetadas

| Camada | Arquivo | Alteração Prevista |
|---|---|---|
| **Motor de Vetorização** | `src/features/studio/lib/raster-vectorizer.ts` | Resolução `1200px`, flood-fill de fundo externo, limiarização adaptativa local (Integral Image) + unsharp mask, novo modo `'color'` unificado para brasões/bordados, desambiguação de sela + encadeamento bidirecional, `minArea` calibrado e teto seguro de segmentos (`<= 14.000`). |
| **Testes Unitários** | `src/features/studio/lib/__tests__/raster-vectorizer.test.ts` | Manter os 4 testes existentes e cobrir micro-detalhes/letras pequenas, brasão dourado sobre escudo azul em fundo preto, células de sela/fechamento de anel e limite de segmentos. |
| **Tipos do Studio** | `src/features/studio/types.ts` | Adicionar campo booleano opcional `hasAiCleanedOriginal?: boolean` em `StudioLogoLayer`. |
| **Hook do Studio** | `src/features/studio/hooks/use-studio.ts` | Default `style: 'fill'` para uploads raster e imagens limpas por IA; detecção automática inicial de modo (`'color'` para brasões escuros/complexos); ref `originalRasterImagesRef` + ação `revertCleanedRasterImage`; debounce (~110 ms) em `retraceRasterLayer`; `getRasterLayerDataUrl` em `1536px` com fallback PNG → JPEG 0.92 respeitando o limite de `3_500_000` chars de `src/lib/ai/types.ts`. |
| **Textura 3D** | `src/features/studio/lib/face-texture.ts` | Elevar teto do canvas da face de `1024px` para `1536px` e reduzir `shadowBlur` no modo `'fill'` para manter letras finas nítidas no zoom 3D. |
| **Painel de Logo** | `src/features/studio/components/logo-panel.tsx` | Exibir tamanho físico estimado em cm (ex.: `~4,1 × 4,1 cm`), alerta físico de legibilidade quando arte densa estiver `< 5 cm`, acesso direto ao Modo de Leitura / Acabamento e botão **"Reverter para imagem original"** quando `hasAiCleanedOriginal === true`. |
| **Orquestração Studio** | `src/features/studio/components/studio-configurator.tsx` e `src/features/studio/components/studio-workspace.tsx` | Repassar dimensões da face ativa (`faceWidthCm`, `faceHeightCm`) e callback `onRevertAiLogo` para o `LogoPanel`. |
| **Prompt & Cache IA** | `src/lib/ai/gemini-provider.ts` e `src/app/api/ai/clean-logo/route.ts` | Refinar `buildCleanLogoPrompt()` para silhueta/carimbo sólido puro (`#000000` em `#FFFFFF`) com preservação literal de textos/números; adicionar `promptVersion: 'v2'` em `computeAiParamHash` para invalidar cache antigo. |
| **CAD Lab (Admin)** | `src/features/cad-lab/hooks/use-cad-lab.ts` | Sem alteração obrigatória: herda melhoria mantendo assinatura retrocompatível de `vectorizeImageElement`. |

---

## 3. Etapas Detalhadas de Implementação

1. **Etapa 1 — Motor de Vetorização (`raster-vectorizer.ts`)**: resolução `1200px`, `detectRecommendedVectorizeMode`, `buildExternalBackgroundMask` por BFS 4-vizinhos, Integral Image + unsharp mask, modo `'color'` unificado em campo escalar, desambiguação de sela (casos `5` e `10`), encadeamento bidirecional, Chaikin conservador, `minArea` calibrado e orçamento máximo de `14.000` segmentos.
2. **Etapa 2 — Prévia 3D e Estado do Estúdio (`types.ts`, `face-texture.ts`, `use-studio.ts`)**: textura `1536px`, `shadowBlur` suavizado em `'fill'`, `style: 'fill'` padrão para raster, `originalRasterImagesRef` + `revertCleanedRasterImage`, debounce de `110 ms` nos sliders, `getRasterLayerDataUrl` em `1536px` com fallback JPEG `0.92`.
3. **Etapa 3 — UX do `LogoPanel` (`logo-panel.tsx`, `studio-configurator.tsx`, `studio-workspace.tsx`)**: tamanho físico estimado em cm, alerta de legibilidade `< 5 cm`, seleção rápida de modo (`Automático`, `Brasão 3D`, `P&B`), botão **Reverter para imagem original**.
4. **Etapa 4 — Prompt de IA e Cache (`gemini-provider.ts`, `clean-logo/route.ts`)**: prompt de preenchimento sólido estilo carimbo com preservação literal de textos/números e `promptVersion: 'v2'`.
5. **Etapa 5 — Testes, Documentação e Pre-flight**: expandir `raster-vectorizer.test.ts` e rodar `npm run check`, `npm run typecheck`, `npm run test` e `npm run build`.

---

## 4. Possíveis Efeitos Adversos Negativos e Riscos

| Eixo | Risco Identificado | Contramedida Preventiva | Estratégia de Rollback |
|---|---|---|---|
| **1. Regressão e Efeitos Colaterais** | Mudar o algoritmo de `raster-vectorizer.ts` e o default `style: 'fill'` pode alterar a aparência de logos simples já testadas ou do `/admin/cad-lab`. | Manter assinatura retrocompatível de `vectorizeRgbaPixels` / `vectorizeImageElement`, preservar os 4 testes existentes sem afrouxar assertions e manter `'line'` selecionável na UI. | Reverter `raster-vectorizer.ts` e restaurar `style: 'line'` em `use-studio.ts`. |
| **2. Performance, Banco e Egress** | Resolução `1200px` no vetorizador e `1536px` na textura 3D pode elevar uso de CPU no mobile e gerar mais vértices no `localStorage`/checkout/DXF. | Usar TypedArrays sem alocação por pixel, debounce de `110 ms` nos sliders, teto rígido de `14.000` segmentos e arredondamento de 4 casas decimais já existente na sacola. Zero novas queries/egress no Supabase (apenas invalidação do cache antigo da IA via `promptVersion: 'v2'`). | Reduzir `maxDim` (ex.: `960px`), diminuir `MAX_SAFE_SEGMENTS` (ex.: `8000`) ou voltar textura para `1024px`. |
| **3. Dualidade Mobile vs Desktop** | Novos controles no `LogoPanel` (tamanho físico, modo de leitura, botão reverter IA e alerta) podem causar excesso visual ou overflow horizontal em `360px`. | Usar `flex-wrap`, `min-w-0`, grid responsivo (`grid-cols-1 sm:grid-cols-2`), touch targets `>= 44×44px` (`min-h-11`), tokens `@theme` e manter sliders avançados no `<details>`. | Recolher controles secundários para dentro do `<details>` sem alterar o motor. |
| **4. Contratos e Dependências** | `imageDataUrl` em `1536px` pode ultrapassar o limite Zod (`3_500_000` chars) em `/api/ai/clean-logo`; novo campo em `StudioLogoLayer` não pode vazar para `orderItemCustomizationSchema` nem quebrar itens salvos na sacola. | Fallback automático PNG → JPEG (`0.92`) em `getRasterLayerDataUrl`; manter `hasAiCleanedOriginal` restrito ao estado em memória (`StudioLogoLayer`) sem alterar `StoredCartLayer` nem `orderItemCustomizationSchema`. Nenhuma dependência externa adicionada. | Reverter `maxDim` de `getRasterLayerDataUrl` para `1024` e remover campo opcional em `StudioLogoLayer`. |
| **5. Segurança e Permissões (RBAC)** | Nenhuma rota admin, política RLS ou permissão RBAC é criada ou alterada; `/api/ai/clean-logo` mantém todas as 5 camadas de proteção (`runGuardedAiGeneration`). | Preservar integralmente autenticação, rate limit IP, Turnstile, circuit breaker diário, cota por usuário e validação Zod em `clean-logo/route.ts`. | Reverter `promptVersion` em `clean-logo/route.ts` se necessário. |

---

## 5. Critérios de Validação e Testes

- [ ] `npm run test` — todos os testes unitários (incluindo novos cenários em `raster-vectorizer.test.ts`) passando.
- [ ] `npm run check` — Biome lint e formatação sem erros.
- [ ] `npm run typecheck` — `tsc --noEmit` sem erros.
- [ ] `npm run build` — build de produção Next.js sem erros.
