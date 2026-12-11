import { Injectable } from "@nestjs/common";
import { ProductCategory } from "@specscout/shared";
import { ProductSpecs } from "@/modules/catalog/entities/canonical-product.entity";

export interface AnalyzedListingTitle {
  cleanDisplayName: string;
  normalizedName: string;
  baseSlug: string;
  brand: string;
  variantSignature: string | null;
  specs: ProductSpecs;
}

const KNOWN_BRANDS = [
  "amd", "intel", "nvidia", "asus", "msi", "gigabyte", "zotac", "colorful",
  "inno3d", "pny", "sapphire", "powercolor", "peladn", "gunnir", "asrock",
  "biostar", "corsair", "g.skill", "gskill", "kingston", "team", "lexar",
  "adata", "crucial", "samsung", "western digital", "seagate", "transcend",
  "deepcool", "cooler master", "antec", "thermaltake", "gamdias", "1stplayer",
  "nzxt", "lian li", "montech", "aoc", "lg", "benq", "dell", "hp", "acer",
  "viewsonic", "logitech", "razer", "xtreme", "value-top", "pc power",
];

const NOISE_PATTERNS: RegExp[] = [
  /\bprice in bangladesh\b/gi,
  /\bprice in bd\b/gi,
  /\bgaming graphics card\b/gi,
  /\bgraphics card\b/gi,
  /\bdesktop processor\b/gi,
  /\bgaming processor\b/gi,
  /\bprocessor\b/gi,
  /\bgaming motherboard\b/gi,
  /\bmotherboard\b/gi,
  /\bdesktop ram\b/gi,
  /\bpower supply unit\b/gi,
  /\bpower supply\b/gi,
  /\bgaming casing\b/gi,
  /\bmid[- ]tower\b/gi,
  /\bcasing\b/gi,
  /\bwith \d+ fans? cooling system\b/gi,
  /\bgaming\b/gi,
  /\boriginal\b/gi,
  /\bofficial\b/gi,
  /\bgeforce\b/gi,
  /\bradeon\b/gi,
  /\b256[- ]?bit\b/gi,
  /\b192[- ]?bit\b/gi,
  /\b128[- ]?bit\b/gi,
  /\bgddr6x?\b/gi,
  /\bgddr7\b/gi,
];

