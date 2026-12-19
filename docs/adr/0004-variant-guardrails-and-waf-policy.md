# ADR 0004: Deterministic Variant Guardrails & Ethical WAF Policy

- **Status:** Accepted
- **Date:** 2026-12-19

## Context
Trigram fuzzy matching alone falsely merges distinct SKUs (e.g., `RTX 3050 6GB` vs `8GB`, `Tray` vs `Boxed`), while naive regexes accidentally turn Ryzen `3200G` CPUs into `3200gb`. Meanwhile, some BD retailers enforce strict Cloudflare WAF blocks (`Attention Required!`) against automated access.

## Decision
1. Enforce deterministic `TitleNormalizerService` variant guardrails (`hasConflictingVariant`) and CPU model exclusions before accepting trigram similarity matches, quarantining medium-confidence or ambiguous items as `AMBIGUOUS_VARIANT`.
2. Isolate browser scraping behind `IHtmlFetcher` (`PlaywrightHtmlFetcher`) for passive JS checks (`Ryans Computers`), while respecting hard WAF blocks (`TechLand BD`) by deferring integration until authorized product feeds can be arranged in v2.

## Consequences
- **Pros:** Prevents misleading price comparisons, keeps compatibility specs accurate, and avoids brittle WAF-evasion hacks in automated CI runs.
- **Cons:** Protected retailers require manual merchant onboarding or community submission in v2.