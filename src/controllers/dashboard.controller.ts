import { Request, Response, NextFunction } from 'express';
import {
  DashboardAlertService,
  ReceptionistActionType,
} from '../services/dashboard-alert.service';

/**
 * GET /api/dashboard/alerts
 * Retrieve receptionist action queue, unresponsive escalations, failed deliveries, and KPIs
 * Optional query param: ?thresholdDays=5
 */
export const getDashboardAlerts = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const thresholdDays = req.query.thresholdDays
      ? parseInt(req.query.thresholdDays as string, 10)
      : undefined;

    const dashboardData = await DashboardAlertService.getReceptionistDashboardAlerts(
      thresholdDays && !isNaN(thresholdDays) ? thresholdDays : undefined
    );

    res.status(200).json({
      success: true,
      message: `Loaded ${dashboardData.kpis.totalOpenAlerts} active receptionist alert(s).`,
      data: dashboardData,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/dashboard/alerts/:procedureId/follow-up
 * Log a manual receptionist intervention (phone call, voicemail, dismissal) on an alert
 */
export const logAlertFollowUp = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { procedureId } = req.params;
    const { actionType, staffName, notes } = req.body;

    const result = await DashboardAlertService.logReceptionistFollowUp({
      procedureId,
      actionType: actionType as ReceptionistActionType,
      staffName,
      notes,
    });

    res.status(200).json({
      success: true,
      message: 'Receptionist follow-up intervention recorded successfully.',
      data: result,
    });
  } catch (error) {
    next(error);
  }
};
