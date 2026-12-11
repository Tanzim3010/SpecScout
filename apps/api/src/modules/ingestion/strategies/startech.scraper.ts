import { Inject, Injectable, Logger } from "@nestjs/common";
import * as cheerio from "cheerio";
import { ProductCategory } from "@specscout/shared";
import {
  HTML_FETCHER,
  IHtmlFetcher,
} from "@/modules/ingestion/domain/html-fetcher.interface";
import {
  CategoryTarget,
  IShopScraperStrategy,
  ScrapedListingDto,
} from "@/modules/ingestion/domain/shop-scraper.interface";
import {
  parseBdtPrice,
  resolveBdStockStatus,
  sleep,
} from "@/modules/ingestion/infrastructure/bd-price-parser.util";

@Injectable()
export class StarTechScraperStrategy implements IShopScraperStrategy {
  readonly shopSlug = "startech";
  readonly shopName = "Star Tech";
  readonly baseUrl = "https://www.startech.com.bd";
  private readonly logger = new Logger(StarTechScraperStrategy.name);

  constructor(
    @Inject(HTML_FETCHER)
    private readonly fetcher: IHtmlFetcher,
  ) {}

  getCategoryTargets(): CategoryTarget[] {
    return [
      { category: ProductCategory.CPU, url: `${this.baseUrl}/component/processor`, maxPages: 1 },
      { category: ProductCategory.GPU, url: `${this.baseUrl}/component/graphics-card`, maxPages: 1 },
      { category: ProductCategory.MOTHERBOARD, url: `${this.baseUrl}/component/motherboard`, maxPages: 1 },
      { category: ProductCategory.RAM, url: `${this.baseUrl}/component/ram`, maxPages: 1 },
      { category: ProductCategory.STORAGE, url: `${this.baseUrl}/ssd`, maxPages: 1 },
      { category: ProductCategory.PSU, url: `${this.baseUrl}/component/power-supply`, maxPages: 1 },
      { category: ProductCategory.CASING, url: `${this.baseUrl}/component/casing`, maxPages: 1 },
      { category: ProductCategory.MONITOR, url: `${this.baseUrl}/monitor`, maxPages: 1 },
    ];
  }

  async scrapeCategory(target: CategoryTarget): Promise<ScrapedListingDto[]> {
    const results: ScrapedListingDto[] = [];
    const maxPages = target.maxPages ?? 1;

    for (let page = 1; page <= maxPages; page++) {
      const pageUrl = page === 1 ? target.url : `${target.url}?page=${page}`;
      try {
        const html = await this.fetcher.fetchHtml(pageUrl);
        const $ = cheerio.load(html);

        const cards = $(".p-item");
        if (cards.length === 0) break;

        cards.each((_, el) => {
          const titleEl = $(el).find(".p-item-name a");
          const rawTitle = titleEl.text().trim();
          const externalUrl = titleEl.attr("href")?.trim();
          if (!rawTitle || !externalUrl) return;

          const priceBox = $(el).find(".p-item-price");
          const newPriceText = priceBox.find(".price-new").text().trim();
          const oldPriceText = priceBox.find(".price-old").text().trim();
          const fallbackPriceText = priceBox.text().trim();

          const currentPrice = parseBdtPrice(newPriceText || fallbackPriceText);
          const regularPrice = parseBdtPrice(oldPriceText);

          const actionsText = $(el).find(".actions").text().trim();
          const stockStatus = resolveBdStockStatus(
            currentPrice,
            `${fallbackPriceText} ${actionsText}`,
          );

          const imageUrl = $(el).find(".p-item-img img").attr("src")?.trim() ?? null;

          results.push({
            externalUrl,
            rawTitle,
            rawSku: null,
            currentPrice,
            regularPrice,
            stockStatus,
            categoryHint: target.category,
            imageUrl,
          });
        });

        await sleep(800);
      } catch (err) {
        this.logger.warn(`Failed ${pageUrl}: ${(err as Error).message}`);
      }
    }

    return results;
  }
}