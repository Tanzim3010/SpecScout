import { Injectable } from "@nestjs/common";
import { ProductCategory } from "@specscout/shared";
import { CanonicalProductEntity } from "@/modules/catalog/entities/canonical-product.entity";
import { ShopListingEntity } from "@/modules/ingestion/entities/shop-listing.entity";

export interface SelectedBuildPart {
  slot: ProductCategory;
  product: CanonicalProductEntity;
  lockedShopId?: string | null;
}

export interface OptimizedSlotOffer {
  slot: ProductCategory;
  canonicalProductId: string;
  productName: string;
  slug: string;
  selectedOffer: {
    listingId: string;
    shopId: string;
    shopName: string;
    shopSlug: string;
    price: number;
    externalUrl: string;
    isLockedByUser: boolean;
  } | null;
  availableShopCount: number;
}

export interface ShopGroupBreakdown {
  shopId: string;
  shopName: string;
  shopSlug: string;
  itemCount: number;
  subtotal: number;
  slots: ProductCategory[];
}

export interface SingleShopOption {
  shopId: string;
  shopName: string;
  shopSlug: string;
  matchedPartsCount: number;
  totalPartsCount: number;
  isCompleteCoverage: boolean;
  partsSubtotal: number;
  estimatedShipping: number;
  grandTotal: number;
}

@Injectable()
export class BuildCostOptimizerService {
  optimize(parts: SelectedBuildPart[], inStockOffers: ShopListingEntity[]) {
    const offersByCanonical = new Map<string, ShopListingEntity[]>();
    for (const offer of inStockOffers) {
      if (!offer.canonicalProductId || offer.currentPrice === null) continue;
      const list = offersByCanonical.get(offer.canonicalProductId) ?? [];
      list.push(offer);
      offersByCanonical.set(offer.canonicalProductId, list);
    }

    // Sort offers per product lowest-price-first
    for (const list of offersByCanonical.values()) {
      list.sort((a, b) => (a.currentPrice ?? 0) - (b.currentPrice ?? 0));
    }

    // 1. Split-Shop Plan (Cheapest per part, honoring lockedShopId)
    const slotAllocations: OptimizedSlotOffer[] = [];
    const shopGroupsMap = new Map<string, ShopGroupBreakdown>();
    let splitSubtotal = 0;

    for (const part of parts) {
      const candidates = offersByCanonical.get(part.product.id) ?? [];
      const lockedMatch = part.lockedShopId
        ? candidates.find((c) => c.shopId === part.lockedShopId)
        : undefined;
      const chosen = lockedMatch ?? candidates[0] ?? null;

      if (chosen && chosen.currentPrice !== null) {
        splitSubtotal += chosen.currentPrice;
        const group = shopGroupsMap.get(chosen.shopId) ?? {
          shopId: chosen.shopId,
          shopName: chosen.shop.name,
          shopSlug: chosen.shop.slug,
          itemCount: 0,
          subtotal: 0,
          slots: [],
        };
        group.itemCount++;
        group.subtotal += chosen.currentPrice;
        group.slots.push(part.slot);
        shopGroupsMap.set(chosen.shopId, group);
      }

      slotAllocations.push({
        slot: part.slot,
        canonicalProductId: part.product.id,
        productName: part.product.name,
        slug: part.product.slug,
        selectedOffer:
          chosen && chosen.currentPrice !== null
            ? {
                listingId: chosen.id,
                shopId: chosen.shopId,
                shopName: chosen.shop.name,
                shopSlug: chosen.shop.slug,
                price: chosen.currentPrice,
                externalUrl: chosen.externalUrl,
                isLockedByUser: Boolean(lockedMatch),
              }
            : null,
        availableShopCount: candidates.length,
      });
    }

    const shopBreakdown = Array.from(shopGroupsMap.values()).sort(
      (a, b) => b.subtotal - a.subtotal,
    );
    const uniqueShops = shopBreakdown.length;
    // Estimate base shipping once + 100 BDT courier per extra shop
    const splitEstimatedShipping =
      uniqueShops === 0 ? 0 : 60 + Math.max(0, uniqueShops - 1) * 100;
    const splitGrandTotal = splitSubtotal + splitEstimatedShipping;

    // 2. Single-Shop Rankings
    const shopCoverageMap = new Map<
      string,
      {
        shop: ShopListingEntity["shop"];
        matchedCanonicals: Set<string>;
        subtotal: number;
      }
    >();

    for (const part of parts) {
      const candidates = offersByCanonical.get(part.product.id) ?? [];
      // Track cheapest offer per shop for this part
      const seenShopForPart = new Set<string>();
      for (const offer of candidates) {
        if (seenShopForPart.has(offer.shopId) || offer.currentPrice === null) {
          continue;
        }
        seenShopForPart.add(offer.shopId);

        const entry = shopCoverageMap.get(offer.shopId) ?? {
          shop: offer.shop,
          matchedCanonicals: new Set<string>(),
          subtotal: 0,
        };
        entry.matchedCanonicals.add(part.product.id);
        entry.subtotal += offer.currentPrice;
        shopCoverageMap.set(offer.shopId, entry);
      }
    }

    const singleShopRankings: SingleShopOption[] = Array.from(
      shopCoverageMap.values(),
    )
      .map((entry) => {
        const shipping = entry.shop.estimatedShippingDhaka ?? 60;
        const isCompleteCoverage = entry.matchedCanonicals.size === parts.length;
        return {
          shopId: entry.shop.id,
          shopName: entry.shop.name,
          shopSlug: entry.shop.slug,
          matchedPartsCount: entry.matchedCanonicals.size,
          totalPartsCount: parts.length,
          isCompleteCoverage,
          partsSubtotal: entry.subtotal,
          estimatedShipping: shipping,
          grandTotal: entry.subtotal + shipping,
        };
      })
      .sort((a, b) => {
        if (a.isCompleteCoverage !== b.isCompleteCoverage) {
          return a.isCompleteCoverage ? -1 : 1;
        }
        if (b.matchedPartsCount !== a.matchedPartsCount) {
          return b.matchedPartsCount - a.matchedPartsCount;
        }
        return a.grandTotal - b.grandTotal;
      });

    const bestCompleteSingleShop = singleShopRankings.find(
      (s) => s.isCompleteCoverage,
    );
    const splitSavings = bestCompleteSingleShop
      ? Math.max(0, bestCompleteSingleShop.grandTotal - splitGrandTotal)
      : 0;

    return {
      slots: slotAllocations,
      splitShopPlan: {
        partsSubtotal: splitSubtotal,
        estimatedShipping: splitEstimatedShipping,
        grandTotal: splitGrandTotal,
        uniqueShopsCount: uniqueShops,
        shopBreakdown,
        savingsVsBestSingleShop: splitSavings,
      },
      singleShopRankings,
    };
  }
}