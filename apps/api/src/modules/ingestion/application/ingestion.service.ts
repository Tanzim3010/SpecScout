import { Injectable, Logger } from "@nestjs/common";
import { EventEmitter2 } from "@nestjs/event-emitter";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, Repository } from "typeorm";
import { MatchStatus, ProductCategory } from "@specscout/shared";
import {
  DOMAIN_EVENTS,
  ListingPriceChangedEvent,
} from "@/common/events/domain-events";
import { ShopEntity } from "@/modules/ingestion/entities/shop.entity";
import { ShopListingEntity } from "@/modules/ingestion/entities/shop-listing.entity";
import { PriceHistoryEntity } from "@/modules/ingestion/entities/price-history.entity";
import { IShopScraperStrategy } from "@/modules/ingestion/domain/shop-scraper.interface";
import { ShopScraperFactory } from "@/modules/ingestion/strategies/scraper.factory";

@Injectable()
export class IngestionService {
  private readonly logger = new Logger(IngestionService.name);

  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(ShopEntity)
    private readonly shopRepo: Repository<ShopEntity>,
    @InjectRepository(ShopListingEntity)
    private readonly listingRepo: Repository<ShopListingEntity>,
    private readonly scraperFactory: ShopScraperFactory,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async runAll(onlyShopSlug?: string): Promise<{ processed: number; historyCreated: number }> {
    const strategies = onlyShopSlug
      ? [this.scraperFactory.getBySlug(onlyShopSlug)].filter(
          (s): s is IShopScraperStrategy => Boolean(s),
        )
      : this.scraperFactory.getAllStrategies();

    let totalProcessed = 0;
    let totalHistory = 0;

    for (const strategy of strategies) {
      const shop = await this.ensureShopExists(strategy);
      if (!shop.isActive) continue;

      this.logger.log(`Starting scrape for ${shop.name}...`);
      for (const target of strategy.getCategoryTargets()) {
        const items = await strategy.scrapeCategory(target);
        this.logger.log(
          `[${shop.slug}] Scraped ${items.length} items in ${target.category}`,
        );

        for (const item of items) {
          const changed = await this.upsertListingWithDelta(shop, item);
          totalProcessed++;
          if (changed) totalHistory++;
        }
      }
    }

    return { processed: totalProcessed, historyCreated: totalHistory };
  }

  private async ensureShopExists(strategy: IShopScraperStrategy): Promise<ShopEntity> {
    let shop = await this.shopRepo.findOne({ where: { slug: strategy.shopSlug } });
    if (!shop) {
      shop = this.shopRepo.create({
        slug: strategy.shopSlug,
        name: strategy.shopName,
        baseUrl: strategy.baseUrl,
        isActive: true,
      });
      shop = await this.shopRepo.save(shop);
    }
    return shop;
  }

  private async upsertListingWithDelta(
    shop: ShopEntity,
    item: {
      externalUrl: string;
      rawTitle: string;
      rawSku: string | null;
      categoryHint: ProductCategory;
         imageUrl?: string | null;
      currentPrice: number | null;
      regularPrice: number | null;
      stockStatus: ShopListingEntity["stockStatus"];
    },
  ): Promise<boolean> {
    let priceOrStockChanged = false;
    let savedListing: ShopListingEntity | null = null;
    let oldPrice: number | null = null;

    await this.dataSource.transaction(async (manager) => {
      const listingRepo = manager.getRepository(ShopListingEntity);
      const historyRepo = manager.getRepository(PriceHistoryEntity);

      const existing = await listingRepo.findOne({
        where: { externalUrl: item.externalUrl },
      });

      const now = new Date();

      if (!existing) {
        priceOrStockChanged = true;
        const created = listingRepo.create({
          shopId: shop.id,
          externalUrl: item.externalUrl,
          rawTitle: item.rawTitle,
          rawSku: item.rawSku,
          categoryHint: item.categoryHint,
            imageUrl: item.imageUrl ?? null,
          currentPrice: item.currentPrice,
          regularPrice: item.regularPrice,
          stockStatus: item.stockStatus,
          matchStatus: MatchStatus.NEEDS_REVIEW,
          lastScrapedAt: now,
        });
        savedListing = await listingRepo.save(created);
      } else {
        oldPrice = existing.currentPrice;
        priceOrStockChanged =
          existing.currentPrice !== item.currentPrice ||
          existing.stockStatus !== item.stockStatus;

        existing.rawTitle = item.rawTitle;
        existing.currentPrice = item.currentPrice;
        existing.regularPrice = item.regularPrice;
        existing.stockStatus = item.stockStatus;
        existing.lastScrapedAt = now;
        existing.categoryHint = item.categoryHint;
              if (item.imageUrl) existing.imageUrl = item.imageUrl;

        savedListing = await listingRepo.save(existing);
      }

      if (priceOrStockChanged && savedListing) {
        const history = historyRepo.create({
          shopListingId: savedListing.id,
          price: item.currentPrice,
          stockStatus: item.stockStatus,
          recordedAt: now,
        });
        await historyRepo.save(history);
      }
    });

    if (priceOrStockChanged && savedListing) {
      const listing = savedListing as ShopListingEntity;
      this.eventEmitter.emit(
        DOMAIN_EVENTS.LISTING_PRICE_CHANGED,
        new ListingPriceChangedEvent(
          listing.id,
          listing.canonicalProductId,
          shop.slug,
          oldPrice,
          listing.currentPrice,
          listing.stockStatus,
        ),
      );
    }

    return priceOrStockChanged;
  }

  getRecentListings(limit = 30): Promise<ShopListingEntity[]> {
    return this.listingRepo.find({
      relations: { shop: true },
      order: { lastScrapedAt: "DESC" },
      take: limit,
    });
  }
}