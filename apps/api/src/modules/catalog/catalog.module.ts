import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { CanonicalProductEntity } from "@/modules/catalog/entities/canonical-product.entity";
import { CATALOG_REPOSITORY } from "@/modules/catalog/domain/catalog.repository.interface";
import { TypeOrmCatalogRepository } from "@/modules/catalog/infrastructure/typeorm-catalog.repository";
import { CatalogFacade } from "@/modules/catalog/catalog.facade";

@Module({
  imports: [TypeOrmModule.forFeature([CanonicalProductEntity])],
  providers: [
    {
      provide: CATALOG_REPOSITORY,
      useClass: TypeOrmCatalogRepository,
    },
    CatalogFacade,
  ],
  exports: [CatalogFacade],
})
export class CatalogModule {}