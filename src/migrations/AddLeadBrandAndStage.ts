import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * AddLeadBrandAndStage
 *
 * Prepares lead_rfqs for the admin CRM pipeline board:
 *   - `brand` column tags each lead with the originating brand
 *     ('solutionbridge' | 'clevcoders'). Existing rows are backfilled to the
 *     default brand so the board is never empty on one side.
 *   - A CHECK constraint pins `status` to the six pipeline stages the board
 *     renders as columns (new → contacted → discovery → proposal → won → lost),
 *     matching the server-owned default of 'new'.
 *
 * The `brand` column is nullable; unbranded/legacy submissions are treated as
 * "unbranded" by the board filter.
 */
export class AddLeadBrandAndStage1727270900000 implements MigrationInterface {
  name = 'AddLeadBrandAndStage1727270900000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "lead_rfqs" ADD COLUMN "brand" VARCHAR(30);`);
    // Backfill existing leads to the default brand (Solution Bridge).
    await queryRunner.query(
      `UPDATE "lead_rfqs" SET "brand" = 'solutionbridge' WHERE "brand" IS NULL;`
    );
    await queryRunner.query(`
      ALTER TABLE "lead_rfqs"
        ADD CONSTRAINT "chk_lead_rfqs_brand"
        CHECK ("brand" IS NULL OR "brand" IN ('solutionbridge', 'clevcoders'));
    `);
    await queryRunner.query(`CREATE INDEX "idx_lead_rfqs_brand" ON "lead_rfqs" ("brand");`);
    await queryRunner.query(`
      ALTER TABLE "lead_rfqs"
        ADD CONSTRAINT "chk_lead_rfqs_status"
        CHECK ("status" IN ('new', 'contacted', 'discovery', 'proposal', 'won', 'lost'));
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "lead_rfqs" DROP CONSTRAINT IF EXISTS "chk_lead_rfqs_status";`
    );
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_lead_rfqs_brand";`);
    await queryRunner.query(
      `ALTER TABLE "lead_rfqs" DROP CONSTRAINT IF EXISTS "chk_lead_rfqs_brand";`
    );
    await queryRunner.query(`ALTER TABLE "lead_rfqs" DROP COLUMN IF EXISTS "brand";`);
  }
}
