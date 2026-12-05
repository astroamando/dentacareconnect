"use client";

import type {
  ChannelPerformanceMetric,
  ManualOutreachBreakdown,
} from "@/types/analytics";

interface ChannelOutreachChartsProps {
  channels: ChannelPerformanceMetric[];
  manualOutreach: ManualOutreachBreakdown;
}

interface DonutSegment {
  label: string;
  count: number;
  color: string;
  dotClass: string;
}

export default function ChannelOutreachCharts({
  channels,
  manualOutreach,
}: ChannelOutreachChartsProps) {
  const hasChannelActivity = channels.some((item) => item.totalDispatched > 0);

  const segments: DonutSegment[] = [
    {
      label: "Resolved — Attended",
      count: manualOutreach.resolvedAttended,
      color: "#0D9488",
      dotClass: "bg-teal-600",
    },
    {
      label: "Resolved — Scheduled",
      count: manualOutreach.resolvedScheduled,
      color: "#2563EB",
      dotClass: "bg-blue-600",
    },
    {
      label: "Pending Staff Call",
      count: manualOutreach.pendingCall,
      color: "#F59E0B",
      dotClass: "bg-amber-500",
    },
    {
      label: "Unresolved / Lost",
      count: manualOutreach.unresolvedLost,
      color: "#F43F5E",
      dotClass: "bg-rose-500",
    },
  ];

  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const totalOutreach = manualOutreach.totalEscalated;

  const renderedArcs = segments.reduce<
    Array<DonutSegment & { dashArray: string; dashOffset: number }>
  >((acc, seg) => {
    const previousFraction = acc.reduce(
      (sum, item) => sum + (totalOutreach > 0 ? item.count / totalOutreach : 0),
      0
    );
    const fraction = totalOutreach > 0 ? seg.count / totalOutreach : 0;
    const length = fraction * circumference;
    acc.push({
      ...seg,
      dashArray: `${length} ${circumference - length}`,
      dashOffset: -previousFraction * circumference,
    });
    return acc;
  }, []);

  return (
    <section
      aria-label="Channel performance and manual outreach charts"
      className="grid grid-cols-1 gap-6 lg:grid-cols-2"
    >
      {/* Left Card: Notification Channel Delivery & Conversion */}
      <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-slate-800">
              Channel Delivery &amp; Conversion
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Delivery success vs. follow-up booking conversion across automated and manual channels.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs font-medium text-slate-600">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-teal-600" />
              Delivery %
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-blue-500" />
              Conversion %
            </span>
          </div>
        </div>

        {!hasChannelActivity ? (
          <div className="mt-6 flex h-48 flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50 px-4 text-center">
            <p className="font-semibold text-slate-700">
              No notifications dispatched in this period
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Reminder metrics will populate once automated or manual outreach is logged.
            </p>
          </div>
        ) : (
          <div className="mt-5 space-y-5">
            {channels.map((item) => (
              <div key={item.channel} className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="font-semibold text-slate-800">
                    {item.label}
                  </span>
                  <span className="text-xs text-slate-500">
                    {item.successfulCount}/{item.totalDispatched} delivered ·{" "}
                    {item.convertedCount} converted
                    {item.failedCount > 0 ? ` · ${item.failedCount} failed` : ""}
                  </span>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center gap-3">
                    <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-teal-600 transition-all duration-300"
                        style={{ width: `${Math.min(100, item.deliveryRate)}%` }}
                      />
                    </div>
                    <span className="w-12 text-right text-xs font-semibold text-teal-700">
                      {item.deliveryRate.toFixed(0)}%
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-blue-500 transition-all duration-300"
                        style={{
                          width: `${Math.min(100, item.conversionRate)}%`,
                        }}
                      />
                    </div>
                    <span className="w-12 text-right text-xs font-semibold text-blue-700">
                      {item.conversionRate.toFixed(0)}%
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </article>

      {/* Right Card: Manual Outreach & Escalation Outcomes */}
      <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-lg font-bold text-slate-800">
          Manual Outreach &amp; Escalation Outcomes
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Resolution status for unresponsive patients escalated to clinical staff phone outreach.
        </p>

        {totalOutreach === 0 ? (
          <div className="mt-6 flex h-48 flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50 px-4 text-center">
            <p className="font-semibold text-slate-700">
              No escalated outreach cases in this period
            </p>
            <p className="mt-1 text-sm text-slate-500">
              All patients within this date range were managed without manual escalation.
            </p>
          </div>
        ) : (
          <div className="mt-6 flex flex-col items-center gap-6 sm:flex-row">
            <div className="relative flex h-40 w-40 shrink-0 items-center justify-center">
              <svg
                role="img"
                aria-label="Manual outreach resolution donut chart"
                viewBox="0 0 144 144"
                className="h-full w-full -rotate-90"
              >
                <circle
                  cx="72"
                  cy="72"
                  r={radius}
                  fill="none"
                  stroke="#F1F5F9"
                  strokeWidth="16"
                />
                {renderedArcs.map(
                  (arc) =>
                    arc.count > 0 && (
                      <circle
                        key={arc.label}
                        cx="72"
                        cy="72"
                        r={radius}
                        fill="none"
                        stroke={arc.color}
                        strokeWidth="16"
                        strokeDasharray={arc.dashArray}
                        strokeDashoffset={arc.dashOffset}
                      />
                    )
                )}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-2xl font-bold text-slate-800">
                  {manualOutreach.resolutionRate.toFixed(0)}%
                </span>
                <span className="text-[11px] font-medium text-slate-500">
                  Resolved
                </span>
              </div>
            </div>

            <div className="w-full flex-1 space-y-3">
              {segments.map((seg) => {
                const pct =
                  totalOutreach > 0
                    ? Math.round((seg.count / totalOutreach) * 100)
                    : 0;
                return (
                  <div
                    key={seg.label}
                    className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50 px-3.5 py-2.5 text-sm"
                  >
                    <span className="flex items-center gap-2 font-medium text-slate-700">
                      <span
                        className={`h-2.5 w-2.5 rounded-full ${seg.dotClass}`}
                      />
                      {seg.label}
                    </span>
                    <span className="font-semibold text-slate-800">
                      {seg.count}{" "}
                      <span className="text-xs font-normal text-slate-500">
                        ({pct}%)
                      </span>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </article>
    </section>
  );
}
