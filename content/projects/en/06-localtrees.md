---
title: LocalTrees
description: "Local hostname routing for parallel git worktrees: one static Go binary whose daemon assigns internal ports and publishes every worktree as <project>.localhost, with WebSocket passthrough for HMR, per-project Docker services and a stdio MCP server. Coding agents resolve, start, inspect and stop stacks by cwd through the MCP, and the CLI, dashboard and MCP share the same core."
category: mcp
stack:
  - Go
  - MCP
  - CLI
  - Docker
logo: localtrees
coverColor: "#0a1310"
repo: https://github.com/meperdev/localtrees
gallery:
  - src: /shots/localtrees/01-dashboard.webp
    caption: "Embedded dashboard at localtrees.localhost tracking 4 live worktrees and 6 services"
  - src: /shots/localtrees/02-logs.webp
    caption: "Live process logs expanded inline per service"
---
