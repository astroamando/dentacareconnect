'use client';

import { Suspense, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

function BookingContent() {
  const { token } = useParams<{ token: string }>();
  const endpoint = `${API}/api/bookings/${encodeURIComponent(token)}`;

  const [procedure, setProcedure] = useState('');
  const [date, setDate] = useState('');
  const [slots, setSlots] = useState<string[]>([]);
  const [selected, setSelected] = useState('');
  const [error, setError] = useState('');
  const [valid, setValid] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [searched, setSearched] = useState(false);
  const [confirmation, setConfirmation] = useState<{
    appointmentId: string;
    scheduledAt: string;
    emailStatus: string;
    emailProvider: string;
  } | null>(null);

  useEffect(() => {
    fetch(endpoint, {
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
    })
      .then(async response => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.message);
        setProcedure(data.procedureName);
        setValid(true);
      })
      .catch(() => setError('This booking link is invalid, expired, or unavailable.'))
      .finally(() => setLoading(false));
  }, [endpoint]);

  async function loadSlots() {
    setBusy(true);
    setError('');
    setSelected('');
    setSlots([]);
    setSearched(false);

    try {
      const response = await fetch(
        `${endpoint}/slots?date=${encodeURIComponent(date)}`,
        { cache: 'no-store', referrerPolicy: 'no-referrer' }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.message);
      setSlots(data.slots);
      setSearched(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load slots.');
    } finally {
      setBusy(false);
    }
  }

  async function confirmBooking() {
    setBusy(true);
    setError('');

    try {
      const response = await fetch(`${endpoint}/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        referrerPolicy: 'no-referrer',
        body: JSON.stringify({ scheduledAt: selected }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.message);
      setConfirmation(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Booking failed.');
      setSelected('');
      setSlots([]);
      setSearched(false);
    } finally {
      setBusy(false);
    }
  }

  function formatTime(value: string) {
    return new Date(value).toLocaleString('en-US', {
      timeZone: 'America/Bogota',
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  }

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-12 text-slate-900">
      <section className="mx-auto max-w-xl rounded-2xl bg-white p-6 shadow-lg sm:p-8">
        <p className="font-semibold text-teal-700">DentaCare Connect</p>

        <h1 className="my-4 text-3xl font-bold">
          {confirmation ? 'Appointment Confirmed' : 'Schedule Your Follow-Up'}
        </h1>

        {loading && <p>Validating your secure booking link...</p>}

        {error && (
          <p role="alert" className="my-4 rounded-lg bg-red-50 p-4 text-red-700">
            {error}
          </p>
        )}

        {confirmation ? (
          <div className="space-y-4">
            <p className="rounded-lg bg-green-100 p-4 font-semibold text-green-800">
              Your appointment has been successfully reserved.
            </p>
            <p><strong>Procedure:</strong> {procedure}</p>
            <p><strong>Date and time:</strong> {formatTime(confirmation.scheduledAt)}</p>
            <p><strong>Timezone:</strong> Colombia (America/Bogota)</p>
            <p className="break-all">
              <strong>Reference:</strong> {confirmation.appointmentId}
            </p>
            <p>
              {confirmation.emailStatus !== 'SENT'
                ? 'Your appointment is confirmed, but the email could not be sent.'
                : confirmation.emailProvider === 'mock'
                  ? 'Confirmation email simulated in development mode.'
                  : 'Confirmation email submitted for delivery.'}
            </p>
          </div>
        ) : valid && (
          <div className="space-y-5">
            <p>Follow-up procedure: <strong>{procedure}</strong></p>

            <label htmlFor="date" className="block font-medium">
              Select an appointment date
            </label>

            <input
              id="date"
              type="date"
              value={date}
              disabled={busy}
              min={new Date().toLocaleDateString('en-CA', {
                timeZone: 'America/Bogota',
              })}
              onChange={event => {
                setDate(event.target.value);
                setSlots([]);
                setSelected('');
                setSearched(false);
              }}
              className="w-full rounded-lg border p-3"
            />

            <button
              disabled={!date || busy}
              onClick={loadSlots}
              className="w-full rounded-lg bg-teal-700 p-3 font-semibold text-white disabled:opacity-50"
            >
              {busy ? 'Please wait...' : 'Check Available Times'}
            </button>

            {searched && slots.length === 0 && (
              <p>No available appointments. Please choose another date.</p>
            )}

            <div className="grid grid-cols-2 gap-3">
              {slots.map(slot => (
                <button
                  key={slot}
                  disabled={busy}
                  onClick={() => setSelected(slot)}
                  className={`rounded-lg border p-3 ${
                    selected === slot
                      ? 'bg-teal-700 text-white'
                      : 'bg-white'
                  }`}
                >
                  {new Date(slot).toLocaleTimeString('en-US', {
                    timeZone: 'America/Bogota',
                    hour: 'numeric',
                    minute: '2-digit',
                  })}
                </button>
              ))}
            </div>

            <p className="text-sm text-slate-500">
              All appointment times are displayed in Colombia time.
            </p>

            <button
              disabled={!selected || busy}
              onClick={confirmBooking}
              className="w-full rounded-lg bg-green-700 p-3 font-semibold text-white disabled:opacity-50"
            >
              Confirm Appointment
            </button>
          </div>
        )}
      </section>
    </main>
  );
}

export default function BookingPage() {
  return (
    <Suspense fallback={<p>Loading secure booking page...</p>}>
      <BookingContent />
    </Suspense>
  );
}
