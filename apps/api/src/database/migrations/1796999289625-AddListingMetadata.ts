import { MigrationInterface, QueryRunner } from "typeorm";

export class AddListingMetadata1796999289625 implements MigrationInterface {
    name = 'AddListingMetadata1796999289625'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "public"."idx_canonical_normalized_trgm"`);
        await queryRunner.query(`DROP INDEX "public"."idx_canonical_specs_gin"`);
        await queryRunner.query(`CREATE TYPE "public"."shop_listings_category_hint_enum" AS ENUM('CPU', 'GPU', 'MOTHERBOARD', 'RAM', 'STORAGE', 'PSU', 'CASING', 'COOLER', 'MONITOR', 'PERIPHERAL')`);
        await queryRunner.query(`ALTER TABLE "shop_listings" ADD "category_hint" "public"."shop_listings_category_hint_enum"`);
        await queryRunner.query(`ALTER TABLE "shop_listings" ADD "image_url" text`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "shop_listings" DROP COLUMN "image_url"`);
        await queryRunner.query(`ALTER TABLE "shop_listings" DROP COLUMN "category_hint"`);
        await queryRunner.query(`DROP TYPE "public"."shop_listings_category_hint_enum"`);
        await queryRunner.query(`CREATE INDEX "idx_canonical_specs_gin" ON "canonical_products" ("specs") `);
        await queryRunner.query(`CREATE INDEX "idx_canonical_normalized_trgm" ON "canonical_products" ("normalized_name") `);
    }

}
