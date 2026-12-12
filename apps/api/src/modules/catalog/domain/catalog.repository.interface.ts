import { ProductCategory } from "@specscout/shared";
import {
  CanonicalProductEntity,
  ProductSpecs,
} from "@/modules/catalog/entities/canonical-product.entity";

export const CATALOG_REPOSITORY = Symbol("CATALOG_REPOSITORY");

export interface ProductSearchParams {
  query?: string;
  category?: ProductCategory;
  inStockOnly?: boolean;
  minPrice?: number;
  maxPrice?: number;
  limit?: number;
  offset?: number;
}

export interface FuzzyCandidate {
  id: string;
  name: string;
  normalizedName: string;
  variantSignature: string | null;
  score: number;
  category: ProductCategory;
}

export interface ICatalogRepository {
  findById(id: string): Promise<CanonicalProductEntity | null>;
  findBySlug(slug: string): Promise<CanonicalProductEntity | null>;
  findByIds(ids: string[]): Promise<CanonicalProductEntity[]>;
  findAllForMatching(): Promise<FuzzyCandidate[]>;
  findAll(): Promise<CanonicalProductEntity[]>;
  updateNormalization(
    id: string,
    data: {
      normalizedName: string;
      variantSignature: string | null;
      specs: ProductSpecs;
    },
  ): Promise<void>;
  findAllSlugs(): Promise<string[]>;
  bulkCreateCanonical(
    items: Array<{
      slug: string;
      name: string;
      normalizedName: string;
      brand: string;
      category: ProductCategory;
      variantSignature: string | null;
      specs: ProductSpecs;
      imageUrl: string | null;
    }>,
  ): Promise<Array<{ id: string; slug: string }>>;
  syncManyPricingSummaries(canonicalIds: string[]): Promise<void>;
  findExactMatch(
    category: ProductCategory,
    normalizedName: string,
    variantSignature: string | null,
  ): Promise<CanonicalProductEntity | null>;
  findFuzzyCandidates(
    category: ProductCategory,
    normalizedName: string,
    limit?: number,
  ): Promise<FuzzyCandidate[]>;
  searchFuzzy(
    params: ProductSearchParams,
  ): Promise<{ items: CanonicalProductEntity[]; total: number }>;
  createCanonical(data: {
    slug: string;
    name: string;
    normalizedName: string;
    brand: string;
    category: ProductCategory;
    variantSignature: string | null;
    specs: ProductSpecs;
    imageUrl: string | null;
  }): Promise<CanonicalProductEntity>;
  updatePricingSummary(
    id: string,
    lowestCachedPrice: number | null,
    inStockShopCount: number,
  ): Promise<void>;
}