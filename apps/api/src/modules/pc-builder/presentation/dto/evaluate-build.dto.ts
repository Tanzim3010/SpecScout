import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from "class-validator";
import { ProductCategory } from "@specscout/shared";

export class BuildSlotItemDto {
  @ApiProperty({ enum: ProductCategory, example: ProductCategory.CPU })
  @IsEnum(ProductCategory)
  slot!: ProductCategory;

  @ApiProperty({ example: "uuid-of-canonical-product" })
  @IsUUID()
  canonicalProductId!: string;

  @ApiPropertyOptional({ example: "optional-uuid-of-pinned-shop" })
  @IsOptional()
  @IsUUID()
  lockedShopId?: string | null;
}

export class EvaluateBuildDto {
  @ApiProperty({ type: [BuildSlotItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => BuildSlotItemDto)
  items!: BuildSlotItemDto[];
}

export class SaveBuildDto extends EvaluateBuildDto {
  @ApiPropertyOptional({ example: "Budget 1080p Ryzen Build" })
  @IsOptional()
  @IsString()
  @MaxLength(140)
  title?: string;
}