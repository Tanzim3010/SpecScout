import { Injectable } from "@nestjs/common";
import { IShopScraperStrategy } from "@/modules/ingestion/domain/shop-scraper.interface";
import { StarTechScraperStrategy } from "@/modules/ingestion/strategies/startech.scraper";
import { UltratechScraperStrategy } from "@/modules/ingestion/strategies/ultratech.scraper";
import { PcHouseScraperStrategy } from "@/modules/ingestion/strategies/pchouse.scraper";
import { SkyLandScraperStrategy } from "@/modules/ingestion/strategies/skyland.scraper";
import { RyansScraperStrategy } from "@/modules/ingestion/strategies/ryans.scraper";
@Injectable()
export class ShopScraperFactory {
  private readonly strategies: Map<string, IShopScraperStrategy>;

  constructor(
    starTech: StarTechScraperStrategy,
    ultratech: UltratechScraperStrategy,
    pcHouse: PcHouseScraperStrategy,
    skyLand: SkyLandScraperStrategy,
    ryans: RyansScraperStrategy,
  ) {
    this.strategies = new Map<string, IShopScraperStrategy>([
      [starTech.shopSlug, starTech],
      [ultratech.shopSlug, ultratech],
      [pcHouse.shopSlug, pcHouse],
      [skyLand.shopSlug, skyLand],
      [ryans.shopSlug, ryans],
    ]);
  }

  getAllStrategies(): IShopScraperStrategy[] {
    return Array.from(this.strategies.values());
  }

  getBySlug(slug: string): IShopScraperStrategy | undefined {
    return this.strategies.get(slug);
  }
}