# Regras do Domínio CAD / SmartCarve (`src/lib/cad`)

1. **Pureza Total:** Proibido importar Supabase, `fetch`, `next/*`, `process.env` ou estado React dentro de `src/lib/cad/`. Todas as configurações físicas (`MaterialSpec`, `SheetConfig`) entram por parâmetro.
2. **Unidades e Coordenadas:** Todas as dimensões internas, polilinhas e cálculos operam estritamente em **milímetros (`mm`)**, plano cartesiano **Y-up**, com bounding box normalizado na origem `(0.000, 0.000)` antes da exportação.
3. **Compatibilidade SmartCarve (DXF R12 / AC1009):**
   - `$INSUNITS = 4` (mm) e `$MEASUREMENT = 1` (métrico).
   - Camadas e cores ACI na ordem obrigatória de processamento:
     1. `GRAVACAO` — cor `3` (Verde)
     2. `VINCO` — cor `5` (Azul)
     3. `CORTE` — cor `1` (Vermelho)
   - Contornos de `CORTE` e `GRAVACAO` devem ser sempre `POLYLINE` fechadas (`66 = 1`, `70 = 1`) seguidas de `VERTEX` e `SEQEND`.
   - **Proibido** emitir `SPLINE`, `TEXT` ou `MTEXT`.
   - **Zero arestas duplicadas/sobrepostas** na camada `CORTE` e `VINCO`.
4. **Compensação de Kerf & Safe Zone:**
   - Encaixes _finger joint_ compensam `kerfMm` (`+kerfMm/2` nos flancos macho, `-kerfMm/2` nos flancos fêmea).
   - Validar sempre `minTextHeightMm` (`3.5 mm`) e `safeMarginMm` por face.
5. **Documentação:** Funções públicas e tipos exportados devem possuir JSDoc em Português do Brasil (`pt-BR`).
