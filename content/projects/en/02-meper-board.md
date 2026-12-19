---
title: MeperBoard
description: "Local-first kanban board for GitHub issues and pull requests: the browser keeps everything in IndexedDB and sync is a one-way mirror. A GET-only allow-listed proxy makes writing to GitHub from the app structurally impossible, and tokens live in an encrypted httpOnly cookie. Local cards survive every sync, and the backlog groups by slices and epics. Covered by 381 tests across 48 files."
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
    caption: "Kanban board mirroring GitHub issues and PRs alongside offline local cards"
  - src: /shots/meperboard/02-backlog.webp
    caption: "Unified backlog filtered by item type, repository, and labels"
  - src: /shots/meperboard/03-composer.webp
    caption: "Offline local card composer with live Markdown preview"
---
