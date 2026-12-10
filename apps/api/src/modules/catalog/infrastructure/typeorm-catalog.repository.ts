import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { In, Repository } from "typeorm";
import { CanonicalProductEntity } from "@/modules/catalog/entities/canonical-product.entity";
import {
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

  async searchFuzzy(params: ProductSearchParams): Promise<CanonicalProductEntity[]> {
    const qb = this.repo.createQueryBuilder("p");

    if (params.category) {
      qb.andWhere("p.category = :category", { category: params.category });
    }

    if (params.inStockOnly) {
      qb.andWhere("p.inStockShopCount > 0");
    }

    if (params.query?.trim()) {
      const normalized = params.query.trim().toLowerCase();
      qb.andWhere(
        "(p.normalizedName ILIKE :likeQuery OR similarity(p.normalizedName, :exactQuery) > 0.2)",
        { likeQuery: `%${normalized}%`, exactQuery: normalized },
      ).orderBy("similarity(p.normalizedName, :exactQuery)", "DESC");
    } else {
      qb.orderBy("p.lowestCachedPrice", "ASC", "NULLS LAST");
    }

    return qb
      .take(params.limit ?? 24)
      .skip(params.offset ?? 0)
      .getMany();
  }

  save(product: Partial<CanonicalProductEntity>): Promise<CanonicalProductEntity> {
    const entity = this.repo.create(product);
    return this.repo.save(entity);
  }
}