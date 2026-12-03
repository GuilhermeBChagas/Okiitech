# Plano de Implementação — Melhorias de Design, UX e Conversão do CaixaLab

> **Data:** 03/12/2026  
> **Escopo:** Vitrine/Home, Estúdio 3D, Sacola (Drawer e Página) e Checkout  
> **Referências:** [`docs/PRD.md`](../PRD.md) e [`docs/DESIGN.md`](../DESIGN.md)  
> **Status:** Implementado (Ondas 1, 2 e 3 concluídas)

---

## 1. Objetivo e Contexto

Transformar a experiência atual da loja — hoje próxima de uma ferramenta técnica CAD/SaaS — em um e-commerce brasileiro moderno, tátil e de alta conversão para embalagens físicas sob medida cortadas e gravadas a laser (Papel Kraft 300g, Papelão Micro-ondulado e MDF 3 mm / 6 mm), escondendo a complexidade industrial do comprador e facilitando o fechamento da compra.

Os gargalos mapeados nos prints reais e no código-fonte serão resolvidos em **3 Ondas incrementais**:

1. **Onda 1 — Correções Críticas de Conversão, Sacola e Linguagem:** eliminar bloqueios diretos de fechamento (toast cobrindo CTA do drawer, duplicação de itens na sacola, bug de desconto progressivo na `/sacola`, jargão técnico e unidades em `mm` expostas ao cliente, troca silenciosa de modelo×material, quantidade fixa e alerta `1 Issue` do Next.js).
2. **Onda 2 — Redesign do Estúdio 3D e Configurador Guiado:** reorganizar o configurador em 3 etapas com rodapé sticky no desktop, presets de medidas prontas, quantidade livre, destaque do valor no Pix (5% OFF), seletor visual de fontes reais, divulgação progressiva de ajustes avançados e evolução visual do palco 3D (iluminação, sombra de contato, cotas e comparador de escala).
3. **Onda 3 — Vitrine Premium, Diferenciação Visual e Confiança:** substituir ilustrações SVG genéricas por visuais distintos por modelo, remover emojis da UI em favor de ícones `lucide-react`, adicionar barra de benefícios, presets "Comece por um tamanho pronto", comparativo de materiais, FAQ anti-objeção, menu mobile e checkout com etapas e miniaturas.

---

## 2. Arquivos e Rotas Afetadas

### Onda 1 — Conversão, Sacola, Linguagem e Checkout
- `src/app/layout.tsx` — Mover `<Toaster />` para `top-center` com `offset={76}` e `closeButton`.
- `src/features/storefront/lib/local-cart.ts` — Funções `getCartItemSignature`, `recalculateCartItem`, evento `CART_OPEN_EVENT` e persistência do último CEP em `sessionStorage`.
- `src/features/storefront/hooks/use-local-cart.ts` — Deduplicação/soma automática em `addItem`, ação `updateItemQty` recalculando desconto progressivo via `evaluateStudioDesign` e `openCartDrawer`.
- `src/features/storefront/components/store-header.tsx` — Ouvinte de `CART_OPEN_EVENT`, menu mobile acessível (sem nunca expor `/admin`) e link explícito para `Meus Pedidos`.
- `src/features/auth/components/account-menu.tsx` — Exibição de primeiro nome + rótulo claro `Meus Pedidos`.
- `src/features/storefront/components/cart-drawer.tsx` — Stepper `− / +` com recálculo progressivo, link **Editar** (`/estudio/[modelo]?edit=[id]`), simulação rápida de CEP no drawer, destaque do preço no Pix (5% OFF) e animação de gaveta com `--ease-drawer`.
- `src/features/checkout/components/cart-page-client.tsx` — Uso de `updateItemQty` (corrigindo preço congelado) e compartilhamento do CEP cotado.
- `src/features/checkout/components/checkout-client.tsx` — Remoção de jargão técnico (`DXF automático`, `Simulador Local` em produção), barra de progresso de etapas, reaproveitamento de CEP e miniatura 3D no resumo do pedido.
- `src/features/studio/components/face-position-pad.tsx` — Exibição da margem segura em centímetros (`cm`) e alvos táteis `min-h-11 sm:min-h-9`.
- `src/features/studio/components/ai-studio-panel.tsx` — Limpeza de termos técnicos (`Cache SHA-256`, `Simulador Local`).
- Arquivo(s) causadores do alerta `1 Issue` no dev overlay do Next.js (identificados na etapa inicial).

