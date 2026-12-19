import { Logger } from "@nestjs/common";
import * as cheerio from "cheerio";
import { IHtmlFetcher } from "@/modules/ingestion/domain/html-fetcher.interface";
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

export interface OpenCartTarget extends CategoryTarget {
  fallbackUrls?: string[];
}

export abstract class BaseOpenCartScraper implements IShopScraperStrategy {
  abstract readonly shopSlug: string;
  abstract readonly shopName: string;
  abstract readonly baseUrl: string;
  protected abstract readonly logger: Logger;

  constructor(protected readonly fetcher: IHtmlFetcher) {}

  abstract getCategoryTargets(): OpenCartTarget[];

  async scrapeCategory(target: OpenCartTarget): Promise<ScrapedListingDto[]> {
    const urlsToTry = [target.url, ...(target.fallbackUrls ?? [])];

    for (const candidateUrl of urlsToTry) {
      const items = await this.scrapeFromUrl(candidateUrl, target);
      if (items.length > 0) {
        return items;
      }
    }
    return [];
  }

  private async scrapeFromUrl(
    baseUrl: string,
    target: OpenCartTarget,
  ): Promise<ScrapedListingDto[]> {
    const results: ScrapedListingDto[] = [];
    const maxPages = target.maxPages ?? 1;
    const seenUrls = new Set<string>();

    for (let page = 1; page <= maxPages; page++) {
      const pageUrl = page === 1 ? baseUrl : `${baseUrl}?page=${page}`;
      try {
        const html = await this.fetcher.fetchHtml(pageUrl);
        const $ = cheerio.load(html);

        // Supports both StarTech-style .p-item and Journal3 .product-layout/.product-thumb
        const cards = $(".p-item").length
          ? $(".p-item")
          : $(".product-layout, .product-thumb");

        if (cards.length === 0) break;

        cards.each((_, el) => {
          const titleEl = $(el)
            .find(".p-item-name a, .name a, h4 a, .caption a")
            .first();
          const rawTitle = titleEl.text().trim();
          const externalUrl = titleEl.attr("href")?.trim();
          if (!rawTitle || !externalUrl || seenUrls.has(externalUrl)) return;
          seenUrls.add(externalUrl);

          const priceBox = $(el).find(".p-item-price, .price, .product-price").first();
          const newPriceText = priceBox.find(".price-new, ins").first().text().trim();
          const oldPriceText = priceBox.find(".price-old, del").first().text().trim();
          const fallbackPriceText = priceBox.text().trim();

          const currentPrice = parseBdtPrice(newPriceText || fallbackPriceText);
          const regularPrice = parseBdtPrice(oldPriceText);

          const actionsOrStatus = $(el)
            .find(".actions, .button-group, .stock-status, .product-labels")
            .text()
            .trim();
          const stockStatus = resolveBdStockStatus(
            currentPrice,
            `${fallbackPriceText} ${actionsOrStatus} ${$(el).text()}`,
          );

          const imgEl = $(el)
            .find(".p-item-img img, .image img, .product-img img")
            .first();
          const imageUrl =
            imgEl.attr("data-src")?.trim() ||
            imgEl.attr("data-lazy")?.trim() ||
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
        this.logger.warn(`[${this.shopSlug}] Failed ${pageUrl}: ${(err as Error).message}`);
        break;
      }
    }

    return results;
  }
}