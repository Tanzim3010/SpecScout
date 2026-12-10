import { Inject, Injectable } from "@nestjs/common";
import {
  CATALOG_REPOSITORY,
  ICatalogRepository,
} from "@/modules/catalog/domain/catalog.repository.interface";
import { CanonicalProductEntity } from "@/modules/catalog/entities/canonical-product.entity";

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
}