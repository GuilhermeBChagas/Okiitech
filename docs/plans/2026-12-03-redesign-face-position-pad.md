# Plano de Implementação — Redesign Visual e Interativo do `FacePositionPad`

> **Data:** 03/12/2026
> **Escopo:** Área de posicionamento 2D de textos e logos nas faces da embalagem (`FacePositionPad`)
> **Referências:** [`docs/PRD.md`](../PRD.md) e [`docs/DESIGN.md`](../DESIGN.md)
> **Status:** Implementado

---

## 1. Objetivo e Contexto

Transformar o componente `FacePositionPad` — hoje exibindo a face da embalagem sem contraste de bancada (especialmente em materiais brancos como Papelão Micro-ondulado Branco e MDF Branco), com chips genéricos sem proporção real e linhas-guia estáticas — em uma **área de posicionamento tátil e intuitiva no padrão de editores modernos (Canva / Figma)**, permitindo que o comprador visualize a escala real da gravação e alinhe textos e logos sem esforço.

### Pilares do Redesign
1. **Palco de Bancada (Artboard):** envolver a face real em um fundo neutro `#EAEAE7` com micro-grade pontilhada e sombra projetada na face da caixa, destacando materiais claros (Papelão Branco, MDF Branco) e escuros (Kraft, MDF Cru).
2. **Prévia Proporcional Real (WYSIWYG):** renderizar cada elemento na escala real ocupada na face (`widthPct% × heightPct%` via `estimateLayerBoxPct`):
   - **Texto:** exibido na fonte real escolhida (`STORE_FONTS`) e cor de gravação a laser do material (`material.burnHex`), respeitando quebras de linha.
   - **Logo:** exibida proporcionalmente no tamanho real que ocupará na embalagem, usando a miniatura `previewDataUrl` (com fallback limpo).
   - **Caixa de Seleção Limpa:** borda fina de seleção (`#18181B` / `#B91C1C`) com 4 alças visuais nos cantos, substituindo a pílula arredondada genérica.
3. **Guias Inteligentes (Smart Guides):** ocultar a cruz fixa em repouso e acender as linhas-guia centrais somente durante o arraste ou quando encaixar no centro exato (`snap` magnético), acompanhadas de micro-feedback discreto (`Centralizado`).
4. **Cotas Reais e Orientação da Embalagem:** exibir largura (`12,0 cm`) e altura (`9,0 cm`) nas bordas externas do palco e uma legenda discreta de orientação na base da face (`Frente da caixa ↓` na tampa; `Base da caixa ↓` nas laterais), evitando gravações invertidas.
5. **Margem Segura Legível:** sombrear suavemente a faixa externa de margem (`0,8 cm` / `1,0 cm` / `1,4 cm`) com borda tracejada sutil, deixando o centro limpo para a arte.

---

## 2. Arquivos e Rotas Afetadas

- `src/features/studio/components/face-position-pad.tsx` — Redesign visual do palco (artboard), renderização WYSIWYG proporcional de textos e logos, caixa de seleção com 4 cantos, guias inteligentes somente no arraste/encaixe, cotas externas e rótulo de orientação.
- `src/features/studio/lib/safe-zone.ts` — Leitura/reuso de `estimateLayerBoxPct` e `getSafeZoneBoundsPct` (sem quebra de assinatura; apenas eventual helper de orientação `FACE_BOTTOM_HINTS` se necessário).
- `src/features/studio/lib/__tests__/safe-zone.test.ts` — Garantir cobertura dos cálculos de proporção usados na renderização WYSIWYG.
- `docs/DESIGN.md` — Atualizar a descrição do `FacePositionPad` no Estúdio 3D.

---

## 3. Etapas Detalhadas de Implementação

### Etapa 1 — Palco de Bancada, Cotas Externas e Orientação (`face-position-pad.tsx`)
1. Envolver a área da face em um container palco (`rounded-2xl border border-border bg-[#EAEAE7] p-5 sm:p-6`) com padrão sutil de micro-pontos (`radial-gradient(rgba(24,24,27,0.12) 1px, transparent 1px)` em `14px 14px`).
2. Posicionar a **cota de largura** centralizada acima da face (`12,0 cm` em `tabular-nums`) e a **cota de altura** na lateral esquerda rotacionada (`9,0 cm`).
3. Exibir na borda inferior do palco a orientação da face:
   - `top` → `Frente da caixa ↓`
   - `front` / `back` / `left` / `right` → `Base da caixa ↓`
4. Aplicar elevação realista na face (`shadow-[0_6px_20px_rgba(24,24,27,0.12)] ring-1 ring-black/15`) e, quando `material.code === 'papelao'`, reproduzir sutilmente a borda picotada característica do corte a laser.

### Etapa 2 — Zona de Margem Segura Limpa e Guias Inteligentes
1. Renderizar a área de margem segura (`safeMarginMm`) usando máscara visual externa discreta (4 faixas sutis `bg-black/[0.04]` nas margens + retângulo interno tracejado `border-dashed border-ink/25` quando `isClampEnabled` estiver ativo, ou verde suave ao encostar na borda).
2. Exibir as linhas-guia centrais (`X = 50%`, `Y = 50%`) **somente enquanto o usuário estiver arrastando** (`isDragging`) ou nos breves instantes após alinhamento:
   - Linha fina translúcida quando arrastando fora do centro.
   - Linha nítida em carmesim (`bg-brand/85`) ou verde (`bg-cta/85`) ao dar snap magnético no centro, exibindo um micro-pill discreto `Centralizado` no canto superior do palco.

