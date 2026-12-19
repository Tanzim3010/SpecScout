# ADR 0001: Modular Monolith Over Microservices

- **Status:** Accepted
- **Date:** 2026-12-10

## Context
SpecScout needs scheduled web scraping (including memory-heavy Playwright Chromium), fuzzy catalog search, entity resolution, and live PC build pricing—all running on a $0/month cloud budget.

## Decision
Build a single NestJS Modular Monolith (`apps/api`) organized into four strictly isolated bounded contexts (`Ingestion`, `Catalog`, `Matching`, `PcBuilder`) arranged as an acyclic dependency graph. Cross-module communication happens solely through exported **Facades** and **Domain Events** (`EventEmitter2`), with two separate entrypoints (`src/main.ts` for HTTP on Render, `src/script/scrape.ts` for GitHub Actions CLI).

## Consequences
- **Pros:** Zero inter-service network latency, atomic DB transactions, zero duplicate entity definitions, and easy extraction of `IngestionModule` into a standalone microservice later because modules never share TypeORM repositories.
- **Cons:** Developer discipline is required to prevent cross-module imports from bypassing Public Facades.