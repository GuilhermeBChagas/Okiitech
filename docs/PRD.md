# PRD — Loja de Embalagens Sob Medida Gravadas a Laser (MVP)

> **Documento Mestre de Produto e Arquitetura (Versão Consolidada)**
> Uso: Referência oficial para planejamento, desenvolvimento e validação do sistema no Google Antigravity.

---

## 1. Visão Geral e Proposta de Valor

Criar um e-commerce brasileiro especializado na **venda de embalagens físicas sob medida** (inspirado na parametrização do TemplateMaker, porém com experiência moderna de loja online), cortadas e gravadas em **máquina de corte a laser CO₂** em **Papel Kraft, Papelão Micro-ondulado e MDF (3 mm e 6 mm)**.

### Diferenciais Centrais
1. **Medidas livres sob demanda:** O cliente informa Largura, Profundidade e Altura em **centímetros (cm)** e o sistema valida automaticamente o aproveitamento da folha/mesa, o preço e o peso real do frete.
2. **Personalização a laser (Texto e Logo em linhas finas):** O cliente adiciona textos (com fontes `.TTF/.OTF` próprias da loja) e logos/brasões (`.SVG`, `.PNG` ou `.JPG` vetorizados automaticamente) em qualquer uma das 5 faces visíveis da embalagem.
3. **Mockup Híbrido com Custo Blindado:** Prévia **3D interativa gratuita e ilimitada** em tempo real no navegador + geração opcional de **Foto Realista de Estúdio com IA** e **Limpeza de Brasão com IA**, protegidas por login, anti-bot e cota diária rígida.
4. **Automação Industrial (DXF Privado para SmartCarve):** O cliente **nunca** tem acesso ao arquivo `.DXF`. Após confirmação do pagamento, o sistema disponibiliza automaticamente no **Painel Administrativo Privado (`/admin`)** um único arquivo **`.DXF` R12 (em milímetros)** calibrado e validado para o **SmartCarve** (`GRAVACAO`, `VINCO` e `CORTE`).

---

## 2. Parâmetros Físicos da Oficina e Máquina a Laser

> Todos os parâmetros de calibração abaixo (`kerf_mm`, `thickness_mm`, `crease_mode`, limites de folha/mesa) devem ser armazenados no banco de dados e **editáveis no Painel Admin (`/admin`)**, permitindo calibração após cortes físicos futuros sem alterar o código-fonte.

