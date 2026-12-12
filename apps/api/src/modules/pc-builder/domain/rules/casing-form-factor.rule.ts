import { Injectable } from "@nestjs/common";
import { ProductCategory } from "@specscout/shared";
import {
  BuildMap,
  CompatibilityIssue,
  ICompatibilityRule,
} from "@/modules/pc-builder/domain/compatibility-rule.interface";

const FORM_FACTOR_RANK: Record<string, number> = {
  ITX: 1,
  MATX: 2,
  ATX: 3,
};

@Injectable()
export class CasingFormFactorRule implements ICompatibilityRule {
  evaluate(build: BuildMap): CompatibilityIssue | null {
    const mobo = build[ProductCategory.MOTHERBOARD];
    const casing = build[ProductCategory.CASING];
    if (!mobo || !casing) return null;

    const moboSize = mobo.specs?.formFactor;
    const caseMaxSize = casing.specs?.formFactor;
    if (!moboSize || !caseMaxSize) return null;

    if ((FORM_FACTOR_RANK[moboSize] ?? 0) > (FORM_FACTOR_RANK[caseMaxSize] ?? 99)) {
      return {
        severity: "ERROR",
        ruleCode: "CASE_FORM_FACTOR_MISMATCH",
        slots: [ProductCategory.MOTHERBOARD, ProductCategory.CASING],
        message: `${moboSize} motherboard may not fit inside ${caseMaxSize}-only casing.`,
      };
    }
    return null;
  }
}