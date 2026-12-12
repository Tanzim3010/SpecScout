import { Injectable } from "@nestjs/common";
import { ProductCategory } from "@specscout/shared";
import {
  BuildMap,
  CompatibilityIssue,
  ICompatibilityRule,
} from "@/modules/pc-builder/domain/compatibility-rule.interface";

@Injectable()
export class PsuWattageRule implements ICompatibilityRule {
  evaluate(build: BuildMap): CompatibilityIssue | null {
    const psu = build[ProductCategory.PSU];
    if (!psu || !psu.specs?.wattage) return null;

    const estimatedDraw = this.estimateSystemWattage(build);
    const recommendedPsu = Math.ceil((estimatedDraw * 1.25) / 50) * 50;

    if (psu.specs.wattage < estimatedDraw) {
      return {
        severity: "ERROR",
        ruleCode: "PSU_UNDERPOWERED",
        slots: [ProductCategory.PSU],
        message: `Selected ${psu.specs.wattage}W PSU is below estimated load (${estimatedDraw}W).`,
      };
    }

    if (psu.specs.wattage < recommendedPsu) {
      return {
        severity: "WARNING",
        ruleCode: "PSU_LOW_HEADROOM",
        slots: [ProductCategory.PSU],
        message: `${psu.specs.wattage}W PSU leaves tight headroom. Recommended: ${recommendedPsu}W+ for ~${estimatedDraw}W draw.`,
      };
    }

    return null;
  }

  estimateSystemWattage(build: BuildMap): number {
    const cpuTdp = build[ProductCategory.CPU]?.specs?.tdpWatts ?? 65;
    const gpuTdp = build[ProductCategory.GPU]?.specs?.tdpWatts ?? 0;
    const baseOverhead = 90; // Motherboard + RAM + SSD + Fans
    return cpuTdp + gpuTdp + baseOverhead;
  }
}