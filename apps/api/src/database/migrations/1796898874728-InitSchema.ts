import { MigrationInterface, QueryRunner } from "typeorm";

export class InitSchema1796898874728 implements MigrationInterface {
    name = 'InitSchema1796898874728'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."pc_build_items_slot_enum" AS ENUM('CPU', 'GPU', 'MOTHERBOARD', 'RAM', 'STORAGE', 'PSU', 'CASING', 'COOLER', 'MONITOR', 'PERIPHERAL')`);
        await queryRunner.query(`CREATE TABLE "pc_build_items" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "build_id" uuid NOT NULL, "slot" "public"."pc_build_items_slot_enum" NOT NULL, "canonical_product_id" uuid NOT NULL, "locked_shop_id" uuid, CONSTRAINT "PK_3780842d32c047e40c0436758aa" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "pc_builds" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "share_code" character varying(16) NOT NULL, "title" character varying(140) NOT NULL DEFAULT 'Custom SpecScout Rig', "estimated_wattage" integer NOT NULL DEFAULT '0', "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_f0c1c8bbcd32a12ec3284a63e22" UNIQUE ("share_code"), CONSTRAINT "PK_7da85f01187948dbdae989cd0b1" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "shops" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "slug" character varying(100) NOT NULL, "name" character varying(120) NOT NULL, "base_url" character varying(255) NOT NULL, "logo_url" text, "estimated_shipping_dhaka" integer NOT NULL DEFAULT '60', "is_active" boolean NOT NULL DEFAULT true, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_8c28ec876676eeb1dcb65c01b7f" UNIQUE ("slug"), CONSTRAINT "PK_3c6aaa6607d287de99815e60b96" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."price_history_stock_status_enum" AS ENUM('IN_STOCK', 'OUT_OF_STOCK', 'UPCOMING', 'CALL_FOR_PRICE')`);
        await queryRunner.query(`CREATE TABLE "price_history" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "shop_listing_id" uuid NOT NULL, "price" integer, "stock_status" "public"."price_history_stock_status_enum" NOT NULL, "recorded_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_e41e25472373d4b574b153229e9" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "idx_price_history_listing_time" ON "price_history" ("shop_listing_id", "recorded_at") `);
        await queryRunner.query(`CREATE TYPE "public"."shop_listings_stock_status_enum" AS ENUM('IN_STOCK', 'OUT_OF_STOCK', 'UPCOMING', 'CALL_FOR_PRICE')`);
        await queryRunner.query(`CREATE TYPE "public"."shop_listings_match_status_enum" AS ENUM('AUTO_MATCHED', 'VERIFIED', 'NEEDS_REVIEW', 'AMBIGUOUS_VARIANT')`);
        await queryRunner.query(`CREATE TABLE "shop_listings" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "shop_id" uuid NOT NULL, "canonical_product_id" uuid, "external_url" text NOT NULL, "raw_title" character varying(400) NOT NULL, "raw_sku" character varying(120), "detected_variant" character varying(120), "current_price" integer, "regular_price" integer, "stock_status" "public"."shop_listings_stock_status_enum" NOT NULL DEFAULT 'IN_STOCK', "match_confidence" double precision NOT NULL DEFAULT '0', "match_status" "public"."shop_listings_match_status_enum" NOT NULL DEFAULT 'NEEDS_REVIEW', "last_scraped_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_8a459938370890415be4ddc6581" UNIQUE ("external_url"), CONSTRAINT "PK_0b370dff3b10aaee9e243603a9a" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "idx_listing_match_status" ON "shop_listings" ("match_status") `);
        await queryRunner.query(`CREATE INDEX "idx_listing_canonical_stock_price" ON "shop_listings" ("canonical_product_id", "stock_status", "current_price") `);
        await queryRunner.query(`CREATE TYPE "public"."canonical_products_category_enum" AS ENUM('CPU', 'GPU', 'MOTHERBOARD', 'RAM', 'STORAGE', 'PSU', 'CASING', 'COOLER', 'MONITOR', 'PERIPHERAL')`);
        await queryRunner.query(`CREATE TABLE "canonical_products" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "slug" character varying(255) NOT NULL, "name" character varying(300) NOT NULL, "normalized_name" character varying(300) NOT NULL, "brand" character varying(100) NOT NULL, "category" "public"."canonical_products_category_enum" NOT NULL, "mpn" character varying(120), "variant_signature" character varying(120), "specs" jsonb NOT NULL DEFAULT '{}', "image_url" text, "lowest_cached_price" integer, "in_stock_shop_count" integer NOT NULL DEFAULT '0', "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_2feb5834a044e75ae1c2d7a0c7c" UNIQUE ("slug"), CONSTRAINT "UQ_db259b0d7d5506e782e1190feea" UNIQUE ("mpn"), CONSTRAINT "PK_057e93011fde3ff01251c3516a1" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "idx_canonical_category_lowest_price" ON "canonical_products" ("category", "lowest_cached_price") `);
        await queryRunner.query(`ALTER TABLE "pc_build_items" ADD CONSTRAINT "FK_2d0667ff0e4ef498973d5746f26" FOREIGN KEY ("build_id") REFERENCES "pc_builds"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "price_history" ADD CONSTRAINT "FK_83b3bad9c17e49f11e626ad78e0" FOREIGN KEY ("shop_listing_id") REFERENCES "shop_listings"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "shop_listings" ADD CONSTRAINT "FK_eb6e8a4e5088a94ceb9627f547f" FOREIGN KEY ("shop_id") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);

        await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS pg_trgm`);
        await queryRunner.query(
            `CREATE INDEX "idx_canonical_normalized_trgm" ON "canonical_products" USING gin ("normalized_name" gin_trgm_ops)`,
        );
        await queryRunner.query(
            `CREATE INDEX "idx_canonical_specs_gin" ON "canonical_products" USING gin ("specs")`,
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX IF EXISTS "idx_canonical_specs_gin"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "idx_canonical_normalized_trgm"`);
        await queryRunner.query(`ALTER TABLE "shop_listings" DROP CONSTRAINT "FK_eb6e8a4e5088a94ceb9627f547f"`);
        await queryRunner.query(`ALTER TABLE "price_history" DROP CONSTRAINT "FK_83b3bad9c17e49f11e626ad78e0"`);
        await queryRunner.query(`ALTER TABLE "pc_build_items" DROP CONSTRAINT "FK_2d0667ff0e4ef498973d5746f26"`);
        await queryRunner.query(`DROP INDEX "public"."idx_canonical_category_lowest_price"`);
        await queryRunner.query(`DROP TABLE "canonical_products"`);
        await queryRunner.query(`DROP TYPE "public"."canonical_products_category_enum"`);
        await queryRunner.query(`DROP INDEX "public"."idx_listing_canonical_stock_price"`);
        await queryRunner.query(`DROP INDEX "public"."idx_listing_match_status"`);
        await queryRunner.query(`DROP TABLE "shop_listings"`);
        await queryRunner.query(`DROP TYPE "public"."shop_listings_match_status_enum"`);
        await queryRunner.query(`DROP TYPE "public"."shop_listings_stock_status_enum"`);
        await queryRunner.query(`DROP INDEX "public"."idx_price_history_listing_time"`);
        await queryRunner.query(`DROP TABLE "price_history"`);
        await queryRunner.query(`DROP TYPE "public"."price_history_stock_status_enum"`);
        await queryRunner.query(`DROP TABLE "shops"`);
        await queryRunner.query(`DROP TABLE "pc_builds"`);
        await queryRunner.query(`DROP TABLE "pc_build_items"`);
        await queryRunner.query(`DROP TYPE "public"."pc_build_items_slot_enum"`);
    }

}
