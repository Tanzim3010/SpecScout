import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { CatalogModule } from "@/src/modules/catalog/catalog.module";
import { PcBuildEntity } from "@/modules/pc-builder/entities/pc-build.entity";
import { PcBuildItemEntity } from "@/modules/pc-builder/entities/pc-build-item.entity";

@Module({
  imports: [
    TypeOrmModule.forFeature([PcBuildEntity, PcBuildItemEntity]),
    CatalogModule,
  ],
})
export class PcBuilderModule {}