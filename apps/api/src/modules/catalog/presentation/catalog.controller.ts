// src/modules/catalog/presentation/catalog.controller.ts
import { Controller, Get, Param, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { CatalogService } from "@/modules/catalog/application/catalog.service";
import { SearchProductsDto } from "@/modules/catalog/presentation/dto/search-products.dto";

@ApiTags("Catalog")
@Controller("products")
export class CatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  @Get()
  search(@Query() query: SearchProductsDto) {
    return this.catalogService.searchProducts(query);
  }

  @Get(":slug")
  getBySlug(@Param("slug") slug: string, @Query("days") days?: string) {
    return this.catalogService.getProductDetailBySlug(
      slug,
      days ? Math.min(Number(days) || 30, 365) : 30,
    );
  }
}