// src/modules/matching/matching.module.ts
import { Module } from "@nestjs/common";
import { CatalogModule } from "@/modules/catalog/catalog.module";
import { IngestionModule } from "@/modules/ingestion/ingestion.module";
import { TitleNormalizerService } from "@/modules/matching/domain/title-normalizer.service";
import { ProductMatcherService } from "@/modules/matching/application/product-matcher.service";
import { MatchingController } from "@/modules/matching/presentation/matching.controller";

@Module({
  imports: [CatalogModule, IngestionModule],
  controllers: [MatchingController],
  providers: [TitleNormalizerService, ProductMatcherService],
  exports: [ProductMatcherService],
})
export class MatchingModule {}