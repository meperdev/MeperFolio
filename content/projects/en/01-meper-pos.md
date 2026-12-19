---
title: Meper-Pos
description: "Multi-tenant POS and inventory control: each organization owns its products, sales and numbering sequences. Inventory movements cover purchases, sales, adjustments, damage and returns, and a sale can split payment across cash, card and transfer. Optimistic concurrency on products stops two registers from overwriting the same stock. Built for the Colombian context: COP currency and es-CO locale."
category: app
stack:
  - Next.js
  - NestJS
  - PostgreSQL
  - Prisma
  - TypeScript
logo: meperpos
url: https://pos.mepersoft.app
repo: https://github.com/meperdev/MeperPOS
authGated: true
gallery:
  - src: /shots/meperpos/01-pos.webp
    caption: "POS checkout with active cart, discounts, and cash, card, or transfer payment"
  - src: /shots/meperpos/02-inventory.webp
    caption: "Multi-site inventory with COP pricing, promotions, and low-stock alerts"
  - src: /shots/meperpos/03-reports.webp
    caption: "Financial reports: sales, margins, cash breakdown, and payment mix"
  - src: /shots/meperpos/04-sales.webp
    caption: "Completed sales history filtered by site, period, and split payments"
---
