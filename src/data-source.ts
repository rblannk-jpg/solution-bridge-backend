import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { Client, types as pgTypes } from 'pg';

// node-postgres returns BIGINT (int8, OID 20) as a string to avoid precision
// loss beyond 2^53. Our id ranges are far below that, and the entities type
// their PKs as `number`, so parse int8 back into JS numbers for consistency.
pgTypes.setTypeParser(20, (val) => (val === null ? null : Number(val)));
import { ContactMessage } from './entities/ContactMessage';
import { Tag } from './entities/Tag';
import { LeadRfq } from './entities/LeadRfq';
import { LeadNote } from './entities/LeadNote';
import { AdminUser } from './entities/AdminUser';
import { SiteSetting } from './entities/SiteSetting';
import { PageSection } from './entities/PageSection';
import { ServiceItem } from './entities/ServiceItem';
import { PortfolioProject } from './entities/PortfolioProject';
import { TeamMember } from './entities/TeamMember';
import { PricingPlan } from './entities/PricingPlan';
import { Testimonial } from './entities/Testimonial';
import { FaqItem } from './entities/FaqItem';
import { ClientLogo } from './entities/ClientLogo';
import { BlogPost } from './entities/BlogPost';
import { NewsletterSubscriber } from './entities/NewsletterSubscriber';
import { MediaAsset } from './entities/MediaAsset';
import { InitialPostgresSchema1727270400000 } from './migrations/InitialPostgresSchema';
import { ExamPaperManagementSchema1727270500000 } from './migrations/ExamPaperManagementSchema';
import { AddEnterpriseQuoteFields1727270600000 } from './migrations/AddEnterpriseQuoteFields';
import { AddBuildEstimatorFields1727270700000 } from './migrations/AddBuildEstimatorFields';
import { AddHiringSquadFields1727270800000 } from './migrations/AddHiringSquadFields';
import { AddLeadBrandAndStage1727270900000 } from './migrations/AddLeadBrandAndStage';
import { MigrateTagColorsToHex1727271000000 } from './migrations/MigrateTagColorsToHex';
import { AddLeadNotes1727271100000 } from './migrations/AddLeadNotes';
import { AddCmsTables1727271200000 } from './migrations/AddCmsTables';

const {
  DB_HOST = 'localhost',
  DB_PORT = '5432',
  DB_USERNAME = 'postgres',
  DB_PASSWORD = 'postgres',
  DB_DATABASE = 'solutionbridge',
} = process.env;

export const AppDataSource = new DataSource({
  type: 'postgres',
  host: DB_HOST === 'localhost' ? '127.0.0.1' : DB_HOST,
  port: Number(DB_PORT),
  username: DB_USERNAME,
  password: DB_PASSWORD,
  database: DB_DATABASE,
  // Connection-pool size. Defaults to node-postgres' default (10). The
  // integration suite sets DB_POOL_MAX=1 so a BEGIN/ROLLBACK issued between
  // tests wraps every request's queries on the one shared connection.
  extra: { max: Number(process.env.DB_POOL_MAX) || 10 },
  // Schema is owned by explicit, reversible migrations (see src/migrations/).
  synchronize: false,
  migrationsRun: true,
  logging: false,
  entities: [
    ContactMessage,
    Tag,
    LeadRfq,
    LeadNote,
    AdminUser,
    SiteSetting,
    PageSection,
    ServiceItem,
    PortfolioProject,
    TeamMember,
    PricingPlan,
    Testimonial,
    FaqItem,
    ClientLogo,
    BlogPost,
    NewsletterSubscriber,
    MediaAsset,
  ],
  migrations: [
    InitialPostgresSchema1727270400000,
    ExamPaperManagementSchema1727270500000,
    AddEnterpriseQuoteFields1727270600000,
    AddBuildEstimatorFields1727270700000,
    AddHiringSquadFields1727270800000,
    AddLeadBrandAndStage1727270900000,
    MigrateTagColorsToHex1727271000000,
    AddLeadNotes1727271100000,
    AddCmsTables1727271200000,
  ],
});

/**
 * Creates the database if it does not exist yet.
 * On shared hosts (cPanel, Neon, RDS, etc.), the user is not a superuser and cannot
 * connect to the maintenance database ('postgres') — in those environments, the
 * target database is created ahead of time in the control panel.
 *
 * We first test if DB_DATABASE is directly reachable. Only when DB_DATABASE is
 * truly absent do we attempt to connect to the maintenance DB to create it.
 */
export async function ensureDatabaseExists(): Promise<void> {
  const host = DB_HOST === 'localhost' ? '127.0.0.1' : DB_HOST;

  // 1. If target database already exists and user has access, return immediately.
  try {
    const directClient = new Client({
      host,
      port: Number(DB_PORT),
      user: DB_USERNAME,
      password: DB_PASSWORD,
      database: DB_DATABASE,
    });
    await directClient.connect();
    await directClient.end();
    return;
  } catch (err: any) {
    // If error is NOT 'database does not exist' (3D000), let AppDataSource report the issue.
    if (err.code !== '3D000') {
      return;
    }
  }

  // 2. Only if DB_DATABASE was missing, attempt creation via maintenance db (local/docker).
  try {
    const client = new Client({
      host,
      port: Number(DB_PORT),
      user: DB_USERNAME,
      password: DB_PASSWORD,
      database: 'postgres',
    });
    await client.connect();
    const exists = await client.query(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      [DB_DATABASE]
    );
    if (exists.rowCount === 0) {
      await client.query(`CREATE DATABASE "${DB_DATABASE.replace(/"/g, '""')}"`);
    }
    await client.end();
  } catch {
    // Connecting to maintenance db is not permitted on shared hosting; ignore.
  }
}
