import { StockStatus } from "@specscout/shared";

export const DOMAIN_EVENTS = {
  LISTING_PRICE_CHANGED: "ingestion.listing.price_changed",
  CATALOG_BATCH_UPDATED: "matching.catalog.batch_updated",
} as const;

export class ListingPriceChangedEvent {
  constructor(
    public readonly listingId: string,
    public readonly canonicalProductId: string | null,
    public readonly shopSlug: string,
    public readonly oldPrice: number | null,
    public readonly newPrice: number | null,
    public readonly stockStatus: StockStatus,
  ) {}
}