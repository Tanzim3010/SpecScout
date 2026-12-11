// src/modules/matching/presentation/dto/assign-match.dto.ts
import { ApiProperty } from "@nestjs/swagger";
import { IsUUID } from "class-validator";

export class AssignMatchDto {
  @ApiProperty({ example: "uuid-of-canonical-product" })
  @IsUUID()
  canonicalProductId!: string;
}