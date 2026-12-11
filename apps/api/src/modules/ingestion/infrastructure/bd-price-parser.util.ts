import { StockStatus } from "@specscout/shared";

export function parseBdtPrice(rawText: string | undefined | null): number | null {
  if (!rawText) return null;
  const cleaned = rawText.replace(/\s+/g, " ").trim();

  // Extract ONLY the first price token so "13,900৳ 15,000৳" returns 13900
  const match = cleaned.match(/(\d[\d,]*)/);
  if (!match) return null;

  const numeric = parseInt(match[1].replace(/,/g, ""), 10);
  if (Number.isNaN(numeric) || numeric <= 0) return null;
  return numeric;
}

export function resolveBdStockStatus(
  price: number | null,
  statusOrPriceText: string,
): StockStatus {
  const lower = statusOrPriceText.toLowerCase();
  if (lower.includes("out of stock") || lower.includes("stock out")) {
    return StockStatus.OUT_OF_STOCK;
  }
  if (lower.includes("upcoming") || lower.includes("coming soon")) {
    return StockStatus.UPCOMING;
  }
  if (
    lower.includes("call for price") ||
    lower.includes("tba") ||
    price === null
  ) {
    return StockStatus.CALL_FOR_PRICE;
  }
  return StockStatus.IN_STOCK;
}

export const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));