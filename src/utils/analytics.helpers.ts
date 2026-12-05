import {
  AppointmentStatus,
  NotificationChannel,
  ReminderStatus,
  TreatmentStatus,
} from '@prisma/client';
import {
  AnalyticsProcedureRecord,
  AnalyticsQueryParams,
  ComplianceOutcome,
  DropOffTrendDirection,
  OutreachResolutionStatus,
  ResolvedDateRange,
} from '../types/analytics.types';
import { ApiError } from './ApiError';

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const MONTH_SHORT_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export const SUCCESSFUL_REMINDER_STATUSES: ReadonlySet<ReminderStatus> = new Set([
  ReminderStatus.SENT,
  ReminderStatus.DELIVERED,
  ReminderStatus.READ,
]);

export const CHANNEL_DISPLAY_LABELS: Record<NotificationChannel | 'MANUAL_OUTREACH', string> = {
  WHATSAPP: 'WhatsApp',
  EMAIL: 'Email',
  SMS: 'SMS',
  MANUAL_OUTREACH: 'Manual Outreach Calls',
};

export function toIsoDateString(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function roundPercent(numerator: number, denominator: number): number {
  if (denominator <= 0) {
    return 0;
  }
  return Math.round((numerator / denominator) * 1000) / 10;
}

export function formatMonthKey(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function formatMonthLabel(monthKey: string): string {
  const [yearPart, monthPart] = monthKey.split('-');
  const monthIndex = Number.parseInt(monthPart, 10) - 1;
  const shortName = MONTH_SHORT_NAMES[monthIndex] ?? monthPart;
  return `${shortName} ${yearPart}`;
}

function parseIsoDayBoundary(value: string, endOfDay: boolean): Date {
  if (!ISO_DATE_PATTERN.test(value)) {
    throw new ApiError(400, `Invalid date "${value}". Expected format YYYY-MM-DD.`);
  }
  const suffix = endOfDay ? 'T23:59:59.999Z' : 'T00:00:00.000Z';
  const parsed = new Date(`${value}${suffix}`);
  if (Number.isNaN(parsed.getTime()) || toIsoDateString(parsed) !== value) {
    throw new ApiError(400, `Invalid calendar date "${value}".`);
  }
  return parsed;
}

export function resolveAnalyticsDateRange(
  params: AnalyticsQueryParams,
  referenceDate: Date = new Date()
): ResolvedDateRange {
  if (params.allTime) {
    const end = new Date(referenceDate);
    end.setUTCHours(23, 59, 59, 999);
    const start = new Date(Date.UTC(2020, 0, 1, 0, 0, 0, 0));
    return {
      startDate: toIsoDateString(start),
      endDate: toIsoDateString(end),
      start,
      end,
      priorStart: null,
      priorEnd: null,
      isAllTime: true,
      label: 'All Time',
    };
  }

  const end = params.endDate
    ? parseIsoDayBoundary(params.endDate, true)
    : new Date(
        Date.UTC(
          referenceDate.getUTCFullYear(),
          referenceDate.getUTCMonth(),
          referenceDate.getUTCDate(),
          23,
          59,
          59,
          999
        )
      );

  let start: Date;
  if (params.startDate) {
    start = parseIsoDayBoundary(params.startDate, false);
  } else {
    // Default to last 6 months inclusive
    start = new Date(
      Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - 5, 1, 0, 0, 0, 0)
    );
  }

  if (start.getTime() > end.getTime()) {
    throw new ApiError(400, 'startDate must be on or before endDate.');
  }

  const durationMs = end.getTime() - start.getTime() + 1;
  const priorEnd = new Date(start.getTime() - 1);
  const priorStart = new Date(priorEnd.getTime() - durationMs + 1);

  const startDate = toIsoDateString(start);
  const endDate = toIsoDateString(end);
  const label = !params.startDate && !params.endDate
    ? 'Last 6 Months'
    : `${startDate} to ${endDate}`;

  return {
    startDate,
    endDate,
    start,
    end,
    priorStart,
    priorEnd,
    isAllTime: false,
    label,
  };
}

export function generateMonthKeys(start: Date, end: Date): string[] {
  const keys: string[] = [];
  const cursor = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1));
  const lastMonth = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 1));

  let safety = 0;
  while (cursor.getTime() <= lastMonth.getTime() && safety < 60) {
    keys.push(formatMonthKey(cursor));
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
    safety += 1;
  }

  return keys;
}

export function isProcedureAttended(record: AnalyticsProcedureRecord): boolean {
  if (record.status === TreatmentStatus.COMPLETED) {
    return true;
  }
  return record.appointments.some((appt) => appt.status === AppointmentStatus.COMPLETED);
}

export function isProcedureScheduled(record: AnalyticsProcedureRecord): boolean {
  if (record.status === TreatmentStatus.FOLLOWUP_SCHEDULED) {
    return true;
  }
  return record.appointments.some(
    (appt) =>
      appt.status === AppointmentStatus.CONFIRMED || appt.status === AppointmentStatus.PENDING
  );
}

export function classifyComplianceOutcome(
  record: AnalyticsProcedureRecord,
  referenceDate: Date = new Date()
): ComplianceOutcome {
  if (isProcedureAttended(record)) {
    return 'ATTENDED';
  }

  if (
    record.status === TreatmentStatus.CANCELLED ||
    record.appointments.some((appt) => appt.status === AppointmentStatus.NO_SHOW)
  ) {
    return 'DROP_OFF';
  }

  if (isProcedureScheduled(record)) {
    return 'SCHEDULED';
  }

  if (
    record.status === TreatmentStatus.OVERDUE ||
    record.followUpDueDate.getTime() < referenceDate.getTime()
  ) {
    return 'OVERDUE';
  }

  return 'PENDING';
}

export function isDropOffOutcome(outcome: ComplianceOutcome): boolean {
  return outcome === 'DROP_OFF' || outcome === 'OVERDUE';
}

export function classifyOutreachResolution(
  outcome: ComplianceOutcome,
  hasEscalatedReminder: boolean
): OutreachResolutionStatus {
  if (!hasEscalatedReminder) {
    return 'NOT_REQUIRED';
  }
  if (outcome === 'ATTENDED') {
    return 'RESOLVED_ATTENDED';
  }
  if (outcome === 'SCHEDULED') {
    return 'RESOLVED_SCHEDULED';
  }
  if (outcome === 'DROP_OFF') {
    return 'UNRESOLVED_LOST';
  }
  return 'PENDING_CALL';
}

export function computeDropOffTrend(
  currentDropOffRate: number,
  priorDropOffRate: number | null
): { reductionPercent: number | null; trend: DropOffTrendDirection } {
  if (priorDropOffRate === null) {
    return { reductionPercent: null, trend: 'NO_BASELINE' };
  }

  const reductionPercent = Math.round((priorDropOffRate - currentDropOffRate) * 10) / 10;
  if (reductionPercent > 0.5) {
    return { reductionPercent, trend: 'IMPROVING' };
  }
  if (reductionPercent < -0.5) {
    return { reductionPercent, trend: 'WORSENING' };
  }
  return { reductionPercent, trend: 'STABLE' };
}