### Onda 2 — Estúdio 3D e Fluxo de Personalização
- `src/config/app.ts` — Catálogo `BOX_USE_CASE_PRESETS` e subtítulos orientados ao cliente final por material.
- `src/app/(store)/estudio/[modelo]/page.tsx` — Leitura e validação Zod de `searchParams` (`w`, `d`, `h`, `mat`, `edit`).
- `src/features/studio/hooks/use-studio.ts` — Inicialização por preset ou item da sacola em edição (`edit`), além de compatibilidade explícita Modelo × Material.
- `src/features/studio/components/studio-workspace.tsx` — Seletor explícito de modelo no topo, palco 3D expandido no desktop (`lg:h-[calc(100dvh-13.5rem)]`), overlay de cotas (`L × P × A cm`), toggle de comparador de escala, CTA destacado para **Foto Estúdio (IA)**, badges por face nos botões de câmera (`min-h-11 sm:min-h-9`) e abertura automática do `CartDrawer` ao adicionar item.
- `src/features/studio/components/studio-configurator.tsx` — Painel em 3 etapas (`1. Material e Medidas`, `2. Personalizar Arte`, `3. Quantidade`), presets rápidos de medidas, filtro estrito de materiais compatíveis com o modelo, input de quantidade livre + indicador de próximo degrau de desconto, disclosure `Ajustes avançados` e rodapé sticky no desktop (`lg:sticky`) com preço unitário, total, preço **Pix 5% OFF** e botão **Adicionar à Sacola**.
- `src/features/studio/components/text-panel.tsx` — Grid visual de fontes renderizadas com sua `font-family` real (`STORE_FONTS`), rótulos sem jargão e seção de ajustes avançados.
- `src/features/studio/components/logo-panel.tsx` — Remoção de emojis, simplificação dos controles de vetorização em disclosure avançado e destaque claro para **Limpar Brasão (IA)**.
- `src/features/studio/components/box-viewer-3d.tsx` e `src/features/studio/lib/face-texture.ts` — Iluminação em 3 pontos, plano com sombra radial suave de contato, `bumpMap` procedural sutil de Kraft/MDF e malha translúcida opcional de referência de escala (caneca/smartphone).

### Onda 3 — Vitrine (Home), Micro-interações e Documentação
- `src/app/globals.css` — Tokens `--ease-out`, `--ease-drawer`, `@starting-style` e respeito a `prefers-reduced-motion`.
- `src/features/storefront/components/hero-section.tsx` — Remoção de emojis, composição visual tátil de embalagens gravadas e mini-simulador rápido de medidas/uso.
- `src/features/storefront/components/model-card.tsx` — Ilustrações diferenciadas por modelo (tampa articulada com abas/lingueta, cubo presente, MDF rígido com encaixes *finger joint* e gravação), badge de pedido mínimo e indicação de desconto de atacado.
- `src/features/storefront/components/how-it-works.tsx` — Padronização com ícones `lucide-react` e foco em montagem rápida sem cola.
- Novos componentes em `src/features/storefront/components/`:
  - `trust-bar.tsx` — Barra de confiança abaixo do Hero.
  - `use-case-presets.tsx` — Grade "Comece por um tamanho pronto" linkando direto para `/estudio/[modelo]?w=&d=&h=&mat=`.
  - `material-comparison.tsx` — Comparativo visual Kraft 300g × Papelão Micro × MDF 3mm × MDF 6mm.
  - `store-faq.tsx` — FAQ compacto em `<details>` nativo.
