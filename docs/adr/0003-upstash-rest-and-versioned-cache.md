# ADR 0003: Upstash HTTP REST & Versioned Search Cache Keys

- **Status:** Accepted
- **Date:** 2026-12-19

## Context
Persistent TCP Redis clients (`ioredis` / `Bull`) throw reconnect errors when Render Free sleeps after 15 minutes and burn Upstash's 500K commands/month free quota via background polling/heartbeats. Additionally, clearing wildcard search keys via `KEYS`/`SCAN` is slow and command-heavy.

## Decision
Use `@upstash/redis` over stateless HTTPS REST behind `ICacheService` with fail-open error handling, and namespace search keys under `catalog:v{N}:search:{sha1}`.

## Consequences
- **Pros:** Zero idle socket leaks, zero background Redis commands, automatic fallback to Neon Postgres if Redis is unavailable, and instant invalidation of all search pages using **1 single `INCR` command** when prices update.
- **Cons:** Individual `catalog:product:{slug}` keys expire via TTL (30m) unless explicitly deleted on `LISTING_PRICE_CHANGED`.