# SpecScout — Backend System Architecture & Operations Manual (v1.0)

> **Service:** `@specscout/api` (NestJS Modular Monolith)  
> **Runtime:** Node.js 22 LTS • TypeScript 5.9 • TypeORM 0.3 • PostgreSQL 18 (Neon) • Upstash Redis (REST)  
> **Maintainer:** Tanzim

---

## 1. Executive Summary

**SpecScout** is a Bangladeshi PC hardware price-intelligence platform and interactive build optimizer. It solves two core problems for local buyers:
1. **Fragmented Pricing & Stock:** Aggregates live prices, stock states, and delta-tracked price histories across 5 major Bangladeshi retailers (**Star Tech, Ryans Computers, SkyLand, PC House, Ultratech**), resolving inconsistent shop titles into unified canonical products.
2. **Compatibility & Multi-Shop Build Cost:** Validates PC builds against hardware rules (CPU sockets, DDR3/4/5 RAM, ATX/mATX/ITX sizing, PSU wattage headroom) and calculates the cheapest **Split-Shop** plan (including estimated extra delivery fees) vs. the best **Single-Shop** one-stop total.

---

## 2. System Topology & Module Boundaries

SpecScout is architected as a **strictly bounded Modular Monolith** arranged as a Directed Acyclic Graph (DAG). Modules **never** import another module's TypeORM entities or repositories; cross-module communication happens strictly via **Public Facades** or **Async Domain Events**.

```mermaid
flowchart TB
    subgraph External["External Services ($0 Tier)"]
        SHOPS["5 BD Retailers<br/>(StarTech, Ultratech, SkyLand, PCHouse, Ryans)"]
        NEON[("Neon PostgreSQL 18<br/>(ap-southeast-1)")]
        REDIS[("Upstash Redis<br/>(HTTPS REST)")]
    end

    subgraph Entrypoints["Dual Entrypoints (Single Codebase)"]
        CLI["Scraper CLI Context<br/>src/script/scrape.ts<br/>(GitHub Actions Cron)"]
        HTTP["NestJS HTTP Server<br/>src/main.ts<br/>(Render Free 512MB)"]
    end

    subgraph Monolith["Modular Monolith Bounded Contexts"]
        ING["IngestionModule<br/>(Scrapers, Fetchers, Delta History)"]
        CAT["CatalogModule<br/>(Canonical Products, Search, Cache)"]
        MAT["MatchingModule<br/>(Normalizer, Variant Guardrails)"]
        PCB["PcBuilderModule<br/>(Compatibility Rules, Cost Optimizer)"]
    end

    SHOPS -->|"HTTP / Playwright"| ING
    CLI --> ING
    CLI --> MAT
    HTTP --> CAT
    HTTP --> MAT
    HTTP --> PCB

    CAT -->|"IngestionFacade"| ING
    MAT -->|"CatalogFacade + IngestionFacade"| CAT
    MAT -->|"IngestionFacade"| ING
    PCB -->|"CatalogFacade + IngestionFacade"| CAT
    PCB -->|"IngestionFacade"| ING

    ING -.->|"Event: LISTING_PRICE_CHANGED"| CAT
    MAT -.->|"Event: CATALOG_BATCH_UPDATED"| CAT

    Monolith -->|"Pooled / Unpooled"| NEON
    CAT -->|"Versioned Keys"| REDIS
```

---

## 3. Database Schema & Indexing Strategy (`PostgreSQL 18`)

Cross-module references (`shop_listings.canonical_product_id`, `pc_build_items.canonical_product_id`) are intentionally stored as **loose indexed UUID columns** rather than cross-module TypeORM `@ManyToOne` relations to avoid circular module dependencies.

```mermaid
erDiagram
    SHOPS ||--o{ SHOP_LISTINGS : "hosts"
    SHOP_LISTINGS ||--o{ PRICE_HISTORY : "records deltas"
    CANONICAL_PRODUCTS ||--o{ SHOP_LISTINGS : "matched loosely via UUID"
    PC_BUILDS ||--o{ PC_BUILD_ITEMS : "contains"
    CANONICAL_PRODUCTS ||--o{ PC_BUILD_ITEMS : "referenced loosely via UUID"

    SHOPS {
        uuid id PK
        varchar slug UK "startech, ryans, skyland, pchouse, ultratech"
        varchar name
        varchar base_url
        int estimated_shipping_dhaka
        boolean is_active
    }

    CANONICAL_PRODUCTS {
        uuid id PK
        varchar slug UK
        varchar name
        varchar normalized_name "GIN pg_trgm index"
        varchar brand
        enum category "CPU, GPU, MOTHERBOARD, RAM, STORAGE, PSU, CASING, MONITOR..."
        varchar variant_signature "6gb|oc, ddr4|v2, tray|box"
        jsonb specs "GIN index: socket, ramType, formFactor, wattage, tdpWatts"
        int lowest_cached_price
        int in_stock_shop_count
    }

    SHOP_LISTINGS {
        uuid id PK
        uuid shop_id FK
        uuid canonical_product_id "Nullable until matched"
        text external_url UK
        varchar raw_title
        enum category_hint
        int current_price
        int regular_price
        enum stock_status "IN_STOCK, OUT_OF_STOCK, UPCOMING, CALL_FOR_PRICE"
        float match_confidence
        enum match_status "AUTO_MATCHED, VERIFIED, NEEDS_REVIEW, AMBIGUOUS_VARIANT"
        timestamptz last_scraped_at
    }

    PRICE_HISTORY {
        uuid id PK
        uuid shop_listing_id FK
        int price
        enum stock_status
        timestamptz recorded_at
    }

    PC_BUILDS {
        uuid id PK
        varchar share_code UK
        varchar title
        int estimated_wattage
    }

    PC_BUILD_ITEMS {
        uuid id PK
        uuid build_id FK
        enum slot
        uuid canonical_product_id
        uuid locked_shop_id
    }
```

