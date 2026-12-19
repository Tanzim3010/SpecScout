# SpecScout

**Bangladeshi PC Hardware Price Intelligence, Entity Resolution & Build Optimization Platform.**

[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![NestJS](https://img.shields.io/badge/NestJS-11-E0234E?logo=nestjs&logoColor=white)](https://nestjs.com/)
[![TypeORM](https://img.shields.io/badge/TypeORM-0.3-FE0902)](https://typeorm.io/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-18_Neon-4169E1?logo=postgresql&logoColor=white)](https://neon.tech/)
[![Upstash Redis](https://img.shields.io/badge/Redis-Upstash_REST-00E9A3?logo=redis&logoColor=black)](https://upstash.com/)

SpecScout aggregates live prices, stock status, and delta-tracked price histories across major Bangladeshi tech retailers (**Star Tech, Ryans Computers, SkyLand, PC House, Ultratech**), resolves messy store titles into unified canonical products, and computes compatibility-checked **Split-Shop vs. Single-Shop** PC builds.

---

## Key Engineering Highlights

* **NestJS Modular Monolith:** Four isolated bounded contexts (`Ingestion`, `Catalog`, `Matching`, `PcBuilder`) communicating strictly via **Public Facades** and **Domain Events (`EventEmitter2`)**—zero cross-module repository imports.
* **SOLID Scraping Pipeline:**
  * `IShopScraperStrategy` + `ShopScraperFactory` (**Strategy + Factory / OCP**)
  * `BaseOpenCartScraper` (**Template Method**)
  * `IHtmlFetcher` swapping seamlessly between `AxiosHtmlFetcher` (fast HTTP) and lazy-loaded `PlaywrightHtmlFetcher` (**Liskov Substitution**) for Cloudflare-protected stores like Ryans.
* **Entity Resolution & Variant Guardrails:** Normalizes BD store quirks (`6G` vs `6GB`, CPU `3200G` exclusions, attached chipset codes like `H610MHP`/`B450MX`), blocks conflicting SKUs (`6GB` vs `8GB`, `Tray` vs `Boxed`), and runs in-memory + `pg_trgm` trigram similarity with quarantine (`AMBIGUOUS_VARIANT`) for uncertain matches.
* **Storage-Efficient Delta Price History:** Inserts into `price_history` *only* when price or stock status changes (~90–95% storage reduction).
* **Upstash REST Cache + Versioned Invalidation:** Fail-open HTTPS Redis caching (`catalog:v{N}:search:{hash}`) where a single `INCR` invalidates all stale search pages after batch scrapes.
* **Compatibility Engine & Cost Optimizer:** Strategy-based hardware checks (Socket, DDR3/4/5, Form Factor, PSU Wattage headroom) paired with Split-Shop minimum + delivery calculation vs. Single-Shop full-coverage ranking.

---

## Monorepo Structure

```text
SpecScout/
├── apps/
│   ├── api/                 # NestJS Modular Monolith + TypeORM + Scraper CLI
│   └── web/                 # Next.js Frontend (shadcn/ui + Tailwind — In Progress)
├── packages/
│   └── shared/              # Shared TypeScript enums & contracts (@specscout/shared)
└── docs/
    ├── BACKEND_ARCHITECTURE.md
    ├── openapi.json
    └── adr/                 # Architecture Decision Records
```

---

## Documentation

* **[Backend System Architecture, Mermaid Diagrams & Runbook](./docs/BACKEND_ARCHITECTURE.md)**
* **[Architecture Decision Records (ADRs)](./docs/adr/)**

---

## Local Development Setup

### Prerequisites
* Node.js **20.19+** or **22 LTS**
* `pnpm` (`npm install -g pnpm`)
* PostgreSQL 16+ (or [Neon](https://neon.tech)) with `pg_trgm` enabled
* [Upstash Redis](https://upstash.com) *(optional locally—API fails open to Postgres if omitted)*

### 1. Install & Build Shared Contracts
```bash
pnpm install
pnpm build:shared
```

### 2. Configure Environment & Run Migrations (`apps/api`)
```bash
cd apps/api
cp .env.example .env
# Fill in DATABASE_URL, DATABASE_URL_UNPOOLED (with ?sslmode=verify-full), and PORT=5001

pnpm migration:run
```

### 3. Scrape Live BD Hardware Data & Boot API
```bash
# Install Playwright Chromium once (only needed if running the Ryans scraper)
pnpm exec playwright install chromium

# Run all 5 BD shop scrapers + batch matcher (or pass a slug: startech | ultratech | skyland | pchouse | ryans)
pnpm scrape:dev

# Start API server + Swagger UI (http://localhost:5001/api)
pnpm start:dev
```

---

## Project Roadmap

- [x] **Backend Core:** Modular Monolith, Neon TypeORM migrations, `pg_trgm` + `JSONB` GIN indexes
- [x] **Multi-Shop Ingestion:** Star Tech, Ultratech, SkyLand, PC House, Ryans (Playwright)
- [x] **Entity Resolution:** Variant guardrails, spec extraction, manual review queue
- [x] **PC Builder Engine:** Pluggable compatibility rules + Split-vs-Single shop optimizer
- [x] **Caching & Docs:** Upstash Redis versioned caching, Mermaid architecture manual & ADRs
- [ ] **Frontend (Next.js):** Dark-first responsive UI, price charts, interactive PC Builder
- [ ] **Automation & Deploy:** GitHub Actions scheduled scraping + Vercel & Render public release