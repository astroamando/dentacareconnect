import {
  AppointmentStatus,
  NotificationChannel,
  Prisma,
  ReminderStatus,
  TreatmentStatus,
} from '@prisma/client';

export type ComplianceOutcome =
  | 'ATTENDED'
  | 'SCHEDULED'
  | 'PENDING'
  | 'OVERDUE'
  | 'DROP_OFF';

export type OutreachResolutionStatus =
  | 'NOT_REQUIRED'
  | 'PENDING_CALL'
  | 'RESOLVED_SCHEDULED'
  | 'RESOLVED_ATTENDED'
  | 'UNRESOLVED_LOST';

export type DropOffTrendDirection =
  | 'IMPROVING'
  | 'WORSENING'
  | 'STABLE'
  | 'NO_BASELINE';

export type AnalyticsChannelKey = NotificationChannel | 'MANUAL_OUTREACH';

export interface AnalyticsQueryParams {
  startDate?: string;
  endDate?: string;
  allTime?: boolean;
}

export interface ResolvedDateRange {
  startDate: string;
  endDate: string;
  start: Date;
  end: Date;
  priorStart: Date | null;
  priorEnd: Date | null;
  isAllTime: boolean;
  label: string;
}

export interface AnalyticsSummaryKpis {
  totalTrackedProcedures: number;
  completedFollowUps: number;
  scheduledFollowUps: number;
  pendingFollowUps: number;
  overdueFollowUps: number;
  dropOffCount: number;
  complianceRate: number;
  dropOffRate: number;
  priorPeriodDropOffRate: number | null;
  dropOffReductionPercent: number | null;
  dropOffTrend: DropOffTrendDirection;
  totalNotifications: number;
  sentNotifications: number;
  failedNotifications: number;
  pendingNotifications: number;
  notificationSuccessRate: number;
  escalatedCases: number;
  resolvedEscalations: number;
  unresolvedEscalations: number;
  manualOutreachResolutionRate: number;
}

export interface MonthlyCompliancePoint {
  month: string;
  label: string;
  scheduled: number;
  attended: number;
  overdue: number;
  dropOff: number;
  complianceRate: number;
}

export interface ChannelPerformanceMetric {
  channel: AnalyticsChannelKey;
  label: string;
  totalDispatched: number;
  successfulCount: number;
  failedCount: number;
  deliveryRate: number;
  convertedCount: number;
  conversionRate: number;
}

export interface ManualOutreachBreakdown {
  totalEscalated: number;
  resolvedAttended: number;
  resolvedScheduled: number;
  pendingCall: number;
  unresolvedLost: number;
  resolutionRate: number;
}

export interface ComplianceAuditRow {
  procedureRecordId: string;
  patientId: string;
  patientName: string;
  patientEmail: string;
  patientPhone: string;
  procedureName: string;
  procedureCategory: string;
  dentistName: string;
  procedureDate: string;
  followUpDueDate: string;
  treatmentStatus: TreatmentStatus;
  appointmentStatus: AppointmentStatus | 'NONE';
  complianceOutcome: ComplianceOutcome;
  preferredChannel: NotificationChannel;
  remindersCount: number;
  lastReminderStatus: ReminderStatus | 'NONE';
  isEscalated: boolean;
  outreachResolution: OutreachResolutionStatus;
  escalationNotes: string | null;
}

export interface AnalyticsDashboardResponse {
  generatedAt: string;
  dateRange: {
    startDate: string;
    endDate: string;
    isAllTime: boolean;
    label: string;
  };
  summary: AnalyticsSummaryKpis;
  monthlySeries: MonthlyCompliancePoint[];
  channelBreakdown: ChannelPerformanceMetric[];
  manualOutreach: ManualOutreachBreakdown;
  auditRows: ComplianceAuditRow[];
}

export const analyticsProcedureInclude = {
  patient: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      phone: true,
      preferredChannel: true,
    },
  },
  procedure: {
    select: {
      id: true,
      name: true,
      code: true,
      category: true,
    },
  },
  performedBy: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
    },
  },
  appointments: {
    select: {
      id: true,
      status: true,
      scheduledAt: true,
    },
    orderBy: {
      scheduledAt: 'desc',
    },
  },
  reminders: {
    select: {
      id: true,
      channel: true,
      status: true,
      scheduledFor: true,
      sentAt: true,
      isEscalated: true,
      escalatedAt: true,
      escalationNotes: true,
      createdAt: true,
    },
    orderBy: {
      createdAt: 'desc',
    },
  },
} satisfies Prisma.PatientProcedureInclude;

export type AnalyticsProcedureRecord = Prisma.PatientProcedureGetPayload<{
  include: typeof analyticsProcedureInclude;
}>;

export const analyticsReminderInclude = {
  patientProcedure: {
    select: {
      id: true,
      status: true,
      appointments: {
        select: {
          status: true,
        },
      },
    },
  },
} satisfies Prisma.ReminderInclude;

export type AnalyticsReminderRecord = Prisma.ReminderGetPayload<{
  include: typeof analyticsReminderInclude;
}>;
