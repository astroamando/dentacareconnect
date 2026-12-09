"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  createAppointment,
  fetchAppointments,
  fetchPatientsForSelector,
  SelectablePatientOption,
  updateAppointment,
} from "@/lib/appointmentApi";
import { AppointmentItem, AppointmentStatus } from "@/types/appointment";

const STATUS_BADGES: Record<AppointmentStatus, string> = {
  CONFIRMED: "bg-teal-100 text-teal-800 border-teal-200",
  PENDING: "bg-amber-100 text-amber-800 border-amber-200",
  COMPLETED: "bg-emerald-100 text-emerald-800 border-emerald-200",
  CANCELLED: "bg-slate-200 text-slate-700 border-slate-300",
  NO_SHOW: "bg-red-100 text-red-800 border-red-200",
};

const CLINIC_TIME_SLOTS = [
  "08:00",
  "08:30",
  "09:00",
  "09:30",
  "10:00",
  "10:30",
  "11:00",
  "11:30",
  "14:00",
  "14:30",
  "15:00",
  "15:30",
  "16:00",
  "16:30",
  "17:00",
  "17:30",
];

export default function AppointmentsManagerClient() {
  const [appointments, setAppointments] = useState<AppointmentItem[]>([]);
  const [patients, setPatients] = useState<SelectablePatientOption[]>([]);
  const [dateFilter, setDateFilter] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<AppointmentStatus | "">("");
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>("");
  const [toastMessage, setToastMessage] = useState<string>("");
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // New Appointment Modal
  const [isCreateOpen, setIsCreateOpen] = useState<boolean>(false);
  const [selectedPatientId, setSelectedPatientId] = useState<string>("");
  const [manualPatientId, setManualPatientId] = useState<string>("");
  const [selectedProcedureId, setSelectedProcedureId] = useState<string>("");
  const [bookingDate, setBookingDate] = useState<string>("");
  const [bookingTime, setBookingTime] = useState<string>("09:00");
  const [durationMinutes, setDurationMinutes] = useState<number>(30);
  const [notes, setNotes] = useState<string>("");
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [modalError, setModalError] = useState<string>("");

  // Reschedule Modal
  const [rescheduleTarget, setRescheduleTarget] =
    useState<AppointmentItem | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState<string>("");
  const [rescheduleTime, setRescheduleTime] = useState<string>("09:00");

  const reloadAppointments = useCallback(
    async (date: string, status: AppointmentStatus | "") => {
      setLoading(true);
      setError("");
      try {
        const list = await fetchAppointments({ date, status });
        setAppointments(list);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Unable to load appointments.",
        );
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    let isMounted = true;

    Promise.all([
      fetchAppointments({ date: dateFilter, status: statusFilter }),
      fetchPatientsForSelector(),
    ])
      .then(([list, patientOptions]) => {
        if (isMounted) {
          setAppointments(list);
          setPatients(patientOptions);
          setError("");
        }
      })
      .catch((err) => {
        if (isMounted) {
          setError(
            err instanceof Error ? err.message : "Unable to load appointments.",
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
  }, [dateFilter, statusFilter]);

  async function handleQuickStatusChange(
    appointment: AppointmentItem,
    nextStatus: AppointmentStatus,
  ) {
    setUpdatingId(appointment.id);
    setError("");
    try {
      await updateAppointment(appointment.id, { status: nextStatus });
      setToastMessage(
        `Appointment for ${appointment.patient.firstName} ${appointment.patient.lastName} marked as ${nextStatus}.`,
      );
      await reloadAppointments(dateFilter, statusFilter);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update appointment.",
      );
    } finally {
      setUpdatingId(null);
    }
  }

  function openCreateModal() {
    setSelectedPatientId(patients[0]?.id ?? "");
    setManualPatientId("");
    setSelectedProcedureId("");
    setBookingDate(new Date().toISOString().slice(0, 10));
    setBookingTime("09:00");
    setDurationMinutes(30);
    setNotes("");
    setModalError("");
    setIsCreateOpen(true);
  }

  async function handleCreateSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const resolvedPatientId = (selectedPatientId || manualPatientId).trim();

    if (!resolvedPatientId) {
      setModalError("Please select a patient or enter a valid Patient UUID.");
      return;
    }
    if (!bookingDate || !bookingTime) {
      setModalError("Please select both date and time slot.");
      return;
    }

    setSubmitting(true);
    setModalError("");

    try {
      const scheduledAt = new Date(
        `${bookingDate}T${bookingTime}:00.000-05:00`,
      ).toISOString();

      await createAppointment({
        patientId: resolvedPatientId,
        patientProcedureId: selectedProcedureId || undefined,
        scheduledAt,
        durationMinutes,
        notes: notes.trim() || undefined,
      });

      setIsCreateOpen(false);
      setToastMessage("New appointment scheduled and confirmed.");
      await reloadAppointments(dateFilter, statusFilter);
    } catch (err) {
      setModalError(
        err instanceof Error ? err.message : "Could not schedule appointment.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  function openRescheduleModal(appt: AppointmentItem) {
    const dt = new Date(appt.scheduledAt);
    const localDate = dt.toLocaleDateString("en-CA", {
      timeZone: "America/Bogota",
    });
    const localTime = dt.toLocaleTimeString("en-GB", {
      timeZone: "America/Bogota",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    setRescheduleTarget(appt);
    setRescheduleDate(localDate);
    setRescheduleTime(
      CLINIC_TIME_SLOTS.includes(localTime) ? localTime : "09:00",
    );
    setModalError("");
  }

  async function handleRescheduleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!rescheduleTarget || !rescheduleDate || !rescheduleTime) return;

    setSubmitting(true);
    setModalError("");

    try {
      const scheduledAt = new Date(
        `${rescheduleDate}T${rescheduleTime}:00.000-05:00`,
      ).toISOString();

      await updateAppointment(rescheduleTarget.id, {
        scheduledAt,
        status: "CONFIRMED",
      });

      setToastMessage(
        `Rescheduled appointment for ${rescheduleTarget.patient.firstName} ${rescheduleTarget.patient.lastName}.`,
      );
      setRescheduleTarget(null);
      await reloadAppointments(dateFilter, statusFilter);
    } catch (err) {
      setModalError(
        err instanceof Error
          ? err.message
          : "Could not reschedule appointment.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  // Build unique patient options from fetched patients OR existing appointments
  const patientOptionsMap = new Map<
    string,
    {
      id: string;
      label: string;
      procedures: Array<{ id: string; label: string }>;
    }
  >();

  for (const p of patients) {
    patientOptionsMap.set(p.id, {
      id: p.id,
      label: `${p.firstName} ${p.lastName} (${p.phone})`,
      procedures: (p.patientProcedures ?? []).map((pp) => ({
        id: pp.id,
        label: `${pp.procedure?.name ?? pp.procedureName ?? "Follow-up Treatment"} [${pp.status}]`,
      })),
    });
  }

  for (const appt of appointments) {
    if (!patientOptionsMap.has(appt.patient.id)) {
      patientOptionsMap.set(appt.patient.id, {
        id: appt.patient.id,
        label: `${appt.patient.firstName} ${appt.patient.lastName} (${appt.patient.phone})`,
        procedures: appt.patientProcedure
          ? [
              {
                id: appt.patientProcedure.id,
                label: appt.patientProcedure.procedure.name,
              },
            ]
          : [],
      });
    }
  }

  const availablePatients = Array.from(patientOptionsMap.values());
  const activePatientOption = availablePatients.find(
    (p) => p.id === selectedPatientId,
  );

  const filteredAppointments = appointments.filter((appt) => {
    const query = searchTerm.trim().toLowerCase();
    if (!query) return true;
    const fullName =
      `${appt.patient.firstName} ${appt.patient.lastName}`.toLowerCase();
    const procName = appt.patientProcedure?.procedure.name.toLowerCase() ?? "";
    return (
      fullName.includes(query) ||
      appt.patient.phone.toLowerCase().includes(query) ||
      procName.includes(query)
    );
  });

  const confirmedCount = appointments.filter(
    (a) => a.status === "CONFIRMED" || a.status === "PENDING",
  ).length;
  const completedCount = appointments.filter(
    (a) => a.status === "COMPLETED",
  ).length;
  const noShowCount = appointments.filter((a) => a.status === "NO_SHOW").length;

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <section className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Clinic Appointment Schedule
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Manage follow-up visits, record attendance, reschedule time slots,
            and create manual desk bookings.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => void reloadAppointments(dateFilter, statusFilter)}
            disabled={loading}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {loading ? "Loading..." : "Refresh"}
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-teal-800"
          >
            + New Appointment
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

      {/* KPI Summary */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Total Displayed</p>
          <p className="mt-2 text-3xl font-bold text-slate-900">
            {appointments.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {dateFilter ? `Filtered for ${dateFilter}` : "All scheduled dates"}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">
            Upcoming / Confirmed
          </p>
          <p className="mt-2 text-3xl font-bold text-teal-700">
            {confirmedCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Active follow-up bookings
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">
            Completed Controls
          </p>
          <p className="mt-2 text-3xl font-bold text-emerald-600">
            {completedCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Synced as COMPLETED treatments
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">No-Shows</p>
          <p className="mt-2 text-3xl font-bold text-red-600">{noShowCount}</p>
          <p className="mt-1 text-xs text-slate-500">
            Returned to OVERDUE follow-up
          </p>
        </div>
      </section>

      {/* Filters */}
      <section className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm lg:flex-row lg:items-center">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label htmlFor="date-filter" className="sr-only">
              Filter by date
            </label>
            <input
              id="date-filter"
              type="date"
              value={dateFilter}
              onChange={(e) => {
                setLoading(true);
                setDateFilter(e.target.value);
              }}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800"
            />
          </div>

          {dateFilter && (
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                setDateFilter("");
              }}
              className="text-xs font-semibold text-teal-700 hover:underline"
            >
              Clear date
            </button>
          )}

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => {
              setLoading(true);
              setStatusFilter(e.target.value as AppointmentStatus | "");
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
          >
            <option value="">All Statuses</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="PENDING">Pending</option>
            <option value="COMPLETED">Completed</option>
            <option value="NO_SHOW">No-Show</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>

        <input
          type="search"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search patient, phone, or procedure..."
          className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-800 lg:w-72"
        />
      </section>

      {/* Appointments Table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {loading && appointments.length === 0 ? (
          <div className="p-8 text-center text-slate-500">
            Loading appointments...
          </div>
        ) : filteredAppointments.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-lg font-semibold text-slate-800">
              No appointments found.
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Click <strong>+ New Appointment</strong> to schedule a patient
              follow-up.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="px-5 py-3.5">Date &amp; Time</th>
                  <th className="px-5 py-3.5">Patient</th>
                  <th className="px-5 py-3.5">Procedure &amp; Provider</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Quick Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAppointments.map((appt) => {
                  const dt = new Date(appt.scheduledAt);
                  const dateLabel = dt.toLocaleDateString("en-US", {
                    timeZone: "America/Bogota",
                    dateStyle: "medium",
                  });
                  const timeLabel = dt.toLocaleTimeString("en-US", {
                    timeZone: "America/Bogota",
                    hour: "2-digit",
                    minute: "2-digit",
                  });
                  const isBusy = updatingId === appt.id;

                  return (
                    <tr key={appt.id} className="hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-5 py-4">
                        <p className="font-semibold text-slate-900">
                          {dateLabel}
                        </p>
                        <p className="text-xs text-slate-500">
                          {timeLabel} ({appt.durationMinutes} min)
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        <p className="font-semibold text-slate-900">
                          {appt.patient.firstName} {appt.patient.lastName}
                        </p>
                        <p className="text-xs text-slate-500">
                          {appt.patient.phone}
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        <p className="font-medium text-slate-800">
                          {appt.patientProcedure?.procedure.name ??
                            "General Consultation"}
                        </p>
                        <p className="text-xs text-slate-500">
                          {appt.user
                            ? `Dr. ${appt.user.firstName} ${appt.user.lastName}`
                            : "Unassigned provider"}
                        </p>
                        {appt.notes && (
                          <p className="mt-1 line-clamp-1 max-w-xs text-xs text-slate-500">
                            {appt.notes}
                          </p>
                        )}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                            STATUS_BADGES[appt.status]
                          }`}
                        >
                          {appt.status}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-right">
                        <div className="flex flex-wrap justify-end gap-2">
                          {(appt.status === "CONFIRMED" ||
                            appt.status === "PENDING") && (
                            <>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  void handleQuickStatusChange(
                                    appt,
                                    "COMPLETED",
                                  )
                                }
                                className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                              >
                                Mark Attended
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => openRescheduleModal(appt)}
                                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                              >
                                Reschedule
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  void handleQuickStatusChange(appt, "NO_SHOW")
                                }
                                className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                              >
                                No-Show
                              </button>
                            </>
                          )}
                          {(appt.status === "NO_SHOW" ||
                            appt.status === "CANCELLED") && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => openRescheduleModal(appt)}
                              className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                            >
                              Rebook
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* New Appointment Modal */}
      {isCreateOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-appt-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3
                id="new-appt-title"
                className="text-xl font-bold text-slate-900"
              >
                Schedule Desk Appointment
              </h3>
              <button
                type="button"
                onClick={() => setIsCreateOpen(false)}
                className="rounded-lg px-2.5 py-1 text-lg font-bold text-slate-500 hover:bg-slate-100"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="mt-4 space-y-4">
              {availablePatients.length > 0 ? (
                <div>
                  <label
                    htmlFor="patient-select"
                    className="mb-1 block text-sm font-semibold text-slate-800"
                  >
                    Patient *
                  </label>
                  <select
                    id="patient-select"
                    value={selectedPatientId}
                    onChange={(e) => {
                      setSelectedPatientId(e.target.value);
                      setSelectedProcedureId("");
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900"
                  >
                    <option value="">-- Select Patient --</option>
                    {availablePatients.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label
                    htmlFor="patient-uuid"
                    className="mb-1 block text-sm font-semibold text-slate-800"
                  >
                    Patient UUID *
                  </label>
                  <input
                    id="patient-uuid"
                    type="text"
                    required
                    value={manualPatientId}
                    onChange={(e) => setManualPatientId(e.target.value)}
                    placeholder="Paste patient UUID..."
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900"
                  />
                </div>
              )}

              {activePatientOption &&
                activePatientOption.procedures.length > 0 && (
                  <div>
                    <label
                      htmlFor="procedure-select"
                      className="mb-1 block text-sm font-semibold text-slate-800"
                    >
                      Linked Treatment Follow-Up (Optional)
                    </label>
                    <select
                      id="procedure-select"
                      value={selectedProcedureId}
                      onChange={(e) => setSelectedProcedureId(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900"
                    >
                      <option value="">-- None / General Visit --</option>
                      {activePatientOption.procedures.map((proc) => (
                        <option key={proc.id} value={proc.id}>
                          {proc.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="booking-date"
                    className="mb-1 block text-sm font-semibold text-slate-800"
                  >
                    Date *
                  </label>
                  <input
                    id="booking-date"
                    type="date"
                    required
                    value={bookingDate}
                    onChange={(e) => setBookingDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>

                <div>
                  <label
                    htmlFor="booking-time"
                    className="mb-1 block text-sm font-semibold text-slate-800"
                  >
                    Time (Bogotá) *
                  </label>
                  <select
                    id="booking-time"
                    value={bookingTime}
                    onChange={(e) => setBookingTime(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  >
                    {CLINIC_TIME_SLOTS.map((slot) => (
                      <option key={slot} value={slot}>
                        {slot}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="duration-mins"
                    className="mb-1 block text-sm font-semibold text-slate-800"
                  >
                    Duration
                  </label>
                  <select
                    id="duration-mins"
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  >
                    <option value={20}>20 min</option>
                    <option value={30}>30 min</option>
                    <option value={45}>45 min</option>
                    <option value={60}>60 min</option>
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="appt-notes"
                  className="mb-1 block text-sm font-semibold text-slate-800"
                >
                  Reception Notes (Optional)
                </label>
                <textarea
                  id="appt-notes"
                  rows={2}
                  maxLength={500}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Scheduled via phone call..."
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
                />
              </div>

              {modalError && (
                <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                  {modalError}
                </p>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-teal-700 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                >
                  {submitting ? "Saving..." : "Confirm Booking"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reschedule Modal */}
      {rescheduleTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reschedule-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3
                id="reschedule-title"
                className="text-xl font-bold text-slate-900"
              >
                Reschedule Appointment
              </h3>
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="rounded-lg px-2.5 py-1 text-lg font-bold text-slate-500 hover:bg-slate-100"
              >
                ×
              </button>
            </div>

            <p className="mt-1 text-sm text-slate-600">
              Patient:{" "}
              <strong>
                {rescheduleTarget.patient.firstName}{" "}
                {rescheduleTarget.patient.lastName}
              </strong>
            </p>

            <form onSubmit={handleRescheduleSubmit} className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="reschedule-date"
                    className="mb-1 block text-sm font-semibold text-slate-800"
                  >
                    New Date *
                  </label>
                  <input
                    id="reschedule-date"
                    type="date"
                    required
                    value={rescheduleDate}
                    onChange={(e) => setRescheduleDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>

                <div>
                  <label
                    htmlFor="reschedule-time"
                    className="mb-1 block text-sm font-semibold text-slate-800"
                  >
                    New Time *
                  </label>
                  <select
                    id="reschedule-time"
                    value={rescheduleTime}
                    onChange={(e) => setRescheduleTime(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  >
                    {CLINIC_TIME_SLOTS.map((slot) => (
                      <option key={slot} value={slot}>
                        {slot}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {modalError && (
                <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                  {modalError}
                </p>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setRescheduleTarget(null)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-teal-700 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                >
                  {submitting ? "Updating..." : "Save New Time"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
