export const HTML_FETCHER = Symbol("HTML_FETCHER");

export interface IHtmlFetcher {
  fetchHtml(url: string): Promise<string>;
}