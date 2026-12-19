# ADR 0002: Delta-Only Price History Snapshotting

- **Status:** Accepted
- **Date:** 2026-12-11

## Context
Scraping ~800+ listings every 6 hours generates ~3,200 rows/day (~1.17M rows/year) if stored unconditionally, rapidly exhausting free-tier PostgreSQL storage limits (Neon 1 GB).

## Decision
Insert rows into `price_history` **only** when `current_price` or `stock_status` actually changes compared to `shop_listings` (while always updating `shop_listings.last_scraped_at` on every run to show live freshness).

## Consequences
- **Pros:** Shrinks `price_history` storage by ~90–95% with zero loss of price-change accuracy; UI renders clean step-line charts.
- **Cons:** Chart queries reconstruct continuous timelines via step interpolation between change timestamps.