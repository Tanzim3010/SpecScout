import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  OneToMany,
  CreateDateColumn,
} from "typeorm";
import { ShopListingEntity } from "@/modules/ingestion/entities/shop-listing.entity";

@Entity("shops")
export class ShopEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "varchar", length: 100, unique: true })
  slug!: string;

  @Column({ type: "varchar", length: 120 })
  name!: string;

  @Column({ name: "base_url", type: "varchar", length: 255 })
  baseUrl!: string;

  @Column({ name: "logo_url", type: "text", nullable: true })
  logoUrl!: string | null;

  @Column({ name: "estimated_shipping_dhaka", type: "int", default: 60 })
  estimatedShippingDhaka!: number;

  @Column({ name: "is_active", type: "boolean", default: true })
  isActive!: boolean;

  @OneToMany(() => ShopListingEntity, (listing) => listing.shop)
  listings!: ShopListingEntity[];

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;
}