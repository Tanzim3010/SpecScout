// src/modules/catalog/catalog.module.ts
import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { IngestionModule } from "@/modules/ingestion/ingestion.module";
import { CanonicalProductEntity } from "@/modules/catalog/entities/canonical-product.entity";
import { CATALOG_REPOSITORY } from "@/modules/catalog/domain/catalog.repository.interface";
import { TypeOrmCatalogRepository } from "@/modules/catalog/infrastructure/typeorm-catalog.repository";
import { CatalogFacade } from "@/modules/catalog/catalog.facade";
import { CatalogService } from "@/modules/catalog/application/catalog.service";
import { CatalogController } from "@/modules/catalog/presentation/catalog.controller";
import { CacheModule } from "@/providers/cache/cache.module";

@Module({
  imports: [
    TypeOrmModule.forFeature([CanonicalProductEntity]),
    IngestionModule,
  ],
  controllers: [CatalogController],
  providers: [
    {
      provide: CATALOG_REPOSITORY,
      useClass: TypeOrmCatalogRepository,
    },
    CatalogFacade,
    CatalogService,
    CacheModule,
  ],
  exports: [CatalogFacade],
})
export class CatalogModule {}