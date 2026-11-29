import { Router } from 'express';
import { validate } from '../middleware/validate';
import { rfqSubmitSchema } from '../dto/rfq.dto';
import { submitRfq } from '../controllers/rfq.controller';

const router = Router();

// POST /api/rfq/submit
router.post('/submit', validate(rfqSubmitSchema), submitRfq);

export default router;
