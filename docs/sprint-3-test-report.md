# Sprint 3 Test Report (TSK-310, TSK-311, TSK-312)

**Author:** Heewoong Kim  |  **Date run:** 2026-12-06  |  **Code tested:** `main` at `02df75c` ("Resolve merge conflicts with origin/main")

## 1. Summary

I tested the DentaCare Connect backend end to end against a real PostgreSQL 16 database (Docker), seeded with the project's own `prisma/seed.ts` data. I also checked the frontend with `eslint` and `next build`.

| Result | Count |
|---|---|
| PASS | 39 |
| FAIL | 19 |
| SKIP (needs real Twilio credentials) | 1 |
| Total checks | 59 |

**Most important result:** `main` cannot be installed or built as it stands. Six files still contain unresolved merge conflict markers (see Finding 1). All other results below come from a copy of `main` where I resolved those conflicts by hand, so the team can see what works once `main` is repaired.

## 2. How I tested

1. Cloned `cdelahoze/dentacareconnect` and ran `npm install` on `main`. It failed with `EJSONPARSE` (conflict markers in `package.json`).
2. Made a **scratch copy** (not committed) with the conflicts resolved: kept the `HEAD` side of `booking.routes.ts`, `env.ts` and `unresponsive.service.ts`, kept both routers in `app.ts`, merged dependencies in `package.json`, and removed duplicated blocks in `unresponsive.service.ts`.
3. `tsc` passed on the scratch copy. Started `postgres:16-alpine` on port 5433, ran `prisma migrate deploy` and the seed script, built and started the API with `NODE_ENV=production`.
4. Ran `docs/testing/sprint3-verification.mjs`, which sends real HTTP requests and checks the database directly. Where a seed value did not fit the test (for example seed booking tokens are not UUIDs), the script prepares the data first and says so.
5. Frontend: `npm install`, `npm run lint` (passed, no warnings) and `npm run build` (passed, 6 pages generated).

**Not tested:** live delivery through Twilio (WhatsApp/SMS) and Resend, because no credentials are available (the email service falls back to a mock transport); deployed Vercel/Render environments; load or performance; browser UI behaviour.

## 3. Findings (highest priority first)

### High

1. **`main` is broken by unresolved merge conflicts.** `<<<<<<< HEAD` markers remain in `package.json`, `package-lock.json`, `src/app.ts`, `src/config/env.ts`, `src/routes/booking.routes.ts` and `src/services/unresponsive.service.ts`. `npm install` fails with `EJSONPARSE`, and TypeScript cannot parse the conflicted source files. The last commit message says the conflicts were resolved, but the files were committed with the markers. *Fix:* resolve the six files, regenerate `package-lock.json`, and add a CI step that runs `npm ci && npm run build`.
2. **No authentication or authorization on any endpoint (SEC-01 to SEC-04).** Anyone can list patients (names, emails, phone numbers), download the analytics CSV (which includes patient names, emails and phone numbers), trigger the reminder sweep that sends real messages, and log staff follow-up calls. *Fix:* add staff login (for example JWT) and role checks on `/api/patients`, `/api/procedures`, `/api/reminders`, `/api/dashboard`, `/api/analytics`, `/api/unresponsive`; keep only `/api/health` and the token-based booking routes public.
3. **Double booking under concurrent requests (EDGE-20).** When two patients book the same dentist and slot at the same moment, both get `201` (3 of 3 rounds). Booking the same slot one after the other is correctly refused (EDGE-21), so the cause is a race: the conflict check in `self-service-booking.service.ts` runs before, and outside, the database transaction. *Fix:* do the check inside a `Serializable` transaction (the other version of `booking.routes.ts` in the conflict already did this and handled error `P2034`) or add a unique constraint on dentist + start time.
4. **The booking flow is not connected end to end (E2E-15, E2E-19, E2E-20).** The frontend page calls `/api/bookings/:token`, but the backend serves `/api/public/schedule/:token`. WhatsApp and SMS messages contain `CLIENT_URL/schedule/:token`, but the only frontend booking page is `/book/[token]`. A third format, `/portal/book?token=`, is built by `controlEngine.helpers.ts`. Also, `controlEngine.routes.ts` (the daily follow-up queue, TSK-206) is never mounted in `app.ts`, so `/api/control-engine/*` returns 404. *Fix:* choose one booking URL format, use it in all services, and mount the control-engine router.
5. **Forged Twilio webhook is accepted (SEC-09).** `POST /api/reminders/whatsapp/webhook` has no signature check; a request with a known `MessageSid` changed a reminder to `FAILED`. *Fix:* validate `X-Twilio-Signature` with `twilio.validateRequest`.

