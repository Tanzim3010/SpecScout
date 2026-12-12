// src/modules/matching/presentation/matching.controller.ts
import { Body, Controller, Get, Param, Post, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { IngestionFacade } from "@/modules/ingestion/ingestion.facade";
import { ProductMatcherService } from "@/modules/matching/application/product-matcher.service";
import { AssignMatchDto } from "@/modules/matching/presentation/dto/assign-match.dto";

@ApiTags("Matching")
@Controller("matching")
export class MatchingController {
  constructor(
    private readonly matcherService: ProductMatcherService,
    private readonly ingestionFacade: IngestionFacade,
  ) {}

  @Post("run")
  runBatch() {
    return this.matcherService.runBatchMatch();
  }

  @Get("review-queue")
  getReviewQueue(@Query("limit") limit?: string) {
    return this.ingestionFacade.getReviewQueue(limit ? Number(limit) : 50);
  }

  @Post(":listingId/assign")
  assignMatch(
    @Param("listingId") listingId: string,
    @Body() dto: AssignMatchDto,
  ) {
    return this.matcherService.assignManualMatch(listingId, dto.canonicalProductId);
  }

  @Post("reanalyze")
  reanalyzeCatalog() {
    return this.matcherService.reanalyzeAllCanonicals();
  }
}