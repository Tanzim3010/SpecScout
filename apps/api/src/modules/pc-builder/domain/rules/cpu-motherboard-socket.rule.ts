import { Injectable } from "@nestjs/common";
import { ProductCategory } from "@specscout/shared";
import {
  BuildMap,
  CompatibilityIssue,
  ICompatibilityRule,
} from "@/modules/pc-builder/domain/compatibility-rule.interface";

@Injectable()
export class CpuMotherboardSocketRule implements ICompatibilityRule {
  evaluate(build: BuildMap): CompatibilityIssue | null {
    const cpu = build[ProductCategory.CPU];
    const mobo = build[ProductCategory.MOTHERBOARD];
    if (!cpu || !mobo) return null;

    const cpuSocket = cpu.specs?.socket;
    const moboSocket = mobo.specs?.socket;
    if (!cpuSocket || !moboSocket) return null;

    if (cpuSocket !== moboSocket) {
      return {
        severity: "ERROR",
        ruleCode: "SOCKET_MISMATCH",
        slots: [ProductCategory.CPU, ProductCategory.MOTHERBOARD],
        message: `CPU socket (${cpuSocket}) is incompatible with motherboard socket (${moboSocket}).`,
      };
    }
    return null;
  }
}