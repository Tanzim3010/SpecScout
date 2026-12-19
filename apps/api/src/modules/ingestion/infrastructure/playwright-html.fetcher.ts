import { Injectable, Logger, OnModuleDestroy } from "@nestjs/common";
import type { Browser, BrowserContext } from "playwright";
import { IHtmlFetcher } from "@/modules/ingestion/domain/html-fetcher.interface";

@Injectable()
export class PlaywrightHtmlFetcher implements IHtmlFetcher, OnModuleDestroy {
  private readonly logger = new Logger(PlaywrightHtmlFetcher.name);
  private browser: Browser | null = null;
  private context: BrowserContext | null = null;

  private async getContext(): Promise<BrowserContext> {
    if (this.context) return this.context;

    const { chromium } = await import("playwright");
    this.browser = await chromium.launch({
      headless: true,
      args: ["--disable-blink-features=AutomationControlled"],
    });

    this.context = await this.browser.newContext({
      userAgent:
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      viewport: { width: 1366, height: 768 },
      locale: "en-US",
    });

    await this.context.addInitScript(() => {
      Object.defineProperty(navigator, "webdriver", { get: () => undefined });
    });

    return this.context;
  }

  async fetchHtml(url: string): Promise<string> {
    const context = await this.getContext();
    const page = await context.newPage();
    try {
      this.logger.debug(`Browser fetching: ${url}`);
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 25000 });
      await page
        .waitForSelector(".category-single-product, .cus-col-20, .product-box", {
          timeout: 15000,
        })
        .catch(() => null);
      return await page.content();
    } finally {
      await page.close();
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.context?.close().catch(() => null);
    await this.browser?.close().catch(() => null);
    this.context = null;
    this.browser = null;
  }
}