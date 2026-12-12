import { ProductCategory } from "@specscout/shared";
import { CanonicalProductEntity } from "@/modules/catalog/entities/canonical-product.entity";

export const COMPATIBILITY_RULES = Symbol("COMPATIBILITY_RULES");

export type BuildMap = Partial<Record<ProductCategory, CanonicalProductEntity>>;

export interface CompatibilityIssue {
  severity: "ERROR" | "WARNING";
  ruleCode: string;
  slots: ProductCategory[];
  message: string;
}

export interface ICompatibilityRule {
  evaluate(build: BuildMap): CompatibilityIssue | null;
}