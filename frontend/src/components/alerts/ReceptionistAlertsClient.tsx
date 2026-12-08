"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { fetchDashboardAlerts, submitAlertFollowUp } from "@/lib/dashboardApi";
import {
  AlertPriority,
  AlertType,
  DashboardActionItem,
  DashboardAlertsPayload,
  ReceptionistActionType,
} from "@/types/dashboard";

const ACTION_OPTIONS: Array<{
  value: ReceptionistActionType;
  label: string;
  helper: string;
}> = [
  {
    value: "CALLED_PATIENT",
    label: "Called Patient (Reached)",
    helper: "Spoke with the patient by phone to coordinate follow-up.",
  },
  {
    value: "RESCHEDULED_BY_PHONE",
    label: "Rescheduled by Phone",
    helper: "Confirmed new date/time verbally during call.",
  },
  {
    value: "LEFT_VOICEMAIL",
    label: "Left Voicemail / No Answer",
    helper: "Attempted phone outreach; left callback instructions.",
  },
  {
    value: "SENT_MANUAL_WHATSAPP",
    label: "Sent Manual WhatsApp",
    helper: "Sent direct follow-up message from clinic desk.",
  },
  {
    value: "DISMISSED_NO_LONGER_REQUIRED",
    label: "Dismiss Alert (No Longer Required)",
    helper: "Closes this alert and marks the follow-up treatment as cancelled.",
  },
];

function priorityBadgeStyle(priority: AlertPriority): string {
  switch (priority) {
    case "CRITICAL":
      return "bg-red-100 text-red-800 border-red-200";
    case "HIGH":
      return "bg-amber-100 text-amber-800 border-amber-200";
    default:
      return "bg-sky-100 text-sky-800 border-sky-200";
  }
}

function alertTypeLabel(type: AlertType): string {
  switch (type) {
    case "UNRESPONSIVE_PATIENT":
      return "Unresponsive Patient";
    case "NOTIFICATION_DELIVERY_FAILED":
      return "Delivery Failed";
    case "CONTROL_DUE_TODAY_UNBOOKED":
      return "Due Today (Unbooked)";
  }
}

