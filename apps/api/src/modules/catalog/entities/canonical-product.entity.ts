import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from "typeorm";
import { ProductCategory } from "@specscout/shared";

export interface ProductSpecs {
  socket?: string;
  ramType?: "DDR3" | "DDR4" | "DDR5";
  formFactor?: "ATX" | "MATX" | "ITX";
  tdpWatts?: number;
  wattage?: number;
  lengthMm?: number;
  maxGpuLengthMm?: number;
  maxCoolerHeightMm?: number;
  coolerHeightMm?: number;
  [key: string]: string | number | boolean | undefined;
}

@Entity("canonical_products")
@Index("idx_canonical_category_lowest_price", ["category", "lowestCachedPrice"])
export class CanonicalProductEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "varchar", length: 255, unique: true })
  slug!: string;

  @Column({ type: "varchar", length: 300 })
  name!: string;

  @Column({ name: "normalized_name", type: "varchar", length: 300 })
  normalizedName!: string;

  @Column({ type: "varchar", length: 100 })
  brand!: string;

  @Column({ type: "enum", enum: ProductCategory })
  category!: ProductCategory;

  @Column({ type: "varchar", length: 120, nullable: true, unique: true })
  mpn!: string | null;

  @Column({ name: "variant_signature", type: "varchar", length: 120, nullable: true })
  variantSignature!: string | null;

  @Column({ type: "jsonb", default: {} })
  specs!: ProductSpecs;

  @Column({ name: "image_url", type: "text", nullable: true })
  imageUrl!: string | null;

  @Column({ name: "lowest_cached_price", type: "int", nullable: true })
  lowestCachedPrice!: number | null;

  @Column({ name: "in_stock_shop_count", type: "int", default: 0 })
  inStockShopCount!: number;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;
}