### Medium

6. **Booking confirmation does not enforce clinic hours (EDGE-14, EDGE-15).** The slot list skips Sundays and uses 08:00-12:00 and 14:00-18:00, but a direct request for 03:00 or a Sunday returns `201`. *Fix:* check the requested time against the generated slots on confirm.
7. **No rate limiting (SEC-05).** 200 rapid requests to the public token endpoint were all processed. *Fix:* add `express-rate-limit` (for example 30 requests/minute per IP on `/api/public/*`).
8. **Booking tokens never expire and the public endpoint returns contact details (SEC-07, SEC-08).** A token created 400 days ago still worked, and the response contains the patient's phone and email. Tokens themselves are good (random UUID v4, SEC-06). *Fix:* expire tokens (for example 7 days after `scheduledFor`) and return only first name, procedure and slots.
9. **CSV formula injection (SEC-14).** A patient named `=HYPERLINK(...)` is written to the CSV unchanged and would run as a formula in Excel. *Fix:* prefix cells starting with `=`, `+`, `-` or `@` with a single quote in `csvReportBuilder.ts`.
10. **`ENABLE_CRON=false` does not stop the reminder job (SEC-17).** `ReminderCronJob.start()` ignores the flag, so a test or staging server can still send real reminders at 08:00. *Fix:* check `env.ENABLE_CRON` in `server.ts` before starting it.

### Low

11. **Error responses reveal internals (SEC-15, SEC-16, EDGE-19).** Unexpected errors return the raw `err.message` (for example it names `TWILIO_SMS_FROM`), validation errors echo the rejected value, and a 200 KB body returns `500` instead of `413`. The error handler also shows stack traces whenever `NODE_ENV` is `development`, which is the default if the variable is unset. *Fix:* return a generic message for non-`ApiError` errors and map `PayloadTooLargeError` to `413`.
12. **Setup gaps.** `.env.example` is missing `DIRECT_URL` (required by `schema.prisma`, so `prisma migrate` fails for a new developer) and the Resend/email variables. Seed booking tokens (`dc-token-...`) are not UUIDs, so they are rejected by the booking validator and cannot be used for manual testing. `README.md` contains install notes instead of a setup guide.
13. **Dependencies.** `npm audit` reports 2 moderate issues (`minimatch` through `nodemon`, a dev dependency). Fix with `npm audit fix`.

## 4. What passed

- Health and database health checks; patient create, read and update with proper validation errors (invalid email, phone, empty body, duplicate email, malformed JSON, non-UUID id, unknown id).
- Unresponsive patient detection (a patient notified 8 days ago with no appointment is flagged), dashboard alerts, manual follow-up logging, analytics JSON, CSV and PDF export.
- Booking by token: context and slots are returned, the appointment is saved as `CONFIRMED`, and unknown tokens, non-UUID tokens, past dates, invalid dates, completed treatments and over-long notes are all refused with the right status codes.
- Security basics: `helmet` headers, CORS limited to `CLIENT_URL`, parameterised queries (SQL injection string was harmless), random UUID v4 booking tokens.
- Frontend: `eslint` clean and `next build` succeeds.

## 5. Recommended order of fixes

