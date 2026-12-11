import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import { OnEvent } from "@nestjs/event-emitter";
import {
  DOMAIN_EVENTS,
  ListingPriceChangedEvent,
} from "@/common/events/domain-events";
import {
  CATALOG_REPOSITORY,
  ICatalogRepository,
} from "@/modules/catalog/domain/catalog.repository.interface";
import { IngestionFacade } from "@/modules/ingestion/ingestion.facade";
import { SearchProductsDto } from "@/modules/catalog/presentation/dto/search-products.dto";

@Injectable()
export class CatalogService {
  constructor(
    @Inject(CATALOG_REPOSITORY)
    private readonly catalogRepo: ICatalogRepository,
    private readonly ingestionFacade: IngestionFacade,
  ) {}

  async searchProducts(dto: SearchProductsDto) {
    const limit = dto.limit ?? 24;
    const page = dto.page ?? 1;
    const offset = (page - 1) * limit;

    const { items, total } = await this.catalogRepo.searchFuzzy({
      query: dto.q,
      category: dto.category,
      inStockOnly: dto.inStockOnly,
      minPrice: dto.minPrice,
      maxPrice: dto.maxPrice,
      limit,
      offset,
    });

    return {
      items,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getProductDetailBySlug(slug: string, historyDays = 30) {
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

    return {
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
  }
}