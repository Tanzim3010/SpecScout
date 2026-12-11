import { ProductCategory, StockStatus } from "@specscout/shared";

export interface ScrapedListingDto {
  externalUrl: string;
  rawTitle: string;
  rawSku: string | null;
  currentPrice: number | null;
  regularPrice: number | null;
  stockStatus: StockStatus;
  categoryHint: ProductCategory;
  imageUrl?: string | null;
}

export interface CategoryTarget {
  category: ProductCategory;
  url: string;
  maxPages?: number;
}

export interface IShopScraperStrategy {
  readonly shopSlug: string;
  readonly shopName: string;
  readonly baseUrl: string;
  getCategoryTargets(): CategoryTarget[];
  scrapeCategory(target: CategoryTarget): Promise<ScrapedListingDto[]>;
}