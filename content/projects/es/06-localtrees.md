---
title: LocalTrees
description: "Ruteo local por hostname para worktrees de git en paralelo: un único binario Go estático cuyo daemon asigna puertos internos y publica cada worktree como <proyecto>.localhost, con passthrough de WebSocket para HMR, servicios Docker por proyecto y un servidor MCP por stdio. Los agentes de código resuelven, levantan, inspeccionan y bajan stacks por cwd a través del MCP, y la CLI, el dashboard y el MCP comparten el mismo core."
category: mcp
stack:
  - Go
  - MCP
  - CLI
  - Docker
logo: localtrees
repo: https://github.com/meperdev/localtrees
---
