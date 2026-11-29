import { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { authService } from '../services/auth.service';
import { ChangePasswordDTO, LoginDTO } from '../dto/auth.dto';

/**
 * POST /api/auth/login — stateless JWT login.
 * Body is pre-validated by the `validate(loginSchema)` middleware.
 */
export const login = asyncHandler(async (req: Request, res: Response) => {
  const { token } = await authService.login(req.body as LoginDTO);
  res.status(200).json({ success: true, data: { token } });
});

/**
 * GET /admin/api/account — returns the current authenticated admin's profile.
 */
export const getAccount = asyncHandler(async (req: Request, res: Response) => {
  const username = req.session.user || 'admin';
  const profile = await authService.getAccountProfile(username);
  res.json({ success: true, data: profile });
});

/**
 * PUT /admin/api/account/password — updates the authenticated admin's password in `admin_users`.
 */
export const updateAccountPassword = asyncHandler(async (req: Request, res: Response) => {
  const username = req.session.user || 'admin';
  const result = await authService.updatePassword(username, req.body as ChangePasswordDTO);
  res.json({ success: true, data: result });
});
