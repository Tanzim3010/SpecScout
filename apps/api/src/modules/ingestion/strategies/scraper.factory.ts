import { Injectable } from "@nestjs/common";
import { IShopScraperStrategy } from "@/modules/ingestion/domain/shop-scraper.interface";
import { StarTechScraperStrategy } from "@/modules/ingestion/strategies/startech.scraper";
import { UltratechScraperStrategy } from "@/modules/ingestion/strategies/ultratech.scraper";

@Injectable()
export class ShopScraperFactory {
  private readonly strategies: Map<string, IShopScraperStrategy>;

  constructor(
    starTech: StarTechScraperStrategy,
    ultratech: UltratechScraperStrategy,
  ) {
    this.strategies = new Map<string, IShopScraperStrategy>([
      [starTech.shopSlug, starTech],
      [ultratech.shopSlug, ultratech],
    ]);
  }

  getAllStrategies(): IShopScraperStrategy[] {
    return Array.from(this.strategies.values());
  }

  getBySlug(slug: string): IShopScraperStrategy | undefined {
    return this.strategies.get(slug);
  }
}