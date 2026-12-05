import { NextFunction, Request, Response } from 'express';
import { AnalyticsService } from '../services/analytics.service';
import { AnalyticsQueryParams } from '../types/analytics.types';
import { buildComplianceCsvReport } from '../utils/csvReportBuilder';
import { buildCompliancePdfReport } from '../utils/pdfReportBuilder';

function extractAnalyticsQuery(req: Request): AnalyticsQueryParams {
  const rawStart = typeof req.query.startDate === 'string' ? req.query.startDate.trim() : undefined;
  const rawEnd = typeof req.query.endDate === 'string' ? req.query.endDate.trim() : undefined;
  const rawAllTime =
    typeof req.query.allTime === 'string' ? req.query.allTime.trim().toLowerCase() : undefined;

  return {
    startDate: rawStart || undefined,
    endDate: rawEnd || undefined,
    allTime: rawAllTime === 'true' || rawAllTime === '1',
  };
}

/**
 * GET /api/analytics
 * TSK-404: Retrieve follow-up compliance KPIs, monthly attendance/drop-off series,
 * channel delivery/conversion breakdown, and detailed compliance audit rows.
 */
export const getAnalyticsDashboard = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const queryParams = extractAnalyticsQuery(req);
    const dashboardData = await AnalyticsService.getComplianceDashboard(queryParams);

    res.status(200).json({
      success: true,
      message: 'Compliance analytics calculated successfully.',
      data: dashboardData,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/analytics/export/csv
 * TSK-406: Download clinic compliance summary and patient audit rows as UTF-8 CSV.
 */
export const exportAnalyticsCsv = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const queryParams = extractAnalyticsQuery(req);
    const dashboardData = await AnalyticsService.getComplianceDashboard(queryParams);
    const csvContent = buildComplianceCsvReport(dashboardData);

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="dentacare-compliance-report.csv"'
    );
    res.status(200).send(csvContent);
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/analytics/export/pdf
 * TSK-406: Download multi-section clinic compliance audit report as printable PDF.
 */
export const exportAnalyticsPdf = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const queryParams = extractAnalyticsQuery(req);
    const dashboardData = await AnalyticsService.getComplianceDashboard(queryParams);
    const pdfBuffer = await buildCompliancePdfReport(dashboardData);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="dentacare-compliance-report.pdf"'
    );
    res.setHeader('Content-Length', String(pdfBuffer.length));
    res.status(200).send(pdfBuffer);
  } catch (error) {
    next(error);
  }
};
