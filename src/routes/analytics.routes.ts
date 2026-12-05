import { Router } from 'express';
import {
  exportAnalyticsCsv,
  exportAnalyticsPdf,
  getAnalyticsDashboard,
} from '../controllers/analytics.controller';
import { validateRequest } from '../middlewares/validate.middleware';
import { analyticsQueryValidator } from '../validators/analytics.validator';

const router = Router();

// TSK-404: Compliance & Attendance Metrics JSON endpoints
router.get('/', analyticsQueryValidator, validateRequest, getAnalyticsDashboard);
router.get('/dashboard', analyticsQueryValidator, validateRequest, getAnalyticsDashboard);

// TSK-406: Audit Report Exports (CSV & PDF)
router.get('/export/csv', analyticsQueryValidator, validateRequest, exportAnalyticsCsv);
router.get('/export/pdf', analyticsQueryValidator, validateRequest, exportAnalyticsPdf);

export default router;
