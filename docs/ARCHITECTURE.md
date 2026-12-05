# Architecture

DentaCare Connect tracks dental follow-up controls, reminds patients through several channels, and lets them book without logging in.

## Four layers

```
Patient / Staff browser
        |
[1 Presentation]  Next.js (App Router) + React + Tailwind CSS      frontend/
        |  HTTPS / JSON
[2 API]           Express + TypeScript: routes -> validators ->     src/routes, src/validators,
                  controllers -> services                           src/controllers, src/middlewares
        |
[3 Automation]    node-cron jobs: control engine + reminder sweep   src/jobs, src/services
        |
[4 Data]          PostgreSQL via Prisma ORM                         prisma/schema.prisma
        |
External: Twilio (WhatsApp, SMS), Resend (email)
```

| Layer | Responsibility | Key files |
|---|---|---|
| Presentation | Patient portal page, booking page `/book/[token]`, admin analytics `/admin/analytics` | `frontend/src/app`, `frontend/src/components` |
| API | HTTP routing, input validation (express-validator), central error handler, security headers (helmet), CORS | `src/app.ts`, `src/middlewares/*` |
| Automation | Find follow-ups that are due, build the daily queue, send reminders, detect unresponsive patients | `src/jobs/controlEngine.job.ts`, `src/jobs/reminder.job.ts`, `src/services/controlEngine.service.ts`, `src/services/unresponsive.service.ts` |
| Data | Relational storage | `prisma/schema.prisma`, `prisma/migrations` |

Code inside the API follows one pattern: **route -> validator -> `validateRequest` -> controller -> service -> Prisma**. Errors are thrown as `ApiError` and turned into JSON by `errorHandler`; Prisma error codes `P2002`, `P2003` and `P2025` map to 409, 400 and 404.

## Data model

```
User (staff) 1---* PatientProcedure *---1 Patient
Procedure    1---* PatientProcedure
Patient      1---* Appointment  *---1 PatientProcedure
Patient      1---* Reminder     *---1 PatientProcedure
Reminder     *---0..1 Appointment
```

| Model | Main fields |
|---|---|
| `User` | email, role (`ADMIN`, `DENTAL_ASSISTANT`, `DENTIST`), isActive |
| `Patient` | name, unique email, phone, preferredChannel (`EMAIL`, `WHATSAPP`, `SMS`), isActive |
| `Procedure` | unique name and code, `defaultFollowUpDays`, category |
| `PatientProcedure` | patient, procedure, performedBy, procedureDate, **followUpDueDate**, status |
| `Appointment` | patient, optional treatment and dentist, scheduledAt, durationMinutes (30), status |
| `Reminder` | channel, status, scheduledFor, sentAt, unique **bookingToken** (UUID), externalMessageId (Twilio SID), retryCount, isEscalated |

Statuses:

- Treatment: `PENDING_FOLLOWUP`, `FOLLOWUP_SCHEDULED`, `COMPLETED`, `OVERDUE`, `CANCELLED`
- Appointment: `PENDING`, `CONFIRMED`, `COMPLETED`, `CANCELLED`, `NO_SHOW`
- Reminder: `PENDING`, `SENT`, `DELIVERED`, `FAILED`, `CANCELLED`, `READ`

## Main flows

**1. Record a treatment.** Staff register a patient and a procedure. The request must include `followUpDays`; the follow-up date is the procedure date plus that many days, and the value is saved as the procedure type's default.

**2. Daily control and reminders.** The scheduler (default 08:00 America/Bogota) selects treatments whose follow-up date is within `REMINDER_LOOKAHEAD_DAYS`, skips ones reminded within `REMINDER_COOLDOWN_HOURS`, creates a `Reminder` with a new `bookingToken`, and sends it on the patient's preferred channel. WhatsApp failure falls back to SMS. Every attempt is stored, and Twilio status callbacks update it (`DELIVERED`, `READ`, `FAILED`).

**3. Self-service booking.** The message contains a link with the booking token. The page loads the treatment and free 30-minute slots (08:00-11:30 and 14:00-17:30 Bogota time, Monday to Saturday) from `GET /api/public/schedule/:token`, and the patient confirms with `POST`. In one transaction the appointment is created or moved, the treatment becomes `FOLLOWUP_SCHEDULED`, and the reminder is linked.

**4. Unresponsive patients.** A patient is flagged when a reminder was sent at least `UNRESPONSIVE_THRESHOLD_DAYS` (5) ago, the treatment is still pending or overdue, and there is no active appointment. Urgency is `MODERATE`, `HIGH` or `CRITICAL` from days since the first notification and days overdue. Staff see these cases in the dashboard alerts and record the outcome of manual calls.

**5. Analytics.** `/api/analytics` aggregates compliance rate, drop-offs, channel performance and manual outreach results, and exports CSV and PDF reports.

## Known gaps

See [sprint-3-test-report.md](sprint-3-test-report.md). The most important: unresolved merge conflicts on `main`, no authentication, a double-booking race, and three different booking-link formats.
