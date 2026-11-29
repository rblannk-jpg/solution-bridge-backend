import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * AddHiringSquadFields
 *
 * Extends lead_rfqs to persist discovery-call bookings from the hiring-squad
 * calculator (lead_source = 'hiring_calculator'). The monthly budget lives in its
 * own column (distinct from enterprise MRR and estimator cost range).
 *
 * All columns nullable; other flows unaffected.
 */
export class AddHiringSquadFields1727270800000 implements MigrationInterface {
  name = 'AddHiringSquadFields1727270800000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "lead_rfqs"
        ADD COLUMN "squad"             VARCHAR(30),
        ADD COLUMN "squad_headcount"   INTEGER,
        ADD COLUMN "commitment_months" INTEGER,
        ADD COLUMN "monthly_budget"    NUMERIC(12,2);
    `);
    await queryRunner.query(`
      ALTER TABLE "lead_rfqs"
        ADD CONSTRAINT "chk_lead_rfqs_squad"
        CHECK ("squad" IS NULL OR "squad" IN ('squad_a', 'squad_b', 'squad_c'));
    `);
    await queryRunner.query(`CREATE INDEX "idx_lead_rfqs_squad" ON "lead_rfqs" ("squad");`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_lead_rfqs_squad";`);
    await queryRunner.query(`ALTER TABLE "lead_rfqs" DROP CONSTRAINT IF EXISTS "chk_lead_rfqs_squad";`);
    await queryRunner.query(`
      ALTER TABLE "lead_rfqs"
        DROP COLUMN IF EXISTS "monthly_budget",
        DROP COLUMN IF EXISTS "commitment_months",
        DROP COLUMN IF EXISTS "squad_headcount",
        DROP COLUMN IF EXISTS "squad";
    `);
  }
}
