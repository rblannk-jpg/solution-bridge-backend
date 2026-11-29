import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * AddBuildEstimatorFields
 *
 * Extends lead_rfqs to persist founder build-estimator submissions and a
 * `lead_source` tag that distinguishes the capture flow (build_estimator,
 * enterprise_wizard, …). The estimator produces a one-time project cost RANGE
 * (distinct from the enterprise monthly cost), so it gets its own columns.
 *
 * All columns are nullable; existing rows and other RFQ flows are unaffected.
 */
export class AddBuildEstimatorFields1727270700000 implements MigrationInterface {
  name = 'AddBuildEstimatorFields1727270700000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "lead_rfqs"
        ADD COLUMN "lead_source"         VARCHAR(30),
        ADD COLUMN "tech_stack"          VARCHAR(20),
        ADD COLUMN "build_modules"       VARCHAR(200),
        ADD COLUMN "estimated_sprints"   INTEGER,
        ADD COLUMN "estimated_weeks"     INTEGER,
        ADD COLUMN "estimated_cost_low"  NUMERIC(12,2),
        ADD COLUMN "estimated_cost_high" NUMERIC(12,2);
    `);
    await queryRunner.query(`
      ALTER TABLE "lead_rfqs"
        ADD CONSTRAINT "chk_lead_rfqs_tech_stack"
        CHECK ("tech_stack" IS NULL OR "tech_stack" IN ('web', 'flutter', 'fullstack'));
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_lead_rfqs_lead_source" ON "lead_rfqs" ("lead_source");`
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_lead_rfqs_lead_source";`);
    await queryRunner.query(`ALTER TABLE "lead_rfqs" DROP CONSTRAINT IF EXISTS "chk_lead_rfqs_tech_stack";`);
    await queryRunner.query(`
      ALTER TABLE "lead_rfqs"
        DROP COLUMN IF EXISTS "estimated_cost_high",
        DROP COLUMN IF EXISTS "estimated_cost_low",
        DROP COLUMN IF EXISTS "estimated_weeks",
        DROP COLUMN IF EXISTS "estimated_sprints",
        DROP COLUMN IF EXISTS "build_modules",
        DROP COLUMN IF EXISTS "tech_stack",
        DROP COLUMN IF EXISTS "lead_source";
    `);
  }
}
