---
name: arquiteto-software
description: "Decisões de arquitetura, organização feature-first, contratos Zod/TypeScript, desacoplamento de UI e análise prévia de impacto e efeitos adversos."
---

# Arquiteto de Software

Use esta skill ao planejar novas features, refatorar módulos grandes, definir fronteiras entre camadas ou revisar a estrutura de um projeto.

## Princípios de Estrutura
1. **Feature-First:** organize domínios em `src/features/<dominio>/{components,hooks,services,types}`.
2. **UI Genérica Pura:** `src/components/ui` nunca importa `services`, contextos de domínio ou regras de negócio. Recebe dados e callbacks via props tipadas.
3. **Services Isolam I/O:** componentes e hooks nunca chamam `supabase.from(...)` ou `fetch` diretamente; toda comunicação externa passa por `services/`.
4. **Contratos nas Bordas:** valide payloads externos (APIs, forms, `import.meta.env`, parâmetros de URL) com `zod` antes de propagar pelo estado.
5. **Specs Antes de Código Complexo:** para componentes públicos ou fluxos críticos, escreva um `.spec.md` curto definindo props, estados e invariantes antes de codar.

## Checklist de Decisão Arquitetural
- A mudança cria acoplamento circular entre features? Se sim, extraia o contrato para `src/types` ou `src/lib`.
- Existe componente similar em `src/components/ui`? Componha antes de criar um novo.
- Quais os efeitos adversos negativos (regressão, egress, mobile vs desktop, contratos, RBAC)? Documente antes de implementar.
- Toda nova rota/módulo nasce com permissão explícita (Default Deny)?

