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
import { PcHouseScraperStrategy } from "@/modules/ingestion/strategies/pchouse.scraper";
import { SkyLandScraperStrategy } from "@/modules/ingestion/strategies/skyland.scraper";
import { RyansScraperStrategy } from "@/modules/ingestion/strategies/ryans.scraper";
import { BROWSER_HTML_FETCHER } from "@/modules/ingestion/domain/html-fetcher.interface";
import { PlaywrightHtmlFetcher } from "@/modules/ingestion/infrastructure/playwright-html.fetcher";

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
    {
      provide: BROWSER_HTML_FETCHER,
      useClass: PlaywrightHtmlFetcher,
    },
    StarTechScraperStrategy,
    UltratechScraperStrategy,
    ShopScraperFactory,
    IngestionService,
    IngestionFacade,
    PcHouseScraperStrategy,
    SkyLandScraperStrategy,
    RyansScraperStrategy,
  ],
  exports: [IngestionService, IngestionFacade],
})
export class IngestionModule {}