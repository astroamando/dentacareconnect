"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import ChannelOutreachCharts from "@/components/analytics/ChannelOutreachCharts";
import ComplianceAuditTable from "@/components/analytics/ComplianceAuditTable";
import KpiSummaryCards from "@/components/analytics/KpiSummaryCards";
import MonthlyAttendanceChart from "@/components/analytics/MonthlyAttendanceChart";
import {
  DATE_PRESET_OPTIONS,
  downloadComplianceReport,
  fetchAnalyticsDashboard,
} from "@/lib/analyticsApi";
import type {
  AnalyticsDashboardData,
  DateRangePreset,
} from "@/types/analytics";

export default function AnalyticsDashboardClient() {
  const [preset, setPreset] = useState<DateRangePreset>("6m");
  const [refreshTick, setRefreshTick] = useState(0);
  const [data, setData] = useState<AnalyticsDashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [exportingFormat, setExportingFormat] = useState<
    "csv" | "pdf" | null
  >(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    fetchAnalyticsDashboard(preset, controller.signal)
      .then((result) => {
        setData(result);
        setErrorMessage(null);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) {
          return;
        }
        const message =
          err instanceof Error
            ? err.message
            : "Unable to load compliance analytics.";
        setErrorMessage(message);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [preset, refreshTick]);

  const handlePresetChange = useCallback(
    (nextPreset: DateRangePreset) => {
      if (nextPreset === preset) {
        return;
      }
      setPreset(nextPreset);
      setIsRefreshing(data !== null);
      setErrorMessage(null);
    },
    [preset, data]
  );

  const handleRefresh = useCallback(() => {
    if (data === null) {
      setIsLoading(true);
    } else {
      setIsRefreshing(true);
    }
    setErrorMessage(null);
    setRefreshTick((tick) => tick + 1);
  }, [data]);

  async function handleExport(format: "csv" | "pdf") {
    setExportingFormat(format);
    setStatusMessage(null);
    setErrorMessage(null);

    try {
      await downloadComplianceReport(format, preset);
      setStatusMessage(
        `Compliance audit report downloaded as ${format.toUpperCase()}.`
      );
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : `Failed to export ${format.toUpperCase()} report.`;
      setErrorMessage(message);
    } finally {
      setExportingFormat(null);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      {/* Shared Clinic Navigation Header */}
      <header className="bg-teal-700 text-white shadow-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-6">
          <div>
            <h1 className="text-2xl font-bold">DentaCare Connect</h1>
            <p className="text-sm text-teal-100">
              Administrative Analytics &amp; Compliance Dashboard
            </p>
          </div>

          <nav
            aria-label="Portal navigation"
            className="flex flex-wrap items-center gap-2"
          >
            <Link
              href="/"
              className="rounded-full bg-teal-800/70 px-4 py-2 text-sm font-medium text-teal-100 transition hover:bg-teal-800 hover:text-white"
            >
              Patient Portal
            </Link>
            <span className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-teal-800">
              Admin Analytics
            </span>
            <Link
              href="/admin/alerts"
              className="rounded-full bg-teal-800/70 px-4 py-2 text-sm font-medium text-teal-100 transition hover:bg-teal-800 hover:text-white"
            >
              Reception Alerts
            </Link>
            <Link
              href="/admin/appointments"
              className="rounded-full bg-teal-800/70 px-4 py-2 text-sm font-medium text-teal-100 transition hover:bg-teal-800 hover:text-white"
            >
              Appointments
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
        {/* Dashboard Title & Export Actions */}
        <section className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-800 sm:text-2xl">
              Follow-up Compliance &amp; Drop-off Overview
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {data
                ? `Reporting window: ${
                    data.dateRange.isAllTime
                      ? `All Time (through ${data.dateRange.endDate})`
                      : `${data.dateRange.startDate} to ${data.dateRange.endDate}`
                  }`
                : "Monitor attendance trends, automated reminder delivery, and staff outreach outcomes."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={isLoading || isRefreshing}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isRefreshing ? "Refreshing..." : "Refresh"}
            </button>

            <button
              type="button"
              onClick={() => void handleExport("csv")}
              disabled={exportingFormat !== null || isLoading}
              className="rounded-lg border border-teal-700 bg-white px-4 py-2 text-sm font-semibold text-teal-700 transition hover:bg-teal-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {exportingFormat === "csv" ? "Exporting CSV..." : "Export CSV"}
            </button>

            <button
              type="button"
              onClick={() => void handleExport("pdf")}
              disabled={exportingFormat !== null || isLoading}
              className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {exportingFormat === "pdf" ? "Generating PDF..." : "Export PDF"}
            </button>
          </div>
        </section>

        {/* Date Range Filter Controls */}
        <section
          aria-label="Date range filter controls"
          className="flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex flex-wrap items-center gap-2">
            {DATE_PRESET_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={preset === option.id}
                onClick={() => handlePresetChange(option.id)}
                className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                  preset === option.id
                    ? "bg-teal-700 text-white shadow-sm"
                    : "border border-slate-200 bg-white text-slate-700 hover:border-teal-600 hover:text-teal-700"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>

          {data && (
            <p className="text-xs text-slate-500">
              Last updated: {new Date(data.generatedAt).toLocaleString()}
            </p>
          )}
        </section>

        {/* Feedback & Error Alerts */}
        {statusMessage && (
          <div
            role="status"
            className="flex items-center justify-between gap-3 rounded-lg border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-800"
          >
            <span>{statusMessage}</span>
            <button
              type="button"
              onClick={() => setStatusMessage(null)}
              aria-label="Dismiss message"
              className="font-bold hover:text-teal-950"
            >
              ×
            </button>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-4 text-sm text-rose-800"
          >
            <div>
              <p className="font-semibold">Unable to complete analytics request</p>
              <p className="mt-0.5 text-rose-700">{errorMessage}</p>
            </div>
            <button
              type="button"
              onClick={handleRefresh}
              className="rounded-lg border border-rose-300 bg-white px-3.5 py-2 font-semibold text-rose-700 hover:bg-rose-100"
            >
              Retry
            </button>
          </div>
        )}

        {/* Loading Skeleton */}
        {isLoading ? (
          <div className="space-y-6" aria-busy="true" aria-label="Loading analytics">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[1, 2, 3, 4].map((item) => (
                <div
                  key={item}
                  className="h-36 animate-pulse rounded-xl border border-slate-200 bg-white p-5"
                >
                  <div className="h-4 w-32 rounded bg-slate-200" />
                  <div className="mt-4 h-8 w-20 rounded bg-slate-200" />
                  <div className="mt-4 h-2 w-full rounded bg-slate-100" />
                </div>
              ))}
            </div>
            <div className="h-72 animate-pulse rounded-xl border border-slate-200 bg-white" />
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white" />
              <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white" />
            </div>
          </div>
        ) : data ? (
          <>
            <KpiSummaryCards summary={data.summary} />

            <MonthlyAttendanceChart series={data.monthlySeries} />

            <ChannelOutreachCharts
              channels={data.channelBreakdown}
              manualOutreach={data.manualOutreach}
            />

            <ComplianceAuditTable rows={data.auditRows} />
          </>
        ) : (
          <section className="rounded-xl border border-slate-200 bg-white p-10 text-center shadow-sm">
            <h3 className="text-lg font-bold text-slate-800">
              Analytics data is currently unavailable
            </h3>
            <p className="mt-2 text-sm text-slate-500">
              Verify the DentaCare Connect backend API server is running and click Retry above.
            </p>
          </section>
        )}
      </main>

      <footer className="mt-8 border-t border-slate-200 bg-white px-4 py-6 text-center text-sm text-slate-500">
        © 2026 DentaCare Connect. Administrative Compliance &amp; Analytics Suite.
      </footer>
    </div>
  );
}
