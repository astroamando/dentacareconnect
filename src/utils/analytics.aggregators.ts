import {
  AppointmentStatus,
  NotificationChannel,
  ReminderStatus,
  TreatmentStatus,
} from '@prisma/client';
import {
  AnalyticsProcedureRecord,
  AnalyticsReminderRecord,
  ChannelPerformanceMetric,
  ComplianceAuditRow,
  ManualOutreachBreakdown,
  MonthlyCompliancePoint,
} from '../types/analytics.types';
import {
  CHANNEL_DISPLAY_LABELS,
  SUCCESSFUL_REMINDER_STATUSES,
  classifyComplianceOutcome,
  classifyOutreachResolution,
  formatMonthKey,
  formatMonthLabel,
  generateMonthKeys,
  roundPercent,
  toIsoDateString,
} from './analytics.helpers';

export interface ProcedureEvaluation {
  record: AnalyticsProcedureRecord;
  outcome: ReturnType<typeof classifyComplianceOutcome>;
  isEscalated: boolean;
  outreachResolution: ReturnType<typeof classifyOutreachResolution>;
  escalationNotes: string | null;
}

export function evaluateProcedures(
  records: AnalyticsProcedureRecord[],
  referenceDate: Date
): ProcedureEvaluation[] {
  return records.map((record) => {
    const outcome = classifyComplianceOutcome(record, referenceDate);
    const escalatedReminder = record.reminders.find((r) => r.isEscalated);
    const isEscalated = Boolean(escalatedReminder);
    const outreachResolution = classifyOutreachResolution(outcome, isEscalated);

    return {
      record,
      outcome,
      isEscalated,
      outreachResolution,
      escalationNotes: escalatedReminder?.escalationNotes ?? null,
    };
  });
}

export function buildMonthlySeries(
  evaluations: ProcedureEvaluation[],
  start: Date,
  end: Date,
  isAllTime: boolean
): MonthlyCompliancePoint[] {
  let effectiveStart = start;
  let effectiveEnd = end;

  if (isAllTime && evaluations.length > 0) {
    const timestamps = evaluations.map((e) => e.record.procedureDate.getTime());
    effectiveStart = new Date(Math.min(...timestamps));
    effectiveEnd = new Date(Math.max(...timestamps, Date.now()));
  } else if (isAllTime) {
    const now = new Date();
    effectiveStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1));
    effectiveEnd = now;
  }

  const bucketKeys = generateMonthKeys(effectiveStart, effectiveEnd);
  const buckets = new Map<
    string,
    { scheduled: number; attended: number; overdue: number; dropOff: number }
  >();

  for (const key of bucketKeys) {
    buckets.set(key, { scheduled: 0, attended: 0, overdue: 0, dropOff: 0 });
  }

  for (const item of evaluations) {
    const key = formatMonthKey(item.record.procedureDate);
    const bucket = buckets.get(key) ?? { scheduled: 0, attended: 0, overdue: 0, dropOff: 0 };
    bucket.scheduled += 1;
    if (item.outcome === 'ATTENDED') {
      bucket.attended += 1;
    } else if (item.outcome === 'OVERDUE') {
      bucket.overdue += 1;
      bucket.dropOff += 1;
    } else if (item.outcome === 'DROP_OFF') {
      bucket.dropOff += 1;
    }
    buckets.set(key, bucket);
  }

  return Array.from(buckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, counts]) => ({
      month,
      label: formatMonthLabel(month),
      scheduled: counts.scheduled,
      attended: counts.attended,
      overdue: counts.overdue,
      dropOff: counts.dropOff,
      complianceRate: roundPercent(counts.attended, counts.scheduled),
    }));
}

function isReminderConverted(reminder: AnalyticsReminderRecord): boolean {
  const proc = reminder.patientProcedure;
  if (!proc) {
    return false;
  }
  if (
    proc.status === TreatmentStatus.COMPLETED ||
    proc.status === TreatmentStatus.FOLLOWUP_SCHEDULED
  ) {
    return true;
  }
  return proc.appointments.some(
    (appt) =>
      appt.status === AppointmentStatus.CONFIRMED || appt.status === AppointmentStatus.COMPLETED
  );
}

