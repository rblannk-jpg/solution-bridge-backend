import { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { contactService } from '../services/contact.service';
import { ContactSubmitDTO } from '../dto/contact.dto';

/**
 * POST /api/contact/submit — public "Message Us" form.
 * Body is pre-validated by the `validate(contactSubmitSchema)` middleware.
 */
export const submitContact = asyncHandler(async (req: Request, res: Response) => {
  const message = await contactService.createMessage(req.body as ContactSubmitDTO);
  res.status(201).json({ success: true, data: message });
});
