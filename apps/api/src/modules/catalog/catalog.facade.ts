import { Inject, Injectable } from "@nestjs/common";
import { ProductCategory } from "@specscout/shared";
import {
  CATALOG_REPOSITORY,
  FuzzyCandidate,
  ICatalogRepository,
} from "@/modules/catalog/domain/catalog.repository.interface";
import {
  CanonicalProductEntity,
  ProductSpecs,
} from "@/modules/catalog/entities/canonical-product.entity";

@Injectable()
export class CatalogFacade {
  constructor(
    @Inject(CATALOG_REPOSITORY)
    private readonly catalogRepo: ICatalogRepository,
  ) {}

  getProductsByIds(ids: string[]): Promise<CanonicalProductEntity[]> {
    return this.catalogRepo.findByIds(ids);
  }

  getProductById(id: string): Promise<CanonicalProductEntity | null> {
    return this.catalogRepo.findById(id);
  }

  findExactMatch(
    category: ProductCategory,
    normalizedName: string,
    variantSignature: string | null,
  ): Promise<CanonicalProductEntity | null> {
    return this.catalogRepo.findExactMatch(category, normalizedName, variantSignature);
  }

  findFuzzyCandidates(
    category: ProductCategory,
    normalizedName: string,
    limit = 5,
  ): Promise<FuzzyCandidate[]> {
    return this.catalogRepo.findFuzzyCandidates(category, normalizedName, limit);
  }

  async createUniqueCanonical(data: {
    baseSlug: string;
    name: string;
    normalizedName: string;
    brand: string;
    category: ProductCategory;
    variantSignature: string | null;
    specs: ProductSpecs;
    imageUrl: string | null;
  }): Promise<CanonicalProductEntity> {
    let slug = data.baseSlug;
    let suffix = 1;
    while (await this.catalogRepo.findBySlug(slug)) {
      slug = `${data.baseSlug}-${++suffix}`;
    }
    return this.catalogRepo.createCanonical({
      slug,
      name: data.name,
      normalizedName: data.normalizedName,
      brand: data.brand,
      category: data.category,
      variantSignature: data.variantSignature,
      specs: data.specs,
      imageUrl: data.imageUrl,
    });
  }

  updatePricingSummary(
    id: string,
    lowestCachedPrice: number | null,
    inStockShopCount: number,
  ): Promise<void> {
    return this.catalogRepo.updatePricingSummary(
      id,
      lowestCachedPrice,
      inStockShopCount,
    );
  }

  getAllForMatching() {
    return this.catalogRepo.findAllForMatching();
  }

  getAllSlugs(): Promise<string[]> {
    return this.catalogRepo.findAllSlugs();
  }

  getAllCanonicals(): Promise<CanonicalProductEntity[]> {
    return this.catalogRepo.findAll();
  }

  updateCanonicalNormalization(
    id: string,
    data: {
      normalizedName: string;
      variantSignature: string | null;
      specs: ProductSpecs;
    },
  ): Promise<void> {
    return this.catalogRepo.updateNormalization(id, data);
  }

  bulkCreateCanonical(
    items: Parameters<ICatalogRepository["bulkCreateCanonical"]>[0],
  ) {
    return this.catalogRepo.bulkCreateCanonical(items);
  }

  syncManyPricingSummaries(canonicalIds: string[]): Promise<void> {
    return this.catalogRepo.syncManyPricingSummaries(canonicalIds);
  }
}