1. Resolve the merge conflicts and add a CI build check (Finding 1).
2. Unify the booking URLs and mount the control-engine router (Finding 4).
3. Add authentication (Finding 2) and the Twilio signature check (Finding 5).
4. Fix the double-booking race and validate clinic hours (Findings 3, 6).
5. Add rate limiting, token expiry, CSV escaping and the cron flag (Findings 7-10), then the low-priority items.

## 6. Full results

### TSK-310

| ID | Test | Expected | Actual | Result |
|---|---|---|---|---|
| E2E-01 | Health check | 200 | 200 | **PASS** |
| E2E-02 | Database health check | 200 | 200 | **PASS** |
| E2E-03 | Create patient (valid payload) | 201 | 201 | **PASS** |
| E2E-04 | Read created patient | 200 | 200 | **PASS** |
| E2E-05 | Update patient | 200 | 200 | **PASS** |
| E2E-06 | List procedures | 200 | 200 | **PASS** |
| E2E-07 | Unresponsive detection flags a patient notified 8 days ago with no appointment (threshold 5 days) | >=1 patient | 1 patient(s) (HTTP 200) | **PASS** |
| E2E-08 | Dashboard alerts | 200 | 200 | **PASS** |
| E2E-09 | Log manual follow-up call outcome | 200,201 | 200 | **PASS** |
| E2E-10 | Analytics dashboard data | 200 | 200 | **PASS** |
| E2E-11 | Analytics CSV export | 200 text/csv | 200 text/csv; charset=utf-8 | **PASS** |
| E2E-12 | Analytics PDF export | 200 application/pdf | 200 application/pdf | **PASS** |
| E2E-13 | Smart dispatch (WhatsApp -> SMS failover) without Twilio credentials fails gracefully | 2xx or handled 4xx | 500 TWILIO_SMS_FROM is not configured in environment variables (e.g., +15017122661). | **SKIP** |
| E2E-14 | Manual trigger of daily reminder sweep | 200 | 200 | **PASS** |
| E2E-15 | Follow-up queue endpoint /api/control-engine/queue (TSK-206) | 200 | 404 | **FAIL** |
| E2E-16 | Booking: load scheduling context by token (/api/public/schedule) | 200 | 200 | **PASS** |
| E2E-17 | Booking: available slots are offered | at least 1 slot | slot offered | **PASS** |
| E2E-18 | Booking: confirm appointment (201 new / 200 reschedule) | 200,201 | 200 | **PASS** |
| E2E-18b | Booking: appointment saved as CONFIRMED with the requested time | 1 CONFIRMED appointment at chosen slot | 1 found | **PASS** |
| E2E-19 | Frontend booking path /api/bookings/:token (used by frontend/src/app/book/[token]/page.tsx) | 200 | 404 | **FAIL** |
| E2E-20 | Booking link sent by WhatsApp/SMS (CLIENT_URL/schedule/:token) matches a frontend page | frontend page exists at /schedule | frontend has /book/[token]=true, /schedule=false | **FAIL** |

### TSK-311

