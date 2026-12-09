# User Guide

## For clinic staff

### Register a patient and a treatment
1. Create the patient (name, email, phone). Choose the preferred channel: WhatsApp, SMS or email.
2. Register the treatment with the procedure name, the dentist and the number of days until the follow-up control (`followUpDays`). The system calculates the follow-up date.

Staff currently use the API (`docs/API-REFERENCE.md`, or `test-api.http` in VS Code); there is no staff data-entry screen yet.

### Daily reminders
Reminders are sent automatically every day at 08:00 (Bogota time) to patients whose control is due within 3 days. A patient is not reminded again within 24 hours. To run the sweep by hand use `POST /api/reminders/cron/trigger`. The delivery status (sent, delivered, read, failed) is recorded for every message.

### Follow up with patients who did not book
1. Open the alerts (`GET /api/dashboard/alerts`) or the unresponsive list (`GET /api/unresponsive`). Patients appear 5 days after the first reminder if they still have no appointment. They are marked `MODERATE`, `HIGH` or `CRITICAL`.
2. Call the patient.
3. Record the result with `POST /api/dashboard/alerts/:procedureId/follow-up` and one of: called the patient, rescheduled by phone, left a voicemail, sent a manual WhatsApp, or dismissed (no longer required), with your name and optional notes.

### Reports
Open `/admin/analytics` in the web app. It shows the compliance rate, drop-offs, performance by channel and manual outreach results for a date range. Use the export buttons for CSV or PDF reports for the clinic manager.

## For patients

1. You receive a WhatsApp, SMS or email message with your treatment name, the suggested control date and a personal link. No password is needed.
2. Open the link. You see your treatment and the free times for the next business days (Monday to Saturday, 08:00-12:00 and 14:00-18:00, Colombia time).
3. Pick a time and confirm. You get a confirmation. If you already have an appointment, choosing a new time moves it.
4. If the time was just taken by someone else, pick another one.
5. Keep the link private: anyone who has it can book for you.

## Troubleshooting for staff

| Symptom | What to check |
|---|---|
| Patient says the link does not work | The booking link formats are not unified yet (see the test report). Check the link in the stored reminder and the treatment status; completed or cancelled treatments cannot be booked. |
| Reminder shows `FAILED` | Look at `errorMessage` in the reminder log. Typical causes are a wrong phone number or missing Twilio settings. |
| Patient not in the unresponsive list | They have an active appointment, no reminder was sent yet, or fewer than 5 days have passed. |
