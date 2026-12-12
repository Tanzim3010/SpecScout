import { Injectable } from "@nestjs/common";
import { ProductCategory } from "@specscout/shared";
import {
  BuildMap,
  CompatibilityIssue,
  ICompatibilityRule,
} from "@/modules/pc-builder/domain/compatibility-rule.interface";

@Injectable()
export class MotherboardRamTypeRule implements ICompatibilityRule {
  evaluate(build: BuildMap): CompatibilityIssue | null {
    const mobo = build[ProductCategory.MOTHERBOARD];
    const ram = build[ProductCategory.RAM];
    if (!mobo || !ram) return null;

    const moboRam = mobo.specs?.ramType;
    const stickRam = ram.specs?.ramType;
    if (!moboRam || !stickRam) return null;

    if (moboRam !== stickRam) {
      return {
        severity: "ERROR",
        ruleCode: "RAM_TYPE_MISMATCH",
        slots: [ProductCategory.MOTHERBOARD, ProductCategory.RAM],
        message: `Motherboard requires ${moboRam} memory, but selected RAM is ${stickRam}.`,
      };
    }
    return null;
  }
}