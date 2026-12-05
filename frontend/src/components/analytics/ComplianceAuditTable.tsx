"use client";

import { useMemo, useState } from "react";
import type {
  ComplianceAuditRow,
  ComplianceOutcome,
  OutreachResolutionStatus,
} from "@/types/analytics";

interface ComplianceAuditTableProps {
  rows: ComplianceAuditRow[];
}

type AuditFilter = "ALL" | ComplianceOutcome | "ESCALATED";

const OUTCOME_BADGE_MAP: Record<
  ComplianceOutcome,
  { label: string; classes: string }
> = {
  ATTENDED: { label: "Attended", classes: "bg-emerald-100 text-emerald-800" },
  SCHEDULED: { label: "Scheduled", classes: "bg-blue-100 text-blue-800" },
  PENDING: { label: "Pending", classes: "bg-slate-100 text-slate-700" },
  OVERDUE: { label: "Overdue", classes: "bg-amber-100 text-amber-800" },
  DROP_OFF: { label: "Drop-off", classes: "bg-rose-100 text-rose-800" },
};

const OUTREACH_BADGE_MAP: Record<
  OutreachResolutionStatus,
  { label: string; classes: string }
> = {
  NOT_REQUIRED: {
    label: "Automated",
    classes: "bg-slate-100 text-slate-600",
  },
  PENDING_CALL: {
    label: "Pending Call",
    classes: "bg-amber-100 text-amber-800",
  },
  RESOLVED_SCHEDULED: {
    label: "Resolved (Booked)",
    classes: "bg-blue-100 text-blue-800",
  },
  RESOLVED_ATTENDED: {
    label: "Resolved (Attended)",
    classes: "bg-emerald-100 text-emerald-800",
  },
  UNRESOLVED_LOST: {
    label: "Unresolved",
    classes: "bg-rose-100 text-rose-800",
  },
};

const FILTER_OPTIONS: ReadonlyArray<{ id: AuditFilter; label: string }> = [
  { id: "ALL", label: "All Records" },
  { id: "ATTENDED", label: "Attended" },
  { id: "SCHEDULED", label: "Scheduled" },
  { id: "OVERDUE", label: "Overdue" },
  { id: "DROP_OFF", label: "Drop-offs" },
  { id: "ESCALATED", label: "Escalated" },
];

export default function ComplianceAuditTable({
  rows,
}: ComplianceAuditTableProps) {
  const [filter, setFilter] = useState<AuditFilter>("ALL");
  const [searchTerm, setSearchTerm] = useState("");

  const filteredRows = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return rows.filter((row) => {
      if (filter === "ESCALATED" && !row.isEscalated) {
        return false;
      }
      if (
        filter !== "ALL" &&
        filter !== "ESCALATED" &&
        row.complianceOutcome !== filter
      ) {
        return false;
      }
      if (!query) {
        return true;
      }
      return (
        row.patientName.toLowerCase().includes(query) ||
        row.procedureName.toLowerCase().includes(query) ||
        row.dentistName.toLowerCase().includes(query) ||
        row.patientEmail.toLowerCase().includes(query)
      );
    });
  }, [rows, filter, searchTerm]);

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-800">
            Patient Follow-up &amp; Staff Outreach Audit Log
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Showing {filteredRows.length} of {rows.length} compliance record
            {rows.length === 1 ? "" : "s"} in the selected period.
          </p>
        </div>

        <input
          type="search"
          value={searchTerm}
          onChange={(event) => setSearchTerm(event.target.value)}
          placeholder="Search patient, procedure, or provider..."
          aria-label="Search compliance audit records"
          className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none md:w-72"
        />
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {FILTER_OPTIONS.map((option) => (
          <button
            key={option.id}
            type="button"
            onClick={() => setFilter(option.id)}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
              filter === option.id
                ? "bg-teal-700 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>

      {filteredRows.length === 0 ? (
        <div className="mt-5 rounded-lg border border-dashed border-slate-200 bg-slate-50 p-8 text-center">
          <p className="font-semibold text-slate-700">
            No matching compliance audit records found
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Adjust your filter criteria or date range to inspect other follow-up logs.
          </p>
        </div>
      ) : (
        <div className="mt-5 overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead>
              <tr className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-3.5 py-3">Patient</th>
                <th className="px-3.5 py-3">Procedure &amp; Provider</th>
                <th className="px-3.5 py-3">Follow-up Due</th>
                <th className="px-3.5 py-3">Outcome</th>
                <th className="px-3.5 py-3">Channel</th>
                <th className="px-3.5 py-3">Outreach Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRows.map((row) => {
                const outcomeBadge = OUTCOME_BADGE_MAP[row.complianceOutcome];
                const outreachBadge =
                  OUTREACH_BADGE_MAP[row.outreachResolution];

                return (
                  <tr
                    key={row.procedureRecordId}
                    className="transition hover:bg-slate-50"
                  >
                    <td className="px-3.5 py-3.5">
                      <p className="font-semibold text-slate-800">
                        {row.patientName}
                      </p>
                      <p className="text-xs text-slate-500">
                        {row.patientPhone}
                      </p>
                    </td>

                    <td className="px-3.5 py-3.5">
                      <p className="font-medium text-slate-800">
                        {row.procedureName}
                      </p>
                      <p className="text-xs text-slate-500">
                        {row.dentistName} · {row.procedureCategory}
                      </p>
                    </td>

                    <td className="whitespace-nowrap px-3.5 py-3.5">
                      <p className="font-medium text-slate-800">
                        {row.followUpDueDate}
                      </p>
                      <p className="text-xs text-slate-500">
                        Done: {row.procedureDate}
                      </p>
                    </td>

                    <td className="whitespace-nowrap px-3.5 py-3.5">
                      <span
                        className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${outcomeBadge.classes}`}
                      >
                        {outcomeBadge.label}
                      </span>
                    </td>

                    <td className="whitespace-nowrap px-3.5 py-3.5">
                      <p className="text-xs font-semibold text-slate-700">
                        {row.preferredChannel}
                      </p>
                      <p className="text-xs text-slate-500">
                        {row.remindersCount} reminder
                        {row.remindersCount === 1 ? "" : "s"} ({row.lastReminderStatus})
                      </p>
                    </td>

                    <td className="px-3.5 py-3.5">
                      <span
                        className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${outreachBadge.classes}`}
                      >
                        {outreachBadge.label}
                      </span>
                      {row.escalationNotes && (
                        <p
                          title={row.escalationNotes}
                          className="mt-1 max-w-xs truncate text-xs text-slate-500"
                        >
                          {row.escalationNotes}
                        </p>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
