import { Injectable, Logger } from "@nestjs/common";
import { MatchStatus, ProductCategory } from "@specscout/shared";
import { CatalogFacade } from "@/modules/catalog/catalog.facade";
import { ProductSpecs } from "@/modules/catalog/entities/canonical-product.entity";
import { IngestionFacade } from "@/modules/ingestion/ingestion.facade";
import { TitleNormalizerService } from "@/modules/matching/domain/title-normalizer.service";
import { EventEmitter2 } from "@nestjs/event-emitter";
import { DOMAIN_EVENTS } from "@/common/events/domain-events";

interface InMemoryCandidate {
  id: string;
  slug?: string;
  name: string;
  normalizedName: string;
  variantSignature: string | null;
  category: ProductCategory;
}

interface QueuedCanonical {
  slug: string;
  name: string;
  normalizedName: string;
  brand: string;
  category: ProductCategory;
  variantSignature: string | null;
  specs: ProductSpecs;
  imageUrl: string | null;
}

interface PendingListingMatch {
  listingId: string;
  canonicalProductId: string | null;
  newCanonicalSlug?: string;
  matchConfidence: number;
  matchStatus: MatchStatus;
  detectedVariant: string | null;
}

@Injectable()
export class ProductMatcherService {
  private readonly logger = new Logger(ProductMatcherService.name);

