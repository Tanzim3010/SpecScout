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
    // Only normalize VRAM/RAM shorthand like 6G -> 6gb, NEVER CPU models like 3200G
    if (category !== ProductCategory.CPU) {
      normalized = normalized.replace(
        /\b(4|6|8|12|16|24|32|48|64)g\b/gi,
        "$1gb",
      );
    }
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
      "ti", "super", "xt", "xtx", "x3d", "oc", "ddr3", "ddr4", "ddr5", "tray", "box", "v2",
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
    let lower = rawTitle.toLowerCase();
    if (category !== ProductCategory.CPU) {
      lower = lower.replace(/\b(4|6|8|12|16|24|32|48|64)g\b/gi, "$1gb");
    }

    const tags = new Set<string>();
    const capMatches = lower.match(/\b(\d+gb|\d+tb)\b/g);
    capMatches?.forEach((m) => tags.add(m));

    if (/\bddr3\b/.test(lower)) tags.add("ddr3");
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
    if (/\bbulk\b/.test(lower)) tags.add("bulk");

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

    const hasChipset = (codes: string): boolean =>
      new RegExp(
        `(?:^|[\\s-/])(?:ga-|xn-|un-|pro[- ]?)?(?:${codes})(?![0-9])[a-z0-9]*(?=$|[\\s-/])`,
        "i",
      ).test(lower);

    // Socket detection across AMD & Intel CPUs and Motherboards
    if (
      /\bam5\b/.test(lower) ||
      /\bryzen\b.*\b[789]\d{3}[a-z0-9]*\b/.test(lower) ||
      hasChipset("a620|b650e?|x670e?|b840|b850|x870e?")
    ) {
      specs.socket = "AM5";
    } else if (
      /\bam4\b/.test(lower) ||
      /\bryzen\b.*\b[1-5]\d{3}[a-z0-9]*\b/.test(lower) ||
      /\bathlon\b.*\b(200ge|300ge|3000g)\b/.test(lower) ||
      hasChipset("a320|b350|x370|b450|x470|a520|b550|x570")
    ) {
      specs.socket = "AM4";
    } else if (
      /\blga\s?1851\b/.test(lower) ||
      /\bcore ultra\b/.test(lower) ||
      hasChipset("h810|b860|z890")
    ) {
      specs.socket = "LGA1851";
    } else if (
      /\blga\s?1700\b/.test(lower) ||
      /\bi[3579][-\s]?(12|13|14)\d{3}[a-z]*\b/.test(lower) ||
      /\bg7400\b/.test(lower) ||
      hasChipset("h610|b660|h670|z690|b760|z790")
    ) {
      specs.socket = "LGA1700";
    } else if (
      /\blga\s?1200\b/.test(lower) ||
      /\bi[3579][-\s]?(10|11)\d{3}[a-z]*\b/.test(lower) ||
      /\bg6[456]\d{2}\b/.test(lower) ||
      hasChipset("h410|b460|h470|z490|h510|b560|z590")
    ) {
      specs.socket = "LGA1200";
    } else if (
      /\blga\s?1151\b/.test(lower) ||
      /\bi[3579][-\s]?[6789]\d{3}[a-z]*\b/.test(lower) ||
      hasChipset("h110|b150|b250|h310|b360|b365|z370|z390")
    ) {
      specs.socket = "LGA1151";
    } else if (
      /\blga\s?1150\b/.test(lower) ||
      /\bi[3579][-\s]?4\d{3}[a-z]*\b/.test(lower) ||
      hasChipset("h81|b85|z97")
    ) {
      specs.socket = "LGA1150";
    } else if (
      /\blga\s?1155\b/.test(lower) ||
      /\bi[3579][-\s]?[23]\d{3}[a-z]*\b/.test(lower) ||
      hasChipset("h61|b75|z77")
    ) {
      specs.socket = "LGA1155";
    }

    // RAM type detection
    if (/\bddr5\b/.test(lower)) specs.ramType = "DDR5";
    else if (/\bddr4\b/.test(lower)) specs.ramType = "DDR4";
    else if (/\bddr3\b/.test(lower)) specs.ramType = "DDR3";
    else if (specs.socket === "AM5" || specs.socket === "LGA1851") specs.ramType = "DDR5";
    else if (specs.socket === "AM4" || specs.socket === "LGA1200") specs.ramType = "DDR4";
    else if (specs.socket === "LGA1155" || specs.socket === "LGA1150") specs.ramType = "DDR3";

    // Form factor detection (including [chipset]M like H610M, B450MX, A520MS)
    if (
      /\bm-?atx|micro[- ]?atx\b/.test(lower) ||
      (category === ProductCategory.MOTHERBOARD &&
        /(?:h61|h81|h110|h310|h410|h510|h610|a320|a520|b450|b550|b650|b660|b760|b850)m[a-z0-9]*/i.test(
          lower,
        ))
    ) {
      specs.formFactor = "MATX";
    } else if (/\bmini[- ]?itx|itx\b/.test(lower)) {
      specs.formFactor = "ITX";
    } else if (/\batx\b/.test(lower)) {
      specs.formFactor = "ATX";
    }

    if (category === ProductCategory.PSU) {
      const wattMatch = lower.match(/\b(\d{3,4})\s*w(?:att)?s?\b/);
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