- `src/app/(store)/page.tsx` — Composição completa da Home.
- `docs/DESIGN.md` — Atualização documental sincronizada com tokens de motion, estúdio e vitrine.
- Testes unitários novos/atualizados em `src/features/storefront/lib/__tests__/local-cart.test.ts` e `src/features/studio/lib/__tests__/studio-presets.test.ts`.

---

## 3. Etapas Detalhadas de Implementação

### Etapa 1 — Diagnóstico do `1 Issue`, Notificações e Tokens de Motion (Onda 1)
1. Inspecionar warnings de runtime/hidratação e rodar `npm run preflight` para eliminar a causa raiz do alerta `1 Issue` no dev overlay do Next.js.
2. Atualizar `<Toaster />` em `src/app/layout.tsx` para `position="top-center"` com `offset={76}` e `closeButton`.
3. Definir `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`, `--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1)` e bloco `@media (prefers-reduced-motion: reduce)` em `src/app/globals.css`.

### Etapa 2 — Sacola Inteligente, Deduplicação e Recálculo Progressivo (Onda 1)
1. Implementar em `src/features/storefront/lib/local-cart.ts`:
   - `getCartItemSignature(item)` normalizando modelo, material, dimensões, tampa e camadas.
   - `recalculateCartItem(item, nextQty)` utilizando `evaluateStudioDesign` para recalcular `unitPriceBrl`, `totalBrl` e `weightKg` mantendo fidelidade ao PRD §5.4.
   - `CART_OPEN_EVENT` e persistência de CEP (`readLastZipCode` / `writeLastZipCode`) em `sessionStorage`.
2. Atualizar `useLocalCart`: deduplicar itens idênticos somando quantidades em `addItem`, adicionar `updateItemQty` e expor `openCartDrawer`.
3. Evoluir `CartDrawer`:
   - Entrada animada em `transform`/`opacity` (`240ms` com `--ease-drawer`).
   - Stepper `− / +` (passo 5 un. para dobráveis com mín. 10; passo 1 un. para MDF com mín. 1) e link **Editar**.
   - Simulador rápido de CEP no drawer + exibição em verde do total com **5% OFF no Pix**.
4. Corrigir `CartPageClient` para usar `updateItemQty` e sincronizar o CEP.
5. Conectar `StoreHeader` ao evento `CART_OPEN_EVENT` e disparar `openCartDrawer()` após adicionar ao carrinho no `StudioWorkspace`.

### Etapa 3 — Limpeza de Jargão Técnico, Unidades em `cm` e Checkout Confiável (Onda 1)
1. Converter `Margem segura X mm` para `cm` em `FacePositionPad` e garantir `min-h-11 sm:min-h-9` + `active:scale-[0.97]`.
2. Remover todos os jargões técnicos e emojis de UI em `StudioWorkspace`, `StudioConfigurator`, `TextPanel`, `LogoPanel` e `AiStudioPanel` (`Finger Joint`, `Dobras + vinco`, `Molde técnico`, `Rotação 90° auto`, `TTF da loja`, `Fill Laser`, `Cache SHA-256`, `Simulador Local`).
3. Refinar `CheckoutClient`:
   - Remover menção a `DXF automático` e `simulador local` em produção.
   - Reaproveitar CEP salvo em `sessionStorage`.
   - Exibir indicador de etapas (`1. Personalizar ✓` → `2. Sacola ✓` → `3. Entrega e Pagamento`) e miniaturas 3D dos itens no resumo lateral.

