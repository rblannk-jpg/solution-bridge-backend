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
import { NotFoundError } from '../errors/AppError';
import type { PostsQueryDTO } from '../dto/content.dto';

export interface BlogCategorySummary {
  label: string;
  slug: string;
  count: number;
}

export interface BootstrapPayload {
  siteSettings: SiteSetting | null;
  pages: Record<string, Record<string, PageSection>>;
  pageSections: Record<string, PageSection[]>;
  services: ServiceItem[];
  projects: PortfolioProject[];
  team: TeamMember[];
  pricingPlans: PricingPlan[];
  testimonials: Testimonial[];
  faqs: FaqItem[];
  clientLogos: ClientLogo[];
  blogPosts: BlogPost[];
}

export interface PaginatedPostsPayload {
  items: BlogPost[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  categories: BlogCategorySummary[];
}

export interface PostDetailPayload {
  post: BlogPost;
  relatedPosts: BlogPost[];
}

export class CmsService {
  async getBootstrap(): Promise<BootstrapPayload> {
    const [
      siteSettings,
      visibleSections,
      services,
      projects,
      team,
      pricingPlans,
      testimonials,
      faqs,
      clientLogos,
      blogPosts,
    ] = await Promise.all([
      AppDataSource.getRepository(SiteSetting).findOne({
        where: { settingKey: 'default' },
      }),
      AppDataSource.getRepository(PageSection).find({
        where: { isVisible: true },
        order: { pageSlug: 'ASC', sortOrder: 'ASC', id: 'ASC' },
      }),
      AppDataSource.getRepository(ServiceItem).find({
        where: { isActive: true },
        order: { sortOrder: 'ASC', id: 'ASC' },
      }),
      AppDataSource.getRepository(PortfolioProject).find({
        where: { isActive: true },
        order: { sortOrder: 'ASC', id: 'ASC' },
      }),
      AppDataSource.getRepository(TeamMember).find({
        where: { isActive: true },
        order: { sortOrder: 'ASC', id: 'ASC' },
      }),
      AppDataSource.getRepository(PricingPlan).find({
        where: { isActive: true },
        order: { sortOrder: 'ASC', id: 'ASC' },
      }),
      AppDataSource.getRepository(Testimonial).find({
        where: { isActive: true },
        order: { sortOrder: 'ASC', id: 'ASC' },
      }),
      AppDataSource.getRepository(FaqItem).find({
        where: { isActive: true },
        order: { sortOrder: 'ASC', id: 'ASC' },
      }),
      AppDataSource.getRepository(ClientLogo).find({
        where: { isActive: true },
        order: { sortOrder: 'ASC', id: 'ASC' },
      }),
      AppDataSource.getRepository(BlogPost).find({
        where: { isPublished: true },
        order: { dateTimeAttr: 'DESC', sortOrder: 'DESC', id: 'DESC' },
        take: 3,
      }),
    ]);

    const pages: Record<string, Record<string, PageSection>> = {};
    const pageSections: Record<string, PageSection[]> = {};

    for (const section of visibleSections) {
      if (!pages[section.pageSlug]) {
        pages[section.pageSlug] = {};
      }
      pages[section.pageSlug][section.sectionKey] = section;

      if (!pageSections[section.pageSlug]) {
        pageSections[section.pageSlug] = [];
      }
      pageSections[section.pageSlug].push(section);
    }

    return {
      siteSettings,
      pages,
      pageSections,
      services,
      projects,
      team,
      pricingPlans,
      testimonials,
      faqs,
      clientLogos,
      blogPosts,
    };
  }

  async listPosts(query: PostsQueryDTO): Promise<PaginatedPostsPayload> {
    const repo = AppDataSource.getRepository(BlogPost);
    const allPublished = await repo.find({
      where: { isPublished: true },
      order: { dateTimeAttr: 'DESC', sortOrder: 'DESC', id: 'DESC' },
    });

    const newsBanner = await AppDataSource.getRepository(PageSection).findOne({
      where: { pageSlug: 'news', sectionKey: 'banner' },
    });

    const categories = this.buildCategories(allPublished, newsBanner);
    const filtered =
      query.category === 'all'
        ? allPublished
        : allPublished.filter((post) => post.categorySlug === query.category);

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / query.limit));
    const safePage = Math.min(query.page, totalPages);
    const start = (safePage - 1) * query.limit;
    const items = filtered.slice(start, start + query.limit);

    return {
      items,
      total,
      page: safePage,
      limit: query.limit,
      totalPages,
      categories,
    };
  }

  async getPostByIdOrSlug(idOrSlug: string): Promise<PostDetailPayload> {
    const repo = AppDataSource.getRepository(BlogPost);
    const isNumericId = /^\d+$/.test(idOrSlug);

    const post = await repo.findOne({
      where: isNumericId
        ? { id: Number(idOrSlug), isPublished: true }
        : { slug: idOrSlug, isPublished: true },
    });

    if (!post) {
      throw new NotFoundError('Article not found');
    }

    const candidates = await repo.find({
      where: { isPublished: true },
      order: { dateTimeAttr: 'DESC', sortOrder: 'DESC', id: 'DESC' },
    });

    const tagSet = new Set(post.tagsJson);
    const relatedPosts = candidates
      .filter(
        (candidate) =>
          candidate.id !== post.id &&
          (candidate.categorySlug === post.categorySlug ||
            candidate.tagsJson.some((t) => tagSet.has(t)))
      )
      .slice(0, 3);

    return { post, relatedPosts };
  }

  private buildCategories(
    posts: BlogPost[],
    newsBanner: PageSection | null
  ): BlogCategorySummary[] {
    const counts = new Map<string, number>();
    const labelBySlug = new Map<string, string>();

    for (const post of posts) {
      counts.set(post.categorySlug, (counts.get(post.categorySlug) ?? 0) + 1);
      if (!labelBySlug.has(post.categorySlug)) {
        labelBySlug.set(post.categorySlug, post.category);
      }
    }

    const configured = Array.isArray(newsBanner?.extraJson?.categories)
      ? (newsBanner.extraJson.categories as { label?: string; slug?: string }[])
      : [];

    const result: BlogCategorySummary[] = [];
    const seen = new Set<string>();

    if (configured.length > 0) {
      for (const item of configured) {
        if (!item?.slug || !item?.label) continue;
        seen.add(item.slug);
        result.push({
          label: item.label,
          slug: item.slug,
          count: item.slug === 'all' ? posts.length : counts.get(item.slug) ?? 0,
        });
      }
    } else {
      seen.add('all');
      result.push({ label: 'All', slug: 'all', count: posts.length });
    }

    // Include any new category created by an admin that isn't in configured list.
    for (const [slug, count] of counts.entries()) {
      if (!seen.has(slug)) {
        result.push({
          label: labelBySlug.get(slug) ?? slug,
          slug,
          count,
        });
      }
    }

    return result;
  }
}

export const cmsService = new CmsService();
