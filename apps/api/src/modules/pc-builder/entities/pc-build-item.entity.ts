import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
} from "typeorm";
import { ProductCategory } from "@specscout/shared";
import { PcBuildEntity } from "@/modules/pc-builder/entities/pc-build.entity";

@Entity("pc_build_items")
export class PcBuildItemEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "build_id", type: "uuid" })
  buildId!: string;

  @ManyToOne(() => PcBuildEntity, (build) => build.items, { onDelete: "CASCADE" })
  @JoinColumn({ name: "build_id" })
  build!: PcBuildEntity;

  @Column({ type: "enum", enum: ProductCategory })
  slot!: ProductCategory;

  @Column({ name: "canonical_product_id", type: "uuid" })
  canonicalProductId!: string;

  @Column({ name: "locked_shop_id", type: "uuid", nullable: true })
  lockedShopId!: string | null;
}