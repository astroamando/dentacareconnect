import { Prisma, ReminderStatus } from '@prisma/client';
import prisma from '../config/prisma';
import {
  AnalyticsDashboardResponse,
  AnalyticsProcedureRecord,
  AnalyticsQueryParams,
  analyticsProcedureInclude,
  analyticsReminderInclude,
} from '../types/analytics.types';
import {
  buildAuditRows,
  buildChannelBreakdown,
  buildManualOutreachBreakdown,
  buildMonthlySeries,
  evaluateProcedures,
} from '../utils/analytics.aggregators';
import {
  SUCCESSFUL_REMINDER_STATUSES,
  computeDropOffTrend,
  isDropOffOutcome,
  resolveAnalyticsDateRange,
  roundPercent,
} from '../utils/analytics.helpers';

export class AnalyticsService {
  static async getComplianceDashboard(
    params: AnalyticsQueryParams = {}
  ): Promise<AnalyticsDashboardResponse> {
    const now = new Date();
    const range = resolveAnalyticsDateRange(params, now);

    const currentProcedureWhere: Prisma.PatientProcedureWhereInput = range.isAllTime
      ? {}
      : {
          procedureDate: {
            gte: range.start,
            lte: range.end,
          },
        };

    const reminderWhere: Prisma.ReminderWhereInput = range.isAllTime
      ? {}
      : {
          OR: [
            { sentAt: { gte: range.start, lte: range.end } },
            { sentAt: null, scheduledFor: { gte: range.start, lte: range.end } },
          ],
        };

    const priorProcedureWhere: Prisma.PatientProcedureWhereInput | null =
      range.priorStart && range.priorEnd
        ? {
            procedureDate: {
              gte: range.priorStart,
              lte: range.priorEnd,
            },
          }
        : null;

    const [currentProcedures, reminders, priorProcedures] = await Promise.all([
      prisma.patientProcedure.findMany({
        where: currentProcedureWhere,
        include: analyticsProcedureInclude,
        orderBy: { followUpDueDate: 'desc' },
      }),
      prisma.reminder.findMany({
        where: reminderWhere,
        include: analyticsReminderInclude,
        orderBy: { createdAt: 'desc' },
      }),
      priorProcedureWhere
        ? prisma.patientProcedure.findMany({
            where: priorProcedureWhere,
            include: analyticsProcedureInclude,
          })
        : Promise.resolve<AnalyticsProcedureRecord[]>([]),
    ]);

    const currentEvals = evaluateProcedures(currentProcedures, now);
    const priorEvals = evaluateProcedures(priorProcedures, now);

    const totalTrackedProcedures = currentEvals.length;
    const completedFollowUps = currentEvals.filter((e) => e.outcome === 'ATTENDED').length;
    const scheduledFollowUps = currentEvals.filter((e) => e.outcome === 'SCHEDULED').length;
    const pendingFollowUps = currentEvals.filter((e) => e.outcome === 'PENDING').length;
    const overdueFollowUps = currentEvals.filter((e) => e.outcome === 'OVERDUE').length;
    const dropOffCount = currentEvals.filter((e) => isDropOffOutcome(e.outcome)).length;

    const complianceRate = roundPercent(completedFollowUps, totalTrackedProcedures);
    const dropOffRate = roundPercent(dropOffCount, totalTrackedProcedures);

    const priorDropOffCount = priorEvals.filter((e) => isDropOffOutcome(e.outcome)).length;
    const priorPeriodDropOffRate =
      priorEvals.length > 0 ? roundPercent(priorDropOffCount, priorEvals.length) : null;
    const { reductionPercent, trend } = computeDropOffTrend(dropOffRate, priorPeriodDropOffRate);

    const totalNotifications = reminders.length;
    const sentNotifications = reminders.filter((r) =>
      SUCCESSFUL_REMINDER_STATUSES.has(r.status)
    ).length;
    const failedNotifications = reminders.filter((r) => r.status === ReminderStatus.FAILED).length;
    const pendingNotifications = reminders.filter((r) => r.status === ReminderStatus.PENDING).length;
    const notificationSuccessRate = roundPercent(sentNotifications, totalNotifications);

    const manualOutreach = buildManualOutreachBreakdown(currentEvals);
    const resolvedEscalations =
      manualOutreach.resolvedAttended + manualOutreach.resolvedScheduled;
    const unresolvedEscalations = manualOutreach.totalEscalated - resolvedEscalations;

    return {
      generatedAt: now.toISOString(),
      dateRange: {
        startDate: range.startDate,
        endDate: range.endDate,
        isAllTime: range.isAllTime,
        label: range.label,
      },
      summary: {
        totalTrackedProcedures,
        completedFollowUps,
        scheduledFollowUps,
        pendingFollowUps,
        overdueFollowUps,
        dropOffCount,
        complianceRate,
        dropOffRate,
        priorPeriodDropOffRate,
        dropOffReductionPercent: reductionPercent,
        dropOffTrend: trend,
        totalNotifications,
        sentNotifications,
        failedNotifications,
        pendingNotifications,
        notificationSuccessRate,
        escalatedCases: manualOutreach.totalEscalated,
        resolvedEscalations,
        unresolvedEscalations,
        manualOutreachResolutionRate: manualOutreach.resolutionRate,
      },
      monthlySeries: buildMonthlySeries(currentEvals, range.start, range.end, range.isAllTime),
      channelBreakdown: buildChannelBreakdown(reminders, manualOutreach),
      manualOutreach,
      auditRows: buildAuditRows(currentEvals),
    };
  }
}
