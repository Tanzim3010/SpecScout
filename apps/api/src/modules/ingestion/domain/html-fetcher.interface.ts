export const HTML_FETCHER = Symbol("HTML_FETCHER");

export const BROWSER_HTML_FETCHER = Symbol("BROWSER_HTML_FETCHER");

export interface IHtmlFetcher {
  fetchHtml(url: string): Promise<string>;
}