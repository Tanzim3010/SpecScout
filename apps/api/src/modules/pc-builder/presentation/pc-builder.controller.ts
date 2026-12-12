import { Body, Controller, Get, Param, Post } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { PcBuilderService } from "@/modules/pc-builder/application/pc-builder.service";
import {
  EvaluateBuildDto,
  SaveBuildDto,
} from "@/modules/pc-builder/presentation/dto/evaluate-build.dto";

@ApiTags("PC Builder")
@Controller("builds")
export class PcBuilderController {
  constructor(private readonly pcBuilderService: PcBuilderService) {}

  @Post("evaluate")
  evaluateBuild(@Body() dto: EvaluateBuildDto) {
    return this.pcBuilderService.evaluateBuild(dto);
  }

  @Post()
  saveBuild(@Body() dto: SaveBuildDto) {
    return this.pcBuilderService.saveBuild(dto);
  }

  @Get(":shareCode")
  getByShareCode(@Param("shareCode") shareCode: string) {
    return this.pcBuilderService.getBuildByShareCode(shareCode);
  }
}