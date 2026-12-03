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
  - Mobile: pilha vertical com visualizador no topo e controles abaixo; alvos de toque `>= 44×44px`.
  - Desktop (`lg:`): grid `1.32fr 1fr` (aprox. 60% visualizador sticky à esquerda / 40% painel de configuração à direita).
- **Regra de Visibilidade:** `/admin` nunca aparece no menu público.
- **Modais Responsivos (`src/components/ui/modal.tsx`):**
  - `DetailModal`: bottom-sheet no mobile (`rounded-t-3xl max-h-[92dvh]`) e centralizado no desktop.
  - `FormModal`: tela cheia no mobile (`h-[100dvh] rounded-none`) e dialog no desktop (`md:rounded-3xl md:max-h-[95vh]`).
- **Painel Administrativo (`AdminShell`):** sidebar fixa no desktop (`lg:w-64`) e navegação horizontal por abas com alvos `>= 44×44px` no mobile.
- **Unidades:** Sempre exibir **centímetros (cm)** ao cliente final; milímetros (`mm`) no motor CAD e no `/admin`.
