import { Controller, Get, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { IngestionService } from "@/modules/ingestion/application/ingestion.service";

@ApiTags("Ingestion")
@Controller("ingestion")
export class IngestionController {
  constructor(private readonly ingestionService: IngestionService) {}

  @Get("listings/recent")
  getRecentListings(@Query("limit") limit?: number) {
    return this.ingestionService.getRecentListings(limit ? Number(limit) : 30);
  }
}