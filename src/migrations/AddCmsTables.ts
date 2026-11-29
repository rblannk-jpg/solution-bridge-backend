import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * AddCmsTables
 *
 * Provisions the 12 CMS, media, and newsletter tables so the Admin Panel can
 * manage 100% of frontend content without altering frontend layout or UI.
 * Reuses the shared `set_updated_at()` trigger function created by
 * InitialPostgresSchema.
 */
export class AddCmsTables1727271200000 implements MigrationInterface {
  name = 'AddCmsTables1727271200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // --- site_settings --------------------------------------------------------
    await queryRunner.query(`
      CREATE TABLE "site_settings" (
        "id"                BIGSERIAL     PRIMARY KEY,
        "setting_key"       VARCHAR(50)   NOT NULL DEFAULT 'default',
        "company_name"      VARCHAR(150)  NOT NULL,
        "legal_name"        VARCHAR(200)  NOT NULL,
        "tagline"           VARCHAR(300)  NOT NULL,
        "email"             VARCHAR(255)  NOT NULL,
        "phone"             VARCHAR(60)   NOT NULL,
        "phone_href"        VARCHAR(80)   NOT NULL,
        "whatsapp"          VARCHAR(255)  NOT NULL,
        "address"           VARCHAR(300)  NOT NULL,
        "address_short"     VARCHAR(150)  NOT NULL,
        "website"           VARCHAR(255)  NOT NULL,
        "logo_header_url"   VARCHAR(500)  NOT NULL,
        "logo_footer_url"   VARCHAR(500)  NOT NULL,
        "footer_about_text" TEXT          NOT NULL,
        "map_embed_url"     TEXT          NOT NULL,
        "copyright_text"    VARCHAR(300)  NOT NULL,
        "working_hours"     JSONB         NOT NULL DEFAULT '{}'::jsonb,
        "socials"           JSONB         NOT NULL DEFAULT '[]'::jsonb,
        "nav_items"         JSONB         NOT NULL DEFAULT '[]'::jsonb,
        "footer_services"   JSONB         NOT NULL DEFAULT '[]'::jsonb,
        "code_window"       JSONB         NOT NULL DEFAULT '{}'::jsonb,
        "created_at"        TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at"        TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "uq_site_settings_setting_key" UNIQUE ("setting_key")
      );
    `);
    await queryRunner.query(`
      CREATE TRIGGER "trg_site_settings_updated_at"
      BEFORE UPDATE ON "site_settings"
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
    `);

    // --- page_sections --------------------------------------------------------
    await queryRunner.query(`
      CREATE TABLE "page_sections" (
        "id"              BIGSERIAL     PRIMARY KEY,
        "page_slug"       VARCHAR(80)   NOT NULL,
        "section_key"     VARCHAR(80)   NOT NULL,
        "eyebrow"         VARCHAR(150),
        "title"           VARCHAR(300),
        "subtitle"        TEXT,
        "cta_primary"     JSONB,
        "cta_secondary"   JSONB,
        "seo_title"       VARCHAR(200),
        "seo_description" TEXT,
        "seo_path"        VARCHAR(150),
        "extra_json"      JSONB,
        "sort_order"      INT           NOT NULL DEFAULT 0,
        "is_visible"      BOOLEAN       NOT NULL DEFAULT TRUE,
        "created_at"      TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at"      TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "uq_page_sections_page_section" UNIQUE ("page_slug", "section_key")
      );
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_page_sections_page_slug" ON "page_sections" ("page_slug");`
    );
    await queryRunner.query(`
      CREATE TRIGGER "trg_page_sections_updated_at"
      BEFORE UPDATE ON "page_sections"
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
    `);

    // --- service_items --------------------------------------------------------
    await queryRunner.query(`
      CREATE TABLE "service_items" (
        "id"            BIGSERIAL     PRIMARY KEY,
        "slug"          VARCHAR(120)  NOT NULL,
        "icon"          VARCHAR(100)  NOT NULL,
        "title"         VARCHAR(200)  NOT NULL,
        "short_text"    TEXT          NOT NULL,
        "full_text"     TEXT          NOT NULL,
        "includes_json" JSONB         NOT NULL DEFAULT '[]'::jsonb,
        "chips_json"    JSONB         NOT NULL DEFAULT '[]'::jsonb,
        "show_on_home"  BOOLEAN       NOT NULL DEFAULT TRUE,
        "sort_order"    INT           NOT NULL DEFAULT 0,
        "is_active"     BOOLEAN       NOT NULL DEFAULT TRUE,
        "created_at"    TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at"    TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "uq_service_items_slug" UNIQUE ("slug")
      );
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_service_items_sort_order" ON "service_items" ("sort_order");`
    );
    await queryRunner.query(`
      CREATE TRIGGER "trg_service_items_updated_at"
      BEFORE UPDATE ON "service_items"
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
    `);

