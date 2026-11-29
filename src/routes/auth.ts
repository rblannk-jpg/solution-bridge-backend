import { Router } from 'express';
import { validate } from '../middleware/validate';
import { loginSchema } from '../dto/auth.dto';
import { login } from '../controllers/auth.controller';

const router = Router();

// POST /api/auth/login
router.post('/login', validate(loginSchema), login);

export default router;
