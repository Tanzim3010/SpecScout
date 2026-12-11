import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { ShopEntity } from "@/modules/ingestion/entities/shop.entity";
import { ShopListingEntity } from "@/modules/ingestion/entities/shop-listing.entity";
import { PriceHistoryEntity } from "@/modules/ingestion/entities/price-history.entity";
import { HTML_FETCHER } from "@/modules/ingestion/domain/html-fetcher.interface";
import { AxiosHtmlFetcher } from "@/modules/ingestion/infrastructure/axios-html.fetcher";
import { StarTechScraperStrategy } from "@/modules/ingestion/strategies/startech.scraper";
import { UltratechScraperStrategy } from "@/modules/ingestion/strategies/ultratech.scraper";
import { ShopScraperFactory } from "@/modules/ingestion/strategies/scraper.factory";
import { IngestionService } from "@/modules/ingestion/application/ingestion.service";
import { IngestionController } from "@/modules/ingestion/presentation/ingestion.controller";
import { IngestionFacade } from "./ingestion.facade";

@Module({
  imports: [
    TypeOrmModule.forFeature([ShopEntity, ShopListingEntity, PriceHistoryEntity]),
  ],
  controllers: [IngestionController],
  providers: [
    {
      provide: HTML_FETCHER,
      useClass: AxiosHtmlFetcher,
    },
    StarTechScraperStrategy,
    UltratechScraperStrategy,
    ShopScraperFactory,
    IngestionService,
    IngestionFacade,
  ],
  exports: [IngestionService, IngestionFacade],
})
export class IngestionModule {}