### Etapa 4 — Redesign do Estúdio 3D e Configurador em 3 Etapas (Onda 2)
1. Definir `BOX_USE_CASE_PRESETS` e subtítulos amigáveis de material em `src/config/app.ts`.
2. Validar `searchParams` (`w`, `d`, `h`, `mat`, `edit`) com Zod em `src/app/(store)/estudio/[modelo]/page.tsx` e carregar preset ou item da sacola em edição no `useStudio`.
3. Filtrar materiais no `StudioConfigurator` apenas pelos compatíveis com o modelo atual e incluir seletor explícito de **Modelo** no topo do `StudioWorkspace` (navegando entre `/estudio/tampa-articulada`, `/estudio/presente-cubo` e `/estudio/rigida-mdf`).
4. Reorganizar `StudioConfigurator` em 3 etapas (`1. Material e Medidas`, `2. Personalizar Arte`, `3. Quantidade`) com:
   - Presets rápidos de tamanho na Etapa 1.
   - Grid visual de fontes reais em `TextPanel` e seção colapsável `Ajustes avançados` para controles técnicos na Etapa 2.
   - Input livre de quantidade + indicador de próximo desconto na Etapa 3.
   - Rodapé sticky no desktop (`lg:sticky lg:bottom-4`) mantendo preço unitário, total, valor **Pix 5% OFF** e botão **Adicionar à Sacola** sempre visíveis acima da dobra (preservando barra inferior dedicada no mobile `< lg`).
5. Evoluir `BoxViewer3D` e `StudioWorkspace`:
   - Altura expandida no desktop (`lg:h-[calc(100dvh-13.5rem)] lg:min-h-[520px] lg:max-h-[680px]`).
   - Iluminação 3 pontos, sombra radial suave no plano de apoio, `bumpMap` procedural leve (com cache e `dispose` seguro) e toggle de **Comparar tamanho** (silhueta proporcional de caneca/smartphone).
   - Overlay de cotas `L × P × A cm`, badges de camadas por face nos botões de câmera (`min-h-11 sm:min-h-9`) e destaque convidativo para **Foto Estúdio (IA)**.

### Etapa 5 — Vitrine Premium, Navegação Mobile e Sincronia Documental (Onda 3)
1. Adicionar menu mobile acessível no `StoreHeader` (com `Início`, `Modelos`, `Como funciona`, `Meus Pedidos` — sem jamais incluir `/admin`) e melhorar `AccountMenu` para exibir primeiro nome + rótulo claro `Meus Pedidos`.
2. Reformular `HeroSection` sem emojis, com visual tátil aprimorado de embalagens gravadas e mini-simulador rápido de tamanho/uso.
3. Criar ilustrações distintas por modelo em `ModelCard` (tampa articulada com abas/lingueta, cubo presente, MDF com encaixes *finger joint* escurecidos pelo laser) + badges de pedido mínimo e desconto progressivo.
4. Criar e integrar em `src/app/(store)/page.tsx` os blocos `TrustBar`, `UseCasePresets`, `MaterialComparison` e `StoreFaq`, além de padronizar `HowItWorks` com ícones Lucide.
5. Atualizar `docs/DESIGN.md` refletindo novos tokens de motion, padrões de estúdio e blocos de vitrine.

---

## 4. Possíveis Efeitos Adversos Negativos e Riscos

