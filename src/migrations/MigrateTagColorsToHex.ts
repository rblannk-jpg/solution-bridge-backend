import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * MigrateTagColorsToHex
 *
 * Moves `tags.color` from the legacy Bootstrap-style token set
 * ('primary', 'success', …) to arbitrary 6-digit hex values (e.g. '#0284c7')
 * so tags can be rendered as custom-colored pills. Existing token rows are
 * mapped to their previous rendered hex; the default becomes '#0284c7' and a
 * CHECK constraint enforces the `#rrggbb` shape going forward.
 *
 * varchar(50) already comfortably holds a 7-char hex string, so no type change
 * is required.
 */
export class MigrateTagColorsToHex1727271000000 implements MigrationInterface {
  name = 'MigrateTagColorsToHex1727271000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "tags" ALTER COLUMN "color" DROP DEFAULT;`);
    // Convert legacy tokens to the hex they used to render as; leave any value
    // that is already a hex untouched; fall back to the default for unknowns.
    await queryRunner.query(`
      UPDATE "tags" SET "color" = CASE
        WHEN "color" ~* '^#[0-9a-f]{6}$' THEN LOWER("color")
        WHEN "color" = 'primary'   THEN '#667eea'
        WHEN "color" = 'success'   THEN '#10b981'
        WHEN "color" = 'danger'    THEN '#ef4444'
        WHEN "color" = 'warning'   THEN '#f59e0b'
        WHEN "color" = 'info'      THEN '#06b6d4'
        WHEN "color" = 'secondary' THEN '#64748b'
        WHEN "color" = 'rose'      THEN '#f43f5e'
        WHEN "color" = 'purple'    THEN '#a855f7'
        WHEN "color" = 'orange'    THEN '#f97316'
        WHEN "color" = 'teal'      THEN '#14b8a6'
        ELSE '#0284c7'
      END;
    `);
    await queryRunner.query(`ALTER TABLE "tags" ALTER COLUMN "color" SET DEFAULT '#0284c7';`);
    await queryRunner.query(`
      ALTER TABLE "tags"
        ADD CONSTRAINT "chk_tags_color_hex"
        CHECK ("color" ~* '^#[0-9a-f]{6}$');
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "tags" DROP CONSTRAINT IF EXISTS "chk_tags_color_hex";`);
    await queryRunner.query(`ALTER TABLE "tags" ALTER COLUMN "color" DROP DEFAULT;`);
    // Best-effort reverse mapping; any custom hex collapses to 'primary'.
    await queryRunner.query(`
      UPDATE "tags" SET "color" = CASE LOWER("color")
        WHEN '#667eea' THEN 'primary'
        WHEN '#10b981' THEN 'success'
        WHEN '#ef4444' THEN 'danger'
        WHEN '#f59e0b' THEN 'warning'
        WHEN '#06b6d4' THEN 'info'
        WHEN '#64748b' THEN 'secondary'
        WHEN '#f43f5e' THEN 'rose'
        WHEN '#a855f7' THEN 'purple'
        WHEN '#f97316' THEN 'orange'
        WHEN '#14b8a6' THEN 'teal'
        ELSE 'primary'
      END;
    `);
    await queryRunner.query(`ALTER TABLE "tags" ALTER COLUMN "color" SET DEFAULT 'primary';`);
  }
}
