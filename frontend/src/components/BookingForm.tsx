
"use client";

import { useState, type FormEvent } from "react";

type BookingFormProps = {
  procedureName: string;
  onCancel: () => void;
  onConfirm: (date: string, time: string) => void;
};

const timeSlots = [
  "08:00 AM",
  "09:00 AM",
  "10:00 AM",
  "11:00 AM",
  "01:00 PM",
  "02:00 PM",
  "03:00 PM",
  "04:00 PM",
];

export default function BookingForm({
  procedureName,
  onCancel,
  onConfirm,
}: BookingFormProps) {
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedTime, setSelectedTime] = useState("");

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);

  const minDate = [
    tomorrow.getFullYear(),
    String(tomorrow.getMonth() + 1).padStart(2, "0"),
    String(tomorrow.getDate()).padStart(2, "0"),
  ].join("-");

  const validDate = selectedDate >= minDate;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!validDate || !selectedTime) {
      return;
    }

    onConfirm(selectedDate, selectedTime);
  }

  return (
    <section className="mt-6 rounded-xl border border-teal-200 bg-teal-50 p-4 sm:p-6">
      <h3 className="text-xl font-bold text-teal-800">
        Schedule Appointment
      </h3>

      <p className="mt-2 text-sm text-slate-600">
        Follow-up for {procedureName}
      </p>

      <p className="mt-2 text-sm text-slate-600">
        Demo booking only. Times do not represent actual
        clinic availability.
      </p>

      <form onSubmit={handleSubmit} className="mt-5 space-y-5">
        <div>
          <label
            htmlFor="appointment-date"
            className="mb-2 block font-semibold"
          >
            Select Appointment Date
          </label>

          <input
            id="appointment-date"
            type="date"
            min={minDate}
            value={selectedDate}
            onChange={(event) => {
              setSelectedDate(event.target.value);
              setSelectedTime("");
            }}
            required
            className="w-full min-w-0 rounded-lg border border-slate-300 bg-white p-3 text-slate-800"
          />

          {selectedDate && !validDate && (
            <p className="mt-2 text-sm text-red-700">
              Please select a future date.
            </p>
          )}
        </div>

        <fieldset>
          <legend className="mb-3 font-semibold">
            Select Appointment Time
          </legend>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {timeSlots.map((time) => (
              <button
                key={time}
                type="button"
                disabled={!validDate}
                aria-pressed={selectedTime === time}
                onClick={() => setSelectedTime(time)}
                className={`rounded-lg border px-3 py-3 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
                  selectedTime === time
                    ? "border-teal-700 bg-teal-700 text-white"
                    : "border-slate-300 bg-white text-slate-700 hover:border-teal-600"
                }`}
              >
                {time}
              </button>
            ))}
          </div>
        </fieldset>

        {validDate && selectedTime && (
          <div
            aria-live="polite"
            className="rounded-lg border border-teal-200 bg-white p-4"
          >
            <h4 className="font-semibold text-teal-800">
              Appointment Summary
            </h4>

            <p className="mt-2 text-sm">
              Procedure: {procedureName}
            </p>

            <p className="text-sm">
              Date: {selectedDate}
            </p>

            <p className="text-sm">
              Time: {selectedTime}
            </p>
          </div>
        )}

        <div className="flex flex-col gap-3 sm:flex-row">
          <button
            type="submit"
            disabled={!validDate || !selectedTime}
            className="flex-1 rounded-lg bg-teal-700 px-4 py-3 font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Confirm Demo Booking
          </button>

          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-slate-300 bg-white px-6 py-3 font-semibold text-slate-700 hover:bg-slate-100"
          >
            Cancel
          </button>
        </div>
      </form>
    </section>
  );
}
