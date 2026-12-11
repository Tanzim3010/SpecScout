import { Injectable, Logger } from "@nestjs/common";
import axios from "axios";
import { IHtmlFetcher } from "@/modules/ingestion/domain/html-fetcher.interface";

@Injectable()
export class AxiosHtmlFetcher implements IHtmlFetcher {
  private readonly logger = new Logger(AxiosHtmlFetcher.name);

  async fetchHtml(url: string): Promise<string> {
    this.logger.debug(`Fetching: ${url}`);
    const response = await axios.get<string>(url, {
      timeout: 15000,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        Accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
      },
    });
    return response.data;
  }
}