### Etapa 3 — Renderização WYSIWYG Proporcional e Caixa de Seleção Limpa
1. Utilizar `estimateLayerBoxPct(layer, dims.widthMm, dims.heightMm)` para dimensionar cada elemento em porcentagem real da face (`width: ${box.widthPct}%`, `height: ${box.heightPct}%`).
2. **Para camadas `logo`:**
   - Renderizar `previewDataUrl` com `h-full w-full object-contain` (com `biome-ignore lint/performance/noImgElement`), refletindo fielmente o tamanho real na face conforme o slider `Tamanho na Face`.
3. **Para camadas `text`:**
   - Renderizar as linhas reais do texto com a família tipográfica selecionada (`getFontOption(layer.fontId).cssFamily`), cor `material.burnHex`, `line-height: 1.2`, escalado proporcionalmente ao container (`font-size` derivado da altura real da face em pixels via `ResizeObserver` leve ou `container-type: inline-size` com `cqw` — preferindo CSS `@container` com `cqw` conforme regra `.agents/rules/ui-responsividade.md`!).
4. **Caixa de seleção (estilo Figma/Canva):**
   - Item selecionado: `border border-brand` (ou `border-ink`) com 4 pontinhos brancos com borda carmesim (`size-2 rounded-full`) nos 4 cantos.
   - Item não selecionado: contorno tracejado sutil apenas no hover (`hover:outline-1 hover:outline-dashed hover:outline-ink/40`), mantendo a prévia limpa.
5. Manter intacta toda a otimização de drag instantâneo (`dragPreview` + throttle `40ms` + flush no `pointerup`) e a barra de alinhamento em 100% da largura abaixo do palco.

### Etapa 4 — Documentação e Validação
1. Atualizar `docs/DESIGN.md` documentando o padrão de palco (artboard) e prévia WYSIWYG do `FacePositionPad`.
2. Rodar `npm run format`, `npm run preflight` (`check` + `typecheck` + `test`) e `npm run build`.

---

## 4. Possíveis Efeitos Adversos Negativos e Riscos

| Eixo | Risco Identificado | Contramedida Preventiva | Estratégia de Rollback |
| --- | --- | --- | --- |
| **1. Regressão e Efeitos Colaterais** | Alterar o container do `FacePositionPad` (com padding do palco externo) afetar o cálculo `getBoundingClientRect()` usado no arraste (`computePointerCoords`). | Manter `padRef` estritamente no elemento interno da **face real** (nunca no palco cinza externo), preservando 100% da precisão das coordenadas `0..100%` e do `setPointerCapture`. | Reverter `face-position-pad.tsx` para a versão anterior sem tocar em `use-studio.ts` ou `box-viewer-3d.tsx`. |
| **2. Performance, Banco e Egress** | Recalcular tamanhos de texto via JS a cada resize/drag causar layout thrashing e voltar o delay no arraste. | Usar CSS nativo `@container` (`container-type: inline-size` + unidade `cqw`) para escalar a fonte do texto puramente via CSS sem `ResizeObserver` ou cálculos JS por frame; zero chamadas de rede/banco. | Usar escala fixa simplificada por classe CSS se algum navegador antigo não suportar `cqw`. |
| **3. Dualidade Mobile vs Desktop** | Em telas estreitas (`360px`), o palco com padding + cotas laterais reduzir demais o tamanho da face ou dificultar tocar em elementos muito pequenos (`sizePercent = 15%`). | Garantir área clicável mínima (`min-w-9 min-h-9`) no botão do elemento mesmo quando a arte visual for pequena, e usar padding compacto no mobile (`p-4 sm:p-6`). | Reduzir padding lateral do palco em `< sm` para maximizar a área útil da face. |
| **4. Contratos e Dependências** | Textos muito longos ou logos com proporção extrema (`aspect > 3`) estourarem visualmente a caixa de seleção no pad 2D. | Aplicar `overflow-hidden` na face, `max-w-full` no conteúdo e manter `clampPositionToSafeZone` como fonte única de verdade compartilhada com o motor CAD e o 3D. | Aplicar fallback de texto truncado caso `lines.length > 5`. |
| **5. Segurança e Permissões (RBAC)** | Nenhum impacto em rotas, permissões ou banco — alteração 100% client-side em componente de apresentação do Estúdio público. | Nenhuma permissão, rota ou API é modificada; manter `previewDataUrl` apenas de arquivos locais carregados pelo próprio usuário. | Reverter `face-position-pad.tsx`. |

---

## 5. Critérios de Validação e Testes

### Verificações Automatizadas
- `npm run check` — Biome lint + formatação sem erros ou warnings.
- `npm run typecheck` — `tsc --noEmit` sem erros (`strict`).
- `npm run test` — Todos os testes Vitest passando (incluindo `safe-zone.test.ts`).
- `npm run build` — Build de produção Next.js sem erros.

### Checklist Funcional e Visual (Desktop e Mobile)
1. **Contraste em materiais claros:** Papelão Micro-ondulado Branco e MDF Branco se destacam nitidamente sobre o palco cinza pontilhado.
2. **Proporção WYSIWYG:** Alterar o slider `Tamanho na Face` ou `Tamanho do Texto` redimensiona visualmente a arte/texto dentro do pad em sincronia direta com o 3D.
3. **Fonte real:** Trocar entre `Montserrat`, `Playfair Display`, `Caveat`, `Great Vibes` atualiza a tipografia imediatamente dentro do pad 2D.
4. **Guias inteligentes:** Em repouso a face fica limpa; ao arrastar, as guias acendem e o indicador `Centralizado` aparece ao encaixar em `(50%, 50%)`.
5. **Drag fluido e preciso:** Zero delay ao arrastar e coordenadas exatas na borda da face (sem deslocamento causado pelo padding do palco).
