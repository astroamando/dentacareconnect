# API Reference

Base URL: `http://localhost:5000` (set by `PORT`). All bodies are JSON. Successful responses look like `{ "success": true, "data": ... }`. Errors look like `{ "success": false, "statusCode": 400, "message": "...", "errors": [...] }`.

Common status codes: `400` validation error, `404` not found, `409` conflict (duplicate or booking conflict), `500` server error.

> **Authentication:** none is implemented yet, so every endpoint is open. See the test report.

## Health

| Method | Path | Description |
|---|---|---|
| GET | `/api/health` | Service status and uptime |
| GET | `/api/health/db` | Database connection and latency |

## Patients

| Method | Path | Description |
|---|---|---|
| POST | `/api/patients` | Create a patient. Required: `firstName`, `lastName` (2-60 chars), `email`, `phone` (7-20 digits, optional `+`). Optional: `documentId`, `whatsappNumber`, `birthDate` (ISO date), `notes` (max 1000). Returns `201`; duplicate email returns `409`. |
| GET | `/api/patients` | List patients with their treatments. Query: `page`, `limit`. |
| GET | `/api/patients/:id` | One patient. `:id` must be a UUID. |
| PUT | `/api/patients/:id` | Update any of the fields above, plus `isActive`. |

Example:

```bash
curl -X POST http://localhost:5000/api/patients \
  -H "Content-Type: application/json" \
  -d '{"firstName":"Ana","lastName":"Lopez","email":"ana@example.com","phone":"+573001234567"}'
```

## Procedures (treatments)

| Method | Path | Description |
|---|---|---|
| POST | `/api/procedures` | Register a treatment. Body: `patientId` (UUID), `procedureName`, `followUpDays` (positive integer, required; also stored as the procedure's default), optional `procedureCode`, `dentistName`, `procedureDate`, `notes`. The follow-up date is `procedureDate + followUpDays`. |
| GET | `/api/procedures` | List treatments. Query: `patientId`, `status`, `dueBefore`, `page`, `limit`. |
| GET | `/api/procedures/:id` | One treatment. |
| PATCH | `/api/procedures/:id` | Update fields, `nextControlDate` or `status`. |

Allowed `status` values: `PENDING_FOLLOWUP`, `FOLLOWUP_SCHEDULED`, `COMPLETED`, `OVERDUE`, `CANCELLED`.

## Reminders

| Method | Path | Description |
|---|---|---|
| POST | `/api/reminders/dispatch` | Smart send: WhatsApp first, SMS fallback. Body: `procedureId` (UUID), optional `customMessage` (5-1600 chars). |
| POST | `/api/reminders/whatsapp/send` | Send by WhatsApp only. Same body. |
| POST | `/api/reminders/sms/send` | Send by SMS only. Same body. |
| POST | `/api/reminders/cron/trigger` | Run the daily reminder sweep now. Optional body `lookaheadDays`. |
| GET | `/api/reminders/cron/status` | Schedule, timezone, whether a sweep is running. |
| GET | `/api/reminders/whatsapp`, `/api/reminders/sms` | Audit logs. Query: `procedureId`, `patientId`. |
| POST | `/api/reminders/whatsapp/webhook`, `/api/reminders/sms/webhook` | Twilio status callback (form fields `MessageSid`, `MessageStatus`, `ErrorMessage`). Returns `<Response></Response>`. |

WhatsApp and SMS need the `TWILIO_*` variables; otherwise the call fails.

## Self-service booking (public)

The `:bookingToken` is the UUID stored on a reminder. Tokens that are not UUIDs return `400`; unknown tokens return `404`; completed or cancelled treatments return `409`.

| Method | Path | Description |
|---|---|---|
| GET | `/api/public/schedule/:bookingToken` | Patient, treatment and `availableSlots` (list of `{ date, slots: [ISO time] }`, 5 business days). |
| POST | `/api/public/schedule/:bookingToken` | Body: `scheduledAt` (ISO-8601, in the future), optional `notes` (max 300). Returns `201` for a new appointment, `200` when an existing one is rescheduled; `409` if the slot was just taken. |

> The frontend booking page currently calls `/api/bookings/:token`, which the API does not serve (see test report).

## Unresponsive patients

| Method | Path | Description |
|---|---|---|
| GET | `/api/unresponsive` | Patients notified but not booked. Query: `thresholdDays` (0-365), `dentistName`. Returns a `summary` (counts by urgency) and `patients`. |

## Staff dashboard

| Method | Path | Description |
|---|---|---|
| GET | `/api/dashboard/alerts` | Alerts and KPI summary for the front desk. Query: `thresholdDays`. |
| POST | `/api/dashboard/alerts/:procedureId/follow-up` | Log a manual outreach. Body: `actionType` (`CALLED_PATIENT`, `RESCHEDULED_BY_PHONE`, `LEFT_VOICEMAIL`, `SENT_MANUAL_WHATSAPP`, `DISMISSED_NO_LONGER_REQUIRED`), `staffName` (2-100), optional `notes` (max 500). |

## Analytics

| Method | Path | Description |
|---|---|---|
| GET | `/api/analytics` (also `/api/analytics/dashboard`) | KPIs, monthly series, channel performance, audit rows. Query: `startDate`, `endDate` (`YYYY-MM-DD`), `allTime` (`true`/`false`). |
| GET | `/api/analytics/export/csv` | CSV report (`text/csv`). Same query. |
| GET | `/api/analytics/export/pdf` | PDF report (`application/pdf`). Same query. |

## Defined but not mounted

`src/routes/controlEngine.routes.ts` defines `GET /queue`, `POST /run` and `POST /dispatch-emails` for the daily follow-up queue, but `app.ts` does not mount it, so these return `404` today.
