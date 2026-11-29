import { Router } from 'express';
import { validate } from '../middleware/validate';
import { newsletterSubscribeSchema } from '../dto/newsletter.dto';
import { subscribeNewsletter } from '../controllers/newsletter.controller';

const router = Router();

// POST /api/newsletter/subscribe
router.post('/subscribe', validate(newsletterSubscribeSchema), subscribeNewsletter);

export default router;