@Injectable()
export class TitleNormalizerService {
  analyze(rawTitle: string, category: ProductCategory): AnalyzedListingTitle {
    const brand = this.extractBrand(rawTitle);
    const variantSignature = this.extractVariantSignature(rawTitle, category);
    const specs = this.extractSpecs(rawTitle, category);

    let normalized = rawTitle.toLowerCase();
    normalized = normalized.replace(/\b(\d+)g\b/gi, "$1gb");
    normalized = normalized.replace(/\bg\.skill\b/gi, "gskill");

    for (const pattern of NOISE_PATTERNS) {
      normalized = normalized.replace(pattern, " ");
    }

    normalized = normalized
      .replace(/[^a-z0-9.\s-]/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    const baseSlug = normalized
      .replace(/\./g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 120);

    return {
      cleanDisplayName: rawTitle.replace(/\s+/g, " ").trim(),
      normalizedName: normalized,
      baseSlug: baseSlug || "product",
      brand,
      variantSignature,
      specs,
    };
  }

  hasConflictingVariant(a: string | null, b: string | null): boolean {
    if (!a || !b) return false;
    const setA = new Set(a.split("|"));
    const setB = new Set(b.split("|"));

    const capRegex = /^(\d+gb|\d+tb)$/;
    const capsA = [...setA].filter((t) => capRegex.test(t));
    const capsB = [...setB].filter((t) => capRegex.test(t));
    if (capsA.length && capsB.length && capsA.join(",") !== capsB.join(",")) {
      return true;
    }

    const criticalTokens = [
      "ti", "super", "xt", "xtx", "x3d", "oc", "ddr4", "ddr5", "tray", "box", "v2",
    ];
    for (const token of criticalTokens) {
      if (setA.has(token) !== setB.has(token)) {
        return true;
      }
    }

    return false;
  }

  computeTrigramSimilarity(a: string, b: string): number {
    const trigrams = (str: string): Set<string> => {
      const padded = `  ${str.toLowerCase().trim()} `;
      const set = new Set<string>();
      for (let i = 0; i <= padded.length - 3; i++) {
        set.add(padded.slice(i, i + 3));
      }
      return set;
    };

    const setA = trigrams(a);
    const setB = trigrams(b);
    if (setA.size === 0 || setB.size === 0) return 0;

    let intersection = 0;
    for (const tri of setA) {
      if (setB.has(tri)) intersection++;
    }
    const union = setA.size + setB.size - intersection;
    return union === 0 ? 0 : intersection / union;
  }

  private extractBrand(rawTitle: string): string {
    const lower = rawTitle.toLowerCase();
    for (const b of KNOWN_BRANDS) {
      if (new RegExp(`\\b${b.replace(".", "\\.")}\\b`, "i").test(lower)) {
        return b.toUpperCase();
      }
    }
    return rawTitle.trim().split(/\s+/)[0]?.toUpperCase() || "GENERIC";
  }

  private extractVariantSignature(
    rawTitle: string,
    category: ProductCategory,
  ): string | null {
    const lower = rawTitle.toLowerCase().replace(/\b(\d+)g\b/gi, "$1gb");
    const tags = new Set<string>();

    const capMatches = lower.match(/\b(\d+gb|\d+tb)\b/g);
    capMatches?.forEach((m) => tags.add(m));

    if (/\bddr4\b/.test(lower)) tags.add("ddr4");
    if (/\bddr5\b/.test(lower)) tags.add("ddr5");
    if (/\boc\b/.test(lower)) tags.add("oc");
    if (/\bti\b/.test(lower)) tags.add("ti");
    if (/\bsuper\b/.test(lower)) tags.add("super");
    if (/\bxt\b/.test(lower)) tags.add("xt");
    if (/\bxtx\b/.test(lower)) tags.add("xtx");
    if (/\bx3d\b/.test(lower)) tags.add("x3d");
    if (/\bv2\b/.test(lower)) tags.add("v2");
    if (/\btray\b/.test(lower)) tags.add("tray");
    if (/\bbox(ed)?\b/.test(lower)) tags.add("box");
    if (category === ProductCategory.PERIPHERAL) {
      if (/\btwo port|dual 3\.5/.test(lower)) tags.add("two-port");
      if (/\bsingle port|usb\b/.test(lower)) tags.add("single-port");
    }

    if (tags.size === 0) return null;
    return Array.from(tags).sort().join("|");
  }

  private extractSpecs(rawTitle: string, category: ProductCategory): ProductSpecs {
    const lower = rawTitle.toLowerCase();
    const specs: ProductSpecs = {};

    if (
      /\bam5\b/.test(lower) ||
      /\b(7500f|7600|7700|7800x3d|9600x|9700x|9800x3d|b650|x670|b850|a620)\b/.test(lower)
    ) {
      specs.socket = "AM5";
    } else if (
      /\bam4\b/.test(lower) ||
      /\b(3200g|5500|5600|5600g|5700x|5800x3d|a520|b450|b550)\b/.test(lower)
    ) {
      specs.socket = "AM4";
    } else if (
      /\blga\s?1700\b/.test(lower) ||
      /\b(12100|12400|13400|14400|14600k|h610|b660|b760|z790)\b/.test(lower)
    ) {
      specs.socket = "LGA1700";
    }

    if (/\bddr5\b/.test(lower)) specs.ramType = "DDR5";
    else if (/\bddr4\b/.test(lower)) specs.ramType = "DDR4";
    else if (specs.socket === "AM5") specs.ramType = "DDR5";
    else if (specs.socket === "AM4") specs.ramType = "DDR4";

    if (/\bm-?atx|micro[- ]?atx\b/.test(lower)) specs.formFactor = "MATX";
    else if (/\bmini[- ]?itx|itx\b/.test(lower)) specs.formFactor = "ITX";
    else if (/\batx\b/.test(lower)) specs.formFactor = "ATX";

    if (category === ProductCategory.PSU) {
      const wattMatch = lower.match(/\b(\d{3,4})\s*w\b/);
      if (wattMatch) specs.wattage = parseInt(wattMatch[1], 10);
    }

    if (category === ProductCategory.CPU) specs.tdpWatts = 65;
    if (category === ProductCategory.GPU) {
      if (/\b4090|5090\b/.test(lower)) specs.tdpWatts = 450;
      else if (/\b4080|5080|7900\b/.test(lower)) specs.tdpWatts = 320;
      else if (/\b4070|5070|3080|7800\b/.test(lower)) specs.tdpWatts = 220;
      else if (/\b4060|5060|3060|7600\b/.test(lower)) specs.tdpWatts = 140;
      else specs.tdpWatts = 115;
    }

    return specs;
  }
}