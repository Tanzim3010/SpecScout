import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  OneToMany,
  JoinColumn,
  Index,
  UpdateDateColumn,
} from "typeorm";
import { MatchStatus, StockStatus, ProductCategory } from "@specscout/shared";
import { ShopEntity } from "@/modules/ingestion/entities/shop.entity";
import { PriceHistoryEntity } from "@/modules/ingestion/entities/price-history.entity";

@Entity("shop_listings")
@Index("idx_listing_canonical_stock_price", [
  "canonicalProductId",
  "stockStatus",
  "currentPrice",
])
@Index("idx_listing_match_status", ["matchStatus"])
export class ShopListingEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "shop_id", type: "uuid" })
  shopId!: string;

  @ManyToOne(() => ShopEntity, (shop) => shop.listings, { onDelete: "CASCADE" })
  @JoinColumn({ name: "shop_id" })
  shop!: ShopEntity;

  @Column({ name: "canonical_product_id", type: "uuid", nullable: true })
  canonicalProductId!: string | null;

  @Column({ name: "external_url", type: "text", unique: true })
  externalUrl!: string;

  @Column({ name: "raw_title", type: "varchar", length: 400 })
  rawTitle!: string;

  @Column({ name: "raw_sku", type: "varchar", length: 120, nullable: true })
  rawSku!: string | null;

  @Column({
    name: "category_hint",
    type: "enum",
    enum: ProductCategory,
    nullable: true,
  })
  categoryHint!: ProductCategory | null;

  @Column({ name: "image_url", type: "text", nullable: true })
  imageUrl!: string | null;

  @Column({ name: "detected_variant", type: "varchar", length: 120, nullable: true })
  detectedVariant!: string | null;

  @Column({ name: "current_price", type: "int", nullable: true })
  currentPrice!: number | null;

  @Column({ name: "regular_price", type: "int", nullable: true })
  regularPrice!: number | null;

  @Column({
    name: "stock_status",
    type: "enum",
    enum: StockStatus,
    default: StockStatus.IN_STOCK,
  })
  stockStatus!: StockStatus;

  @Column({ name: "match_confidence", type: "float", default: 0 })
  matchConfidence!: number;

  @Column({
    name: "match_status",
    type: "enum",
    enum: MatchStatus,
    default: MatchStatus.NEEDS_REVIEW,
  })
  matchStatus!: MatchStatus;

  @Column({
    name: "last_scraped_at",
    type: "timestamptz",
    default: () => "CURRENT_TIMESTAMP",
  })
  lastScrapedAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;

  @OneToMany(() => PriceHistoryEntity, (history) => history.listing)
  priceHistory!: PriceHistoryEntity[];
}