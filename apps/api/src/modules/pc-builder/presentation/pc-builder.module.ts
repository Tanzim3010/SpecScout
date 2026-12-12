import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { CatalogModule } from "@/modules/catalog/catalog.module";
import { IngestionModule } from "@/modules/ingestion/ingestion.module";
import { PcBuildEntity } from "@/modules/pc-builder/entities/pc-build.entity";
import { PcBuildItemEntity } from "@/modules/pc-builder/entities/pc-build-item.entity";
import { COMPATIBILITY_RULES } from "@/modules/pc-builder/domain/compatibility-rule.interface";
import { CpuMotherboardSocketRule } from "@/modules/pc-builder/domain/rules/cpu-motherboard-socket.rule";
import { MotherboardRamTypeRule } from "@/modules/pc-builder/domain/rules/motherboard-ram-type.rule";
import { CasingFormFactorRule } from "@/modules/pc-builder/domain/rules/casing-form-factor.rule";
import { PsuWattageRule } from "@/modules/pc-builder/domain/rules/psu-wattage.rule";
import { CompatibilityEngine } from "@/modules/pc-builder/domain/compatibility-engine.service";
import { BuildCostOptimizerService } from "@/modules/pc-builder/application/build-cost-optimizer.service";
import { PcBuilderService } from "@/modules/pc-builder/application/pc-builder.service";
import { PcBuilderController } from "@/modules/pc-builder/presentation/pc-builder.controller";

@Module({
  imports: [
    TypeOrmModule.forFeature([PcBuildEntity, PcBuildItemEntity]),
    CatalogModule,
    IngestionModule,
  ],
  controllers: [PcBuilderController],
  providers: [
    CpuMotherboardSocketRule,
    MotherboardRamTypeRule,
    CasingFormFactorRule,
    PsuWattageRule,
    {
      provide: COMPATIBILITY_RULES,
      useFactory: (
        socketRule: CpuMotherboardSocketRule,
        ramRule: MotherboardRamTypeRule,
        caseRule: CasingFormFactorRule,
        psuRule: PsuWattageRule,
      ) => [socketRule, ramRule, caseRule, psuRule],
      inject: [
        CpuMotherboardSocketRule,
        MotherboardRamTypeRule,
        CasingFormFactorRule,
        PsuWattageRule,
      ],
    },
    CompatibilityEngine,
    BuildCostOptimizerService,
    PcBuilderService,
  ],
})
export class PcBuilderModule {}