    // --- portfolio_projects ---------------------------------------------------
    await queryRunner.query(`
      CREATE TABLE "portfolio_projects" (
        "id"            BIGSERIAL     PRIMARY KEY,
        "title"         VARCHAR(200)  NOT NULL,
        "category"      VARCHAR(100)  NOT NULL,
        "category_slug" VARCHAR(100)  NOT NULL,
        "text"          TEXT          NOT NULL,
        "image_url"     VARCHAR(500)  NOT NULL,
        "tags_json"     JSONB         NOT NULL DEFAULT '[]'::jsonb,
        "project_url"   VARCHAR(500),
        "show_on_home"  BOOLEAN       NOT NULL DEFAULT TRUE,
        "sort_order"    INT           NOT NULL DEFAULT 0,
        "is_active"     BOOLEAN       NOT NULL DEFAULT TRUE,
        "created_at"    TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at"    TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_portfolio_projects_category_slug" ON "portfolio_projects" ("category_slug");`
    );
    await queryRunner.query(
      `CREATE INDEX "idx_portfolio_projects_sort_order" ON "portfolio_projects" ("sort_order");`
    );
    await queryRunner.query(`
      CREATE TRIGGER "trg_portfolio_projects_updated_at"
      BEFORE UPDATE ON "portfolio_projects"
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
    `);

    // --- team_members ---------------------------------------------------------
    await queryRunner.query(`
      CREATE TABLE "team_members" (
        "id"           BIGSERIAL     PRIMARY KEY,
        "name"         VARCHAR(150)  NOT NULL,
        "role"         VARCHAR(150)  NOT NULL,
        "description"  TEXT          NOT NULL,
        "image_url"    VARCHAR(500)  NOT NULL,
        "facebook_url" VARCHAR(500),
        "twitter_url"  VARCHAR(500),
        "linkedin_url" VARCHAR(500),
        "sort_order"   INT           NOT NULL DEFAULT 0,
        "is_active"    BOOLEAN       NOT NULL DEFAULT TRUE,
        "created_at"   TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at"   TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_team_members_sort_order" ON "team_members" ("sort_order");`
    );
    await queryRunner.query(`
      CREATE TRIGGER "trg_team_members_updated_at"
      BEFORE UPDATE ON "team_members"
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
    `);

    // --- pricing_plans --------------------------------------------------------
    await queryRunner.query(`
      CREATE TABLE "pricing_plans" (
        "id"            BIGSERIAL     PRIMARY KEY,
        "name"          VARCHAR(120)  NOT NULL,
        "price"         VARCHAR(80)   NOT NULL,
        "period"        VARCHAR(80)   NOT NULL,
        "tagline"       TEXT          NOT NULL,
        "features_json" JSONB         NOT NULL DEFAULT '[]'::jsonb,
        "popular"       BOOLEAN       NOT NULL DEFAULT FALSE,
        "cta_text"      VARCHAR(100)  NOT NULL,
        "cta_link"      VARCHAR(255)  NOT NULL DEFAULT '/messageUs',
        "sort_order"    INT           NOT NULL DEFAULT 0,
        "is_active"     BOOLEAN       NOT NULL DEFAULT TRUE,
        "created_at"    TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at"    TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_pricing_plans_sort_order" ON "pricing_plans" ("sort_order");`
    );
    await queryRunner.query(`
      CREATE TRIGGER "trg_pricing_plans_updated_at"
      BEFORE UPDATE ON "pricing_plans"
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
    `);

    // --- testimonials ---------------------------------------------------------
    await queryRunner.query(`
      CREATE TABLE "testimonials" (
        "id"         BIGSERIAL     PRIMARY KEY,
        "name"       VARCHAR(150)  NOT NULL,
        "role"       VARCHAR(150)  NOT NULL,
        "avatar_url" VARCHAR(500)  NOT NULL,
        "quote"      TEXT          NOT NULL,
        "rating"     INT           NOT NULL DEFAULT 5,
        "sort_order" INT           NOT NULL DEFAULT 0,
        "is_active"  BOOLEAN       NOT NULL DEFAULT TRUE,
        "created_at" TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "chk_testimonials_rating" CHECK ("rating" BETWEEN 1 AND 5)
      );
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_testimonials_sort_order" ON "testimonials" ("sort_order");`
    );
    await queryRunner.query(`
      CREATE TRIGGER "trg_testimonials_updated_at"
      BEFORE UPDATE ON "testimonials"
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
    `);

    // --- faq_items ------------------------------------------------------------
    await queryRunner.query(`
      CREATE TABLE "faq_items" (
        "id"         BIGSERIAL     PRIMARY KEY,
        "question"   VARCHAR(300)  NOT NULL,
        "answer"     TEXT          NOT NULL,
        "sort_order" INT           NOT NULL DEFAULT 0,
        "is_active"  BOOLEAN       NOT NULL DEFAULT TRUE,
        "created_at" TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_faq_items_sort_order" ON "faq_items" ("sort_order");`
    );
    await queryRunner.query(`
      CREATE TRIGGER "trg_faq_items_updated_at"
      BEFORE UPDATE ON "faq_items"
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
    `);

