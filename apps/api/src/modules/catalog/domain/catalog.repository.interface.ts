import { ProductCategory } from "@specscout/shared";
import { CanonicalProductEntity } from "@/modules/catalog/entities/canonical-product.entity";

export const CATALOG_REPOSITORY = Symbol("CATALOG_REPOSITORY");

export interface ProductSearchParams {
  query?: string;
  category?: ProductCategory;
  inStockOnly?: boolean;
  limit?: number;
  offset?: number;
}

export interface ICatalogRepository {
  findById(id: string): Promise<CanonicalProductEntity | null>;
  findBySlug(slug: string): Promise<CanonicalProductEntity | null>;
  findByIds(ids: string[]): Promise<CanonicalProductEntity[]>;
  searchFuzzy(params: ProductSearchParams): Promise<CanonicalProductEntity[]>;
  save(product: Partial<CanonicalProductEntity>): Promise<CanonicalProductEntity>;
}