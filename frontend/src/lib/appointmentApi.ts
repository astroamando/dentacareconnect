import {
  AppointmentItem,
  AppointmentStatus,
  CreateAppointmentPayload,
  UpdateAppointmentPayload,
} from '@/types/appointment';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

export async function fetchAppointments(filters?: {
  date?: string;
  status?: AppointmentStatus | '';
}): Promise<AppointmentItem[]> {
  const params = new URLSearchParams();
  if (filters?.date) params.set('date', filters.date);
  if (filters?.status) params.set('status', filters.status);

  const queryString = params.toString();
  const url = `${API_BASE}/api/appointments${queryString ? `?${queryString}` : ''}`;

  const response = await fetch(url, { cache: 'no-store' });
  const json = await response.json();

  if (!response.ok || !json.success) {
    throw new Error(json.message || 'Unable to load appointments.');
  }

  return json.data as AppointmentItem[];
}

export async function createAppointment(
  payload: CreateAppointmentPayload
): Promise<AppointmentItem> {
  const response = await fetch(`${API_BASE}/api/appointments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const json = await response.json();

  if (!response.ok || !json.success) {
    throw new Error(json.message || 'Unable to create appointment.');
  }

  return json.data as AppointmentItem;
}

export async function updateAppointment(
  id: string,
  payload: UpdateAppointmentPayload
): Promise<AppointmentItem> {
  const response = await fetch(
    `${API_BASE}/api/appointments/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }
  );

  const json = await response.json();

  if (!response.ok || !json.success) {
    throw new Error(json.message || 'Unable to update appointment.');
  }

  return json.data as AppointmentItem;
}

export interface SelectablePatientOption {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  patientProcedures?: Array<{
    id: string;
    status: string;
    procedureName?: string;
    procedure?: { name?: string } | null;
  }>;
}

export async function fetchPatientsForSelector(): Promise<SelectablePatientOption[]> {
  try {
    const response = await fetch(`${API_BASE}/api/patients`, {
      cache: 'no-store',
    });
    if (!response.ok) return [];
    const json = await response.json();
    const list = Array.isArray(json) ? json : json.data;
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}