| ID | Test | Expected | Actual | Result |
|---|---|---|---|---|
| EDGE-01 | Create patient with invalid email | 400 | 400 | **PASS** |
| EDGE-02 | Create patient with invalid phone number | 400 | 400 | **PASS** |
| EDGE-03 | Create patient with empty body | 400 | 400 | **PASS** |
| EDGE-04 | Create patient with duplicate email | 409 | 409 | **PASS** |
| EDGE-05 | Malformed JSON body | 400 | 400 | **PASS** |
| EDGE-06 | Patient id that is not a UUID | 400 | 400 | **PASS** |
| EDGE-07 | Unknown patient id | 404 | 404 | **PASS** |
| EDGE-08 | Booking with unknown (valid UUID) token | 404 | 404 | **PASS** |
| EDGE-09 | Booking with token that is not a UUID | 400 | 400 | **PASS** |
| EDGE-10 | Booking a slot in the past | 400 | 400 | **PASS** |
| EDGE-11 | Booking with invalid date string | 400 | 400 | **PASS** |
| EDGE-12 | Booking for an already COMPLETED treatment | 409 | 409 | **PASS** |
| EDGE-13 | Booking notes longer than 300 characters | 400 | 400 | **PASS** |
| EDGE-14 | Booking outside clinic hours (03:00 Bogota) | 400 | 201 | **FAIL** |
| EDGE-15 | Booking on a Sunday (clinic closed) | 400 | 201 | **FAIL** |
| EDGE-16 | Dispatch reminder with invalid procedureId | 400 | 400 | **PASS** |
| EDGE-17 | Dispatch reminder for unknown procedure | 404 | 404 | **PASS** |
| EDGE-18 | Twilio webhook with missing fields | 400 | 400 | **PASS** |
| EDGE-19 | Oversized request body (200 KB) | 400,413 | 500 | **FAIL** |
| EDGE-20 | Concurrent booking of the same dentist/slot (3 rounds): never double-booked | 0 double bookings | 3 of 3 rounds double-booked ([[201,201],[201,201],[201,201]]) | **FAIL** |
| EDGE-21 | Sequential booking of an already taken dentist/slot is refused | 2nd request 409 | 1st=201, 2nd=409 | **PASS** |

### TSK-312

| ID | Test | Expected | Actual | Result |
|---|---|---|---|---|
| SEC-01 | Patient list (names, emails, phones) requires authentication | 401/403 without credentials | 200 | **FAIL** |
| SEC-02 | Reminder sweep trigger (sends real messages) requires staff authentication | 401/403 without credentials | 200 | **FAIL** |
| SEC-03 | Analytics export requires authentication | 401/403 without credentials | 200 | **FAIL** |
| SEC-04 | Staff-only follow-up logging rejects anonymous callers | 401/403 without credentials | 200 | **FAIL** |
| SEC-05 | Rate limiting on public booking-token endpoint (200 rapid requests) | some 429 responses | 0 x 429, 200 x 404 | **FAIL** |
| SEC-06 | Booking token is an unguessable random UUID v4 | UUID v4 (122 bits) | UUID v4 | **PASS** |
| SEC-07 | Booking token created 400 days ago is expired | 404/410 | 200 | **FAIL** |
| SEC-08 | Public token endpoint avoids exposing full contact details | no phone/email in response | phone + email returned | **FAIL** |
| SEC-09 | Twilio webhook rejects requests without a valid X-Twilio-Signature | 403 and status unchanged | HTTP 200, reminder status now FAILED | **FAIL** |
| SEC-10 | Security headers set (helmet) and X-Powered-By hidden | nosniff present, no x-powered-by | nosniff=nosniff, x-powered-by=null | **PASS** |
| SEC-11 | CORS does not allow an unknown origin | no Access-Control-Allow-Origin for evil.example | http://localhost:3000 | **PASS** |
| SEC-12 | CORS allows the configured client origin | ACAO = http://localhost:3000 | http://localhost:3000 | **PASS** |
| SEC-13 | SQL injection string in query parameter is harmless (Prisma parameterised) | no 500 and table intact | HTTP 200, 8 patients remain | **PASS** |
| SEC-14 | CSV export neutralises spreadsheet formulas in patient names | cell does not start with = | "=HYPERLINK(""http://evil.example"",""click"") Mendoza" | **FAIL** |
| SEC-15 | Error responses do not reveal configuration details | generic message | TWILIO_SMS_FROM is not configured in environment variables (e.g., +15017122661). | **FAIL** |
| SEC-16 | Validation errors do not echo rejected input back | no rejectedValue | rejectedValue echoed | **FAIL** |
| SEC-17 | ENABLE_CRON=false disables every scheduled job | no reminder job registered | reminder job registered anyway | **FAIL** |

To repeat the run: resolve the merge conflicts, start a PostgreSQL container named `dentacare_test_pg` on port 5433 (database `dentacare_test`), run the migrations and seed, start the API on port 5055, then run `SCRATCH=<repo path> SERVERLOG=<server log path> node docs/testing/sprint3-verification.mjs results.json`.
