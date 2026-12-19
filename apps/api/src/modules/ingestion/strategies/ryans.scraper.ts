import { Inject, Injectable, Logger } from "@nestjs/common";
import * as cheerio from "cheerio";
import { ProductCategory } from "@specscout/shared";
import {
    BROWSER_HTML_FETCHER,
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

interface RyansTarget extends CategoryTarget {
  fallbackUrls?: string[];
}

@Injectable()
export class RyansScraperStrategy implements IShopScraperStrategy {
  readonly shopSlug = "ryans";
  readonly shopName = "Ryans Computers";
  readonly baseUrl = "https://www.ryans.com";
  private readonly logger = new Logger(RyansScraperStrategy.name);

  constructor(
    @Inject(BROWSER_HTML_FETCHER)
    private readonly fetcher: IHtmlFetcher,
  ) {}

  getCategoryTargets(): RyansTarget[] {
    return [
      {
        category: ProductCategory.CPU,
        url: `${this.baseUrl}/category/desktop-component-processor`,
        maxPages: 1,
      },
      {
        category: ProductCategory.GPU,
        url: `${this.baseUrl}/category/desktop-component-graphics-card`,
        maxPages: 1,
      },
      {
        category: ProductCategory.MOTHERBOARD,
        url: `${this.baseUrl}/category/desktop-component-motherboard`,
        maxPages: 1,
      },
      {
        category: ProductCategory.RAM,
        url: `${this.baseUrl}/category/desktop-component-desktop-ram`,
        fallbackUrls: [`${this.baseUrl}/category/desktop-component-ram`],
        maxPages: 1,
      },
      {
        category: ProductCategory.STORAGE,
        url: `${this.baseUrl}/category/internal-ssd`,
        maxPages: 1,
      },
      {
        category: ProductCategory.PSU,
        url: `${this.baseUrl}/category/desktop-component-power-supply`,
        maxPages: 1,
      },
      {
        category: ProductCategory.CASING,
        url: `${this.baseUrl}/category/desktop-component-casing`,
        maxPages: 1,
      },
      {
        category: ProductCategory.MONITOR,
        url: `${this.baseUrl}/category/monitor`,
        fallbackUrls: [`${this.baseUrl}/category/monitor-all-monitor`],
        maxPages: 1,
      },
    ];
  }

  async scrapeCategory(target: RyansTarget): Promise<ScrapedListingDto[]> {
    const urlsToTry = [target.url, ...(target.fallbackUrls ?? [])];
    for (const candidateUrl of urlsToTry) {
      const items = await this.scrapeFromUrl(candidateUrl, target);
      if (items.length > 0) return items;
    }
    return [];
  }

  private async scrapeFromUrl(
    baseUrl: string,
    target: RyansTarget,
  ): Promise<ScrapedListingDto[]> {
    const results: ScrapedListingDto[] = [];
    const maxPages = target.maxPages ?? 1;
    const seenUrls = new Set<string>();

    for (let page = 1; page <= maxPages; page++) {
      const pageUrl = page === 1 ? baseUrl : `${baseUrl}?page=${page}`;
      try {
        const html = await this.fetcher.fetchHtml(pageUrl);
        const $ = cheerio.load(html);

        const cards = $(".category-single-product, .cus-col-20, .product-box");
        if (cards.length === 0) break;

        cards.each((_, el) => {
          const titleEl = $(el)
            .find(".product-content-info a, .product-name a, .card-text a, h2 a, h4 a")
            .filter((__, anchor) => $(anchor).text().trim().length > 4)
            .first();

          const rawTitle = titleEl.text().trim();
          const rawHref = titleEl.attr("href")?.trim();
          if (!rawTitle || !rawHref) return;

          const externalUrl = rawHref.startsWith("http")
            ? rawHref
            : `${this.baseUrl}${rawHref.startsWith("/") ? "" : "/"}${rawHref}`;

          if (seenUrls.has(externalUrl)) return;
          seenUrls.add(externalUrl);

          const currentPriceText = $(el)
            .find(".pr-text, .cat-sp-price, .sp-price, .price-new")
            .first()
            .text()
            .trim();
          const oldPriceText = $(el)
            .find(".regular-price, .old-price, del")
            .first()
            .text()
            .trim();
          const fallbackCardText = $(el).text();

          const currentPrice = parseBdtPrice(currentPriceText);
          const regularPrice = parseBdtPrice(oldPriceText);

          const stockStatus = resolveBdStockStatus(
            currentPrice,
            `${currentPriceText} ${fallbackCardText}`,
          );

          const imgEl = $(el).find(".image-box img, .product-thumb img, img").first();
          const rawImg =
            imgEl.attr("data-src")?.trim() || imgEl.attr("src")?.trim() || null;
          const imageUrl = rawImg
            ? rawImg.startsWith("http")
              ? rawImg
              : `${this.baseUrl}${rawImg.startsWith("/") ? "" : "/"}${rawImg}`
            : null;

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

        await sleep(1500);
      } catch (err) {
        this.logger.warn(`[ryans] Failed ${pageUrl}: ${(err as Error).message}`);
        break;
      }
    }

    return results;
  }
}