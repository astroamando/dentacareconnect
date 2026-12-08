import Link from 'next/link';
import AppointmentsManagerClient from '@/components/appointments/AppointmentsManagerClient';

export const metadata = {
  title: 'Appointments | DentaCare Connect',
  description:
    'Manage patient follow-up appointments, attendance, and manual desk bookings.',
};

export default function AdminAppointmentsPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <header className="bg-teal-700 text-white shadow-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-6">
          <div>
            <h1 className="text-2xl font-bold">DentaCare Connect</h1>
            <p className="text-sm text-teal-100">
              Clinical Appointment &amp; Attendance Manager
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
            <Link
              href="/admin/alerts"
              className="rounded-full bg-teal-800/70 px-4 py-2 text-sm font-medium text-teal-100 transition hover:bg-teal-800 hover:text-white"
            >
              Reception Alerts
            </Link>
            <span className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-teal-800">
              Appointments
            </span>
            <Link
              href="/admin/analytics"
              className="rounded-full bg-teal-800/70 px-4 py-2 text-sm font-medium text-teal-100 transition hover:bg-teal-800 hover:text-white"
            >
              Admin Analytics
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <AppointmentsManagerClient />
      </main>
    </div>
  );
}
