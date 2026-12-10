import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { ShopEntity } from "@/modules/ingestion/entities/shop.entity";
import { ShopListingEntity } from "@/modules/ingestion/entities/shop-listing.entity";
import { PriceHistoryEntity } from "@/modules/ingestion/entities/price-history.entity";

@Module({
  imports: [
    TypeOrmModule.forFeature([ShopEntity, ShopListingEntity, PriceHistoryEntity]),
  ],
})
export class IngestionModule {}