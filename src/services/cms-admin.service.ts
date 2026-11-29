import { EntityTarget, ObjectLiteral } from 'typeorm';
import sanitizeHtml from 'sanitize-html';
import { AppDataSource } from '../data-source';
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
import { NewsletterSubscriber } from '../entities/NewsletterSubscriber';
import { NotFoundError } from '../errors/AppError';
import type { UpdatePageSectionDTO, UpdateSiteSettingsDTO } from '../dto/cms.dto';

export type CmsResourceKey =
  | 'services'
  | 'projects'
  | 'team'
  | 'pricing'
  | 'testimonials'
  | 'faqs'
  | 'clients'
  | 'blog';

interface OrderedCmsEntity extends ObjectLiteral {
  id: number;
  sortOrder: number;
}

const RESOURCE_ENTITIES: Record<CmsResourceKey, EntityTarget<OrderedCmsEntity>> = {
  services: ServiceItem,
  projects: PortfolioProject,
  team: TeamMember,
  pricing: PricingPlan,
  testimonials: Testimonial,
  faqs: FaqItem,
  clients: ClientLogo,
  blog: BlogPost,
};

function escapeCsvCell(raw: string): string {
  // Guard against spreadsheet formula injection (=, +, -, @) before CSV quoting.
  const safe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

function sanitizeBlogHtml(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: [
      'p', 'br', 'hr', 'strong', 'b', 'em', 'i', 'u', 's',
      'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
      'ul', 'ol', 'li', 'blockquote', 'pre', 'code', 'a', 'img', 'span',
    ],
    allowedAttributes: {
      a: ['href', 'name', 'target', 'rel'],
      img: ['src', 'alt', 'title'],
    },
    allowedSchemes: ['http', 'https', 'mailto'],
    allowedSchemesAppliedToAttributes: ['href', 'src'],
    allowProtocolRelative: false,
  });
}

function sanitizeResourcePayload(
  resource: CmsResourceKey,
  payload: Record<string, unknown>
): Record<string, unknown> {
  if (resource === 'blog' && typeof payload.contentHtml === 'string') {
    return { ...payload, contentHtml: sanitizeBlogHtml(payload.contentHtml) };
  }
  return payload;
}

export class CmsAdminService {
  async getSettings(): Promise<SiteSetting> {
    const repo = AppDataSource.getRepository(SiteSetting);
    const settings = await repo.findOne({ where: { settingKey: 'default' } });
    if (!settings) {
      throw new NotFoundError('Site settings record not found');
    }
    return settings;
  }

  async updateSettings(dto: UpdateSiteSettingsDTO): Promise<SiteSetting> {
    const repo = AppDataSource.getRepository(SiteSetting);
    const settings = await repo.findOne({ where: { settingKey: 'default' } });
    if (!settings) {
      throw new NotFoundError('Site settings record not found');
    }
    Object.assign(settings, dto);
    return repo.save(settings);
  }

  async listPages(): Promise<Record<string, PageSection[]>> {
    const sections = await AppDataSource.getRepository(PageSection).find({
      order: { pageSlug: 'ASC', sortOrder: 'ASC', id: 'ASC' },
    });
    const grouped: Record<string, PageSection[]> = {};
    for (const section of sections) {
      if (!grouped[section.pageSlug]) {
        grouped[section.pageSlug] = [];
      }
      grouped[section.pageSlug].push(section);
    }
    return grouped;
  }

  async updatePageSection(
    pageSlug: string,
    sectionKey: string,
    dto: UpdatePageSectionDTO
  ): Promise<PageSection> {
    const repo = AppDataSource.getRepository(PageSection);
    const section = await repo.findOne({ where: { pageSlug, sectionKey } });
    if (!section) {
      throw new NotFoundError(`Section "${pageSlug}/${sectionKey}" not found`);
    }
    Object.assign(section, dto);
    return repo.save(section);
  }

  async listResource(resource: CmsResourceKey): Promise<OrderedCmsEntity[]> {
    const repo = AppDataSource.getRepository(RESOURCE_ENTITIES[resource]);
    return repo.find({ order: { sortOrder: 'ASC', id: 'ASC' } });
  }

  async createResource(
    resource: CmsResourceKey,
    payload: Record<string, unknown>
  ): Promise<OrderedCmsEntity> {
    const cleanPayload = sanitizeResourcePayload(resource, payload);
    const repo = AppDataSource.getRepository(RESOURCE_ENTITIES[resource]);
    let sortOrder = typeof cleanPayload.sortOrder === 'number' ? cleanPayload.sortOrder : undefined;
    if (sortOrder === undefined) {
      const existing = await repo.find({ order: { sortOrder: 'DESC' }, take: 1 });
      sortOrder = existing.length > 0 ? existing[0].sortOrder + 1 : 1;
    }
    const entity = repo.create({ ...cleanPayload, sortOrder } as OrderedCmsEntity);
    return repo.save(entity);
  }

  async updateResource(
    resource: CmsResourceKey,
    id: number,
    payload: Record<string, unknown>
  ): Promise<OrderedCmsEntity> {
    const cleanPayload = sanitizeResourcePayload(resource, payload);
    const repo = AppDataSource.getRepository(RESOURCE_ENTITIES[resource]);
    const existing = await repo.findOneBy({ id });
    if (!existing) {
      throw new NotFoundError(`${resource} record #${id} not found`);
    }
    Object.assign(existing, cleanPayload);
    return repo.save(existing);
  }

  async deleteResource(
    resource: CmsResourceKey,
    id: number
  ): Promise<{ deletedId: number }> {
    const repo = AppDataSource.getRepository(RESOURCE_ENTITIES[resource]);
    const existing = await repo.findOneBy({ id });
    if (!existing) {
      throw new NotFoundError(`${resource} record #${id} not found`);
    }
    await repo.remove(existing);
    return { deletedId: id };
  }

  async reorderResource(
    resource: CmsResourceKey,
    ids: number[]
  ): Promise<OrderedCmsEntity[]> {
    const target = RESOURCE_ENTITIES[resource];
    await AppDataSource.transaction(async (manager) => {
      for (let i = 0; i < ids.length; i += 1) {
        await manager
          .createQueryBuilder()
          .update(target)
          .set({ sortOrder: i + 1 })
          .where('id = :id', { id: ids[i] })
          .execute();
      }
    });
    return this.listResource(resource);
  }

  async listNewsletterSubscribers(): Promise<NewsletterSubscriber[]> {
    return AppDataSource.getRepository(NewsletterSubscriber).find({
      order: { subscribedAt: 'DESC', id: 'DESC' },
    });
  }

  async deleteNewsletterSubscriber(id: number): Promise<{ deletedId: number }> {
    const repo = AppDataSource.getRepository(NewsletterSubscriber);
    const sub = await repo.findOneBy({ id });
    if (!sub) {
      throw new NotFoundError(`Subscriber #${id} not found`);
    }
    await repo.remove(sub);
    return { deletedId: id };
  }

  async exportNewsletterCsv(): Promise<string> {
    const subscribers = await this.listNewsletterSubscribers();
    const lines = ['id,email,status,subscribed_at'];
    for (const s of subscribers) {
      lines.push(
        [
          String(s.id),
          escapeCsvCell(s.email),
          escapeCsvCell(s.status),
          escapeCsvCell(s.subscribedAt ? new Date(s.subscribedAt).toISOString() : ''),
        ].join(',')
      );
    }
    return `${lines.join('\r\n')}\r\n`;
  }
}

export const cmsAdminService = new CmsAdminService();
