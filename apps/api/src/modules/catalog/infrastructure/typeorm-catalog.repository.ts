import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { In, IsNull, Repository } from "typeorm";
import { ProductCategory } from "@specscout/shared";
import {
  CanonicalProductEntity,
  ProductSpecs,
} from "@/modules/catalog/entities/canonical-product.entity";
import {
  FuzzyCandidate,
  ICatalogRepository,
  ProductSearchParams,
} from "@/modules/catalog/domain/catalog.repository.interface";

@Injectable()
export class TypeOrmCatalogRepository implements ICatalogRepository {
  constructor(
    @InjectRepository(CanonicalProductEntity)
    private readonly repo: Repository<CanonicalProductEntity>,
  ) {}

  findById(id: string): Promise<CanonicalProductEntity | null> {
    return this.repo.findOne({ where: { id } });
  }

  findBySlug(slug: string): Promise<CanonicalProductEntity | null> {
    return this.repo.findOne({ where: { slug } });
  }

  findByIds(ids: string[]): Promise<CanonicalProductEntity[]> {
    if (ids.length === 0) return Promise.resolve([]);
    return this.repo.find({ where: { id: In(ids) } });
  }

  findExactMatch(
    category: ProductCategory,
    normalizedName: string,
    variantSignature: string | null,
  ): Promise<CanonicalProductEntity | null> {
    return this.repo.findOne({
      where: {
        category,
        normalizedName,
        variantSignature: variantSignature ?? IsNull(),
      },
    });
  }

  async findFuzzyCandidates(
    category: ProductCategory,
    normalizedName: string,
    limit = 5,
  ): Promise<FuzzyCandidate[]> {
    return this.repo
      .createQueryBuilder("p")
      .select([
        'p.id AS "id"',
        'p.name AS "name"',
        'p.normalized_name AS "normalizedName"',
        'p.variant_signature AS "variantSignature"',
        'similarity(p.normalized_name, :target) AS "score"',
      ])
      .where("p.category = :category", { category })
      .andWhere("similarity(p.normalized_name, :target) > 0.35", {
        target: normalizedName,
      })
      .orderBy("similarity(p.normalized_name, :target)", "DESC")
      .limit(limit)
      .getRawMany<FuzzyCandidate>();
  }

  findAll(): Promise<CanonicalProductEntity[]> {
    return this.repo.find();
  }

  async updateNormalization(
    id: string,
    data: {
      normalizedName: string;
      variantSignature: string | null;
      specs: ProductSpecs;
    },
  ): Promise<void> {
    await this.repo.update(id, data);
  }

  async searchFuzzy(
    params: ProductSearchParams,
  ): Promise<{ items: CanonicalProductEntity[]; total: number }> {
    const qb = this.repo.createQueryBuilder("p");

    if (params.category) {
      qb.andWhere("p.category = :category", { category: params.category });
    }

    if (params.inStockOnly) {
      qb.andWhere("p.inStockShopCount > 0");
    }

    if (params.minPrice !== undefined) {
      qb.andWhere("p.lowestCachedPrice >= :minPrice", {
        minPrice: params.minPrice,
      });
    }

    if (params.maxPrice !== undefined) {
      qb.andWhere("p.lowestCachedPrice <= :maxPrice", {
        maxPrice: params.maxPrice,
      });
    }

    if (params.query?.trim()) {
      const normalized = params.query.trim().toLowerCase();
      qb.andWhere(
        "(p.normalized_name ILIKE :likeQuery OR similarity(p.normalized_name, :exactQuery) > 0.2)",
        { likeQuery: `%${normalized}%`, exactQuery: normalized },
      ).orderBy("similarity(p.normalized_name, :exactQuery)", "DESC");
    } else {
      qb.orderBy("p.lowestCachedPrice", "ASC", "NULLS LAST");
    }

    const [items, total] = await qb
      .take(params.limit ?? 24)
      .skip(params.offset ?? 0)
      .getManyAndCount();

    return { items, total };
  }

  async createCanonical(data: {
    slug: string;
    name: string;
    normalizedName: string;
    brand: string;
    category: ProductCategory;
    variantSignature: string | null;
    specs: ProductSpecs;
    imageUrl: string | null;
  }): Promise<CanonicalProductEntity> {
    const entity = this.repo.create(data);
    return this.repo.save(entity);
  }

  async updatePricingSummary(
    id: string,
    lowestCachedPrice: number | null,
    inStockShopCount: number,
  ): Promise<void> {
    await this.repo.update(id, { lowestCachedPrice, inStockShopCount });
  }

  async findAllForMatching(): Promise<FuzzyCandidate[]> {
    return this.repo
      .createQueryBuilder("p")
      .select([
        'p.id AS "id"',
        'p.name AS "name"',
        'p.normalized_name AS "normalizedName"',
        'p.variant_signature AS "variantSignature"',
        'p.category AS "category"',
        '1 AS "score"',
      ])
      .getRawMany<FuzzyCandidate>();
  }

  async findAllSlugs(): Promise<string[]> {
    const rows = await this.repo
      .createQueryBuilder("p")
      .select("p.slug", "slug")
      .getRawMany<{ slug: string }>();
    return rows.map((r) => r.slug);
  }

  async bulkCreateCanonical(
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
  ): Promise<Array<{ id: string; slug: string }>> {
    if (items.length === 0) return [];
    const result = await this.repo
      .createQueryBuilder()
      .insert()
      .into(CanonicalProductEntity)
      .values(items)
      .returning(["id", "slug"])
      .execute();

    return result.raw as Array<{ id: string; slug: string }>;
  }

  async syncManyPricingSummaries(canonicalIds: string[]): Promise<void> {
    if (canonicalIds.length === 0) return;
    await this.repo.query(
      `
      UPDATE canonical_products cp
      SET
        lowest_cached_price = (
          SELECT MIN(l.current_price)
          FROM shop_listings l
          WHERE l.canonical_product_id = cp.id
            AND l.stock_status = 'IN_STOCK'
            AND l.current_price IS NOT NULL
            AND l.match_status IN ('AUTO_MATCHED', 'VERIFIED')
        ),
        in_stock_shop_count = (
          SELECT COUNT(*)::int
          FROM shop_listings l
          WHERE l.canonical_product_id = cp.id
            AND l.stock_status = 'IN_STOCK'
            AND l.current_price IS NOT NULL
            AND l.match_status IN ('AUTO_MATCHED', 'VERIFIED')
        ),
        updated_at = NOW()
      WHERE cp.id = ANY($1::uuid[])
      `,
      [canonicalIds],
    );
  }
}