| Eixo | Risco Identificado | Contramedida Preventiva | Estratégia de Rollback |
| --- | --- | --- | --- |
| **1. Regressão e Efeitos Colaterais** | Deduplicação ou modo `edit` corromper itens já salvos no `localStorage` (`caixalab_cart_v1`) ou divergir do payload esperado por `/api/checkout`. | Preservar compatibilidade retroativa em `normalizeCartItem`; manter intacto o schema `StoredCartCustomization v2`; adicionar testes unitários em Vitest para assinatura, soma e recálculo. | Reverter `local-cart.ts` e `use-local-cart.ts` sem alterar a chave `caixalab_cart_v1`, preservando sacolas existentes. |
| **2. Performance, Banco e Egress** | `bumpMap` e malha de referência de escala no `BoxViewer3D` aumentarem uso de memória WebGL em celulares simples ou causarem re-renders durante digitação. | Cachear `bumpMap` por material em `useRef` com `dispose()` completo no unmount; usar plano estático de sombra radial (sem shadow map dinâmico); zero novas queries ao Supabase (nenhum aumento de egress). | Desabilitar `bumpMap` e referência de escala por props booleanas em `BoxViewer3D`, retornando à malha atual. |
| **3. Dualidade Mobile vs Desktop** | Rodapé sticky do configurador no desktop conflitar com barra fixa inferior do mobile (`lg:hidden`) ou abas/botões ficarem apertados em `360px`. | Restringir sticky do configurador exclusivamente a `lg:`; manter barra fixa inferior apenas em `< lg`; garantir touch targets `>= 44×44px`, `flex-wrap`, `min-w-0` e testar em `375×812` e `1440×900`. | Alternar o configurador para empilhamento linear padrão preservando os componentes internos. |
| **4. Contratos e Dependências** | Query params (`?w=&d=&h=&mat=&edit=`) inválidos gerarem `NaN` no CAD ou divergência de preço entre navegador e servidor. | Validar todos os query params com Zod aplicando limites físicos (`4–60 cm`, `3–40 cm`); recalcular preços no client usando a mesma função `evaluateStudioDesign` do servidor; manter recálculo obrigatório server-side no `/api/checkout`. | Ignorar `searchParams` no `StudioPage`, voltando aos padrões de `getBoxModelBySlug`. |
| **5. Segurança e Permissões (RBAC)** | Menu mobile do `StoreHeader`, ajustes no `AccountMenu` ou no `StudioWorkspace` exporem acidentalmente `/admin` ou o botão `Baixar .DXF` para clientes comuns. | Zero referência a `/admin` em qualquer componente da loja pública; manter `hasDxfExportAccess` derivado exclusivamente de `hasPermission(actor, 'dxf.generate')` no servidor; nenhum endpoint de API ou política RLS afrouxada. | Reverter `store-header.tsx` e `account-menu.tsx`; middleware e RLS no servidor continuam bloqueando `/admin` e `/api/dxf` com 403/redirect. |

---

## 5. Critérios de Validação e Testes

### Verificações Automatizadas (Pre-flight Completo)
- `npm run check` — Biome lint + formatação sem erros.
- `npm run typecheck` — `tsc --noEmit` sem erros (`strict`).
- `npm run test` — Suíte Vitest 100% verde, incluindo testes novos de deduplicação/recálculo da sacola e validação Zod de presets.
- `npm run build` — Build de produção Next.js sem erros.

### Checklist Funcional e Visual (Desktop `1440×900` e Mobile `375×812`)
1. **Home:** Sem emojis em botões/badges; 3 modelos claramente diferenciados; presets "Comece por um tamanho pronto" abrem o Estúdio com medidas pré-preenchidas; menu mobile funcional; nenhum link para `/admin`.
2. **Estúdio 3D:** Zero unidade em `mm` e zero jargão CAD/industrial para o comprador; materiais filtrados por modelo + troca explícita de modelo atualizando URL; preço unitário, total, valor **Pix 5% OFF** e botão **Adicionar à Sacola** visíveis acima da dobra no desktop e na barra fixa mobile; quantidade livre aplicando faixas progressivas; seletor visual de fontes reais; sombra de contato + comparador de escala fluidos.
3. **Sacola e Checkout:** Toast em `top-center` nunca sobrepõe CTAs; adicionar item abre o drawer automaticamente; adicionar item igual soma quantidade e recalcula desconto; stepper `− / +` recalcula preço unitário em tempo real; **Editar** reabre o item no Estúdio; CEP cotado pré-preenche o `/checkout`; miniaturas exibidas ao lado do termo legal; zero menção a `DXF` ou `Simulador Local` em produção.
4. **Dev Overlay:** `0 Issues` no Next.js nas rotas `/`, `/estudio/*`, `/sacola` e `/checkout`.