### Key Indexes & Performance Tuning
* **`idx_canonical_normalized_trgm` (`GIN` + `gin_trgm_ops`):** Enables typo-tolerant search (`GET /products?q=ryzn 5600`) in single-digit milliseconds.
* **`idx_canonical_specs_gin` (`GIN` on `jsonb`):** Supports fast hardware attribute queries without 20 sparse columns.
* **`idx_listing_canonical_stock_price` & `idx_price_history_listing_time`:** Composite B-Tree indexes for low-to-high offer sorting and 30/90-day history charts.
* **Connection Pooling:**
  * Runtime API (`PostgresDatabaseProviderModule`) uses Neon’s **Pooled URL (`DATABASE_URL`)** (`extra: { max: 10 }`).
  * Migrations (`src/database/data-source.ts`) use Neon’s **Direct/Unpooled URL (`DATABASE_URL_UNPOOLED`)** so DDL locks execute safely.
  * `synchronize` is **always `false`**; schema changes go strictly through TypeORM migrations (`InitSchema`, `AddListingMetadata`).

---

## 4. End-to-End Ingestion, Matching & Cache Flow

```mermaid
sequenceDiagram
    participant CLI as scrape.ts (CLI)
    participant ING as IngestionService
    participant DB as Neon PostgreSQL
    participant EV as EventEmitter2
    participant MAT as ProductMatcherService
    participant CAT as CatalogService
    participant RD as Upstash Redis

    CLI->>ING: runAll(shopSlug?)
    ING->>ING: Pick strategy via ShopScraperFactory (Axios or Playwright)
    loop Each Scraped Listing
        ING->>DB: Transaction: Check price/stock delta
        alt Price or Stock Changed (or New)
            ING->>DB: Upsert shop_listings + Insert price_history
            ING-->>EV: Emit LISTING_PRICE_CHANGED
        end
    end
    CLI->>MAT: runBatchMatch()
    MAT->>DB: Load unmatched listings + canonical index (3 parallel queries)
    MAT->>MAT: In-memory Normalizer + Variant Guardrails + Trigram Score (<15ms)
    MAT->>DB: Bulk INSERT new canonicals + chunked listing updates + 1 SQL price sync
    MAT-->>EV: Emit CATALOG_BATCH_UPDATED
    EV->>CAT: handleCatalogBatchUpdated()
    CAT->>RD: INCR catalog:search_version (1 command invalidates all search pages)
```

---

## 5. SOLID & Design Pattern Map

| Component | Pattern / Principle | Purpose |
| :--- | :--- | :--- |
| `IHtmlFetcher` (`AxiosHtmlFetcher` / `PlaywrightHtmlFetcher`) | **LSP + DIP** | Lets `RyansScraperStrategy` swap to lazy-loaded headless Chromium via `BROWSER_HTML_FETCHER` without altering scraper logic or bloating Render’s API memory. |
| `IShopScraperStrategy` + `ShopScraperFactory` | **Strategy + Factory + OCP** | Adding/removing stores requires zero changes to `IngestionService`. |
| `BaseOpenCartScraper` | **Template Method** | Shared OpenCart/Journal3 card parser with fallback category URL probing & lazy-image extraction. |
| `ICompatibilityRule` (`COMPATIBILITY_RULES` multi-provider) | **Strategy + OCP** | `CompatibilityEngine` runs injected hardware rules (`Socket`, `RAM`, `FormFactor`, `Wattage`); new rules plug in without editing the engine. |
| `CatalogFacade` / `IngestionFacade` | **Facade + ISP** | Exposes narrow read/write contracts across bounded contexts, hiding TypeORM repositories. |
| `ICacheService` (`UpstashCacheService`) | **DIP + Cache-Aside + Fail-Open** | Wraps `@upstash/redis` REST calls in `try/catch`; if Redis is unavailable, traffic silently falls back to Postgres. |

---

## 6. REST API Contract Reference (`/api/v1`)

*(Interactive Swagger UI available at `/api`)*

