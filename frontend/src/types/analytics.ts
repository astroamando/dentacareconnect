export type DateRangePreset = "30d" | "3m" | "6m" | "all";

export type ComplianceOutcome =
  | "ATTENDED"
  | "SCHEDULED"
  | "PENDING"
  | "OVERDUE"
  | "DROP_OFF";

export type OutreachResolutionStatus =
  | "NOT_REQUIRED"
  | "PENDING_CALL"
  | "RESOLVED_SCHEDULED"
  | "RESOLVED_ATTENDED"
  | "UNRESOLVED_LOST";

export type DropOffTrendDirection =
  | "IMPROVING"
  | "WORSENING"
  | "STABLE"
  | "NO_BASELINE";

export type AnalyticsChannelKey =
  | "EMAIL"
  | "WHATSAPP"
  | "SMS"
  | "MANUAL_OUTREACH";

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
  treatmentStatus: string;
  appointmentStatus: string;
  complianceOutcome: ComplianceOutcome;
  preferredChannel: "EMAIL" | "WHATSAPP" | "SMS";
  remindersCount: number;
  lastReminderStatus: string;
  isEscalated: boolean;
  outreachResolution: OutreachResolutionStatus;
  escalationNotes: string | null;
}

export interface AnalyticsDashboardData {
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

export interface AnalyticsApiEnvelope {
  success: boolean;
  message: string;
  data: AnalyticsDashboardData;
}
