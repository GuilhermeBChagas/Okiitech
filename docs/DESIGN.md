# Design System — CaixaLab

> Referência visual consolidada de [PRD.md](PRD.md) e dos protótipos em [docs/prototipos/](prototipos/).

## 1. Paleta de Cores (Tokens `@theme`)

| Token | Hex | Uso |
| :--- | :--- | :--- |
| `--color-bg` | `#FAF8F5` | Fundo principal off-white quente |
| `--color-surface` | `#FFFFFF` | Cards, painéis e superfícies |
| `--color-surface-subtle` | `#FDFCFA` | Cabeçalhos internos e inputs |
| `--color-border` | `#E7E2DA` | Bordas sutis e divisores |
| `--color-ink` | `#1C1917` | Tipografia principal e botões escuros |
| `--color-muted` | `#6B6560` | Tipografia secundária e rótulos |
| `--color-kraft` | `#B47B44` | Destaque da marca (caramelo/kraft) |
| `--color-kraft-soft` | `#F5ECE1` | Badges, tags e fundo de destaque suave |
| `--color-cta` | `#15803D` | CTA principal (Comprar / Adicionar) |
| `--color-cta-hover` | `#166534` | Hover do CTA principal |

### Cores Semânticas do Visualizador CAD
- **Corte (`CORTE`):** `#EF4444` (Vermelho — ACI `1`)
- **Vinco (`VINCO`):** `#3B82F6` (Azul — ACI `5`)
- **Gravação (`GRAVACAO`):** `#15803D` (Verde — ACI `3`)

## 2. Tipografia
- **UI Principal:** `Plus Jakarta Sans` (pesos `400`, `500`, `600`, `700`, `800`).
- **Fontes de Gravação a Laser (`public/fonts/`):**
  1. `Montserrat` (Moderna)
  2. `Playfair Display` (Clássica)
  3. `Bebas Neue` (Impacto)
  4. `Cinzel` (Luxo)
  5. `Caveat` (Manuscrita)
  6. `Great Vibes` (Caligrafia)

## 3. Layout e Responsividade (Mobile-First)
- **Estúdio / Bancada CAD:**
  - Mobile: pilha vertical com visualizador no topo e controles em 3 etapas abaixo; alvos de toque `>= 44×44px` e barra fixa inferior com preço no Pix + CTA.
  - Desktop (`lg:`): grid `1.35fr 0.95fr` (visualizador sticky à esquerda `lg:h-[calc(100dvh-13.5rem)]` com sombra de contato, cotas e comparador de escala / configurador em 3 etapas à direita com rodapé sticky de preço + Pix + CTA).
- **Motion e Micro-interações:**
  - Curvas em `globals.css`: `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)` e `--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1)`, com suporte a `prefers-reduced-motion`.
  - Feedback tátil `active:scale-[0.97]` nos botões interativos e `<Toaster position="top-center" offset={76} />` para não cobrir o `CartDrawer`.
- **Vitrine (Home):** `HeroSection` (com presets rápidos e sem emojis) → `TrustBar` → `#modelos` (`ModelCard` com ilustrações distintas por modelo) → `UseCasePresets` → `MaterialComparison` → `HowItWorks` → `StoreFaq`.
- **Regra de Visibilidade:** `/admin` nunca aparece no menu público (desktop ou mobile).
- **Modais Responsivos (`src/components/ui/modal.tsx`):**
  - `DetailModal`: bottom-sheet no mobile (`rounded-t-3xl max-h-[92dvh]`) e centralizado no desktop.
  - `FormModal`: tela cheia no mobile (`h-[100dvh] rounded-none`) e dialog no desktop (`md:rounded-3xl md:max-h-[95vh]`).
- **Planos de Corte (`/admin/planos-corte`):** layout em duas colunas no desktop (`xl:`) — pedidos pagos com seleção por item à esquerda, configuração de chapa + prévia SVG responsiva (`SheetNestingPreview`, cor HSL estável por pedido) à direita; empilhado no mobile com alvos `>= 44×44px`. Abas "Novo Plano de Corte" e "Histórico de Lotes".
- **Painel Administrativo (`AdminShell`):** sidebar fixa no desktop (`lg:w-64`) e navegação horizontal por abas com alvos `>= 44×44px` no mobile.
- **Unidades:** Sempre exibir **centímetros (cm)** ao cliente final; milímetros (`mm`) no motor CAD e no `/admin`.
