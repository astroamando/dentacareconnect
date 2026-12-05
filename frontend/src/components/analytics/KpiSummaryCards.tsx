"use client";

import type { AnalyticsSummaryKpis } from "@/types/analytics";

interface KpiSummaryCardsProps {
  summary: AnalyticsSummaryKpis;
}

function getTrendBadge(summary: AnalyticsSummaryKpis): {
  label: string;
  classes: string;
} {
  if (
    summary.dropOffTrend === "NO_BASELINE" ||
    summary.dropOffReductionPercent === null
  ) {
    return {
      label: "No prior baseline",
      classes: "bg-slate-100 text-slate-600",
    };
  }

  if (summary.dropOffTrend === "IMPROVING") {
    return {
      label: `↓ ${summary.dropOffReductionPercent}% drop-off reduction`,
      classes: "bg-emerald-100 text-emerald-800",
    };
  }

  if (summary.dropOffTrend === "WORSENING") {
    return {
      label: `↑ ${Math.abs(summary.dropOffReductionPercent)}% vs. prior period`,
      classes: "bg-rose-100 text-rose-800",
    };
  }

  return {
    label: "Stable vs. prior period",
    classes: "bg-amber-100 text-amber-800",
  };
}

export default function KpiSummaryCards({ summary }: KpiSummaryCardsProps) {
  const trendBadge = getTrendBadge(summary);

  return (
    <section
      aria-label="Executive compliance metrics"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
    >
      {/* Card 1: Follow-up Compliance Rate */}
      <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm font-medium text-slate-500">
            Follow-up Compliance Rate
          </p>
          <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-700">
            Attendance
          </span>
        </div>

        <p className="mt-3 text-3xl font-bold text-teal-700">
          {summary.complianceRate.toFixed(1)}%
        </p>

        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-teal-600 transition-all duration-300"
            style={{ width: `${Math.min(100, summary.complianceRate)}%` }}
          />
        </div>

        <p className="mt-3 text-xs text-slate-500">
          {summary.completedFollowUps} attended of {summary.totalTrackedProcedures}{" "}
          tracked ({summary.scheduledFollowUps} scheduled)
        </p>
      </article>

      {/* Card 2: Drop-off Rate & Reduction */}
      <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm font-medium text-slate-500">
            Drop-off Rate &amp; Trend
          </p>
          <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
            Retention
          </span>
        </div>

        <p className="mt-3 text-3xl font-bold text-slate-800">
          {summary.dropOffRate.toFixed(1)}%
        </p>

        <div className="mt-3">
          <span
            className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${trendBadge.classes}`}
          >
            {trendBadge.label}
          </span>
        </div>

        <p className="mt-2.5 text-xs text-slate-500">
          {summary.dropOffCount} drop-off / overdue case
          {summary.dropOffCount === 1 ? "" : "s"} in period
        </p>
      </article>

      {/* Card 3: Notification Delivery Success */}
      <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm font-medium text-slate-500">
            Notification Delivery Success
          </p>
          <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
            Automation
          </span>
        </div>

        <p className="mt-3 text-3xl font-bold text-blue-700">
          {summary.notificationSuccessRate.toFixed(1)}%
        </p>

        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-blue-600 transition-all duration-300"
            style={{ width: `${Math.min(100, summary.notificationSuccessRate)}%` }}
          />
        </div>

        <p className="mt-3 text-xs text-slate-500">
          {summary.sentNotifications} sent of {summary.totalNotifications} total (
          {summary.failedNotifications} failed, {summary.pendingNotifications} queued)
        </p>
      </article>

      {/* Card 4: Manual Outreach Resolution */}
      <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm font-medium text-slate-500">
            Manual Outreach Resolution
          </p>
          <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
            Escalations
          </span>
        </div>

        <p className="mt-3 text-3xl font-bold text-amber-700">
          {summary.manualOutreachResolutionRate.toFixed(1)}%
        </p>

        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-amber-500 transition-all duration-300"
            style={{
              width: `${Math.min(100, summary.manualOutreachResolutionRate)}%`,
            }}
          />
        </div>

        <p className="mt-3 text-xs text-slate-500">
          {summary.resolvedEscalations} resolved of {summary.escalatedCases}{" "}
          escalated ({summary.unresolvedEscalations} awaiting follow-up)
        </p>
      </article>
    </section>
  );
}
