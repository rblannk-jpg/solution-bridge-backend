import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * AddLeadNotes
 *
 * Creates `lead_notes` — a private, staff-only note thread per lead. Notes
 * cascade-delete with their lead. Reuses the shared set_updated_at() trigger
 * function provisioned by InitialPostgresSchema.
 */
export class AddLeadNotes1727271100000 implements MigrationInterface {
  name = 'AddLeadNotes1727271100000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "lead_notes" (
        "id"         BIGSERIAL     PRIMARY KEY,
        "lead_id"    BIGINT        NOT NULL,
        "author"     VARCHAR(150)  NOT NULL,
        "body"       TEXT          NOT NULL,
        "created_at" TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "fk_lead_notes_lead"
          FOREIGN KEY ("lead_id") REFERENCES "lead_rfqs" ("id")
          ON DELETE CASCADE ON UPDATE CASCADE
      );
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_lead_notes_lead_id" ON "lead_notes" ("lead_id");`
    );
    await queryRunner.query(`
      CREATE TRIGGER "trg_lead_notes_updated_at"
      BEFORE UPDATE ON "lead_notes"
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TRIGGER IF EXISTS "trg_lead_notes_updated_at" ON "lead_notes";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "lead_notes";`);
  }
}
