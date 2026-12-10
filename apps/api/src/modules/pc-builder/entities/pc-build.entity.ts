import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  OneToMany,
  CreateDateColumn,
} from "typeorm";
import { PcBuildItemEntity } from "@/modules/pc-builder/entities/pc-build-item.entity";

@Entity("pc_builds")
export class PcBuildEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "share_code", type: "varchar", length: 16, unique: true })
  shareCode!: string;

  @Column({ type: "varchar", length: 140, default: "Custom SpecScout Rig" })
  title!: string;

  @Column({ name: "estimated_wattage", type: "int", default: 0 })
  estimatedWattage!: number;

  @OneToMany(() => PcBuildItemEntity, (item) => item.build, { cascade: true })
  items!: PcBuildItemEntity[];

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;
}