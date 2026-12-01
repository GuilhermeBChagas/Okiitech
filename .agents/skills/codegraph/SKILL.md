---
name: codegraph
description: Fast structural code intelligence using pre-indexed knowledge graph (symbols, callers, callees, impact analysis, dependency graphs). Use when exploring complex codebase structures, tracing function calls, or analyzing impact before refactoring.
---

> Crédito: colbymchenry/codegraph (https://github.com/colbymchenry/codegraph)

# CodeGraph Skill

Use CodeGraph for fast, deterministic code intelligence based on AST parsing and dependency graphs instead of expensive text searching.

## Available CLI Commands

Execute via shell: `npx @colbymchenry/codegraph <command>`

### 1. Symbol Search & Definition
Find functions, classes, types, and variables across the project:
```bash
npx @colbymchenry/codegraph query <symbol_or_keyword>
```

### 2. Caller & Callee Analysis
Find where a function/method is invoked:
```bash
npx @colbymchenry/codegraph callers <symbol_name>
```

Find what functions/methods a specific symbol calls:
```bash
npx @colbymchenry/codegraph callees <symbol_name>
```

### 3. Change Impact Analysis
Determine affected files and dependents before making edits or refactoring:
```bash
npx @colbymchenry/codegraph impact <symbol_name>
```

### 4. Codebase Exploration
Get full structural context (source code snippets + call paths) for an area:
```bash
npx @colbymchenry/codegraph explore <query>
```

### 5. Detailed Node Context
Inspect a symbol's source and surrounding call context, or inspect file dependents:
```bash
npx @colbymchenry/codegraph node <symbol_or_filepath>
```

### 6. Index Management
Sync index after modifying files:
```bash
npx @colbymchenry/codegraph sync
```

Check index status and statistics:
```bash
npx @colbymchenry/codegraph status
```

## Best Practices
- Run `codegraph sync` after generating or modifying multiple files to keep the local graph up to date.
- Use `impact <symbol>` before refactoring to prevent unintended side effects on callers.
- Prefer `query` and `explore` over repetitive global grep searches when tracing architecture.
