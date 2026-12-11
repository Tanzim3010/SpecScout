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
export class UltratechScraperStrategy implements IShopScraperStrategy {
  readonly shopSlug = "ultratech";
  readonly shopName = "Ultratech";
  readonly baseUrl = "https://www.ultratech.com.bd";
  private readonly logger = new Logger(UltratechScraperStrategy.name);

  constructor(
    @Inject(HTML_FETCHER)
    private readonly fetcher: IHtmlFetcher,
  ) {}

  getCategoryTargets(): CategoryTarget[] {
    return [
      { category: ProductCategory.CPU, url: `${this.baseUrl}/processor`, maxPages: 1 },
      { category: ProductCategory.GPU, url: `${this.baseUrl}/graphics-card`, maxPages: 1 },
      { category: ProductCategory.MOTHERBOARD, url: `${this.baseUrl}/motherboard`, maxPages: 1 },
      { category: ProductCategory.RAM, url: `${this.baseUrl}/ram`, maxPages: 1 },
      { category: ProductCategory.STORAGE, url: `${this.baseUrl}/ssd`, maxPages: 1 },
      { category: ProductCategory.PSU, url: `${this.baseUrl}/power-supply`, maxPages: 1 },
      { category: ProductCategory.CASING, url: `${this.baseUrl}/casing`, maxPages: 1 },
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

        const cards = $(".product-layout, .product-thumb");
        if (cards.length === 0) break;

        const seenUrls = new Set<string>();
        cards.each((_, el) => {
          const titleEl = $(el).find(".name a, h4 a").first();
          const rawTitle = titleEl.text().trim();
          const externalUrl = titleEl.attr("href")?.trim();
          if (!rawTitle || !externalUrl || seenUrls.has(externalUrl)) return;
          seenUrls.add(externalUrl);

          const priceBox = $(el).find(".price");
          const newPriceText = priceBox.find(".price-new").text().trim();
          const oldPriceText = priceBox.find(".price-old").text().trim();
          const fallbackPriceText = priceBox.text().trim();

          const currentPrice = parseBdtPrice(newPriceText || fallbackPriceText);
          const regularPrice = parseBdtPrice(oldPriceText);

          const cardText = $(el).text();
          const stockStatus = resolveBdStockStatus(
            currentPrice,
            `${fallbackPriceText} ${cardText}`,
          );

          const imageUrl =
            $(el).find(".image img, .product-img img").first().attr("src")?.trim() ??
            null;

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