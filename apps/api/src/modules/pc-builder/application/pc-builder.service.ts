import { randomBytes } from "crypto";
import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { CatalogFacade } from "@/modules/catalog/catalog.facade";
import { IngestionFacade } from "@/modules/ingestion/ingestion.facade";
import { PcBuildEntity } from "@/modules/pc-builder/entities/pc-build.entity";
import { PcBuildItemEntity } from "@/modules/pc-builder/entities/pc-build-item.entity";
import { BuildMap } from "@/modules/pc-builder/domain/compatibility-rule.interface";
import { CompatibilityEngine } from "@/modules/pc-builder/domain/compatibility-engine.service";
import {
  BuildCostOptimizerService,
  SelectedBuildPart,
} from "@/modules/pc-builder/application/build-cost-optimizer.service";
import {
  EvaluateBuildDto,
  SaveBuildDto,
} from "@/modules/pc-builder/presentation/dto/evaluate-build.dto";

@Injectable()
export class PcBuilderService {
  constructor(
    @InjectRepository(PcBuildEntity)
    private readonly buildRepo: Repository<PcBuildEntity>,
    @InjectRepository(PcBuildItemEntity)
    private readonly buildItemRepo: Repository<PcBuildItemEntity>,
    private readonly catalogFacade: CatalogFacade,
    private readonly ingestionFacade: IngestionFacade,
    private readonly compatibilityEngine: CompatibilityEngine,
    private readonly optimizer: BuildCostOptimizerService,
  ) {}

  async evaluateBuild(dto: EvaluateBuildDto) {
    const productIds = Array.from(
      new Set(dto.items.map((i) => i.canonicalProductId)),
    );

    const [products, inStockOffers] = await Promise.all([
      this.catalogFacade.getProductsByIds(productIds),
      this.ingestionFacade.getInStockOffersByCanonicalIds(productIds),
    ]);

    const productById = new Map(products.map((p) => [p.id, p]));
    const buildMap: BuildMap = {};
    const selectedParts: SelectedBuildPart[] = [];

    for (const item of dto.items) {
      const product = productById.get(item.canonicalProductId);
      if (!product) {
        throw new BadRequestException(
          `Canonical product '${item.canonicalProductId}' not found.`,
        );
      }
      buildMap[item.slot] = product;
      selectedParts.push({
        slot: item.slot,
        product,
        lockedShopId: item.lockedShopId ?? null,
      });
    }

    const compatibility = this.compatibilityEngine.evaluate(buildMap);
    const pricing = this.optimizer.optimize(selectedParts, inStockOffers);

    return {
      compatibility,
      pricing,
    };
  }

  async saveBuild(dto: SaveBuildDto) {
    const evaluated = await this.evaluateBuild(dto);
    const shareCode = randomBytes(5).toString("hex").slice(0, 8);

    const build = this.buildRepo.create({
      shareCode,
      title: dto.title?.trim() || "Custom SpecScout Rig",
      estimatedWattage: evaluated.compatibility.estimatedWattage,
      items: dto.items.map((item) =>
        this.buildItemRepo.create({
          slot: item.slot,
          canonicalProductId: item.canonicalProductId,
          lockedShopId: item.lockedShopId ?? null,
        }),
      ),
    });

    const saved = await this.buildRepo.save(build);

    return {
      shareCode: saved.shareCode,
      title: saved.title,
      createdAt: saved.createdAt,
      ...evaluated,
    };
  }

  async getBuildByShareCode(shareCode: string) {
    const build = await this.buildRepo.findOne({
      where: { shareCode },
      relations: { items: true },
    });

    if (!build) {
      throw new NotFoundException(`Build '${shareCode}' not found.`);
    }

    const evaluated = await this.evaluateBuild({
      items: build.items.map((item) => ({
        slot: item.slot,
        canonicalProductId: item.canonicalProductId,
        lockedShopId: item.lockedShopId,
      })),
    });

    return {
      shareCode: build.shareCode,
      title: build.title,
      createdAt: build.createdAt,
      ...evaluated,
    };
  }
}