import { Inject, Injectable } from "@nestjs/common";
import {
  BuildMap,
  COMPATIBILITY_RULES,
  CompatibilityIssue,
  ICompatibilityRule,
} from "@/modules/pc-builder/domain/compatibility-rule.interface";
import { PsuWattageRule } from "@/modules/pc-builder/domain/rules/psu-wattage.rule";

@Injectable()
export class CompatibilityEngine {
  constructor(
    @Inject(COMPATIBILITY_RULES)
    private readonly rules: ICompatibilityRule[],
    private readonly wattageHelper: PsuWattageRule,
  ) {}

  evaluate(build: BuildMap): {
    isCompatible: boolean;
    estimatedWattage: number;
    issues: CompatibilityIssue[];
  } {
    const issues = this.rules
      .map((rule) => rule.evaluate(build))
      .filter((issue): issue is CompatibilityIssue => issue !== null);

    const hasErrors = issues.some((i) => i.severity === "ERROR");

    return {
      isCompatible: !hasErrors,
      estimatedWattage: this.wattageHelper.estimateSystemWattage(build),
      issues,
    };
  }
}