- **Equipamento:** Máquina de corte e gravação a laser CO₂ (corta Kraft/Papelão e MDF 3 mm / 6 mm variando potência e velocidade).
- **Software da Máquina:** **SmartCarve** (Han's Yueming Laser) — *compatibilidade de escala em mm e camadas já validada em teste prático*.
- **Tamanho da Folha (Papel Kraft / Papelão):** **660 × 960 mm** (formato BB).
  - *Área útil máxima de corte na folha (margem de segurança de 10 mm por lado):* **640 × 940 mm** *(com suporte a rotação automática 90° do molde planificado para melhor encaixe)*.
- **Área útil máxima para MDF:** Configurável em `system_settings` (padrão inicial igual à folha **640 × 940 mm**, ajustável no `/admin` conforme a mesa útil da máquina).
- **Espessuras de MDF suportadas:** **3,0 mm** (embalagens leves/médias) e **6,0 mm** (caixas estruturadas/pesadas/premium) — parâmetro `thickness_mm` dinâmico no motor CAD.
- **Compensação de Kerf:** **0,15 mm** como valor padrão inicial (editável por material no `/admin`; aplicado automaticamente nos encaixes *finger joint* do MDF).
- **Padrão de Vinco (Kraft / Papelão):** Configurável por material no `/admin`:
  - `continuous`: linha contínua para corte em baixa potência no SmartCarve (padrão inicial);
  - `dashed`: linha picotada tracejada com `crease_dash_mm` (ex: 3 mm) e `crease_gap_mm` (ex: 2 mm) editáveis.
- **Margem de Segurança Interna (Safe Zone):**
  - Kraft / Papelão: mínimo **8 mm** das bordas e vincos.
  - MDF 3 mm: mínimo **10 mm** das bordas (acima dos dentes *finger joint* de 3 mm).
  - MDF 6 mm: mínimo **14 mm** das bordas (acima dos dentes *finger joint* de 6 mm).
- **Altura mínima legível de texto no laser:** **3,5 mm** (exibir aviso visual ao cliente se ficar abaixo disso).

---

## 3. Catálogo do MVP (Modelos e Materiais)

### 3.1 Modelos Iniciais (Fase 1)
1. **Caixa Tampa Articulada** *(Kraft / Papelão)* — Dobras com vinco a laser, abas laterais e lingueta frontal de fechamento.
2. **Caixa Presente Cubo / Quadrada** *(Kraft / Papelão)* — Ideal para velas, canecas, lembrancinhas e brindes corporativos.
3. **Caixa Rígida Encaixe Laser** *(MDF 3 mm e MDF 6 mm)* — 5 paredes com encaixes *finger joint* (macho/fêmea) com compensação automática de *kerf* + tampa encaixável/lisa.

### 3.2 Materiais e Parâmetros Base (Editáveis no `/admin`)
| Código | Nome Exibido | Engenharia CAD | Espessura | Kerf | Pedido Mín. | Custo Base/m² | Peso/m² (Frete) | Veloc. Laser Ref. |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `kraft` | Papel Kraft 300g | Dobras + Vinco | 0,4 mm | 0,15 mm | 10 un. | R$ 9,50 | 0,30 kg/m² | 35 mm/s |
| `papelao` | Papelão Micro-ondulado Branco | Dobras + Vinco | 1,5 mm | 0,15 mm | 10 un. | R$ 14,00 | 0,48 kg/m² | 28 mm/s |
| `mdf-3-cru` | MDF 3mm Cru | Finger Joint | 3,0 mm | 0,15 mm | 1 un. | R$ 38,00 | 2,30 kg/m² | 14 mm/s |
| `mdf-3-branco` | MDF 3mm Branco | Finger Joint | 3,0 mm | 0,15 mm | 1 un. | R$ 46,00 | 2,40 kg/m² | 14 mm/s |
| `mdf-6-cru` | MDF 6mm Cru | Finger Joint | 6,0 mm | 0,15 mm | 1 un. | R$ 68,00 | 4,60 kg/m² | 9 mm/s |
| `mdf-6-branco` | MDF 6mm Branco | Finger Joint | 6,0 mm | 0,15 mm | 1 un. | R$ 78,00 | 4,70 kg/m² | 9 mm/s |

*(Todos os valores de pedido mínimo, custo base/m² e velocidade são editáveis no Painel Admin).*

---

## 4. Identidade Visual e Experiência (UI/UX)

- **Estilo:** Loja moderna, limpa, espaçosa e tátil (foco no produto físico acabado, escondendo a complexidade CAD do cliente final).
- **Paleta de Cores:**
  - Fundo principal: `#FAF8F5` (Off-white suave)
  - Cards / Superfícies: `#FFFFFF` com bordas `#E7E2DA`
  - Tipografia principal: `#1C1917` (Grafite escuro) | Secundária: `#6B6560`
  - Destaque da marca: `#B47B44` (Caramelo/Kraft) e `#F5ECE1` (Kraft suave)
  - CTA principal (Comprar / Adicionar): `#15803D` (Verde Esmeralda)
- **Mobile-First:** No celular, o visualizador 3D permanece visível no topo (~40% da tela) enquanto os controles rolam abaixo.
- **Unidades:** Sempre **centímetros (cm)** para o cliente final; conversão interna automática para **milímetros (mm)** no motor CAD e no `/admin`.

---

## 5. Requisitos Funcionais

### 5.1 Página Inicial (Vitrine)
- Hero direto ao ponto com proposta de valor + botão principal **"Personalizar Minha Caixa"**.
- Grade dos modelos disponíveis com visual do produto, materiais suportados, preço "A partir de" e botão **"Personalizar →"**.
- Seção "Como funciona em 3 passos" destacando o envio **desmontado (flat-pack)** para frete econômico e proteção contra amassados.
- **Regra de Interface:** O link do Painel Admin (`/admin`) **nunca** aparece no menu público da loja.

### 5.2 Estúdio Personalizador (Tela Principal)
Layout dividido **60% Visualizador (esquerda) / 40% Configurador (direita)**.

1. **Visualizador 3D em Tempo Real (`Three.js` — Custo R$ 0):**
   - Texturas geradas dinamicamente na **proporção física real exata** de cada face (`W×D`, `W×H`, `D×H` em `px/mm`), garantindo zero distorção ou achatamento de textos e logos.
   - Simulação visual de textura do material (Kraft, Papelão, MDF Cru, MDF Branco), bordas escurecidas do laser, dentes *finger joint* no MDF e efeito de gravação.
   - Atalhos rápidos de câmera: *Iso 3D, Tampa, Frente, Trás, Lateral Dir., Lateral Esq.*
2. **Personalização de Texto:**
   - Suporte a múltiplas linhas (`textarea`).
   - Biblioteca fechada de **fontes `.TTF`/`.OTF`** hospedadas em `/public/fonts/` (curadas pelo dono da loja — ex: moderna, clássica serif, impacto, luxo/casamento, manuscrita e caligrafia).
   - Controles: Face (`top`, `front`, `back`, `left`, `right`), Tamanho, Posição X/Y (com trava na *Safe Zone*) e Rotação.
3. **Personalização de Logo / Ícone (Linhas Finas Vetoriais — Não usar fotos de pessoas):**
   - Aviso claro no upload: *"Envie sua Logo, Brasão ou Ícone (SVG, PNG ou JPG em fundo limpo — ideal para marcas e traços; não recomendado para fotos de pessoas)"*.
   - **Se `.SVG`:** leitura vetorial direta dos caminhos/curvas (sem rasterizar), convertendo diretamente para polilinhas fechadas no `.DXF`.
   - **Se `.PNG` / `.JPG`:** vetorização automática em alta resolução usando **`VTracer` (WASM/Server)** ou **`Potrace`**:
     - Suporte a **Modo Logo Simples (P&B)** e **Modo Brasão / Separação por Cor** (para evitar que degradês metálicos/cinzas engulam letras coloridas, como observado em brasões institucionais).
     - Simplificação de nós (*Douglas-Peucker* / curvas discretizadas suaves) para corte rápido sem trepidação no laser.
   - Controles: Face, Tamanho, Posição X/Y, Rotação, Sensibilidade/Suavização, Inverter e prévia 3D em *Linhas Finas (Contorno)* ou *Preenchido (Fill Laser)*.
   - **Trava/Alerta de Complexidade:** Contar segmentos gerados; se passar do limite seguro (ex: arte complexa/degradê 3D), exibir aviso sugerindo aumentar suavização, subir `.SVG` ou usar o botão **"✨ Limpar Brasão p/ Laser (IA)"**.
4. **Validação da Folha/Mesa e Precificação ao Vivo:**
   - Verifica o *bounding box* do molde planificado (normal e rotacionado 90°) contra a área útil configurada (`640 × 940 mm` no papel). Bloqueia a compra com aviso claro caso ultrapasse.
   - Quantidades rápidas com desconto progressivo configurável (ex: `10`, `25 (-12%)`, `50 (-18%)`, `100 (-25%)`) respeitando o pedido mínimo do material.

### 5.3 Camada de IA (Mockup Estúdio + Limpar Brasão) e Blindagem Contra Abusos
Duas funcionalidades opcionais disparadas exclusivamente por ação explícita do cliente:
1. **Foto Realista de Estúdio (`POST /api/ai/studio-mockup`):** Recebe o print da prévia 3D atual + cenário escolhido (*Mesa Rústica, Estúdio Branco, Kit Presente*) e gera imagem publicitária preservando geometria e gravação.
2. **Limpar Brasão p/ Laser (`POST /api/ai/clean-logo`):** Recebe um brasão/logo complexo com degradês metálicos ou sombras 3D e gera uma versão *line-art* preta pura sobre fundo branco (preservando os textos legíveis) para vetorização limpa imediata no `VTracer`.

**Camadas Obrigatórias de Proteção de Tokens e Custos:**
1. **Login Obrigatório:** Exige conta autenticada (Google Auth / E-mail) antes de chamar qualquer rota de IA.
2. **Carteira Unificada de Créditos:** **3 gerações gratuitas por dia** por usuário (compartilhadas entre Foto de Estúdio e Limpeza de Brasão), controladas em `ai_usage_logs`.
3. **Anti-Bot + Rate Limit:** Validação via **Cloudflare Turnstile** + limite por IP via **Upstash Redis**.
4. **Cache Inteligente por Hash (SHA-256):** Antes de chamar a API externa, calcula hash dos parâmetros (`modelo + medidas + material + texto + logoHash + cenário`). Se existir em `ai_cache`, retorna instantaneamente sem gastar API.
5. **Circuit Breaker (Teto Financeiro):** Limite diário global editável em `system_settings` (ex: `R$ 20,00/dia`). Ao atingir o teto, desativa graciosamente os botões de IA mantendo o 3D e a loja 100% funcionais.

### 5.4 Precificação Dinâmica, Frete Desmontado e Checkout
- **Fórmula de Preço Unitário (recalculada obrigatoriamente no servidor):**
  `CustoUnit = (AreaMoldeM2 * CustoMaterialM2 * 1.25) + (TempoEstimadoLaserMin * CustoMinutoLaser)`
  `PrecoUnit = max(PrecoMinimoMaterial, CustoUnit * Margem * FatorDescontoQuantidade)`
- **Cálculo de Frete (Melhor Envio):**
  - Peso total calculado automaticamente: `(AreaMoldeM2 * PesoMaterialKgM2 * Quantidade) + PesoEmbalagemEnvio`.
  - Dimensões do pacote calculadas para envio **desmontado (planificado)**.
- **Checkbox Legal Obrigatório no Checkout:**
  - *"Confirmo que revisei as medidas externas, a ortografia da gravação e a prévia 3D. Estou ciente de que, por ser um produto personalizado sob medida a laser, não aceita troca por erro de digitação ou medidas."*
- **Pagamento (Mercado Pago ou Asaas):**
  - Pix (com 5% de desconto configurável) e Cartão de Crédito.
  - **Webhook seguro:** Ao confirmar pagamento (`approved`), altera o pedido para `paid`, gera o `.DXF` no servidor, salva no **Storage Privado** do Supabase e notifica a oficina.

### 5.5 Painel Administrativo Privado (`/admin`) e Controle de Acesso
- **Acesso:** Rota `/admin` (ou subdomínio `oficina.sualoja.com.br`), invisível no menu público e protegida por **Middleware no Servidor** + **Supabase RLS**.
- **Perfis (RBAC):**
  - `customer`: acessa loja pública e `/meus-pedidos` (status + código de rastreio).
  - `operator`: acessa fila de corte no `/admin`, baixa o `.DXF`, gera etiqueta de frete e atualiza status (`paid` → `cutting` → `shipped`).
  - `admin`: acesso total (faturamento, gestão de preços/custos/kerf/espessura/vinco dos materiais, catálogo de fontes, teto diário de IA e monitor de gastos).
- **Fluxo de Produção na Oficina:** Botão **`⬇️ Baixar DXF`** gera URL assinada temporária (expira em 60 segundos) baixando **1 unidade perfeita** do item.
- **Planos de Corte / Nesting 2D (`/admin/planos-corte`, permissões `cut_batches.view` e `cut_batches.manage`):** o operador seleciona pedidos pagos de **um único material** (direto na Fila de Corte ou na aba própria) e o sistema encaixa automaticamente as peças em chapas (**MaxRects BSSF** com rotação 90°, margem e espaçamento entre peças), gerando um **`.DXF` R12 unificado por chapa** (`GRAVACAO` → `VINCO` → `CORTE`) e um pacote **`.ZIP`** com `RESUMO_LOTE.txt`.
  - **Chapa:** padrão vindo de `/admin/configuracoes` (folha de papel ou mesa MDF), editável na hora (largura, altura, margem, espaçamento) para aproveitar retalhos.
  - **MDF:** modo **por peça** (padrão, desmembra Fundo/Tampa/Frente/Trás/Laterais/Trava com a gravação acoplada ao painel) ou **caixa completa**.
  - **Histórico:** lotes salvos em `cut_batches`, `cut_batch_items` e `cut_batch_sheets` (RLS Default Deny), com ações *Iniciar corte* (pedidos `paid` → `cutting`), *Concluir* e *Cancelar*; downloads privados via URL assinada de 60 s (`dxf.download`).

---

## 6. Especificação Técnica do Arquivo `.DXF` (Calibrado para SmartCarve)

- **Versão:** AutoCAD **DXF R12** em **milímetros (`mm`)**, coordenadas Y-up, normalizado com origem mínima em `(0.000, 0.000)`.
- **Entidades permitidas (Regra validada no SmartCarve):**
  - Exportar peças (`CORTE`), letras (`opentype.js` lendo `.TTF/.OTF` reais) e logos (`VTracer` / `.SVG`) usando o **mesmo sistema vetorial de `POLYLINE` fechadas contínuas (flag `70 = 1`)** — garantindo compatibilidade total no SmartCarve tanto em modo **Cut (risco fino / baixa potência)** quanto em modo **Scan/Engrave (varredura preenchida)**, sem erro de contorno aberto.
  - Linhas de `VINCO` exportadas como `LINE`/`POLYLINE` abertas, respeitando o modo configurado no Admin para o material (`continuous` ou `dashed` com `crease_dash_mm` / `crease_gap_mm`).
  - **Proibir** `SPLINE` (evita distorção de curvas no SmartCarve), `TEXT` e `MTEXT` (nunca depender de fontes instaladas no PC da máquina).
  - **Zero linhas duplicadas sobrepostas** na camada de corte.
- **Camadas, Cores (ACI) e Ordem de Processamento no SmartCarve:**
  1. `GRAVACAO` — Cor `3` (Verde): textos + logos em polilinhas fechadas *(1º a processar)*.
  2. `VINCO` — Cor `5` (Azul): linhas de dobra para Kraft/Papelão *(2º a processar)*.
  3. `CORTE` — Cor `1` (Vermelho): contorno externo contínuo *(3º e último a processar)*.
- **Otimização de Folha (660 × 960 mm):** O motor verifica automaticamente se o molde cabe na orientação normal (`W × H`) ou rotacionado 90° (`H × W`) dentro da área útil (`640 × 940 mm`), aplicando rotação automática no DXF quando necessário.
- **Nomenclatura do Arquivo:** `PEDIDO_{ORDER_ID}_{MATERIAL}_{W}x{D}x{H}mm.dxf`

---

## 7. Stack Tecnológica e Estrutura de Pastas

- **Framework Full-Stack:** Next.js 15+ (App Router), TypeScript, Tailwind CSS, shadcn/ui
- **Visualização 3D:** Three.js
- **CAD, Fontes e Vetorização:** Motor TypeScript próprio (`/src/lib/cad`), `opentype.js`, `vtracer` (WASM/Node)
- **Banco, Auth e Storage Privado:** Supabase (PostgreSQL + Auth + Storage Privado)
- **Rate Limit & Anti-Bot:** Upstash Redis + Cloudflare Turnstile
- **Pagamentos & Frete (Brasil):** Mercado Pago (ou Asaas) + Melhor Envio
- **IA:** Gemini / Imagen API (exclusivamente server-side)
- **Deploy:** Vercel

```text
/
├── docs/
│   ├── PRD.md
│   └── prototipos/          # Protótipos HTML validados como referência visual e lógica
├── public/
│   └── fonts/               # Arquivos .TTF/.OTF oficiais da loja (usados no 3D e opentype.js)
└── src/
    ├── app/
    │   ├── (store)/         # Home, /estudio/[modelo], /sacola, /checkout, /meus-pedidos
    │   ├── admin/           # Painel privado (protegido por middleware + role)
    │   └── api/
    │       ├── dxf/         # Geração e download assinado de DXF (admin/operator/webhook only)
    │       ├── ai/          # /studio-mockup e /clean-logo (protegidos por cota + Turnstile)
    │       ├── shipping/    # Cotação Melhor Envio (peso/dimensão desmontada)
    │       └── webhooks/    # Confirmação de pagamento Mercado Pago / Asaas
    ├── components/
    │   ├── studio/          # Canvas 3D, painel de medidas, editor de texto e logo
    │   └── ui/              # Componentes shadcn/ui
    └── lib/
        ├── cad/             # kraft.ts, mdf.ts, text-to-polyline.ts, svg-to-polyline.ts, dxf-r12-writer.ts
        ├── pricing.ts       # Cálculo dinâmico de preço e peso (compartilhado client/server)
        ├── supabase/        # Client e Server clients + helpers RBAC
        └── ai-guard.ts      # Cota diária, Redis rate limit, cache SHA-256 e circuit breaker
```

---

## 8. Esquema do Banco de Dados (Supabase / PostgreSQL)

- **`profiles`:** `id (uuid PK -> auth.users)`, `full_name`, `email`, `role ('customer' | 'operator' | 'admin')`, `created_at`
- **`materials`:** `code (PK)`, `name`, `cad_type ('fold' | 'finger_joint')`, `thickness_mm`, `kerf_mm`, `crease_mode ('continuous' | 'dashed')`, `crease_dash_mm`, `crease_gap_mm`, `cost_per_m2`, `weight_kg_m2`, `laser_speed_mm_s`, `min_qty`, `min_unit_price`, `safe_margin_mm`, `active`
- **`orders`:** `id (serial PK)`, `user_id`, `status ('pending' | 'paid' | 'cutting' | 'shipped' | 'canceled')`, `subtotal`, `shipping_cost`, `discount`, `total`, `payment_method`, `payment_external_id`, `shipping_service`, `tracking_code`, `terms_accepted_at`, `created_at`
- **`order_items`:** `id (uuid PK)`, `order_id`, `model_slug`, `material_code`, `width_mm`, `depth_mm`, `height_mm`, `qty`, `unit_price`, `customization_json (texto, fonte, face, pos, rotacao, logo_storage_path)`, `preview_image_url`, `dxf_storage_path`
- **`ai_usage_logs`:** `id (uuid PK)`, `user_id`, `action ('studio_mockup' | 'clean_logo')`, `estimated_cost_brl`, `ip_hash`, `created_at`
- **`ai_cache`:** `param_hash (PK)`, `action`, `result_url`, `created_at`
- **`system_settings`:** `key (PK)`, `value_json` *(ex: `paper_sheet_w_mm: 660`, `paper_sheet_h_mm: 960`, `paper_margin_mm: 10`, `mdf_max_w_mm: 640`, `mdf_max_h_mm: 940`, `laser_cost_per_min`, `ai_daily_limit_per_user: 3`, `ai_daily_budget_brl: 20`)*

---

## 9. Regras Críticas de Segurança

1. **Row Level Security (RLS)** ativado em todas as tabelas do Supabase.
2. Todas as chaves sensíveis (`SUPABASE_SERVICE_ROLE_KEY`, `AI_API_KEY`, `MERCADOPAGO_ACCESS_TOKEN`, `MELHOR_ENVIO_TOKEN`, `TURNSTILE_SECRET`) armazenadas apenas em variáveis de ambiente de servidor (`.env.local` / Vercel).
3. Bucket de arquivos `.DXF` estritamente **Privado**; download permitido apenas via rota autenticada checando `role IN ('admin', 'operator')` e gerando URL assinada válida por 60 segundos.
4. Preço e validação da área útil **sempre recalculados no servidor** antes de gerar cobrança de pagamento (nunca confiar nos valores vindos do navegador).

---

## 10. Plano de Execução por Fases (Roteiro no Google Antigravity)

- **Fase 1 — Fundação & Motor CAD/DXF para SmartCarve:** Setup Next.js + Tailwind + `/src/lib/cad` (Kraft com vinco contínuo/tracejado configurável, MDF 3 mm e 6 mm com *finger joint* + kerf 0,15 mm, `opentype.js` convertendo fontes `.TTF` em `POLYLINE` fechadas `70 = 1`, exportador DXF R12 com validação de folha 660 × 960 mm). *Critério de aceite: abrir o `.DXF` no SmartCarve com corte, vinco e escrita funcionando perfeitamente.*
- **Fase 2 — Vitrine & Estúdio 3D + Vetorizador de Logos:** Home, Estúdio 3D sem distorção de textura, 5 faces graváveis com *Safe Zone*, biblioteca `.TTF`, upload `.SVG`/`.PNG`/`.JPG` com `VTracer` (modo P&B e modo cor) e precificação/peso ao vivo. *Critério de aceite: fluxo completo validado no navegador desktop e mobile.*
- **Fase 3 — Supabase, Auth & Painel Privado (`/admin`):** Banco de dados completo, RLS, Login Google/E-mail, `/meus-pedidos`, Painel Oficina (`/admin`) com fila de corte, download privado de DXF e tela de calibração de materiais (kerf, espessura, vinco, custos). *Critério de aceite: usuário comum recebe 403 ao tentar acessar `/admin` ou `/api/dxf`.*
- **Fase 4 — Sacola, Frete (Melhor Envio) & Pagamento (Pix/Cartão):** Cotação de frete desmontado pelo peso calculado, checkbox legal obrigatório, checkout Mercado Pago/Asaas e Webhook gerando e salvando o `.DXF` automaticamente ao aprovar pagamento. *Critério de aceite: pagamento aprovado no sandbox libera DXF no `/admin`.*
- **Fase 5 — Camada de IA Blindada:** Implementação de `/api/ai/studio-mockup` e `/api/ai/clean-logo` com Turnstile, cota de 3 créditos/dia, cache SHA-256 e *circuit breaker* de orçamento diário. *Critério de aceite: 4ª tentativa no mesmo dia é bloqueada e requisições repetidas usam cache.*
- **Fase 6 — Deploy, Calibração Física & Go-Live:** Publicação na Vercel com domínio `.com.br`, pedido teste real no Pix, corte físico de validação em Kraft e MDF 3 mm/6 mm no SmartCarve e ajuste fino de kerf/vinco direto no `/admin`.