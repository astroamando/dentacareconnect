export type AlertPriority = 'CRITICAL' | 'HIGH' | 'MODERATE';

export type AlertType =
  | 'UNRESPONSIVE_PATIENT'
  | 'NOTIFICATION_DELIVERY_FAILED'
  | 'CONTROL_DUE_TODAY_UNBOOKED';

export type ReceptionistActionType =
  | 'CALLED_PATIENT'
  | 'RESCHEDULED_BY_PHONE'
  | 'LEFT_VOICEMAIL'
  | 'SENT_MANUAL_WHATSAPP'
  | 'DISMISSED_NO_LONGER_REQUIRED';

export interface DashboardPatientInfo {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  preferredChannel: string;
}

export interface DashboardActionItem {
  alertId: string;
  alertType: AlertType;
  priority: AlertPriority;
  title: string;
  description: string;
  recommendedAction: string;
  patientProcedureId: string;
  patient: DashboardPatientInfo;
  procedureName: string;
  dentistName: string | null;
  followUpDueDate: string;
  daysElapsed: number;
  outreachNotes?: string | null;
  isEscalated?: boolean;
}

export interface DashboardKpis {
  totalActivePatients: number;
  scheduledAppointmentsCount: number;
  unresponsivePatientsCount: number;
  criticalEscalationsCount: number;
  failedDeliveriesCount: number;
  dueTodayUnbookedCount: number;
  totalOpenAlerts: number;
}

export interface DashboardAlertsPayload {
  generatedAt: string;
  kpis: DashboardKpis;
  actionQueue: DashboardActionItem[];
}

export interface LogFollowUpRequest {
  actionType: ReceptionistActionType;
  staffName: string;
  notes?: string;
}
