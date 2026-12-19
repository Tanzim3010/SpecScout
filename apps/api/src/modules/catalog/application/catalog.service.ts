import { createHash } from "crypto";
import { Inject, Injectable, Logger, NotFoundException } from "@nestjs/common";
import { OnEvent } from "@nestjs/event-emitter";
import {
  DOMAIN_EVENTS,
  ListingPriceChangedEvent,
} from "@/common/events/domain-events";
import {
  CACHE_SERVICE,
  ICacheService,
} from "@/providers/cache/cache.interface";
import {
  CATALOG_REPOSITORY,
  ICatalogRepository,
} from "@/modules/catalog/domain/catalog.repository.interface";
import { IngestionFacade } from "@/modules/ingestion/ingestion.facade";
import { SearchProductsDto } from "@/modules/catalog/presentation/dto/search-products.dto";

const CATALOG_VERSION_KEY = "catalog:search_version";
const CACHE_TTL_SECONDS = 1800; // 30 minutes

@Injectable()
export class CatalogService {
  private readonly logger = new Logger(CatalogService.name);

  constructor(
    @Inject(CATALOG_REPOSITORY)
    private readonly catalogRepo: ICatalogRepository,
    private readonly ingestionFacade: IngestionFacade,
    @Inject(CACHE_SERVICE)
    private readonly cache: ICacheService,
  ) {}

  async searchProducts(dto: SearchProductsDto) {
    const limit = dto.limit ?? 24;
    const page = dto.page ?? 1;
    const offset = (page - 1) * limit;

    const version = (await this.cache.get<number>(CATALOG_VERSION_KEY)) ?? 1;
    const queryHash = createHash("sha1")
      .update(JSON.stringify({ ...dto, limit, page }))
      .digest("hex")
      .slice(0, 12);
    const cacheKey = `catalog:v${version}:search:${queryHash}`;

    const cached = await this.cache.get<{
      items: unknown[];
      meta: { total: number; page: number; limit: number; totalPages: number };
    }>(cacheKey);

    if (cached) {
      this.logger.debug(`Cache HIT ${cacheKey}`);
      return cached;
    }

    const { items, total } = await this.catalogRepo.searchFuzzy({
      query: dto.q,
      category: dto.category,
      inStockOnly: dto.inStockOnly,
      minPrice: dto.minPrice,
      maxPrice: dto.maxPrice,
      limit,
      offset,
    });

    const response = {
      items,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };

    await this.cache.set(cacheKey, response, CACHE_TTL_SECONDS);
    return response;
  }

  async getProductDetailBySlug(slug: string, historyDays = 30) {
    const cacheKey = `catalog:product:${slug}:d${historyDays}`;
    const cached = await this.cache.get<Record<string, unknown>>(cacheKey);
    if (cached) {
      this.logger.debug(`Cache HIT ${cacheKey}`);
      return cached;
    }

    const product = await this.catalogRepo.findBySlug(slug);
    if (!product) {
      throw new NotFoundException(`Product '${slug}' not found`);
    }

    const [{ verifiedOffers, ambiguousOffers }, historyPoints] =
      await Promise.all([
        this.ingestionFacade.getOffersForCanonical(product.id),
        this.ingestionFacade.getPriceHistoryForCanonical(product.id, historyDays),
      ]);

    const numericPrices = historyPoints
      .map((p) => p.price)
      .filter((p): p is number => p !== null);

    const response = {
      product,
      offers: verifiedOffers,
      ambiguousOffers,
      priceHistory: {
        points: historyPoints,
        lowestPrice:
          numericPrices.length > 0
            ? Math.min(...numericPrices)
            : product.lowestCachedPrice,
        highestPrice:
          numericPrices.length > 0
            ? Math.max(...numericPrices)
            : product.lowestCachedPrice,
        trackedSince: historyPoints[0]?.recordedAt ?? product.createdAt,
      },
    };

    await this.cache.set(cacheKey, response, CACHE_TTL_SECONDS);
    return response;
  }

  @OnEvent(DOMAIN_EVENTS.LISTING_PRICE_CHANGED)
  async handleListingPriceChanged(event: ListingPriceChangedEvent): Promise<void> {
    if (!event.canonicalProductId) return;
    const summary = await this.ingestionFacade.computeCanonicalOfferSummary(
      event.canonicalProductId,
    );
    await this.catalogRepo.updatePricingSummary(
      event.canonicalProductId,
      summary.lowestPrice,
      summary.inStockCount,
    );

    const product = await this.catalogRepo.findById(event.canonicalProductId);
    if (product) {
      await Promise.all([
        this.cache.del(`catalog:product:${product.slug}:d30`),
        this.cache.del(`catalog:product:${product.slug}:d90`),
        this.cache.incr(CATALOG_VERSION_KEY),
      ]);
    }
  }

  @OnEvent(DOMAIN_EVENTS.CATALOG_BATCH_UPDATED)
  async handleCatalogBatchUpdated(): Promise<void> {
    await this.cache.incr(CATALOG_VERSION_KEY);
    this.logger.log("Invalidated catalog search cache version after batch update");
  }
}