import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * InitialPostgresSchema
 *
 * Provisions the baseline relational model for the SolutionBridge platform on
 * PostgreSQL 15+. Establishes the core CRM tables (contact_messages, tags,
 * message_tags), the lead / RFQ pipeline (lead_rfqs), the public offerings
 * catalog (solution_catalog), and the dashboard identity table (admin_users).
 *
 * Conventions enforced (see .claude/rules/code-style.md):
 *   - Tables: plural snake_case. Columns: singular snake_case.
 *   - Primary keys: auto-incrementing BIGINT (BIGSERIAL).
 *   - Foreign keys: <singular_target_table>_id, with explicit CASCADE / SET NULL rules.
 *   - Indexes: idx_<table>_<column>.
 *   - Timestamps: created_at / updated_at as TIMESTAMPTZ, defaulting to now().
 *
 * updated_at is kept current by a shared trigger function so the invariant holds
 * even for raw SQL writes that bypass the ORM.
 */
export class InitialPostgresSchema1727270400000 implements MigrationInterface {
  name = 'InitialPostgresSchema1727270400000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // --- Shared trigger to auto-maintain updated_at on every UPDATE -----------
    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION set_updated_at()
      RETURNS TRIGGER AS $$
      BEGIN
        NEW.updated_at = CURRENT_TIMESTAMP;
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;
    `);

    // --- tags -----------------------------------------------------------------
    await queryRunner.query(`
      CREATE TABLE "tags" (
        "id"         BIGSERIAL     PRIMARY KEY,
        "name"       VARCHAR(100)  NOT NULL,
        "color"      VARCHAR(50)   NOT NULL DEFAULT 'primary',
        "created_at" TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "uq_tags_name" UNIQUE ("name")
      );
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_tags_name" ON "tags" ("name");`
    );
    await queryRunner.query(`
      CREATE TRIGGER "trg_tags_updated_at"
      BEFORE UPDATE ON "tags"
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
    `);

    // --- contact_messages -----------------------------------------------------
    await queryRunner.query(`
      CREATE TABLE "contact_messages" (
        "id"           BIGSERIAL     PRIMARY KEY,
        "name"         VARCHAR(150),
        "email"        VARCHAR(255),
        "phone_number" VARCHAR(50),
        "subject"      VARCHAR(255),
        "message"      TEXT,
        "created_at"   TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at"   TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_contact_messages_email" ON "contact_messages" ("email");`
    );
    await queryRunner.query(
      `CREATE INDEX "idx_contact_messages_created_at" ON "contact_messages" ("created_at");`
    );
    await queryRunner.query(`
      CREATE TRIGGER "trg_contact_messages_updated_at"
      BEFORE UPDATE ON "contact_messages"
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
    `);

    // --- message_tags (join: contact_messages <-> tags) -----------------------
    await queryRunner.query(`
      CREATE TABLE "message_tags" (
        "message_id" BIGINT NOT NULL,
        "tag_id"     BIGINT NOT NULL,
        CONSTRAINT "pk_message_tags" PRIMARY KEY ("message_id", "tag_id"),
        CONSTRAINT "fk_message_tags_message"
          FOREIGN KEY ("message_id") REFERENCES "contact_messages" ("id")
          ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "fk_message_tags_tag"
          FOREIGN KEY ("tag_id") REFERENCES "tags" ("id")
          ON DELETE CASCADE ON UPDATE CASCADE
      );
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_message_tags_message_id" ON "message_tags" ("message_id");`
    );
    await queryRunner.query(
      `CREATE INDEX "idx_message_tags_tag_id" ON "message_tags" ("tag_id");`
    );

    // --- solution_catalog -----------------------------------------------------
    await queryRunner.query(`
      CREATE TABLE "solution_catalog" (
        "id"          BIGSERIAL     PRIMARY KEY,
        "slug"        VARCHAR(200)  NOT NULL,
        "title"       VARCHAR(255)  NOT NULL,
        "category"    VARCHAR(150),
        "summary"     TEXT,
        "description" TEXT,
        "is_active"   BOOLEAN       NOT NULL DEFAULT TRUE,
        "created_at"  TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at"  TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "uq_solution_catalog_slug" UNIQUE ("slug")
      );
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_solution_catalog_slug" ON "solution_catalog" ("slug");`
    );
    await queryRunner.query(
      `CREATE INDEX "idx_solution_catalog_category" ON "solution_catalog" ("category");`
    );
    await queryRunner.query(
      `CREATE INDEX "idx_solution_catalog_is_active" ON "solution_catalog" ("is_active");`
    );
    await queryRunner.query(`
      CREATE TRIGGER "trg_solution_catalog_updated_at"
      BEFORE UPDATE ON "solution_catalog"
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
    `);

    // --- lead_rfqs (request-for-quote pipeline) -------------------------------
    await queryRunner.query(`
      CREATE TABLE "lead_rfqs" (
        "id"           BIGSERIAL     PRIMARY KEY,
        "company_name" VARCHAR(200),
        "contact_name" VARCHAR(150),
        "email"        VARCHAR(255)  NOT NULL,
        "phone_number" VARCHAR(50),
        "solution_id"  BIGINT,
        "requirements" TEXT,
        "budget_range" VARCHAR(100),
        "status"       VARCHAR(50)   NOT NULL DEFAULT 'new',
        "created_at"   TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at"   TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "fk_lead_rfqs_solution"
          FOREIGN KEY ("solution_id") REFERENCES "solution_catalog" ("id")
          ON DELETE SET NULL ON UPDATE CASCADE
      );
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_lead_rfqs_email" ON "lead_rfqs" ("email");`
    );
    await queryRunner.query(
      `CREATE INDEX "idx_lead_rfqs_status" ON "lead_rfqs" ("status");`
    );
    await queryRunner.query(
      `CREATE INDEX "idx_lead_rfqs_solution_id" ON "lead_rfqs" ("solution_id");`
    );
    await queryRunner.query(
      `CREATE INDEX "idx_lead_rfqs_created_at" ON "lead_rfqs" ("created_at");`
    );
    await queryRunner.query(`
      CREATE TRIGGER "trg_lead_rfqs_updated_at"
      BEFORE UPDATE ON "lead_rfqs"
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
    `);

    // --- admin_users ----------------------------------------------------------
    await queryRunner.query(`
      CREATE TABLE "admin_users" (
        "id"            BIGSERIAL     PRIMARY KEY,
        "username"      VARCHAR(100)  NOT NULL,
        "email"         VARCHAR(255),
        "password_hash" VARCHAR(255)  NOT NULL,
        "role"          VARCHAR(50)   NOT NULL DEFAULT 'admin',
        "is_active"     BOOLEAN       NOT NULL DEFAULT TRUE,
        "last_login_at" TIMESTAMPTZ,
        "created_at"    TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at"    TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "uq_admin_users_username" UNIQUE ("username"),
        CONSTRAINT "uq_admin_users_email" UNIQUE ("email")
      );
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_admin_users_username" ON "admin_users" ("username");`
    );
    await queryRunner.query(
      `CREATE INDEX "idx_admin_users_email" ON "admin_users" ("email");`
    );
    await queryRunner.query(`
      CREATE TRIGGER "trg_admin_users_updated_at"
      BEFORE UPDATE ON "admin_users"
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop in reverse dependency order. Dropping a table removes its triggers,
    // indexes and constraints automatically.
    await queryRunner.query(`DROP TABLE IF EXISTS "admin_users";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "lead_rfqs";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "message_tags";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "solution_catalog";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "contact_messages";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "tags";`);
    await queryRunner.query(`DROP FUNCTION IF EXISTS set_updated_at();`);
  }
}
