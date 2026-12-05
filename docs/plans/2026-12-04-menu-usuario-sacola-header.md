# Plano de Implementação — Menu do Usuário e Sacola Compacta no Cabeçalho da Loja

> **Data:** 04/12/2026
> **Escopo:** Cabeçalho público (`StoreHeader` + `AccountMenu`)
> **Referências:** [`docs/PRD.md`](../PRD.md) e [`docs/DESIGN.md`](../DESIGN.md)
> **Status:** Implementado (solicitado pelo usuário: "crie um plano e implemente")

---

## 1. Objetivo e Contexto

Hoje o cabeçalho exibe três controles lado a lado (`Meus Pedidos • Nome`, botão de sair e `Sacola N`), ocupando espaço e truncando o nome do cliente ("Administra…"). A proposta:

1. **Sacola compacta:** apenas o ícone `ShoppingBag` com contador (badge) — o contador some quando for `0`.
2. **Menu do usuário:** um único botão com avatar (inicial) + primeiro nome que abre uma lista de ações: *Meus pedidos*, itens futuros e *Sair*. As ações ficam em um array de dados para facilitar novas entradas.
3. **Visitante:** continua com o botão `Entrar` + sacola.

## 2. Arquivos e Rotas Afetadas

- `src/features/auth/components/account-menu.tsx` — substitui o link/botão por dropdown acessível (desktop) e bottom-sheet (mobile).
- `src/features/storefront/components/store-header.tsx` — sacola vira ícone + badge.
- `docs/DESIGN.md` — documenta o novo padrão de cabeçalho.

## 3. Etapas Detalhadas de Implementação

1. **`AccountMenu`:** botão `aria-haspopup="menu"` / `aria-expanded`; painel `role="menu"` com cabeçalho (nome + e-mail), itens (`ACCOUNT_MENU_ITEMS`), divisor e `Sair`. Fecha com `Esc`, clique fora e ao navegar. Setas ↑/↓/Home/End movem o foco; ao abrir, foco no primeiro item. No mobile o painel ancora na base (`rounded-t-3xl`) com backdrop; no `sm:` vira popover à direita (`w-64`).
2. **Animação:** `opacity` + `translateY` com `starting:` (Tailwind v4), `duration-150`, `ease-out`, desativada com `motion-reduce`.
3. **`StoreHeader`:** botão da sacola `min-h-11 min-w-11` com `aria-label="Sacola, N itens"` e badge absoluto apenas quando `count > 0`.
4. **Regra de segurança mantida:** o menu **nunca** renderiza link para `/admin`.

## 4. Possíveis Efeitos Adversos Negativos e Riscos

| Eixo | Risco | Contramedida | Rollback |
| :--- | :--- | :--- | :--- |
| Regressão | Perder o acesso rápido a *Meus Pedidos* / *Sair* (agora a um clique a mais). | Menu abre com foco no primeiro item; mantido também no menu mobile do hambúrguer. | Reverter `account-menu.tsx` e `store-header.tsx`. |
| Performance/Egress | Listeners globais (`pointerdown`, `keydown`) sempre ativos. | Registrados apenas enquanto o menu está aberto; sem requisições novas. | Reverter componente. |
| Mobile × Desktop | Painel cortado/overflow em telas estreitas; alvos pequenos. | Bottom-sheet no mobile, popover com `max-w` no desktop; alvos `>= 44×44px`; `truncate` no nome. | Ajustar classes responsivas. |
| Contratos | Props `AccountMenuProps` e `StoreHeaderProps` inalteradas. | Nenhuma mudança de contrato/tipos/rotas. | — |
| Segurança/RBAC | Exposição acidental de links administrativos. | Itens são apenas rotas públicas autenticadas; sem link `/admin`; nenhuma permissão hardcoded. | — |

## 5. Critérios de Validação e Testes

- [x] `npm run format`, `npm run preflight` (`check` + `typecheck` + `test`) e `npm run build` com exit code `0`.
- [x] Menu fecha com `Esc`/clique fora/seleção; foco visível; navegação por setas.
- [x] Sacola mostra badge só com itens e abre o `CartDrawer`.
