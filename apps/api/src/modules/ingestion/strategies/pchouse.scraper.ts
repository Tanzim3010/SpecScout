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

interface PcHouseTarget extends CategoryTarget {
  fallbackUrls?: string[];
}

@Injectable()
export class PcHouseScraperStrategy implements IShopScraperStrategy {
  readonly shopSlug = "pchouse";
  readonly shopName = "PC House";
  readonly baseUrl = "https://www.pchouse.com.bd";
  private readonly logger = new Logger(PcHouseScraperStrategy.name);

  constructor(
    @Inject(HTML_FETCHER)
    private readonly fetcher: IHtmlFetcher,
  ) {}

  getCategoryTargets(): PcHouseTarget[] {
    return [
      { category: ProductCategory.CPU, url: `${this.baseUrl}/processor`, maxPages: 1 },
      { category: ProductCategory.GPU, url: `${this.baseUrl}/graphics-card`, maxPages: 1 },
      { category: ProductCategory.MOTHERBOARD, url: `${this.baseUrl}/motherboard`, maxPages: 1 },
      {
        category: ProductCategory.RAM,
        url: `${this.baseUrl}/desktop-ram`,
        fallbackUrls: [`${this.baseUrl}/ram`],
        maxPages: 1,
      },
      { category: ProductCategory.STORAGE, url: `${this.baseUrl}/internal-ssd`, maxPages: 1 },
      { category: ProductCategory.PSU, url: `${this.baseUrl}/power-supply`, maxPages: 1 },
      { category: ProductCategory.CASING, url: `${this.baseUrl}/casing`, maxPages: 1 },
      { category: ProductCategory.MONITOR, url: `${this.baseUrl}/monitor`, maxPages: 1 },
    ];
  }

  async scrapeCategory(target: PcHouseTarget): Promise<ScrapedListingDto[]> {
    const urlsToTry = [target.url, ...(target.fallbackUrls ?? [])];
    for (const candidateUrl of urlsToTry) {
      const items = await this.scrapeFromUrl(candidateUrl, target);
      if (items.length > 0) return items;
    }
    return [];
  }

  private async scrapeFromUrl(
    baseUrl: string,
    target: PcHouseTarget,
  ): Promise<ScrapedListingDto[]> {
    const results: ScrapedListingDto[] = [];
    const maxPages = target.maxPages ?? 1;
    const seenUrls = new Set<string>();

    for (let page = 1; page <= maxPages; page++) {
      const pageUrl = page === 1 ? baseUrl : `${baseUrl}?page=${page}`;
      try {
        const html = await this.fetcher.fetchHtml(pageUrl);
        const $ = cheerio.load(html);

        const cards = $(".pgrid article.card");
        if (cards.length === 0) break;

        cards.each((_, el) => {
          const titleEl = $(el).find("h4 a").first();
          const rawTitle = titleEl.text().trim();
          const externalUrl = titleEl.attr("href")?.trim();
          if (!rawTitle || !externalUrl || seenUrls.has(externalUrl)) return;
          seenUrls.add(externalUrl);

          const priceNowText = $(el).find(".price b").first().text().trim();
          const priceOldText = $(el).find(".price s").first().text().trim();
          const priceBoxText = $(el).find(".price").first().text().trim();

          const currentPrice = parseBdtPrice(priceNowText || priceBoxText);
          const regularPrice = parseBdtPrice(priceOldText);

          const stockText = $(el).find(".stock").text().trim();
          const ctaText = $(el).find(".cta").text().trim();
          const stockStatus = resolveBdStockStatus(
            currentPrice,
            `${priceBoxText} ${stockText} ${ctaText}`,
          );

          const imgEl = $(el).find("a.thumb img").first();
          const imageUrl =
            imgEl.attr("data-src")?.trim() ||
            imgEl.attr("src")?.trim() ||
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
        this.logger.warn(`[pchouse] Failed ${pageUrl}: ${(err as Error).message}`);
        break;
      }
    }

    return results;
  }
}