    // --- client_logos ---------------------------------------------------------
    await queryRunner.query(`
      CREATE TABLE "client_logos" (
        "id"         BIGSERIAL     PRIMARY KEY,
        "name"       VARCHAR(150)  NOT NULL,
        "image_url"  VARCHAR(500)  NOT NULL,
        "sort_order" INT           NOT NULL DEFAULT 0,
        "is_active"  BOOLEAN       NOT NULL DEFAULT TRUE,
        "created_at" TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_client_logos_sort_order" ON "client_logos" ("sort_order");`
    );
    await queryRunner.query(`
      CREATE TRIGGER "trg_client_logos_updated_at"
      BEFORE UPDATE ON "client_logos"
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
    `);

    // --- blog_posts -----------------------------------------------------------
    await queryRunner.query(`
      CREATE TABLE "blog_posts" (
        "id"             BIGSERIAL     PRIMARY KEY,
        "slug"           VARCHAR(200)  NOT NULL,
        "title"          VARCHAR(300)  NOT NULL,
        "summary"        TEXT          NOT NULL,
        "content_html"   TEXT          NOT NULL,
        "category"       VARCHAR(120)  NOT NULL,
        "category_slug"  VARCHAR(120)  NOT NULL,
        "tags_json"      JSONB         NOT NULL DEFAULT '[]'::jsonb,
        "display_date"   VARCHAR(60)   NOT NULL,
        "date_time_attr" VARCHAR(30)   NOT NULL,
        "read_time"      VARCHAR(40)   NOT NULL,
        "author"         VARCHAR(150)  NOT NULL,
        "author_role"    VARCHAR(150)  NOT NULL,
        "image_url"      VARCHAR(500)  NOT NULL,
        "gradient"       VARCHAR(255)  NOT NULL,
        "icon"           VARCHAR(40)   NOT NULL,
        "is_published"   BOOLEAN       NOT NULL DEFAULT TRUE,
        "sort_order"     INT           NOT NULL DEFAULT 0,
        "created_at"     TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at"     TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "uq_blog_posts_slug" UNIQUE ("slug")
      );
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_blog_posts_category_slug" ON "blog_posts" ("category_slug");`
    );
    await queryRunner.query(
      `CREATE INDEX "idx_blog_posts_is_published" ON "blog_posts" ("is_published");`
    );
    await queryRunner.query(
      `CREATE INDEX "idx_blog_posts_sort_order" ON "blog_posts" ("sort_order");`
    );
    await queryRunner.query(`
      CREATE TRIGGER "trg_blog_posts_updated_at"
      BEFORE UPDATE ON "blog_posts"
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
    `);

    // --- newsletter_subscribers -----------------------------------------------
    await queryRunner.query(`
      CREATE TABLE "newsletter_subscribers" (
        "id"            BIGSERIAL     PRIMARY KEY,
        "email"         VARCHAR(255)  NOT NULL,
        "status"        VARCHAR(30)   NOT NULL DEFAULT 'subscribed',
        "subscribed_at" TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "created_at"    TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at"    TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "uq_newsletter_subscribers_email" UNIQUE ("email")
      );
    `);
    await queryRunner.query(`
      CREATE TRIGGER "trg_newsletter_subscribers_updated_at"
      BEFORE UPDATE ON "newsletter_subscribers"
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
    `);

    // --- media_assets ---------------------------------------------------------
    await queryRunner.query(`
      CREATE TABLE "media_assets" (
        "id"            BIGSERIAL     PRIMARY KEY,
        "filename"      VARCHAR(255)  NOT NULL,
        "original_name" VARCHAR(255)  NOT NULL,
        "mime_type"     VARCHAR(120)  NOT NULL,
        "size_bytes"    INT           NOT NULL,
        "url"           VARCHAR(500)  NOT NULL,
        "folder"        VARCHAR(100)  NOT NULL DEFAULT 'general',
        "created_at"    TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at"    TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "uq_media_assets_filename" UNIQUE ("filename")
      );
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_media_assets_folder" ON "media_assets" ("folder");`
    );
    await queryRunner.query(`
      CREATE TRIGGER "trg_media_assets_updated_at"
      BEFORE UPDATE ON "media_assets"
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const tables = [
      'media_assets',
      'newsletter_subscribers',
      'blog_posts',
      'client_logos',
      'faq_items',
      'testimonials',
      'pricing_plans',
      'team_members',
      'portfolio_projects',
      'service_items',
      'page_sections',
      'site_settings',
    ];
    for (const table of tables) {
      await queryRunner.query(`DROP TRIGGER IF EXISTS "trg_${table}_updated_at" ON "${table}";`);
      await queryRunner.query(`DROP TABLE IF EXISTS "${table}";`);
    }
  }
}
