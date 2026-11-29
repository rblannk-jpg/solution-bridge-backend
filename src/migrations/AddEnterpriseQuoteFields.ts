import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * AddEnterpriseQuoteFields
 *
 * Extends lead_rfqs to persist structured enterprise-quote inputs and the
 * server-computed quote produced by the multi-step pricing wizard:
 *   - active_users            : scale driver for tier selection
 *   - compliance_standard     : CSV of standards (e.g. 'ISO_27001,FERPA')
 *   - deployment_type         : 'Cloud' | 'On-Premise'
 *   - estimated_tier          : computed tier name (server authoritative)
 *   - estimated_monthly_cost  : computed monthly cost (NULL for custom tier)
 *
 * All columns are nullable so ordinary (non-wizard) RFQ submissions are unaffected.
 */
export class AddEnterpriseQuoteFields1727270600000 implements MigrationInterface {
  name = 'AddEnterpriseQuoteFields1727270600000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "lead_rfqs"
        ADD COLUMN "active_users"           INTEGER,
        ADD COLUMN "compliance_standard"    VARCHAR(100),
        ADD COLUMN "deployment_type"        VARCHAR(20),
        ADD COLUMN "estimated_tier"         VARCHAR(50),
        ADD COLUMN "estimated_monthly_cost" NUMERIC(12,2);
    `);
    await queryRunner.query(`
      ALTER TABLE "lead_rfqs"
        ADD CONSTRAINT "chk_lead_rfqs_deployment_type"
        CHECK ("deployment_type" IS NULL OR "deployment_type" IN ('Cloud', 'On-Premise'));
    `);
    await queryRunner.query(`
      ALTER TABLE "lead_rfqs"
        ADD CONSTRAINT "chk_lead_rfqs_active_users"
        CHECK ("active_users" IS NULL OR "active_users" >= 0);
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_lead_rfqs_deployment_type" ON "lead_rfqs" ("deployment_type");`
    );
    await queryRunner.query(
      `CREATE INDEX "idx_lead_rfqs_estimated_tier" ON "lead_rfqs" ("estimated_tier");`
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_lead_rfqs_estimated_tier";`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_lead_rfqs_deployment_type";`);
    await queryRunner.query(`ALTER TABLE "lead_rfqs" DROP CONSTRAINT IF EXISTS "chk_lead_rfqs_active_users";`);
    await queryRunner.query(`ALTER TABLE "lead_rfqs" DROP CONSTRAINT IF EXISTS "chk_lead_rfqs_deployment_type";`);
    await queryRunner.query(`
      ALTER TABLE "lead_rfqs"
        DROP COLUMN IF EXISTS "estimated_monthly_cost",
        DROP COLUMN IF EXISTS "estimated_tier",
        DROP COLUMN IF EXISTS "deployment_type",
        DROP COLUMN IF EXISTS "compliance_standard",
        DROP COLUMN IF EXISTS "active_users";
    `);
  }
}
