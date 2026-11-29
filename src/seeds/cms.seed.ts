import 'reflect-metadata';
import 'dotenv/config';
import { DataSource, ObjectLiteral, Repository } from 'typeorm';
import { AppDataSource, ensureDatabaseExists } from '../data-source';
import { SiteSetting } from '../entities/SiteSetting';
import { PageSection } from '../entities/PageSection';
import { ServiceItem } from '../entities/ServiceItem';
import { PortfolioProject } from '../entities/PortfolioProject';
import { TeamMember } from '../entities/TeamMember';
import { PricingPlan } from '../entities/PricingPlan';
import { Testimonial } from '../entities/Testimonial';
import { FaqItem } from '../entities/FaqItem';
import { ClientLogo } from '../entities/ClientLogo';
import { BlogPost } from '../entities/BlogPost';
import {
  CLIENT_LOGOS_SEED,
  FAQS_SEED,
  PAGE_SECTIONS_SEED,
  PRICING_PLANS_SEED,
  PROJECTS_SEED,
  SERVICES_SEED,
  SITE_SETTING_SEED,
  TEAM_MEMBERS_SEED,
  TESTIMONIALS_SEED,
} from './cms-seed-data';
import { BLOG_POSTS_SEED } from './cms-blog-seed-data';

async function seedIfEmpty<T extends ObjectLiteral>(
  repo: Repository<T>,
  rows: Partial<T>[]
): Promise<number> {
  if ((await repo.count()) > 0 || rows.length === 0) return 0;
  await repo.save(rows.map((row) => repo.create(row as T)));
  return rows.length;
}

/**
 * Idempotently seeds all CMS tables with the initial frontend data.
 * Existing rows are never overwritten so edits made in the Admin Panel persist
 * safely across restarts and re-runs.
 */
export async function seedCmsData(dataSource: DataSource = AppDataSource): Promise<void> {
  const settingsRepo = dataSource.getRepository(SiteSetting);
  const existingSetting = await settingsRepo.findOneBy({
    settingKey: SITE_SETTING_SEED.settingKey,
  });
  let insertedSettings = 0;
  if (!existingSetting) {
    await settingsRepo.save(settingsRepo.create(SITE_SETTING_SEED));
    insertedSettings = 1;
  }

  const sectionRepo = dataSource.getRepository(PageSection);
  const existingSections = await sectionRepo.find({
    select: { pageSlug: true, sectionKey: true },
  });
  const existingSectionKeys = new Set(
    existingSections.map((s) => `${s.pageSlug}::${s.sectionKey}`)
  );
  const missingSections = PAGE_SECTIONS_SEED.filter(
    (s) => !existingSectionKeys.has(`${s.pageSlug}::${s.sectionKey}`)
  );
  if (missingSections.length > 0) {
    await sectionRepo.save(missingSections.map((s) => sectionRepo.create(s)));
  }

  const insertedServices = await seedIfEmpty(
    dataSource.getRepository(ServiceItem),
    SERVICES_SEED
  );
  const insertedProjects = await seedIfEmpty(
    dataSource.getRepository(PortfolioProject),
    PROJECTS_SEED
  );
  const insertedTeam = await seedIfEmpty(
    dataSource.getRepository(TeamMember),
    TEAM_MEMBERS_SEED
  );
  const insertedPlans = await seedIfEmpty(
    dataSource.getRepository(PricingPlan),
    PRICING_PLANS_SEED
  );
  const insertedTestimonials = await seedIfEmpty(
    dataSource.getRepository(Testimonial),
    TESTIMONIALS_SEED
  );
  const insertedFaqs = await seedIfEmpty(
    dataSource.getRepository(FaqItem),
    FAQS_SEED
  );
  const insertedClients = await seedIfEmpty(
    dataSource.getRepository(ClientLogo),
    CLIENT_LOGOS_SEED
  );
  const insertedPosts = await seedIfEmpty(
    dataSource.getRepository(BlogPost),
    BLOG_POSTS_SEED
  );

  const totalInserted =
    insertedSettings +
    missingSections.length +
    insertedServices +
    insertedProjects +
    insertedTeam +
    insertedPlans +
    insertedTestimonials +
    insertedFaqs +
    insertedClients +
    insertedPosts;

  if (totalInserted > 0) {
    console.log(`✔ CMS seed inserted ${totalInserted} initial records`);
  }
}

async function runCli(): Promise<void> {
  await ensureDatabaseExists();
  await AppDataSource.initialize();
  try {
    await seedCmsData(AppDataSource);
    console.log('✔ CMS seed completed');
  } finally {
    await AppDataSource.destroy();
  }
}

if (require.main === module) {
  runCli().catch((err) => {
    console.error('CMS seed failed:', err);
    process.exit(1);
  });
}
