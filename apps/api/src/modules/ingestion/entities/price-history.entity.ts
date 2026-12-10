import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  Index,
} from "typeorm";
import { StockStatus } from "@specscout/shared";
import { ShopListingEntity } from "@/modules/ingestion/entities/shop-listing.entity";

@Entity("price_history")
@Index("idx_price_history_listing_time", ["shopListingId", "recordedAt"])
export class PriceHistoryEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "shop_listing_id", type: "uuid" })
  shopListingId!: string;

  @ManyToOne(() => ShopListingEntity, (listing) => listing.priceHistory, {
    onDelete: "CASCADE",
  })
  @JoinColumn({ name: "shop_listing_id" })
  listing!: ShopListingEntity;

  @Column({ type: "int", nullable: true })
  price!: number | null;

  @Column({ name: "stock_status", type: "enum", enum: StockStatus })
  stockStatus!: StockStatus;

  @Column({
    name: "recorded_at",
    type: "timestamptz",
    default: () => "CURRENT_TIMESTAMP",
  })
  recordedAt!: Date;
}