| Domain | Method & Endpoint | Description |
| :--- | :--- | :--- |
| **Catalog** | `GET /products` | Fuzzy search & filter (`q`, `category`, `inStockOnly`, `minPrice`, `maxPrice`, `page`, `limit`). Cached via versioned Upstash keys. |
| **Catalog** | `GET /products/:slug` | Returns canonical specs, verified shop offers sorted cheapest-first, `ambiguousOffers` quarantine bucket, and `priceHistory` (`?days=30`). |
| **Ingestion** | `GET /ingestion/listings/recent` | Inspect recently scraped raw listings across shops (`?limit=30`). |
| **Matching** | `POST /matching/run` | Runs batch entity resolution across unmatched `shop_listings`. |
| **Matching** | `POST /matching/reanalyze` | Re-runs `TitleNormalizerService` across all existing `canonical_products` to refresh specs & normalized names. |
| **Matching** | `GET /matching/review-queue` | Lists `NEEDS_REVIEW` and `AMBIGUOUS_VARIANT` items for manual resolution. |
| **Matching** | `POST /matching/:listingId/assign` | Manually links a listing to a `canonicalProductId` as `VERIFIED` and updates cached lowest prices. |
| **PC Builder** | `POST /builds/evaluate` | Stateless live check: evaluates compatibility errors/warnings, wattage, Split-Shop plan, Single-Shop rankings, and savings. |
| **PC Builder** | `POST /builds` | Persists a build to Neon and returns an 8-char `shareCode`. |
| **PC Builder** | `GET /builds/:shareCode` | Loads a saved build and **re-evaluates live BD prices & stock**. |

---

## 7. Environment Configuration (`apps/api/.env`)

| Variable | Required | Purpose |
| :--- | :--- | :--- |
| `PORT` | Yes | HTTP listen port (`5001` local, Render sets `PORT` automatically in prod). |
| `NODE_ENV` | Yes | `development` or `production`. |
| `CORS_ORIGINS` | Prod Yes | Comma-separated allowed frontend origins (e.g. `https://specscout.vercel.app`). |
| `COOKIE_SECRET` | Prod Yes | Signing secret for Express cookies. |
| `DATABASE_URL` | Yes | Neon **Pooled** connection string with `?sslmode=verify-full`. |
| `DATABASE_URL_UNPOOLED` | CLI Yes | Neon **Direct** connection string with `?sslmode=verify-full` for TypeORM migrations. |
| `UPSTASH_REDIS_REST_URL` | Prod Yes | Upstash REST endpoint (optional locally; fails open if omitted). |
| `UPSTASH_REDIS_REST_TOKEN` | Prod Yes | Upstash REST bearer token. |

---

## 8. Operations & Incident Troubleshooting Runbook

### Incident A: A Shop Scrapes `0` Items or Throws `403`
1. **Isolate that single shop (~15s):**
   ```powershell
   cd apps/api
   pnpm scrape:dev <shopSlug> # startech | ultratech | skyland | pchouse | ryans
   ```
2. **If `403`:** The store likely added Cloudflare/bot checks. Check if `BROWSER_HTML_FETCHER` (`PlaywrightHtmlFetcher`) clears passive JS checks; if it returns an explicit WAF block (`Attention Required!`), set `isActive = false` in `shops` and explore an authorized product feed.
3. **If `0` items with `200 OK`:** The store changed its HTML card CSS classes or category slug. Run a quick Cheerio probe (`node -e '...'`) on that category URL, update the selector in `src/modules/ingestion/strategies/<shop>.scraper.ts`, and re-test. **Note:** Existing valid shop prices in Neon are never wiped when a scraper returns `0` items.

### Incident B: Incorrect Specs, Mismatched Variants, or Weird Slugs
1. Check `GET /api/v1/matching/review-queue` for quarantined items (`AMBIGUOUS_VARIANT`) and resolve edge cases via `POST /api/v1/matching/:listingId/assign`.
2. For systemic title quirks (like `3200G` or attached chipset codes `H610MHP`), update `TitleNormalizerService` regexes/guardrails and hit `POST /api/v1/matching/reanalyze`.

### Incident C: Stale Prices Showing in API Responses
* `CatalogService` caches search & product detail payloads for **30 minutes** (`1800s`).
* Triggering `POST /api/v1/matching/run` or `reanalyze` emits `CATALOG_BATCH_UPDATED`, automatically incrementing `catalog:search_version`. For immediate single-product busting, delete `catalog:product:<slug>:d30` in Upstash Data Browser.

### Incident D: Shared Enum or Entity Schema Changes
* **Shared package updated (`packages/shared`):** Run `pnpm build:shared` from repo root before starting API or building.
* **Entity modified (`*.entity.ts`):**
  ```powershell
  cd apps/api
  pnpm migration:generate src/database/migrations/DescriptiveName
  pnpm migration:run
  ```

---

## 9. Local Development Cheat Sheet

| Action | Directory | Command |
| :--- | :--- | :--- |
| Install monorepo deps | `SpecScout/` | `pnpm install` |
| Compile `@specscout/shared` | `SpecScout/` | `pnpm build:shared` |
| Typecheck API | `SpecScout/apps/api` | `pnpm exec tsc --noEmit` |
| Boot API + Swagger | `SpecScout/apps/api` | `pnpm start:dev` |
| Run all 5 shop scrapers + match | `SpecScout/apps/api` | `pnpm scrape:dev` |
| Run single shop scraper | `SpecScout/apps/api` | `pnpm scrape:dev ryans` |