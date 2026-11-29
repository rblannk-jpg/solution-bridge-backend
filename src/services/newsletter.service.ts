import { QueryFailedError } from 'typeorm';
import { AppDataSource } from '../data-source';
import { NewsletterSubscriber } from '../entities/NewsletterSubscriber';

export interface SubscribeResult {
  id: number;
  email: string;
  status: string;
  subscribedAt: Date;
  alreadySubscribed: boolean;
  message: string;
}

export class NewsletterService {
  async subscribe(email: string): Promise<SubscribeResult> {
    const repo = AppDataSource.getRepository(NewsletterSubscriber);
    const normalized = email.trim().toLowerCase();

    const existing = await repo.findOneBy({ email: normalized });
    if (existing) {
      if (existing.status !== 'subscribed') {
        existing.status = 'subscribed';
        existing.subscribedAt = new Date();
        const saved = await repo.save(existing);
        return {
          id: saved.id,
          email: saved.email,
          status: saved.status,
          subscribedAt: saved.subscribedAt,
          alreadySubscribed: false,
          message: 'Welcome back! You are subscribed to our newsletter.',
        };
      }
      return {
        id: existing.id,
        email: existing.email,
        status: existing.status,
        subscribedAt: existing.subscribedAt,
        alreadySubscribed: true,
        message: 'You are already subscribed to our newsletter.',
      };
    }

    try {
      const entity = repo.create({
        email: normalized,
        status: 'subscribed',
        subscribedAt: new Date(),
      });
      const saved = await repo.save(entity);
      return {
        id: saved.id,
        email: saved.email,
        status: saved.status,
        subscribedAt: saved.subscribedAt,
        alreadySubscribed: false,
        message: 'Thanks for subscribing! We will keep you updated.',
      };
    } catch (err) {
      // Guard against concurrent duplicate inserts (PostgreSQL unique_violation 23505).
      if (
        err instanceof QueryFailedError &&
        (err.driverError as { code?: string } | undefined)?.code === '23505'
      ) {
        const concurrent = await repo.findOneBy({ email: normalized });
        if (concurrent) {
          return {
            id: concurrent.id,
            email: concurrent.email,
            status: concurrent.status,
            subscribedAt: concurrent.subscribedAt,
            alreadySubscribed: true,
            message: 'You are already subscribed to our newsletter.',
          };
        }
      }
      throw err;
    }
  }
}

export const newsletterService = new NewsletterService();
