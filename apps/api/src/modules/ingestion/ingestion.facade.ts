import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { In, IsNull, Repository } from "typeorm";
import { MatchStatus, StockStatus } from "@specscout/shared";
import { ShopListingEntity } from "@/modules/ingestion/entities/shop-listing.entity";
import { PriceHistoryEntity } from "@/modules/ingestion/entities/price-history.entity";

export interface OfferSummary {
  lowestPrice: number | null;
  inStockCount: number;
}

export interface PriceHistoryPoint {
  recordedAt: Date;
  price: number | null;
  stockStatus: StockStatus;
  shopName: string;
  shopSlug: string;
}

@Injectable()
export class IngestionFacade {
  constructor(
    @InjectRepository(ShopListingEntity)
    private readonly listingRepo: Repository<ShopListingEntity>,
    @InjectRepository(PriceHistoryEntity)
    private readonly historyRepo: Repository<PriceHistoryEntity>,
  ) {}

  getUnmatchedOrPendingListings(limit = 1000): Promise<ShopListingEntity[]> {
    return this.listingRepo.find({
      where: { canonicalProductId: IsNull() },
      relations: { shop: true },
      order: { lastScrapedAt: "DESC" },
      take: limit,
    });
  }

  getReviewQueue(limit = 50): Promise<ShopListingEntity[]> {
    return this.listingRepo.find({
      where: {
        matchStatus: In([MatchStatus.NEEDS_REVIEW, MatchStatus.AMBIGUOUS_VARIANT]),
      },
      relations: { shop: true },
      order: { updatedAt: "DESC" },
      take: limit,
    });
  }

  getListingById(id: string): Promise<ShopListingEntity | null> {
    return this.listingRepo.findOne({
      where: { id },
      relations: { shop: true },
    });
  }

  async updateListingMatch(
    listingId: string,
    payload: {
      canonicalProductId: string | null;
      matchConfidence: number;
      matchStatus: MatchStatus;
      detectedVariant: string | null;
    },
  ): Promise<void> {
    await this.listingRepo.update(listingId, payload);
  }

  async getOffersForCanonical(canonicalProductId: string): Promise<{
    verifiedOffers: ShopListingEntity[];
    ambiguousOffers: ShopListingEntity[];
  }> {
    const all = await this.listingRepo.find({
      where: { canonicalProductId },
      relations: { shop: true },
    });

    const verifiedOffers = all
      .filter(
        (l) =>
          l.matchStatus === MatchStatus.AUTO_MATCHED ||
          l.matchStatus === MatchStatus.VERIFIED,
      )
      .sort((a, b) => {
        const aInStock = a.stockStatus === StockStatus.IN_STOCK ? 0 : 1;
        const bInStock = b.stockStatus === StockStatus.IN_STOCK ? 0 : 1;
        if (aInStock !== bInStock) return aInStock - bInStock;
        return (
          (a.currentPrice ?? Number.MAX_SAFE_INTEGER) -
          (b.currentPrice ?? Number.MAX_SAFE_INTEGER)
        );
      });

    const ambiguousOffers = all.filter(
      (l) =>
        l.matchStatus === MatchStatus.AMBIGUOUS_VARIANT ||
        l.matchStatus === MatchStatus.NEEDS_REVIEW,
    );

    return { verifiedOffers, ambiguousOffers };
  }

  async getInStockOffersByCanonicalIds(
    canonicalIds: string[],
  ): Promise<ShopListingEntity[]> {
    if (canonicalIds.length === 0) return [];
    return this.listingRepo.find({
      where: {
        canonicalProductId: In(canonicalIds),
        stockStatus: StockStatus.IN_STOCK,
        matchStatus: In([MatchStatus.AUTO_MATCHED, MatchStatus.VERIFIED]),
      },
      relations: { shop: true },
    });
  }

  async computeCanonicalOfferSummary(
    canonicalProductId: string,
  ): Promise<OfferSummary> {
    const { verifiedOffers } = await this.getOffersForCanonical(canonicalProductId);
    const inStockWithPrice = verifiedOffers.filter(
      (o) => o.stockStatus === StockStatus.IN_STOCK && o.currentPrice !== null,
    );

    const lowestPrice =
      inStockWithPrice.length > 0
        ? Math.min(...inStockWithPrice.map((o) => o.currentPrice as number))
        : null;

    return {
      lowestPrice,
      inStockCount: inStockWithPrice.length,
    };
  }

  async getPriceHistoryForCanonical(
    canonicalProductId: string,
    days = 30,
  ): Promise<PriceHistoryPoint[]> {
    const since = new Date();
    since.setDate(since.getDate() - days);

    return this.historyRepo
      .createQueryBuilder("h")
      .innerJoin("h.listing", "l")
      .innerJoin("l.shop", "s")
      .select([
        'h.recorded_at AS "recordedAt"',
        'h.price AS "price"',
        'h.stock_status AS "stockStatus"',
        's.name AS "shopName"',
        's.slug AS "shopSlug"',
      ])
      .where("l.canonical_product_id = :canonicalProductId", { canonicalProductId })
      .andWhere("l.match_status IN (:...statuses)", {
        statuses: [MatchStatus.AUTO_MATCHED, MatchStatus.VERIFIED],
      })
      .andWhere("h.recorded_at >= :since", { since })
      .orderBy("h.recorded_at", "ASC")
      .getRawMany<PriceHistoryPoint>();
  }

  async bulkUpdateListingMatches(
    updates: Array<{
      listingId: string;
      canonicalProductId: string | null;
      matchConfidence: number;
      matchStatus: MatchStatus;
      detectedVariant: string | null;
    }>,
  ): Promise<void> {
    const chunkSize = 15;
    for (let i = 0; i < updates.length; i += chunkSize) {
      const chunk = updates.slice(i, i + chunkSize);
      await Promise.all(
        chunk.map((u) =>
          this.listingRepo.update(u.listingId, {
            canonicalProductId: u.canonicalProductId,
            matchConfidence: u.matchConfidence,
            matchStatus: u.matchStatus,
            detectedVariant: u.detectedVariant,
          }),
        ),
      );
    }
  }
}