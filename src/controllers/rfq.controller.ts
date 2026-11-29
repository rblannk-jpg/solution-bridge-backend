import { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { rfqService } from '../services/rfq.service';
import { RfqSubmitDTO } from '../dto/rfq.dto';

/**
 * POST /api/rfq/submit — public lead / request-for-quote capture.
 * Body is pre-validated by the `validate(rfqSubmitSchema)` middleware.
 */
export const submitRfq = asyncHandler(async (req: Request, res: Response) => {
  const lead = await rfqService.createLead(req.body as RfqSubmitDTO);
  res.status(201).json({ success: true, data: lead });
});
