
"use client";

import Link from "next/link";
import { useState } from "react";
import BookingForm from "@/components/BookingForm";

const procedures = [
  {
    id: 1,
    name: "Root Canal Treatment",
    category: "Endodontics",
    procedureDate: "November 19, 2026",
    followUpDate: "December 3, 2026",
  },
  {
    id: 2,
    name: "Dental Cleaning",
    category: "Preventive Care",
    procedureDate: "November 26, 2026",
    followUpDate: "December 10, 2026",
  },
];

type Booking = {
  date: string;
  time: string;
};

export default function Home() {
  const [activeProcedure, setActiveProcedure] =
    useState<number | null>(null);

  const [bookings, setBookings] =
    useState<Record<number, Booking>>({});

  const [message, setMessage] = useState("");

  const scheduledCount = Object.keys(bookings).length;
  const pendingCount = procedures.length - scheduledCount;

  function confirmBooking(
    procedureId: number,
    date: string,
    time: string
  ) {
    setBookings((previous) => ({
      ...previous,
      [procedureId]: { date, time },
    }));

    setActiveProcedure(null);
    setMessage(
      `Demo appointment confirmed for ${date} at ${time}.`
    );
  }

  function cancelBooking(procedureId: number) {
    setBookings((previous) => {
      const updated = { ...previous };
      delete updated[procedureId];
      return updated;
    });

    setMessage("Demo appointment cancelled.");
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <header className="bg-teal-700 text-white shadow-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-6">
          <div>
            <h1 className="text-2xl font-bold">
              DentaCare Connect
            </h1>
            <p className="text-sm text-teal-100">
              Patient Self-Service Portal
            </p>
          </div>

          <nav
            aria-label="Portal navigation"
            className="flex flex-wrap items-center gap-2"
          >
            <span className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-teal-800">
              Patient Portal
            </span>
            <Link
              href="/admin/analytics"
              className="rounded-full bg-teal-800/70 px-4 py-2 text-sm font-medium text-teal-100 transition hover:bg-teal-800 hover:text-white"
            >
              Admin Analytics
            </Link>
            <Link
              href="/admin/alerts"
              className="rounded-full bg-teal-800/70 px-4 py-2 text-sm font-medium text-teal-100 transition hover:bg-teal-800 hover:text-white"
            >
              Reception Alerts
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <section className="mb-8">
          <h2 className="text-2xl font-bold sm:text-3xl">
            Welcome, Patient!
          </h2>

          <p className="mt-2 text-slate-600">
            Manage your dental treatments and follow-up
            appointments in one convenient place.
          </p>

          <p className="mt-3 text-sm text-slate-500">
            Demonstration portal — sample patient data.
            Bookings are not saved to the clinic database.
          </p>
        </section>

        {message && (
          <div
            role="status"
            className="mb-6 flex items-center justify-between gap-3 rounded-lg border border-teal-200 bg-teal-50 p-4 text-teal-800"
          >
            <p>{message}</p>

            <button
              type="button"
              onClick={() => setMessage("")}
              className="rounded px-3 py-2 font-bold"
              aria-label="Dismiss notification"
            >
              ×
            </button>
          </div>
        )}

        <section
          aria-label="Treatment summary"
          className="mb-10 grid grid-cols-1 gap-4 sm:grid-cols-3"
        >
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">
              Pending Follow-ups
            </p>
            <p className="mt-2 text-3xl font-bold text-teal-700">
              {pendingCount}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">
              Scheduled Appointments
            </p>
            <p className="mt-2 text-3xl font-bold text-blue-600">
              {scheduledCount}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">
              Completed Follow-ups
            </p>
            <p className="mt-2 text-3xl font-bold text-green-600">
              0
            </p>
          </div>
        </section>

        <section>
          <h2 className="mb-5 text-2xl font-bold">
            My Dental Procedures
          </h2>

          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
            {procedures.map((procedure) => {
              const booking = bookings[procedure.id];

              return (
                <article
                  key={procedure.id}
                  className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"
                >
                  <span
                    className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${
                      booking
                        ? "bg-green-100 text-green-800"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {booking
                      ? "Follow-up Scheduled (Demo)"
                      : "Pending Follow-up"}
                  </span>

                  <h3 className="mt-4 text-xl font-bold">
                    {procedure.name}
                  </h3>

                  <p className="text-sm text-slate-500">
                    {procedure.category}
                  </p>

                  <div className="my-5 space-y-3 border-t border-slate-100 pt-4">
                    <div>
                      <p className="text-sm text-slate-500">
                        Procedure Date
                      </p>
                      <p className="font-medium">
                        {procedure.procedureDate}
                      </p>
                    </div>

                    <div>
                      <p className="text-sm text-slate-500">
                        Recommended Follow-up Date
                      </p>
                      <p className="font-semibold text-teal-700">
                        {procedure.followUpDate}
                      </p>
                    </div>
                  </div>

                  {booking ? (
                    <div className="rounded-lg border border-green-200 bg-green-50 p-4">
                      <h4 className="font-bold text-green-800">
                        Demo Appointment Scheduled
                      </h4>

                      <p className="mt-2 text-sm">
                        Date: {booking.date}
                      </p>

                      <p className="text-sm">
                        Time: {booking.time}
                      </p>

                      <button
                        type="button"
                        onClick={() =>
                          cancelBooking(procedure.id)
                        }
                        className="mt-4 w-full rounded-lg border border-red-300 bg-white px-4 py-3 font-semibold text-red-700 hover:bg-red-50"
                      >
                        Cancel Appointment
                      </button>
                    </div>
                  ) : activeProcedure === procedure.id ? (
                    <BookingForm
                      key={procedure.id}
                      procedureName={procedure.name}
                      onCancel={() =>
                        setActiveProcedure(null)
                      }
                      onConfirm={(date, time) =>
                        confirmBooking(
                          procedure.id,
                          date,
                          time
                        )
                      }
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveProcedure(procedure.id);
                        setMessage("");
                      }}
                      className="w-full rounded-lg bg-teal-700 px-4 py-3 font-semibold text-white hover:bg-teal-800"
                    >
                      Schedule Appointment
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        </section>

        <section className="mt-8 rounded-xl border border-teal-200 bg-teal-50 p-5">
          <h3 className="font-semibold text-teal-800">
            Why are follow-up appointments important?
          </h3>

          <p className="mt-2 text-sm text-teal-900">
            Regular follow-up appointments help your dental
            care team monitor your recovery and maintain
            your oral health.
          </p>
        </section>
      </main>

      <footer className="mt-8 border-t border-slate-200 bg-white px-4 py-6 text-center text-sm text-slate-500">
        © 2026 DentaCare Connect. All rights reserved.
      </footer>
    </div>
  );
}
