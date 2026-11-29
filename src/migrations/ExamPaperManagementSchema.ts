import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * ExamPaperManagementSchema
 *
 * Implements the University Exam Paper Management relational schema from the
 * official spec (Documents/University Exam Paper Management - Db Architecture).
 *
 * Scope — the 12 core entities requested:
 *   core_unit, department, program, course, person, staff, student,
 *   account, role, exam, exam_paper, check_submission
 * plus the support tables required to realize the spec's relationships and to
 * enforce role permissions:
 *   account_role (account↔role M2M), permission, role_permission (RBAC).
 *
 * Adaptations to keep the requested set self-contained (documented deviations
 * from the spec's fuller model):
 *   - `semester` is folded into `exam` as (academic_year, term) instead of a FK.
 *   - `assignment` is folded into `check_submission`: the row carries the
 *     examiner (staff), the Head who assigned it, the examiner who submitted,
 *     and the Head who approved — so the Examiner-vs-Head lifecycle lives here.
 *
 * Conventions (.claude/rules/code-style.md): snake_case tables/columns, UUID PKs
 * via gen_random_uuid() (core in PG13+), explicit FK CASCADE/SET NULL/RESTRICT,
 * idx_<table>_<column> indexes, TIMESTAMPTZ created_at/updated_at.
 *
 * Role permission enforcement (Examiner vs Head) is implemented with DB triggers
 * backed by an account→role→permission lookup, so the rules hold regardless of
 * which service writes the rows.
 */
export class ExamPaperManagementSchema1727270500000 implements MigrationInterface {
  name = 'ExamPaperManagementSchema1727270500000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Shared updated_at trigger (idempotent — also defined by InitialPostgresSchema).
    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION set_updated_at()
      RETURNS TRIGGER AS $$
      BEGIN
        NEW.updated_at = CURRENT_TIMESTAMP;
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;
    `);

    const timestamps = `
      "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    `;

    // ── core_unit (self-referential hierarchy) ────────────────────────────
    await queryRunner.query(`
      CREATE TABLE "core_unit" (
        "unit_id"        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "name"           VARCHAR(255) NOT NULL,
        "type"           VARCHAR(50)  NOT NULL,
        "code"           VARCHAR(50),
        "parent_unit_id" UUID,
        ${timestamps},
        CONSTRAINT "chk_core_unit_type"
          CHECK ("type" IN ('Faculty', 'Institute', 'Center', 'Hall')),
        CONSTRAINT "fk_core_unit_parent"
          FOREIGN KEY ("parent_unit_id") REFERENCES "core_unit" ("unit_id") ON DELETE SET NULL
      );
    `);
    await queryRunner.query(`CREATE INDEX "idx_core_unit_type" ON "core_unit" ("type");`);
    await queryRunner.query(`CREATE INDEX "idx_core_unit_parent_unit_id" ON "core_unit" ("parent_unit_id");`);

    // ── department ────────────────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE "department" (
        "dept_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "unit_id" UUID NOT NULL,
        "name"    VARCHAR(255) NOT NULL,
        "code"    VARCHAR(50),
        ${timestamps},
        CONSTRAINT "fk_department_unit"
          FOREIGN KEY ("unit_id") REFERENCES "core_unit" ("unit_id") ON DELETE CASCADE
      );
    `);
    await queryRunner.query(`CREATE INDEX "idx_department_unit_id" ON "department" ("unit_id");`);

    // ── program ───────────────────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE "program" (
        "program_id"     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "dept_id"        UUID NOT NULL,
        "name"           VARCHAR(255) NOT NULL,
        "level"          VARCHAR(20),
        "mode"           VARCHAR(20),
        "duration_years" INT,
        ${timestamps},
        CONSTRAINT "chk_program_level" CHECK ("level" IN ('Honors', 'Masters', 'Diploma')),
        CONSTRAINT "chk_program_mode"  CHECK ("mode"  IN ('Regular', 'Evening')),
        CONSTRAINT "fk_program_dept"
          FOREIGN KEY ("dept_id") REFERENCES "department" ("dept_id") ON DELETE CASCADE
      );
    `);
    await queryRunner.query(`CREATE INDEX "idx_program_dept_id" ON "program" ("dept_id");`);
    await queryRunner.query(`CREATE INDEX "idx_program_level_mode" ON "program" ("level", "mode");`);

    // ── course ────────────────────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE "course" (
        "course_id"         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "program_id"        UUID NOT NULL,
        "code"              VARCHAR(50) NOT NULL,
        "title"             VARCHAR(255),
        "credits"           INT,
        "semester_offered"  INT,
        ${timestamps},
        CONSTRAINT "uq_course_code" UNIQUE ("code"),
        CONSTRAINT "fk_course_program"
          FOREIGN KEY ("program_id") REFERENCES "program" ("program_id") ON DELETE CASCADE
      );
    `);
    await queryRunner.query(`CREATE INDEX "idx_course_program_id" ON "course" ("program_id");`);

    // ── person (base identity for student / staff / account) ───────────────
    await queryRunner.query(`
      CREATE TABLE "person" (
        "person_id"  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "first_name" VARCHAR(100),
        "last_name"  VARCHAR(100),
        "email"      VARCHAR(255),
        "phone"      VARCHAR(30),
        "dob"        DATE,
        "address"    TEXT,
        ${timestamps},
        CONSTRAINT "uq_person_email" UNIQUE ("email")
      );
    `);
    await queryRunner.query(`CREATE INDEX "idx_person_email" ON "person" ("email");`);

    // ── student ───────────────────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE "student" (
        "student_id"       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "person_id"        UUID NOT NULL,
        "registration_no"  VARCHAR(50) NOT NULL,
        "admission_year"   INT,
        "program_id"       UUID,
        "current_semester" INT,
        "status"           VARCHAR(20) NOT NULL DEFAULT 'Active',
        ${timestamps},
        CONSTRAINT "uq_student_registration_no" UNIQUE ("registration_no"),
        CONSTRAINT "chk_student_status" CHECK ("status" IN ('Active', 'Graduated', 'Withdrawn')),
        CONSTRAINT "fk_student_person"
          FOREIGN KEY ("person_id") REFERENCES "person" ("person_id") ON DELETE CASCADE,
        CONSTRAINT "fk_student_program"
          FOREIGN KEY ("program_id") REFERENCES "program" ("program_id") ON DELETE SET NULL
      );
    `);
    await queryRunner.query(`CREATE INDEX "idx_student_registration_no" ON "student" ("registration_no");`);
    await queryRunner.query(`CREATE INDEX "idx_student_program_id" ON "student" ("program_id");`);

    // ── staff ─────────────────────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE "staff" (
        "staff_id"     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "person_id"    UUID NOT NULL,
        "employee_no"  VARCHAR(50) NOT NULL,
        "designation"  VARCHAR(100),
        "dept_id"      UUID,
        "join_date"    DATE,
        "is_academic"  BOOLEAN NOT NULL DEFAULT TRUE,
        ${timestamps},
        CONSTRAINT "uq_staff_employee_no" UNIQUE ("employee_no"),
        CONSTRAINT "fk_staff_person"
          FOREIGN KEY ("person_id") REFERENCES "person" ("person_id") ON DELETE CASCADE,
        CONSTRAINT "fk_staff_dept"
          FOREIGN KEY ("dept_id") REFERENCES "department" ("dept_id") ON DELETE SET NULL
      );
    `);
    await queryRunner.query(`CREATE INDEX "idx_staff_employee_no" ON "staff" ("employee_no");`);
    await queryRunner.query(`CREATE INDEX "idx_staff_dept_designation" ON "staff" ("dept_id", "designation");`);

    // ── account ───────────────────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE "account" (
        "account_id"     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "person_id"      UUID NOT NULL,
        "username"       VARCHAR(100) NOT NULL,
        "password_hash"  VARCHAR(255) NOT NULL,
        "salt"           VARCHAR(64),
        "email_verified" BOOLEAN NOT NULL DEFAULT FALSE,
        "is_active"      BOOLEAN NOT NULL DEFAULT TRUE,
        "last_login"     TIMESTAMPTZ,
        ${timestamps},
        CONSTRAINT "uq_account_username" UNIQUE ("username"),
        CONSTRAINT "fk_account_person"
          FOREIGN KEY ("person_id") REFERENCES "person" ("person_id") ON DELETE CASCADE
      );
    `);
    await queryRunner.query(`CREATE INDEX "idx_account_username" ON "account" ("username");`);

    // ── role (integer identity per spec) ──────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE "role" (
        "role_id"     INT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
        "name"        VARCHAR(50) NOT NULL,
        "description" TEXT,
        CONSTRAINT "uq_role_name" UNIQUE ("name")
      );
    `);

    // ── permission + role_permission (RBAC for enforcement) ───────────────
    await queryRunner.query(`
      CREATE TABLE "permission" (
        "permission_id" INT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
        "code"          VARCHAR(64) NOT NULL,
        "description"   TEXT,
        CONSTRAINT "uq_permission_code" UNIQUE ("code")
      );
    `);
    await queryRunner.query(`
      CREATE TABLE "role_permission" (
        "role_id"       INT NOT NULL,
        "permission_id" INT NOT NULL,
        CONSTRAINT "pk_role_permission" PRIMARY KEY ("role_id", "permission_id"),
        CONSTRAINT "fk_role_permission_role"
          FOREIGN KEY ("role_id") REFERENCES "role" ("role_id") ON DELETE CASCADE,
        CONSTRAINT "fk_role_permission_permission"
          FOREIGN KEY ("permission_id") REFERENCES "permission" ("permission_id") ON DELETE CASCADE
      );
    `);

    // ── account_role (account↔role M2M) ───────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE "account_role" (
        "account_role_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "account_id"      UUID NOT NULL,
        "role_id"         INT  NOT NULL,
        "assigned_at"     TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "assigned_by"     UUID,
        CONSTRAINT "uq_account_role" UNIQUE ("account_id", "role_id"),
        CONSTRAINT "fk_account_role_account"
          FOREIGN KEY ("account_id") REFERENCES "account" ("account_id") ON DELETE CASCADE,
        CONSTRAINT "fk_account_role_role"
          FOREIGN KEY ("role_id") REFERENCES "role" ("role_id") ON DELETE CASCADE,
        CONSTRAINT "fk_account_role_assigned_by"
          FOREIGN KEY ("assigned_by") REFERENCES "account" ("account_id") ON DELETE SET NULL
      );
    `);
    await queryRunner.query(`CREATE INDEX "idx_account_role_account_id" ON "account_role" ("account_id");`);
    await queryRunner.query(`CREATE INDEX "idx_account_role_role_id" ON "account_role" ("role_id");`);

    // ── exam (semester folded in as academic_year + term) ─────────────────
    await queryRunner.query(`
      CREATE TABLE "exam" (
        "exam_id"       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "program_id"    UUID NOT NULL,
        "academic_year" INT NOT NULL,
        "term"          VARCHAR(20),
        "exam_type"     VARCHAR(20) NOT NULL DEFAULT 'Semester',
        "start_date"    DATE,
        "end_date"      DATE,
        "published"     BOOLEAN NOT NULL DEFAULT FALSE,
        ${timestamps},
        CONSTRAINT "chk_exam_type" CHECK ("exam_type" IN ('Semester', 'Yearly')),
        CONSTRAINT "uq_exam_program_year_term_type"
          UNIQUE ("program_id", "academic_year", "term", "exam_type"),
        CONSTRAINT "fk_exam_program"
          FOREIGN KEY ("program_id") REFERENCES "program" ("program_id") ON DELETE CASCADE
      );
    `);
    await queryRunner.query(`CREATE INDEX "idx_exam_program_year" ON "exam" ("program_id", "academic_year");`);

    // ── exam_paper (unique per exam+course) ───────────────────────────────
    await queryRunner.query(`
      CREATE TABLE "exam_paper" (
        "exampaper_id"     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "exam_id"          UUID NOT NULL,
        "course_id"        UUID NOT NULL,
        "paper_code"       VARCHAR(50),
        "total_marks"      INT,
        "answer_book_type" VARCHAR(50),
        ${timestamps},
        CONSTRAINT "uq_exam_paper_exam_course" UNIQUE ("exam_id", "course_id"),
        CONSTRAINT "fk_exam_paper_exam"
          FOREIGN KEY ("exam_id") REFERENCES "exam" ("exam_id") ON DELETE CASCADE,
        CONSTRAINT "fk_exam_paper_course"
          FOREIGN KEY ("course_id") REFERENCES "course" ("course_id") ON DELETE RESTRICT
      );
    `);
    await queryRunner.query(`CREATE INDEX "idx_exam_paper_exam_id" ON "exam_paper" ("exam_id");`);

    // ── check_submission (assignment + checking lifecycle) ────────────────
    await queryRunner.query(`
      CREATE TABLE "check_submission" (
        "submission_id"          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "exampaper_id"           UUID NOT NULL,
        "examiner_staff_id"      UUID NOT NULL,
        "assigned_by_account_id" UUID,
        "submitted_by_account_id" UUID,
        "approved_by_account_id" UUID,
        "role_assigned"          VARCHAR(50) NOT NULL DEFAULT 'Checker',
        "checked_count"          INT,
        "marks_submitted"        JSONB,
        "status"                 VARCHAR(20) NOT NULL DEFAULT 'Assigned',
        "remarks"                TEXT,
        "assigned_at"            TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "submitted_at"           TIMESTAMPTZ,
        "approved_at"            TIMESTAMPTZ,
        ${timestamps},
        CONSTRAINT "chk_check_submission_status"
          CHECK ("status" IN ('Assigned', 'Accepted', 'Submitted', 'Approved', 'Rejected')),
        CONSTRAINT "uq_check_submission_paper_examiner"
          UNIQUE ("exampaper_id", "examiner_staff_id"),
        CONSTRAINT "fk_check_submission_paper"
          FOREIGN KEY ("exampaper_id") REFERENCES "exam_paper" ("exampaper_id") ON DELETE CASCADE,
        CONSTRAINT "fk_check_submission_examiner"
          FOREIGN KEY ("examiner_staff_id") REFERENCES "staff" ("staff_id") ON DELETE RESTRICT,
        CONSTRAINT "fk_check_submission_assigned_by"
          FOREIGN KEY ("assigned_by_account_id") REFERENCES "account" ("account_id") ON DELETE SET NULL,
        CONSTRAINT "fk_check_submission_submitted_by"
          FOREIGN KEY ("submitted_by_account_id") REFERENCES "account" ("account_id") ON DELETE SET NULL,
        CONSTRAINT "fk_check_submission_approved_by"
          FOREIGN KEY ("approved_by_account_id") REFERENCES "account" ("account_id") ON DELETE SET NULL
      );
    `);
    await queryRunner.query(`CREATE INDEX "idx_check_submission_exampaper_id" ON "check_submission" ("exampaper_id");`);
    await queryRunner.query(`CREATE INDEX "idx_check_submission_examiner_staff_id" ON "check_submission" ("examiner_staff_id");`);

    // ── updated_at triggers ───────────────────────────────────────────────
    for (const table of [
      'core_unit', 'department', 'program', 'course', 'person', 'student',
      'staff', 'account', 'exam', 'exam_paper', 'check_submission',
    ]) {
      await queryRunner.query(`
        CREATE TRIGGER "trg_${table}_updated_at"
        BEFORE UPDATE ON "${table}"
        FOR EACH ROW EXECUTE FUNCTION set_updated_at();
      `);
    }

    // ── RBAC seed: roles, permissions, and mappings ───────────────────────
    await queryRunner.query(`
      INSERT INTO "role" ("name", "description") VALUES
        ('HEAD',      'Head of department / exam controller — assigns and approves paper checking'),
        ('EXAMINER',  'Academic staff who checks exam papers and submits results'),
        ('OFFICER',   'Administrative officer'),
        ('ADMIN',     'System administrator'),
        ('PROFESSOR', 'Professor (academic)');
    `);
    await queryRunner.query(`
      INSERT INTO "permission" ("code", "description") VALUES
        ('ASSIGN_EXAM_PAPER', 'Create a paper-checking assignment for an examiner'),
        ('SUBMIT_CHECK',      'Submit a completed paper check'),
        ('APPROVE_CHECK',     'Approve a submitted paper check'),
        ('MANAGE_USERS',      'Manage accounts and role assignments');
    `);
    // HEAD → assign + approve + manage; EXAMINER → submit.
    await queryRunner.query(`
      INSERT INTO "role_permission" ("role_id", "permission_id")
      SELECT r."role_id", p."permission_id"
      FROM "role" r JOIN "permission" p ON TRUE
      WHERE (r."name" = 'HEAD'     AND p."code" IN ('ASSIGN_EXAM_PAPER', 'APPROVE_CHECK', 'MANAGE_USERS'))
         OR (r."name" = 'EXAMINER' AND p."code" IN ('SUBMIT_CHECK'))
         OR (r."name" = 'ADMIN'    AND p."code" IN ('ASSIGN_EXAM_PAPER', 'APPROVE_CHECK', 'MANAGE_USERS', 'SUBMIT_CHECK'));
    `);

    // ── Permission lookup helper ──────────────────────────────────────────
    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION account_has_permission(p_account_id UUID, p_code TEXT)
      RETURNS BOOLEAN AS $$
        SELECT EXISTS (
          SELECT 1
          FROM account_role ar
          JOIN role_permission rp ON rp.role_id = ar.role_id
          JOIN permission pm ON pm.permission_id = rp.permission_id
          WHERE ar.account_id = p_account_id AND pm.code = p_code
        );
      $$ LANGUAGE sql STABLE;
    `);

    // ── Examiner vs Head enforcement on check_submission ──────────────────
    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION enforce_exam_role_permissions()
      RETURNS TRIGGER AS $$
      DECLARE
        v_is_academic BOOLEAN;
      BEGIN
        -- Assignment authorship (INSERT only): only a Head may create one, and
        -- the examiner must be academic staff.
        IF (TG_OP = 'INSERT') THEN
          IF NEW.assigned_by_account_id IS NULL
             OR NOT account_has_permission(NEW.assigned_by_account_id, 'ASSIGN_EXAM_PAPER') THEN
            RAISE EXCEPTION
              'Permission denied: assigning account % lacks ASSIGN_EXAM_PAPER (Head role required)',
              NEW.assigned_by_account_id USING ERRCODE = 'insufficient_privilege';
          END IF;
          SELECT is_academic INTO v_is_academic FROM staff WHERE staff_id = NEW.examiner_staff_id;
          IF v_is_academic IS DISTINCT FROM TRUE THEN
            RAISE EXCEPTION
              'Examiner staff % must be academic to be assigned paper checking', NEW.examiner_staff_id
              USING ERRCODE = 'check_violation';
          END IF;
        END IF;

        -- Invariants enforced on INSERT and UPDATE (actor-based, not transition-
        -- based, so the role rule cannot be bypassed by editing a settled row):

        -- Whoever is recorded as submitter must be an Examiner (SUBMIT_CHECK).
        IF NEW.submitted_by_account_id IS NOT NULL
           AND NOT account_has_permission(NEW.submitted_by_account_id, 'SUBMIT_CHECK') THEN
          RAISE EXCEPTION
            'Permission denied: submitting account % lacks SUBMIT_CHECK (Examiner role required)',
            NEW.submitted_by_account_id USING ERRCODE = 'insufficient_privilege';
        END IF;

        -- Whoever is recorded as approver must be a Head (APPROVE_CHECK).
        IF NEW.approved_by_account_id IS NOT NULL
           AND NOT account_has_permission(NEW.approved_by_account_id, 'APPROVE_CHECK') THEN
          RAISE EXCEPTION
            'Permission denied: approving account % lacks APPROVE_CHECK (Head role required)',
            NEW.approved_by_account_id USING ERRCODE = 'insufficient_privilege';
        END IF;

        -- Reaching a status requires the corresponding actor to be recorded.
        IF NEW.status = 'Submitted' AND NEW.submitted_by_account_id IS NULL THEN
          RAISE EXCEPTION 'A Submitted check must record submitted_by_account_id (Examiner)'
            USING ERRCODE = 'check_violation';
        END IF;
        IF NEW.status = 'Approved' AND NEW.approved_by_account_id IS NULL THEN
          RAISE EXCEPTION 'An Approved check must record approved_by_account_id (Head)'
            USING ERRCODE = 'check_violation';
        END IF;

        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;
    `);
    await queryRunner.query(`
      CREATE TRIGGER "trg_check_submission_role_enforcement"
      BEFORE INSERT OR UPDATE ON "check_submission"
      FOR EACH ROW EXECUTE FUNCTION enforce_exam_role_permissions();
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TRIGGER IF EXISTS "trg_check_submission_role_enforcement" ON "check_submission";`);
    await queryRunner.query(`DROP FUNCTION IF EXISTS enforce_exam_role_permissions();`);
    await queryRunner.query(`DROP FUNCTION IF EXISTS account_has_permission(UUID, TEXT);`);

    // Drop in reverse dependency order.
    await queryRunner.query(`DROP TABLE IF EXISTS "check_submission";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "exam_paper";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "exam";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "account_role";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "role_permission";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "permission";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "role";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "account";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "staff";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "student";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "person";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "course";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "program";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "department";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "core_unit";`);
  }
}
