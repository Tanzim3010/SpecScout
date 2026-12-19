import { Inject, Injectable, Logger } from "@nestjs/common";
import { ProductCategory } from "@specscout/shared";
import {
  HTML_FETCHER,
  IHtmlFetcher,
} from "@/modules/ingestion/domain/html-fetcher.interface";
import {
  BaseOpenCartScraper,
  OpenCartTarget,
} from "@/modules/ingestion/strategies/base-opencart.scraper";

@Injectable()
export class SkyLandScraperStrategy extends BaseOpenCartScraper {
  readonly shopSlug = "skyland";
  readonly shopName = "SkyLand";
  readonly baseUrl = "https://www.skyland.com.bd";
  protected readonly logger = new Logger(SkyLandScraperStrategy.name);

  constructor(@Inject(HTML_FETCHER) fetcher: IHtmlFetcher) {
    super(fetcher);
  }

  getCategoryTargets(): OpenCartTarget[] {
    return [
      { category: ProductCategory.CPU, url: `${this.baseUrl}/processor`, fallbackUrls: [`${this.baseUrl}/component/processor`], maxPages: 1 },
      { category: ProductCategory.GPU, url: `${this.baseUrl}/graphics-card`, fallbackUrls: [`${this.baseUrl}/component/graphics-card`], maxPages: 1 },
      { category: ProductCategory.MOTHERBOARD, url: `${this.baseUrl}/motherboard`, fallbackUrls: [`${this.baseUrl}/component/motherboard`], maxPages: 1 },
      { category: ProductCategory.RAM, url: `${this.baseUrl}/desktop-ram`, fallbackUrls: [`${this.baseUrl}/ram`], maxPages: 1 },
      { category: ProductCategory.STORAGE, url: `${this.baseUrl}/ssd`, fallbackUrls: [`${this.baseUrl}/component/ssd`], maxPages: 1 },
      { category: ProductCategory.PSU, url: `${this.baseUrl}/power-supply`, fallbackUrls: [`${this.baseUrl}/component/power-supply`], maxPages: 1 },
      { category: ProductCategory.CASING, url: `${this.baseUrl}/casing`, fallbackUrls: [`${this.baseUrl}/component/casing`], maxPages: 1 },
      { category: ProductCategory.MONITOR, url: `${this.baseUrl}/monitor`, maxPages: 1 },
    ];
  }
}