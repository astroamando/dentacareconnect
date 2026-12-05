"use client";

import { useState } from "react";
import type { MonthlyCompliancePoint } from "@/types/analytics";

interface MonthlyAttendanceChartProps {
  series: MonthlyCompliancePoint[];
}

export default function MonthlyAttendanceChart({
  series,
}: MonthlyAttendanceChartProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const hasActivity = series.some((item) => item.scheduled > 0);
  const maxCount = Math.max(
    4,
    ...series.map((item) =>
      Math.max(item.scheduled, item.attended, item.dropOff)
    )
  );

  const chartHeight = 220;
  const topPad = 24;
  const bottomPad = 36;
  const leftPad = 42;
  const rightPad = 42;
  const plotHeight = chartHeight - topPad - bottomPad;
  const groupWidth = Math.max(76, Math.min(115, 680 / Math.max(1, series.length)));
  const chartWidth = Math.max(
    520,
    leftPad + rightPad + series.length * groupWidth
  );

  const yTicks = [0, 0.25, 0.5, 0.75, 1];
  const activePoint = hoveredIndex !== null ? series[hoveredIndex] : null;

  const linePoints = series
    .map((point, index) => {
      const cx = leftPad + index * groupWidth + groupWidth / 2;
      const cy = topPad + plotHeight - (point.complianceRate / 100) * plotHeight;
      return `${cx},${cy}`;
    })
    .join(" ");

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-800">
            Monthly Control Attendance vs. Drop-offs
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Tracked follow-up procedures, completed controls, drop-offs, and monthly compliance trend.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-600">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-slate-300" />
            Tracked
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-teal-600" />
            Attended
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" />
            Drop-offs
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-0.5 w-4 bg-emerald-600" />
            Compliance %
          </span>
        </div>
      </div>

      {!hasActivity ? (
        <div className="mt-6 flex h-56 flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50 px-4 text-center">
          <p className="font-semibold text-slate-700">
            No monthly attendance activity recorded in this date range
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Try expanding the filter to Last 6 Months or All Time to inspect historical trends.
          </p>
        </div>
      ) : (
        <div className="mt-5">
          <div className="overflow-x-auto pb-2">
            <svg
              role="img"
              aria-label="Monthly follow-up attendance versus drop-offs chart"
              viewBox={`0 0 ${chartWidth} ${chartHeight}`}
              className="h-60 w-full min-w-[520px]"
            >
              {/* Horizontal grid lines & Y axis labels */}
              {yTicks.map((ratio) => {
                const y = topPad + plotHeight - ratio * plotHeight;
                const countLabel = Math.round(maxCount * ratio);
                const pctLabel = `${Math.round(ratio * 100)}%`;
                return (
                  <g key={ratio}>
                    <line
                      x1={leftPad}
                      y1={y}
                      x2={chartWidth - rightPad}
                      y2={y}
                      stroke="#E2E8F0"
                      strokeDasharray={ratio === 0 ? undefined : "3 3"}
                    />
                    <text
                      x={leftPad - 8}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-slate-400 text-[10px]"
                    >
                      {countLabel}
                    </text>
                    <text
                      x={chartWidth - rightPad + 8}
                      y={y + 4}
                      textAnchor="start"
                      className="fill-emerald-600 text-[10px]"
                    >
                      {pctLabel}
                    </text>
                  </g>
                );
              })}

              {/* Grouped Bars per month */}
              {series.map((point, index) => {
                const groupX = leftPad + index * groupWidth;
                const centerX = groupX + groupWidth / 2;
                const barWidth = Math.min(16, (groupWidth - 22) / 3);
                const scheduledH = (point.scheduled / maxCount) * plotHeight;
                const attendedH = (point.attended / maxCount) * plotHeight;
                const dropOffH = (point.dropOff / maxCount) * plotHeight;
                const isHovered = hoveredIndex === index;

                return (
                  <g
                    key={point.month}
                    onMouseEnter={() => setHoveredIndex(index)}
                    onMouseLeave={() => setHoveredIndex(null)}
                    className="cursor-pointer"
                  >
                    {isHovered && (
                      <rect
                        x={groupX + 4}
                        y={topPad - 4}
                        width={groupWidth - 8}
                        height={plotHeight + 8}
                        rx={6}
                        fill="#F1F5F9"
                      />
                    )}

                    <rect
                      x={centerX - barWidth * 1.65}
                      y={topPad + plotHeight - scheduledH}
                      width={barWidth}
                      height={Math.max(0, scheduledH)}
                      rx={3}
                      fill="#CBD5E1"
                    />
                    <rect
                      x={centerX - barWidth * 0.5}
                      y={topPad + plotHeight - attendedH}
                      width={barWidth}
                      height={Math.max(0, attendedH)}
                      rx={3}
                      fill="#0D9488"
                    />
                    <rect
                      x={centerX + barWidth * 0.65}
                      y={topPad + plotHeight - dropOffH}
                      width={barWidth}
                      height={Math.max(0, dropOffH)}
                      rx={3}
                      fill="#F43F5E"
                    />

                    <text
                      x={centerX}
                      y={chartHeight - 12}
                      textAnchor="middle"
                      className="fill-slate-600 text-[11px] font-medium"
                    >
                      {point.label}
                    </text>
                  </g>
                );
              })}

              {/* Compliance rate polyline */}
              {series.length > 1 && (
                <polyline
                  fill="none"
                  stroke="#059669"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={linePoints}
                />
              )}

              {/* Compliance points */}
              {series.map((point, index) => {
                const cx = leftPad + index * groupWidth + groupWidth / 2;
                const cy =
                  topPad + plotHeight - (point.complianceRate / 100) * plotHeight;
                return (
                  <circle
                    key={`dot-${point.month}`}
                    cx={cx}
                    cy={cy}
                    r={hoveredIndex === index ? 5 : 3.5}
                    fill="#059669"
                    stroke="#FFFFFF"
                    strokeWidth={1.5}
                  />
                );
              })}
            </svg>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 px-4 py-2.5 text-xs text-slate-600">
            {activePoint ? (
              <>
                <span className="font-semibold text-slate-800">
                  {activePoint.label}
                </span>
                <span>Tracked: {activePoint.scheduled}</span>
                <span className="text-teal-700 font-medium">
                  Attended: {activePoint.attended}
                </span>
                <span className="text-amber-700 font-medium">
                  Overdue: {activePoint.overdue}
                </span>
                <span className="text-rose-700 font-medium">
                  Drop-offs: {activePoint.dropOff}
                </span>
                <span className="text-emerald-700 font-semibold">
                  Compliance: {activePoint.complianceRate.toFixed(1)}%
                </span>
              </>
            ) : (
              <span>
                Hover over any month column to inspect detailed attendance, overdue, and drop-off figures.
              </span>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