export default function ReceptionistAlertsClient() {
  const [data, setData] = useState<DashboardAlertsPayload | null>(null);
  const [thresholdDays, setThresholdDays] = useState<number>(5);
  const [priorityFilter, setPriorityFilter] = useState<string>("ALL");
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>("");
  const [toastMessage, setToastMessage] = useState<string>("");

  // Active modal state for logging receptionist follow-up
  const [selectedAlert, setSelectedAlert] =
    useState<DashboardActionItem | null>(null);
  const [actionType, setActionType] =
    useState<ReceptionistActionType>("CALLED_PATIENT");
  const [staffName, setStaffName] = useState<string>("");
  const [notes, setNotes] = useState<string>("");
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [modalError, setModalError] = useState<string>("");

const loadAlerts = useCallback(async (days: number) => {
    setLoading(true);
    setError('');
    try {
      const result = await fetchDashboardAlerts(days);
      setData(result);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to fetch dashboard alerts.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    fetchDashboardAlerts(thresholdDays)
      .then((result) => {
        if (isMounted) {
          setData(result);
          setError('');
        }
      })
      .catch((err) => {
        if (isMounted) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to fetch dashboard alerts.'
          );
        }
      })
      .finally(() => {
        if (isMounted) {
          setLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [thresholdDays]);

  function openFollowUpModal(item: DashboardActionItem) {
    setSelectedAlert(item);
    setActionType("CALLED_PATIENT");
    setNotes("");
    setModalError("");
  }

  async function handleFollowUpSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedAlert) return;

    if (staffName.trim().length < 2) {
      setModalError("Please enter the receptionist or staff member name.");
      return;
    }

    setSubmitting(true);
    setModalError("");

    try {
      await submitAlertFollowUp(selectedAlert.patientProcedureId, {
        actionType,
        staffName: staffName.trim(),
        notes: notes.trim() || undefined,
      });

      const patientFullName = `${selectedAlert.patient.firstName} ${selectedAlert.patient.lastName}`;
      setSelectedAlert(null);
      setNotes("");
      setToastMessage(
        `Follow-up recorded for ${patientFullName} (${actionType.replaceAll("_", " ")}).`,
      );
      await loadAlerts(thresholdDays);
    } catch (err) {
      setModalError(
        err instanceof Error ? err.message : "Could not save follow-up log.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  const filteredQueue = (data?.actionQueue ?? []).filter((item) => {
    const matchesPriority =
      priorityFilter === "ALL" || item.priority === priorityFilter;

    const query = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !query ||
      `${item.patient.firstName} ${item.patient.lastName}`
        .toLowerCase()
        .includes(query) ||
      item.patient.phone.toLowerCase().includes(query) ||
      item.procedureName.toLowerCase().includes(query) ||
      (item.dentistName && item.dentistName.toLowerCase().includes(query));

    return matchesPriority && matchesSearch;
  });

  return (
    <div className="space-y-6">
      {/* Top Control Bar */}
      <section className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Receptionist Follow-Up Action Queue
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Prioritized escalations for unresponsive patients, failed message
            deliveries, and unbooked controls due today.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label
            htmlFor="threshold-select"
            className="text-sm font-medium text-slate-700"
          >
            Unresponsive window:
          </label>
          <select
            id="threshold-select"
            value={thresholdDays}
            onChange={(e) => setThresholdDays(Number(e.target.value))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800"
          >
            <option value={0}>0 days (Immediate / Today)</option>
            <option value={3}>3+ days without response</option>
            <option value={5}>5+ days (Standard SLA)</option>
            <option value={7}>7+ days overdue</option>
          </select>

          <button
            type="button"
            onClick={() => void loadAlerts(thresholdDays)}
            disabled={loading}
            className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-50"
          >
            {loading ? "Refreshing..." : "Refresh Queue"}
          </button>
        </div>
      </section>

      {toastMessage && (
        <div
          role="status"
          className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-900"
        >
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage("")}
            className="ml-4 font-bold text-emerald-800 hover:text-emerald-950"
            aria-label="Close notification"
          >
            ×
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      {/* KPI Cards */}
      {data && (
        <section
          aria-label="Receptionist alert metrics"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">
              Open Action Alerts
            </p>
            <p className="mt-2 text-3xl font-bold text-slate-900">
              {data.kpis.totalOpenAlerts}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {data.kpis.criticalEscalationsCount} critical escalations
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">
              Unresponsive Patients
            </p>
            <p className="mt-2 text-3xl font-bold text-amber-600">
              {data.kpis.unresponsivePatientsCount}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Threshold: {thresholdDays} day(s) post-reminder
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">
              Failed Deliveries
            </p>
            <p className="mt-2 text-3xl font-bold text-red-600">
              {data.kpis.failedDeliveriesCount}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              WhatsApp / SMS requiring phone check
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">
              Booked Follow-ups
            </p>
            <p className="mt-2 text-3xl font-bold text-teal-700">
              {data.kpis.scheduledAppointmentsCount}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Across {data.kpis.totalActivePatients} active patients
            </p>
          </div>
        </section>
      )}

      {/* Filter & Search Bar */}
      <section className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm md:flex-row md:items-center">
        <div className="flex flex-wrap gap-2">
          {(["ALL", "CRITICAL", "HIGH", "MODERATE"] as const).map((level) => (
            <button
              key={level}
              type="button"
              onClick={() => setPriorityFilter(level)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                priorityFilter === level
                  ? "bg-teal-700 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {level === "ALL" ? "All Priorities" : level}
            </button>
          ))}
        </div>

        <input
          type="search"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search patient, phone, procedure, or dentist..."
          className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-800 md:w-80"
        />
      </section>

      {/* Action Queue List */}
      <section className="space-y-4">
        {loading && !data ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-slate-500">
            Loading receptionist alert queue...
          </div>
        ) : filteredQueue.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
            <p className="text-lg font-semibold text-slate-800">
              No pending alerts match the current filter.
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Try lowering the unresponsive window to 0 days to inspect recent
              outreach activity.
            </p>
          </div>
        ) : (
          filteredQueue.map((item) => (
            <article
              key={item.alertId}
              className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:flex-row lg:items-center"
            >
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${priorityBadgeStyle(
                      item.priority,
                    )}`}
                  >
                    {item.priority}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                    {alertTypeLabel(item.alertType)}
                  </span>
                  <span className="text-xs text-slate-500">
                    Due:{" "}
                    {new Date(item.followUpDueDate).toLocaleDateString(
                      "en-US",
                      {
                        dateStyle: "medium",
                      },
                    )}
                  </span>
                </div>

                <h3 className="text-lg font-bold text-slate-900">
                  {item.title}
                </h3>

                <p className="text-sm text-slate-600">{item.description}</p>

                <div className="flex flex-wrap gap-x-6 gap-y-1 pt-1 text-sm text-slate-700">
                  <span>
                    <strong>Phone:</strong> {item.patient.phone}
                  </span>
                  <span>
                    <strong>Email:</strong> {item.patient.email}
                  </span>
                  <span>
                    <strong>Procedure:</strong> {item.procedureName}
                  </span>
                  {item.dentistName && (
                    <span>
                      <strong>Provider:</strong> {item.dentistName}
                    </span>
                  )}
                </div>

                <p className="text-xs font-medium text-teal-800">
                  Recommended action: {item.recommendedAction}
                </p>
                {item.outreachNotes && (
                  <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-950">
                    <p className="font-semibold">
                      Recorded Desk Follow-Up History:
                    </p>
                    <pre className="mt-1 whitespace-pre-wrap font-sans">
                      {item.outreachNotes}
                    </pre>
                  </div>
                )}
              </div>

              <div className="flex shrink-0 flex-col gap-2 sm:flex-row lg:flex-col">
                <a
                  href={`tel:${item.patient.phone}`}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-center text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
                >
                  Call {item.patient.phone}
                </a>
                <button
                  type="button"
                  onClick={() => openFollowUpModal(item)}
                  className="rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800"
                >
                  Log Follow-Up Action
                </button>
              </div>
            </article>
          ))
        )}
      </section>

      {/* Follow-Up Logging Modal */}
      {selectedAlert && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="followup-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3
                  id="followup-modal-title"
                  className="text-xl font-bold text-slate-900"
                >
                  Log Receptionist Outreach
                </h3>
                <p className="mt-1 text-sm text-slate-600">
                  Patient:{" "}
                  <strong>
                    {selectedAlert.patient.firstName}{" "}
                    {selectedAlert.patient.lastName}
                  </strong>{" "}
                  ({selectedAlert.procedureName})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAlert(null)}
                className="rounded-lg px-2.5 py-1 text-lg font-bold text-slate-500 hover:bg-slate-100"
                aria-label="Close modal"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleFollowUpSubmit} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="staff-name"
                  className="mb-1.5 block text-sm font-semibold text-slate-800"
                >
                  Receptionist / Staff Name *
                </label>
                <input
                  id="staff-name"
                  type="text"
                  required
                  value={staffName}
                  onChange={(e) => setStaffName(e.target.value)}
                  placeholder="e.g., Andrea Morales"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900"
                />
              </div>

              <div>
                <label
                  htmlFor="action-type"
                  className="mb-1.5 block text-sm font-semibold text-slate-800"
                >
                  Outreach Outcome *
                </label>
                <select
                  id="action-type"
                  value={actionType}
                  onChange={(e) =>
                    setActionType(e.target.value as ReceptionistActionType)
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900"
                >
                  {ACTION_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-slate-500">
                  {
                    ACTION_OPTIONS.find((opt) => opt.value === actionType)
                      ?.helper
                  }
                </p>
              </div>

              <div>
                <label
                  htmlFor="outreach-notes"
                  className="mb-1.5 block text-sm font-semibold text-slate-800"
                >
                  Clinical / Desk Notes (Optional)
                </label>
                <textarea
                  id="outreach-notes"
                  rows={3}
                  maxLength={500}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Summarize conversation details, preferred callback time, or reason for dismissal..."
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900"
                />
              </div>

              {modalError && (
                <p
                  role="alert"
                  className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
                >
                  {modalError}
                </p>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedAlert(null)}
                  disabled={submitting}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                >
                  {submitting ? "Saving..." : "Save Follow-Up Record"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
