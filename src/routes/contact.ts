import { Router } from 'express';
import { validate } from '../middleware/validate';
import { contactSubmitSchema } from '../dto/contact.dto';
import { submitContact } from '../controllers/contact.controller';

const router = Router();

// POST /api/contact/submit
router.post('/submit', validate(contactSubmitSchema), submitContact);

export default router;
