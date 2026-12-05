import type {
  AnalyticsApiEnvelope,
  AnalyticsDashboardData,
  DateRangePreset,
} from "@/types/analytics";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") ||
  "http://localhost:5000";

export interface DatePresetOption {
  id: DateRangePreset;
  label: string;
}

export const DATE_PRESET_OPTIONS: readonly DatePresetOption[] = [
  { id: "30d", label: "Last 30 Days" },
  { id: "3m", label: "Last 3 Months" },
  { id: "6m", label: "Last 6 Months" },
  { id: "all", label: "All Time" },
];

function formatDateIso(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function buildAnalyticsQueryString(preset: DateRangePreset): string {
  if (preset === "all") {
    return "?allTime=true";
  }

  const end = new Date();
  const start = new Date(end);

  if (preset === "30d") {
    start.setDate(start.getDate() - 29);
  } else if (preset === "3m") {
    start.setMonth(start.getMonth() - 3);
  } else {
    start.setMonth(start.getMonth() - 5);
    start.setDate(1);
  }

  const params = new URLSearchParams({
    startDate: formatDateIso(start),
    endDate: formatDateIso(end),
  });

  return `?${params.toString()}`;
}

export async function fetchAnalyticsDashboard(
  preset: DateRangePreset,
  signal?: AbortSignal
): Promise<AnalyticsDashboardData> {
  const query = buildAnalyticsQueryString(preset);
  const response = await fetch(`${API_BASE_URL}/api/analytics${query}`, {
    method: "GET",
    headers: { Accept: "application/json" },
    cache: "no-store",
    signal,
  });

  if (!response.ok) {
    let errorMessage = `Failed to load analytics (HTTP ${response.status}).`;
    try {
      const errorBody = (await response.json()) as { message?: string };
      if (errorBody.message) {
        errorMessage = errorBody.message;
      }
    } catch {
      // Preserve status-based fallback message
    }
    throw new Error(errorMessage);
  }

  const payload = (await response.json()) as AnalyticsApiEnvelope;
  if (!payload.success || !payload.data) {
    throw new Error(payload.message || "Unexpected analytics response format.");
  }

  return payload.data;
}

export async function downloadComplianceReport(
  format: "csv" | "pdf",
  preset: DateRangePreset
): Promise<void> {
  const query = buildAnalyticsQueryString(preset);
  const response = await fetch(
    `${API_BASE_URL}/api/analytics/export/${format}${query}`,
    {
      method: "GET",
      headers: {
        Accept: format === "csv" ? "text/csv" : "application/pdf",
      },
    }
  );

  if (!response.ok) {
    throw new Error(
      `Unable to export ${format.toUpperCase()} report (HTTP ${response.status}).`
    );
  }

  const blob = await response.blob();
  const filename =
    format === "csv"
      ? "dentacare-compliance-report.csv"
      : "dentacare-compliance-report.pdf";

  const objectUrl = window.URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.URL.revokeObjectURL(objectUrl);
}
