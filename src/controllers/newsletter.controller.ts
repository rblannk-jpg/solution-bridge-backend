import { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { newsletterService } from '../services/newsletter.service';
import type { NewsletterSubscribeDTO } from '../dto/newsletter.dto';

/**
 * POST /api/newsletter/subscribe — public newsletter signup.
 */
export const subscribeNewsletter = asyncHandler(async (req: Request, res: Response) => {
  const { email } = req.body as NewsletterSubscribeDTO;
  const result = await newsletterService.subscribe(email);
  const status = result.alreadySubscribed ? 200 : 201;
  res.status(status).json({ success: true, data: result });
});
