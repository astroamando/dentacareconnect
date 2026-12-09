export type AppointmentStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'NO_SHOW';

export interface AppointmentPatient {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  email?: string;
}

export interface AppointmentProcedureInfo {
  id: string;
  procedure: {
    name: string;
    code?: string | null;
  };
}

export interface AppointmentProvider {
  id: string;
  firstName: string;
  lastName: string;
}

export interface AppointmentItem {
  id: string;
  patientId: string;
  patientProcedureId: string | null;
  userId: string | null;
  scheduledAt: string;
  durationMinutes: number;
  status: AppointmentStatus;
  notes: string | null;
  patient: AppointmentPatient;
  patientProcedure: AppointmentProcedureInfo | null;
  user: AppointmentProvider | null;
}

export interface CreateAppointmentPayload {
  patientId: string;
  patientProcedureId?: string;
  userId?: string;
  scheduledAt: string;
  durationMinutes?: number;
  notes?: string;
}

export interface UpdateAppointmentPayload {
  scheduledAt?: string;
  durationMinutes?: number;
  status?: AppointmentStatus;
  userId?: string | null;
  notes?: string;
}