  constructor(
    private readonly catalogFacade: CatalogFacade,
    private readonly ingestionFacade: IngestionFacade,
    private readonly normalizer: TitleNormalizerService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async runBatchMatch(): Promise<{
    totalChecked: number;
    autoMatched: number;
    createdCanonical: number;
    flaggedReview: number;
  }> {
    // 1. Load pending listings & existing catalog in 3 parallel queries
    const [pending, existingCanonicals, existingSlugs] = await Promise.all([
      this.ingestionFacade.getUnmatchedOrPendingListings(1500),
      this.catalogFacade.getAllForMatching(),
      this.catalogFacade.getAllSlugs(),
    ]);

    if (pending.length === 0) {
      return {
        totalChecked: 0,
        autoMatched: 0,
        createdCanonical: 0,
        flaggedReview: 0,
      };
    }

    // Prioritize Star Tech listings first so canonical titles stay crisp
    const ordered = [...pending].sort((a, b) =>
      a.shop?.slug === "startech" ? -1 : b.shop?.slug === "startech" ? 1 : 0,
    );

    const usedSlugs = new Set<string>(existingSlugs);
    const makeUniqueSlug = (base: string): string => {
      let slug = base;
      let suffix = 1;
      while (usedSlugs.has(slug)) {
        slug = `${base}-${++suffix}`;
      }
      usedSlugs.add(slug);
      return slug;
    };

    const inMemoryCatalog: InMemoryCandidate[] = existingCanonicals.map((c) => ({
      id: c.id,
      name: c.name,
      normalizedName: c.normalizedName,
      variantSignature: c.variantSignature,
      category: c.category,
    }));

    const newCanonicalsToInsert: QueuedCanonical[] = [];
    const pendingUpdates: PendingListingMatch[] = [];

    let autoMatched = 0;
    let flaggedReview = 0;

    // 2. Perform all exact + trigram matching purely in memory (<15ms)
    for (const listing of ordered) {
      const category = listing.categoryHint ?? ProductCategory.PERIPHERAL;
      const analyzed = this.normalizer.analyze(listing.rawTitle, category);
      const sameCategory = inMemoryCatalog.filter((c) => c.category === category);

      // Tier 1: Exact normalized name + variant signature
      const exact = sameCategory.find(
        (c) =>
          c.normalizedName === analyzed.normalizedName &&
          (c.variantSignature ?? null) === (analyzed.variantSignature ?? null),
      );

      if (exact) {
        pendingUpdates.push({
          listingId: listing.id,
          canonicalProductId: exact.id || null,
          newCanonicalSlug: exact.id ? undefined : exact.slug,
          matchConfidence: 1.0,
          matchStatus: MatchStatus.AUTO_MATCHED,
          detectedVariant: analyzed.variantSignature,
        });
        autoMatched++;
        continue;
      }

      // Tier 2: In-memory trigram similarity with variant conflict guardrails
      let bestCandidate: InMemoryCandidate | null = null;
      let bestScore = 0;

      for (const candidate of sameCategory) {
        if (
          this.normalizer.hasConflictingVariant(
            candidate.variantSignature,
            analyzed.variantSignature,
          )
        ) {
          continue;
        }
        const score = this.normalizer.computeTrigramSimilarity(
          candidate.normalizedName,
          analyzed.normalizedName,
        );
        if (score > bestScore) {
          bestScore = score;
          bestCandidate = candidate;
        }
      }

      if (bestCandidate && bestScore >= 0.65) {
        pendingUpdates.push({
          listingId: listing.id,
          canonicalProductId: bestCandidate.id || null,
          newCanonicalSlug: bestCandidate.id ? undefined : bestCandidate.slug,
          matchConfidence: bestScore,
          matchStatus: MatchStatus.AUTO_MATCHED,
          detectedVariant: analyzed.variantSignature,
        });
        autoMatched++;
        continue;
      }

      if (bestCandidate && bestScore >= 0.48) {
        pendingUpdates.push({
          listingId: listing.id,
          canonicalProductId: bestCandidate.id || null,
          newCanonicalSlug: bestCandidate.id ? undefined : bestCandidate.slug,
          matchConfidence: bestScore,
          matchStatus: MatchStatus.AMBIGUOUS_VARIANT,
          detectedVariant: analyzed.variantSignature,
        });
        flaggedReview++;
        continue;
      }

      // Tier 3: Queue new canonical product for single batch insert
      const slug = makeUniqueSlug(analyzed.baseSlug);
      newCanonicalsToInsert.push({
        slug,
        name: analyzed.cleanDisplayName,
        normalizedName: analyzed.normalizedName,
        brand: analyzed.brand,
        category,
        variantSignature: analyzed.variantSignature,
        specs: analyzed.specs,
        imageUrl: listing.imageUrl ?? null,
      });

      inMemoryCatalog.push({
        id: "",
        slug,
        name: analyzed.cleanDisplayName,
        normalizedName: analyzed.normalizedName,
        variantSignature: analyzed.variantSignature,
        category,
      });

      pendingUpdates.push({
        listingId: listing.id,
        canonicalProductId: null,
        newCanonicalSlug: slug,
        matchConfidence: 1.0,
        matchStatus: MatchStatus.AUTO_MATCHED,
        detectedVariant: analyzed.variantSignature,
      });
    }

    // 3. Bulk insert new canonicals and map their DB-generated UUIDs
    const inserted = await this.catalogFacade.bulkCreateCanonical(
      newCanonicalsToInsert,
    );
    const slugToId = new Map(inserted.map((r) => [r.slug, r.id]));

    const resolvedUpdates = pendingUpdates.map((u) => ({
      listingId: u.listingId,
      canonicalProductId:
        u.canonicalProductId ??
        (u.newCanonicalSlug ? (slugToId.get(u.newCanonicalSlug) ?? null) : null),
      matchConfidence: u.matchConfidence,
      matchStatus: u.matchStatus,
      detectedVariant: u.detectedVariant,
    }));

    // 4. Bulk update shop_listings + sync lowest prices in 1 SQL query
    await this.ingestionFacade.bulkUpdateListingMatches(resolvedUpdates);

    const touchedCanonicalIds = Array.from(
      new Set(
        resolvedUpdates
          .map((u) => u.canonicalProductId)
          .filter((id): id is string => Boolean(id)),
      ),
    );
    await this.catalogFacade.syncManyPricingSummaries(touchedCanonicalIds);

    this.logger.log(
      `Batch match complete: checked=${ordered.length}, autoMatched=${autoMatched}, created=${inserted.length}, flagged=${flaggedReview}`,
    );

    this.eventEmitter.emit(DOMAIN_EVENTS.CATALOG_BATCH_UPDATED);

    return {
      totalChecked: ordered.length,
      autoMatched,
      createdCanonical: inserted.length,
      flaggedReview,
    };
  }

  async assignManualMatch(
    listingId: string,
    canonicalProductId: string,
  ): Promise<void> {
    const listing = await this.ingestionFacade.getListingById(listingId);
    if (!listing) return;

    await this.ingestionFacade.updateListingMatch(listingId, {
      canonicalProductId,
      matchConfidence: 1.0,
      matchStatus: MatchStatus.VERIFIED,
      detectedVariant: listing.detectedVariant,
    });
    await this.syncCanonicalSummary(canonicalProductId);
  }

  private async syncCanonicalSummary(canonicalProductId: string): Promise<void> {
    const summary =
      await this.ingestionFacade.computeCanonicalOfferSummary(canonicalProductId);
    await this.catalogFacade.updatePricingSummary(
      canonicalProductId,
      summary.lowestPrice,
      summary.inStockCount,
    );
  }

  async reanalyzeAllCanonicals(): Promise<{ updated: number }> {
    const all = await this.catalogFacade.getAllCanonicals();
    const chunkSize = 15;
    for (let i = 0; i < all.length; i += chunkSize) {
      const chunk = all.slice(i, i + chunkSize);
      await Promise.all(
        chunk.map((product) => {
          const analyzed = this.normalizer.analyze(product.name, product.category);
          return this.catalogFacade.updateCanonicalNormalization(product.id, {
            normalizedName: analyzed.normalizedName,
            variantSignature: analyzed.variantSignature,
            specs: analyzed.specs,
          });
        }),
      );
    }
    this.eventEmitter.emit(DOMAIN_EVENTS.CATALOG_BATCH_UPDATED);
    return { updated: all.length };
  }
}