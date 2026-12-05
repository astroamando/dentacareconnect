import { Router } from 'express';
import {
  getDashboardAlerts,
  logAlertFollowUp,
} from '../controllers/dashboard.controller';
import {
  dashboardAlertsQueryValidator,
  logFollowUpValidator,
} from '../validators/dashboard.validator';
import { validateRequest } from '../middlewares/validate.middleware';

const router = Router();

// GET /api/dashboard/alerts - Consolidated receptionist alerts & KPI summary (TSK-402)
router.get('/alerts', dashboardAlertsQueryValidator, validateRequest, getDashboardAlerts);

// POST /api/dashboard/alerts/:procedureId/follow-up - Log manual receptionist outreach
router.post(
  '/alerts/:procedureId/follow-up',
  logFollowUpValidator,
  validateRequest,
  logAlertFollowUp
);

export default router;
