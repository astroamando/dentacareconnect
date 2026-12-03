import { Request, Response, NextFunction } from 'express';
import { UnresponsiveService } from '../services/unresponsive.service';

/**
 * GET /api/patients/unresponsive
 * Retrieve list of patients who have not scheduled an appointment >= N days (default 5)
 * after receiving automated notifications.
 * Optional query params: ?thresholdDays=5&dentistName=Martinez
 */
export const getUnresponsivePatients = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const thresholdDays = req.query.thresholdDays
      ? parseInt(req.query.thresholdDays as string, 10)
      : undefined;

    const dentistName = req.query.dentistName
      ? (req.query.dentistName as string).trim()
      : undefined;

    const result = await UnresponsiveService.detectUnresponsivePatients({
      thresholdDays: thresholdDays && !isNaN(thresholdDays) ? thresholdDays : undefined,
      dentistName: dentistName || undefined,
    });

    res.status(200).json({
      success: true,
      message: `Found ${result.summary.totalUnresponsivePatients} unresponsive patient(s) exceeding ${result.summary.thresholdDays} day(s) without scheduling.`,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};
