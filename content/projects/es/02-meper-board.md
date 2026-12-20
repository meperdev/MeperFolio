---
title: MeperBoard
description: "Tablero kanban local-first para los issues y PRs de GitHub: el navegador guarda todo en IndexedDB y la sincronización es un espejo de una sola vía. Un proxy GET-only con lista blanca hace imposible escribir en GitHub desde la app, y los tokens viven en una cookie httpOnly cifrada. Las tarjetas locales sobreviven a cada sincronización y el backlog se agrupa por slices y epics. Cubierto por 381 tests en 48 archivos."
category: app
stack:
  - Next.js
  - TypeScript
  - Tailwind CSS
logo: meperboard
url: https://board.mepersoft.app
repo: https://github.com/meperdev/MeperBoard
gallery:
  - src: /shots/meperboard/01-board.webp
    caption: "Tablero kanban sincronizado con issues y PRs de GitHub más tarjetas locales"
  - src: /shots/meperboard/02-backlog.webp
    caption: "Backlog unificado con filtros por tipo, repositorio y etiquetas"
  - src: /shots/meperboard/03-composer.webp
    caption: "Compositor de tarjetas locales offline con vista previa Markdown en vivo"
---