export function buildManualOutreachBreakdown(
  evaluations: ProcedureEvaluation[]
): ManualOutreachBreakdown {
  const escalated = evaluations.filter((e) => e.isEscalated);
  const resolvedAttended = escalated.filter(
    (e) => e.outreachResolution === 'RESOLVED_ATTENDED'
  ).length;
  const resolvedScheduled = escalated.filter(
    (e) => e.outreachResolution === 'RESOLVED_SCHEDULED'
  ).length;
  const pendingCall = escalated.filter((e) => e.outreachResolution === 'PENDING_CALL').length;
  const unresolvedLost = escalated.filter(
    (e) => e.outreachResolution === 'UNRESOLVED_LOST'
  ).length;

  return {
    totalEscalated: escalated.length,
    resolvedAttended,
    resolvedScheduled,
    pendingCall,
    unresolvedLost,
    resolutionRate: roundPercent(resolvedAttended + resolvedScheduled, escalated.length),
  };
}

export function buildChannelBreakdown(
  reminders: AnalyticsReminderRecord[],
  outreach: ManualOutreachBreakdown
): ChannelPerformanceMetric[] {
  const channels: NotificationChannel[] = [
    NotificationChannel.WHATSAPP,
    NotificationChannel.EMAIL,
    NotificationChannel.SMS,
  ];

  const automatedMetrics: ChannelPerformanceMetric[] = channels.map((channel) => {
    const channelReminders = reminders.filter((r) => r.channel === channel);
    const totalDispatched = channelReminders.length;
    const successful = channelReminders.filter((r) => SUCCESSFUL_REMINDER_STATUSES.has(r.status));
    const failedCount = channelReminders.filter((r) => r.status === ReminderStatus.FAILED).length;
    const convertedCount = successful.filter(isReminderConverted).length;

    return {
      channel,
      label: CHANNEL_DISPLAY_LABELS[channel],
      totalDispatched,
      successfulCount: successful.length,
      failedCount,
      deliveryRate: roundPercent(successful.length, totalDispatched),
      convertedCount,
      conversionRate: roundPercent(convertedCount, successful.length),
    };
  });

  const resolvedManual = outreach.resolvedAttended + outreach.resolvedScheduled;
  const manualMetric: ChannelPerformanceMetric = {
    channel: 'MANUAL_OUTREACH',
    label: CHANNEL_DISPLAY_LABELS.MANUAL_OUTREACH,
    totalDispatched: outreach.totalEscalated,
    successfulCount: resolvedManual,
    failedCount: outreach.unresolvedLost,
    deliveryRate: outreach.resolutionRate,
    convertedCount: resolvedManual,
    conversionRate: outreach.resolutionRate,
  };

  return [...automatedMetrics, manualMetric];
}

export function buildAuditRows(evaluations: ProcedureEvaluation[]): ComplianceAuditRow[] {
  return evaluations.map(({ record, outcome, isEscalated, outreachResolution, escalationNotes }) => {
    const latestAppointment = record.appointments[0];
    const latestReminder = record.reminders[0];
    const dentistName = record.performedBy
      ? `Dr. ${record.performedBy.firstName} ${record.performedBy.lastName}`
      : 'Unassigned';

    return {
      procedureRecordId: record.id,
      patientId: record.patient.id,
      patientName: `${record.patient.firstName} ${record.patient.lastName}`,
      patientEmail: record.patient.email,
      patientPhone: record.patient.phone,
      procedureName: record.procedure.name,
      procedureCategory: record.procedure.category ?? 'General Dentistry',
      dentistName,
      procedureDate: toIsoDateString(record.procedureDate),
      followUpDueDate: toIsoDateString(record.followUpDueDate),
      treatmentStatus: record.status,
      appointmentStatus: latestAppointment?.status ?? 'NONE',
      complianceOutcome: outcome,
      preferredChannel: record.patient.preferredChannel,
      remindersCount: record.reminders.length,
      lastReminderStatus: latestReminder?.status ?? 'NONE',
      isEscalated,
      outreachResolution,
      escalationNotes,
    };
  });
}
