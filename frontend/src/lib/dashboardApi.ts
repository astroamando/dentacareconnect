import {
  DashboardAlertsPayload,
  LogFollowUpRequest,
} from '@/types/dashboard';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

export async function fetchDashboardAlerts(
  thresholdDays = 5
): Promise<DashboardAlertsPayload> {
  const response = await fetch(
    `${API_BASE}/api/dashboard/alerts?thresholdDays=${encodeURIComponent(thresholdDays)}`,
    {
      cache: 'no-store',
    }
  );

  const json = await response.json();

  if (!response.ok || !json.success) {
    throw new Error(json.message || 'Unable to load receptionist alerts.');
  }

  return json.data as DashboardAlertsPayload;
}

export async function submitAlertFollowUp(
  patientProcedureId: string,
  payload: LogFollowUpRequest
): Promise<{ loggedEntry: string }> {
  const response = await fetch(
    `${API_BASE}/api/dashboard/alerts/${encodeURIComponent(patientProcedureId)}/follow-up`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    }
  );

  const json = await response.json();

  if (!response.ok || !json.success) {
    throw new Error(json.message || 'Failed to log receptionist follow-up.');
  }

  return json.data;
}
