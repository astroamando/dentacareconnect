// DentaCare Connect - Sprint 3 verification script (TSK-310 / TSK-311 / TSK-312)
// Runs against a local server (port 5055) backed by a throw-away Postgres container (port 5433).
import { execSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';

const BASE = 'http://localhost:5055';
const SCRATCH = process.env.SCRATCH;
const SERVERLOG = process.env.SERVERLOG;
const results = [];

const sql = (q) =>
  execSync(`docker exec dentacare_test_pg psql -U postgres -d dentacare_test -At -F "|" -c "${q.replace(/"/g, '\\"')}"`, { encoding: 'utf8' }).trim();

async function call(method, path, { body, headers = {}, raw } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: { ...(body !== undefined && !raw ? { 'Content-Type': 'application/json' } : {}), ...headers },
    body: raw ?? (body !== undefined ? JSON.stringify(body) : undefined),
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch {}
  return { status: res.status, headers: res.headers, text, json };
}

function rec(id, task, name, expected, actual, pass, note = '') {
  const result = pass === 'SKIP' ? 'SKIP' : pass ? 'PASS' : 'FAIL';
  results.push({ id, task, name, expected, actual, result, note });
  console.log(`${result}  ${id}  ${name}  (expected ${expected}, got ${actual}) ${note}`);
}
const expectStatus = (id, task, name, r, exp, note = '') =>
  rec(id, task, name, String(exp), String(r.status), Array.isArray(exp) ? exp.includes(r.status) : r.status === exp, note);

// ---------- prepare UUID booking tokens (seed tokens are not UUIDs) ----------
const names = ['carlos-due-today', 'emily-overdue-escalated', 'david-implant-escalated', 'sophia-ortho-upcoming', 'robert-cleaning-recall', 'jessica-scheduled', 'marcus-completed'];
const tok = {};
for (const n of names) {
  tok[n] = randomUUID();
  sql(`update reminders set "bookingToken"='${tok[n]}' where "bookingToken"='dc-token-${n}'`);
}
const procOf = (n) => sql(`select "patientProcedureId" from reminders where "bookingToken"='${tok[n]}'`);
const patOf = (n) => sql(`select "patientId" from reminders where "bookingToken"='${tok[n]}'`);

// next Monday 10:00 Bogota (UTC-5) at least 3 days ahead
function slot(daysAhead, hour = 10, minute = 0) {
  const d = new Date(Date.now() + daysAhead * 86400000);
  while (d.getUTCDay() === 0) d.setUTCDate(d.getUTCDate() + 1);
  const ymd = d.toISOString().slice(0, 10);
  return new Date(`${ymd}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00.000-05:00`).toISOString();
}

// =============== TSK-310: end-to-end workflow ===============
let r = await call('GET', '/api/health');
expectStatus('E2E-01', 'TSK-310', 'Health check', r, 200);
r = await call('GET', '/api/health/db');
expectStatus('E2E-02', 'TSK-310', 'Database health check', r, 200);

const newPatient = { firstName: 'Test', lastName: 'Patient', email: `test.${Date.now()}@example.com`, phone: '+573001234567' };
r = await call('POST', '/api/patients', { body: newPatient });
expectStatus('E2E-03', 'TSK-310', 'Create patient (valid payload)', r, 201);
const newId = r.json?.data?.id;
r = await call('GET', `/api/patients/${newId}`);
expectStatus('E2E-04', 'TSK-310', 'Read created patient', r, 200);
r = await call('PUT', `/api/patients/${newId}`, { body: { lastName: 'Updated' } });
expectStatus('E2E-05', 'TSK-310', 'Update patient', r, 200);
r = await call('GET', '/api/procedures');
expectStatus('E2E-06', 'TSK-310', 'List procedures', r, 200);

sql(`update reminders set status='SENT', "createdAt"=now() - interval '8 days', "sentAt"=now() - interval '8 days' where "bookingToken"='${tok['david-implant-escalated']}'`);
r = await call('GET', '/api/unresponsive');
const unresp = r.json?.data?.patients ?? r.json?.patients ?? [];
rec('E2E-07', 'TSK-310', 'Unresponsive detection flags a patient notified 8 days ago with no appointment (threshold 5 days)', '>=1 patient', `${unresp.length} patient(s) (HTTP ${r.status})`, r.status === 200 && unresp.length >= 1);

r = await call('GET', '/api/dashboard/alerts');
expectStatus('E2E-08', 'TSK-310', 'Dashboard alerts', r, 200);
r = await call('POST', `/api/dashboard/alerts/${procOf('emily-overdue-escalated')}/follow-up`, { body: { actionType: 'CALLED_PATIENT', staffName: 'Test Assistant', notes: 'Called, no answer' } });
expectStatus('E2E-09', 'TSK-310', 'Log manual follow-up call outcome', r, [200, 201]);

r = await call('GET', '/api/analytics');
expectStatus('E2E-10', 'TSK-310', 'Analytics dashboard data', r, 200);
r = await call('GET', '/api/analytics/export/csv');
rec('E2E-11', 'TSK-310', 'Analytics CSV export', '200 text/csv', `${r.status} ${r.headers.get('content-type')}`, r.status === 200 && /csv/.test(r.headers.get('content-type') || ''));
r = await call('GET', '/api/analytics/export/pdf');
rec('E2E-12', 'TSK-310', 'Analytics PDF export', '200 application/pdf', `${r.status} ${r.headers.get('content-type')}`, r.status === 200 && /pdf/.test(r.headers.get('content-type') || ''));

r = await call('POST', '/api/reminders/dispatch', { body: { procedureId: procOf('carlos-due-today') } });
rec('E2E-13', 'TSK-310', 'Smart dispatch (WhatsApp -> SMS failover) without Twilio credentials fails gracefully', '2xx or handled 4xx', `${r.status} ${(r.json?.message || '').slice(0, 90)}`, 'SKIP', 'Not testable without real Twilio credentials. Observed HTTP ' + r.status + ' because TWILIO_* is unset.');
const dispatchMessage = r.json?.message || '';

r = await call('POST', '/api/reminders/cron/trigger', { body: {} });
expectStatus('E2E-14', 'TSK-310', 'Manual trigger of daily reminder sweep', r, 200);
r = await call('GET', '/api/control-engine/queue');
expectStatus('E2E-15', 'TSK-310', 'Follow-up queue endpoint /api/control-engine/queue (TSK-206)', r, 200, 'router file exists but is not mounted in app.ts');

const carlos = tok['carlos-due-today'];
r = await call('GET', `/api/public/schedule/${carlos}`);
expectStatus('E2E-16', 'TSK-310', 'Booking: load scheduling context by token (/api/public/schedule)', r, 200);
const firstSlot = r.json?.data?.availableSlots?.[0]?.slots?.[0];
rec('E2E-17', 'TSK-310', 'Booking: available slots are offered', 'at least 1 slot', firstSlot ? 'slot offered' : 'none', Boolean(firstSlot));
r = await call('POST', `/api/public/schedule/${carlos}`, { body: { scheduledAt: firstSlot ?? slot(3), notes: 'e2e booking' } });
expectStatus('E2E-18', 'TSK-310', 'Booking: confirm appointment (201 new / 200 reschedule)', r, [200, 201], 'seed already had an appointment for this treatment, so 200 = reschedule');
rec('E2E-18b', 'TSK-310', 'Booking: appointment saved as CONFIRMED with the requested time', '1 CONFIRMED appointment at chosen slot', sql(`select count(*) from appointments where "patientProcedureId"='${procOf('carlos-due-today')}' and status='CONFIRMED' and "scheduledAt"='${firstSlot}'`) + ' found', Number(sql(`select count(*) from appointments where "patientProcedureId"='${procOf('carlos-due-today')}' and status='CONFIRMED' and "scheduledAt"='${firstSlot}'`)) === 1);
r = await call('GET', `/api/bookings/${carlos}`);
expectStatus('E2E-19', 'TSK-310', 'Frontend booking path /api/bookings/:token (used by frontend/src/app/book/[token]/page.tsx)', r, 200, 'frontend and backend booking paths do not match');
const feHasSchedule = fs.existsSync(SCRATCH + '/frontend/src/app/schedule');
const feHasBook = fs.existsSync(SCRATCH + '/frontend/src/app/book');
rec('E2E-20', 'TSK-310', 'Booking link sent by WhatsApp/SMS (CLIENT_URL/schedule/:token) matches a frontend page', 'frontend page exists at /schedule', `frontend has /book/[token]=${feHasBook}, /schedule=${feHasSchedule}`, feHasSchedule, 'three different link formats exist: /schedule/:token (WhatsApp, SMS), /portal/book?token= (control engine), /book/[token] (actual page)');

// =============== TSK-311: edge cases & error recovery ===============
r = await call('POST', '/api/patients', { body: { ...newPatient, email: 'not-an-email' } });
expectStatus('EDGE-01', 'TSK-311', 'Create patient with invalid email', r, 400);
r = await call('POST', '/api/patients', { body: { ...newPatient, email: `x${Date.now()}@example.com`, phone: 'abc' } });
expectStatus('EDGE-02', 'TSK-311', 'Create patient with invalid phone number', r, 400);
r = await call('POST', '/api/patients', { body: {} });
expectStatus('EDGE-03', 'TSK-311', 'Create patient with empty body', r, 400);
r = await call('POST', '/api/patients', { body: newPatient });
expectStatus('EDGE-04', 'TSK-311', 'Create patient with duplicate email', r, 409);
r = await call('POST', '/api/patients', { raw: '{"firstName": ', headers: { 'Content-Type': 'application/json' } });
expectStatus('EDGE-05', 'TSK-311', 'Malformed JSON body', r, 400);
r = await call('GET', '/api/patients/not-a-uuid');
expectStatus('EDGE-06', 'TSK-311', 'Patient id that is not a UUID', r, 400);
r = await call('GET', `/api/patients/${randomUUID()}`);
expectStatus('EDGE-07', 'TSK-311', 'Unknown patient id', r, 404);
r = await call('GET', `/api/public/schedule/${randomUUID()}`);
expectStatus('EDGE-08', 'TSK-311', 'Booking with unknown (valid UUID) token', r, 404);
r = await call('GET', '/api/public/schedule/not-a-uuid');
expectStatus('EDGE-09', 'TSK-311', 'Booking with token that is not a UUID', r, 400);
r = await call('POST', `/api/public/schedule/${tok['emily-overdue-escalated']}`, { body: { scheduledAt: '2020-01-01T10:00:00.000-05:00' } });
expectStatus('EDGE-10', 'TSK-311', 'Booking a slot in the past', r, 400);
r = await call('POST', `/api/public/schedule/${tok['emily-overdue-escalated']}`, { body: { scheduledAt: 'tomorrow-ish' } });
expectStatus('EDGE-11', 'TSK-311', 'Booking with invalid date string', r, 400);
r = await call('POST', `/api/public/schedule/${tok['marcus-completed']}`, { body: { scheduledAt: slot(4) } });
expectStatus('EDGE-12', 'TSK-311', 'Booking for an already COMPLETED treatment', r, 409);
r = await call('POST', `/api/public/schedule/${tok['emily-overdue-escalated']}`, { body: { scheduledAt: slot(5), notes: 'x'.repeat(301) } });
expectStatus('EDGE-13', 'TSK-311', 'Booking notes longer than 300 characters', r, 400);
r = await call('POST', `/api/public/schedule/${tok['emily-overdue-escalated']}`, { body: { scheduledAt: slot(5, 3, 0) } });
expectStatus('EDGE-14', 'TSK-311', 'Booking outside clinic hours (03:00 Bogota)', r, 400, 'clinic hours are 08-12 and 14-18, Mon-Sat');
// revert emily if that booking was accepted so later tests start clean
sql(`delete from appointments where "patientProcedureId"='${procOf('emily-overdue-escalated')}' and notes like '%SELF-SERVICE%'`);
sql(`update patient_procedures set status='OVERDUE' where id='${procOf('emily-overdue-escalated')}'`);

// Sunday booking
const sunday = (() => { const d = new Date(Date.now() + 3 * 86400000); while (d.getUTCDay() !== 0) d.setUTCDate(d.getUTCDate() + 1); return new Date(`${d.toISOString().slice(0, 10)}T10:00:00.000-05:00`).toISOString(); })();
sql(`delete from appointments where "patientProcedureId"='${procOf('emily-overdue-escalated')}' and notes like '%SELF-SERVICE%'`);
sql(`update patient_procedures set status='OVERDUE' where id='${procOf('emily-overdue-escalated')}'`);
r = await call('POST', `/api/public/schedule/${tok['emily-overdue-escalated']}`, { body: { scheduledAt: sunday } });
expectStatus('EDGE-15', 'TSK-311', 'Booking on a Sunday (clinic closed)', r, 400, 'service skips Sundays when offering slots but does not enforce it on confirm');
sql(`delete from appointments where "patientProcedureId"='${procOf('emily-overdue-escalated')}' and notes like '%SELF-SERVICE%'`);
sql(`update patient_procedures set status='OVERDUE' where id='${procOf('emily-overdue-escalated')}'`);

r = await call('POST', '/api/reminders/dispatch', { body: { procedureId: 'nope' } });
expectStatus('EDGE-16', 'TSK-311', 'Dispatch reminder with invalid procedureId', r, 400);
r = await call('POST', '/api/reminders/dispatch', { body: { procedureId: randomUUID() } });
expectStatus('EDGE-17', 'TSK-311', 'Dispatch reminder for unknown procedure', r, 404);
r = await call('POST', '/api/reminders/whatsapp/webhook', { body: {} });
expectStatus('EDGE-18', 'TSK-311', 'Twilio webhook with missing fields', r, 400);
r = await call('POST', '/api/patients', { body: { ...newPatient, email: `big${Date.now()}@example.com`, notes: 'x'.repeat(200000) } });
expectStatus('EDGE-19', 'TSK-311', 'Oversized request body (200 KB)', r, [400, 413]);

// concurrency: two different patients, same dentist, same slot, fired in parallel (3 rounds)
async function raceRound(round) {
  const a = randomUUID(), b = randomUUID();
  // clone two PENDING_FOLLOWUP procedures for same dentist
  const base = sql(`select "patientId","procedureId","performedById" from patient_procedures where id='${procOf('sophia-ortho-upcoming')}'`).split('|');
  const patients = sql(`select id from patients where "isActive"=true limit 4`).split('\n');
  const mk = (patientId, token) => {
    const pp = randomUUID();
    sql(`insert into patient_procedures (id,"patientId","procedureId","performedById","procedureDate","followUpDueDate",status,"createdAt","updatedAt") values ('${pp}','${patientId}','${base[1]}','${base[2]}',now(),now() + interval '1 day','PENDING_FOLLOWUP',now(),now())`);
    sql(`insert into reminders (id,"patientId","patientProcedureId",channel,status,"scheduledFor","bookingToken","createdAt","updatedAt") values ('${randomUUID()}','${patientId}','${pp}','EMAIL','SENT',now(),'${token}',now(),now())`);
  };
  mk(patients[0], a); mk(patients[1], b);
  const when = slot(8 + round, 9 + round, 30);
  const [ra, rb] = await Promise.all([
    call('POST', `/api/public/schedule/${a}`, { body: { scheduledAt: when } }),
    call('POST', `/api/public/schedule/${b}`, { body: { scheduledAt: when } }),
  ]);
  const count = Number(sql(`select count(*) from appointments where "scheduledAt"='${when}' and "userId"='${base[2]}' and status in ('PENDING','CONFIRMED')`));
  return { statuses: [ra.status, rb.status], count };
}
const races = [];
for (let i = 0; i < 3; i++) races.push(await raceRound(i));
const doubleBooked = races.filter((x) => x.count > 1).length;
rec('EDGE-20', 'TSK-311', 'Concurrent booking of the same dentist/slot (3 rounds): never double-booked', '0 double bookings', `${doubleBooked} of 3 rounds double-booked (${JSON.stringify(races.map((x) => x.statuses))})`, doubleBooked === 0, 'conflict check runs outside the transaction (race condition)');

// sequential: second booking of the same dentist/slot must be refused
{
  const a = randomUUID(), b = randomUUID();
  const base = sql(`select "procedureId","performedById" from patient_procedures where id='${procOf('sophia-ortho-upcoming')}'`).split('|');
  const patients = sql(`select id from patients where "isActive"=true limit 6`).split('\n');
  const mk = (patientId, token) => {
    const pp = randomUUID();
    sql(`insert into patient_procedures (id,"patientId","procedureId","performedById","procedureDate","followUpDueDate",status,"createdAt","updatedAt") values ('${pp}','${patientId}','${base[0]}','${base[1]}',now(),now() + interval '1 day','PENDING_FOLLOWUP',now(),now())`);
    sql(`insert into reminders (id,"patientId","patientProcedureId",channel,status,"scheduledFor","bookingToken","createdAt","updatedAt") values ('${randomUUID()}','${patientId}','${pp}','EMAIL','SENT',now(),'${token}',now(),now())`);
  };
  mk(patients[4], a); mk(patients[5], b);
  const when = slot(20, 11, 0);
  const ra = await call('POST', `/api/public/schedule/${a}`, { body: { scheduledAt: when } });
  const rb = await call('POST', `/api/public/schedule/${b}`, { body: { scheduledAt: when } });
  rec('EDGE-21', 'TSK-311', 'Sequential booking of an already taken dentist/slot is refused', '2nd request 409', `1st=${ra.status}, 2nd=${rb.status}`, ra.status < 300 && rb.status === 409);
}

// =============== TSK-312: security & token checks ===============
r = await call('GET', '/api/patients');
rec('SEC-01', 'TSK-312', 'Patient list (names, emails, phones) requires authentication', '401/403 without credentials', String(r.status), [401, 403].includes(r.status), 'no authentication middleware exists in the API');
r = await call('POST', '/api/reminders/cron/trigger', { body: {} });
rec('SEC-02', 'TSK-312', 'Reminder sweep trigger (sends real messages) requires staff authentication', '401/403 without credentials', String(r.status), [401, 403].includes(r.status));
r = await call('GET', '/api/analytics/export/csv');
rec('SEC-03', 'TSK-312', 'Analytics export requires authentication', '401/403 without credentials', String(r.status), [401, 403].includes(r.status));
r = await call('POST', `/api/dashboard/alerts/${procOf('emily-overdue-escalated')}/follow-up`, { body: { actionType: 'LEFT_VOICEMAIL', staffName: 'Anonymous Caller' } });
rec('SEC-04', 'TSK-312', 'Staff-only follow-up logging rejects anonymous callers', '401/403 without credentials', String(r.status), [401, 403].includes(r.status));

// rate limiting
const burst = await Promise.all(Array.from({ length: 200 }, () => call('GET', `/api/public/schedule/${randomUUID()}`)));
const limited = burst.filter((x) => x.status === 429).length;
rec('SEC-05', 'TSK-312', 'Rate limiting on public booking-token endpoint (200 rapid requests)', 'some 429 responses', `${limited} x 429, ${burst.filter((x) => x.status === 404).length} x 404`, limited > 0, 'no rate limiter is installed');

// token quality
const t = tok['carlos-due-today'];
rec('SEC-06', 'TSK-312', 'Booking token is an unguessable random UUID v4', 'UUID v4 (122 bits)', /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(t) ? 'UUID v4' : 'other', /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(t), 'note: tokens generated by the app use crypto.randomUUID()');

// token expiry
const old = randomUUID();
const oldPp = procOf('robert-cleaning-recall'), oldPat = patOf('robert-cleaning-recall');
sql(`insert into reminders (id,"patientId","patientProcedureId",channel,status,"scheduledFor","sentAt","bookingToken","createdAt","updatedAt") values ('${randomUUID()}','${oldPat}','${oldPp}','EMAIL','SENT',now() - interval '400 days',now() - interval '400 days','${old}',now() - interval '400 days',now())`);
r = await call('GET', `/api/public/schedule/${old}`);
rec('SEC-07', 'TSK-312', 'Booking token created 400 days ago is expired', '404/410', String(r.status), [404, 410].includes(r.status), 'no expiry check on tokens');
r = await call('GET', `/api/public/schedule/${tok['sophia-ortho-upcoming']}`);
const pii = JSON.stringify(r.json?.data?.patient || {});
rec('SEC-08', 'TSK-312', 'Public token endpoint avoids exposing full contact details', 'no phone/email in response', /phone|email/.test(pii) ? 'phone + email returned' : 'not returned', !/phone|email/.test(pii), 'anyone holding the link sees phone and email');

// unsigned webhook
sql(`update reminders set "externalMessageId"='SMtest0001' where "bookingToken"='${tok['sophia-ortho-upcoming']}'`);
r = await call('POST', '/api/reminders/whatsapp/webhook', { raw: 'MessageSid=SMtest0001&MessageStatus=failed&ErrorMessage=forged', headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
const forged = sql(`select status from reminders where "bookingToken"='${tok['sophia-ortho-upcoming']}'`);
rec('SEC-09', 'TSK-312', 'Twilio webhook rejects requests without a valid X-Twilio-Signature', '403 and status unchanged', `HTTP ${r.status}, reminder status now ${forged}`, r.status === 403 && forged !== 'FAILED', 'forged request changed a reminder status');

// headers and CORS
r = await call('GET', '/api/health');
rec('SEC-10', 'TSK-312', 'Security headers set (helmet) and X-Powered-By hidden', 'nosniff present, no x-powered-by', `nosniff=${r.headers.get('x-content-type-options')}, x-powered-by=${r.headers.get('x-powered-by')}`, r.headers.get('x-content-type-options') === 'nosniff' && !r.headers.get('x-powered-by'));
r = await call('GET', '/api/health', { headers: { Origin: 'https://evil.example' } });
rec('SEC-11', 'TSK-312', 'CORS does not allow an unknown origin', 'no Access-Control-Allow-Origin for evil.example', String(r.headers.get('access-control-allow-origin')), r.headers.get('access-control-allow-origin') !== 'https://evil.example' && r.headers.get('access-control-allow-origin') !== '*');
r = await call('GET', '/api/health', { headers: { Origin: 'http://localhost:3000' } });
rec('SEC-12', 'TSK-312', 'CORS allows the configured client origin', 'ACAO = http://localhost:3000', String(r.headers.get('access-control-allow-origin')), r.headers.get('access-control-allow-origin') === 'http://localhost:3000');

// injection
r = await call('GET', `/api/patients?search=${encodeURIComponent("' OR 1=1; DROP TABLE patients;--")}`);
const stillThere = Number(sql('select count(*) from patients'));
rec('SEC-13', 'TSK-312', 'SQL injection string in query parameter is harmless (Prisma parameterised)', 'no 500 and table intact', `HTTP ${r.status}, ${stillThere} patients remain`, r.status < 500 && stillThere > 0);

// CSV formula injection
await call('PUT', `/api/patients/${patOf('carlos-due-today')}`, { body: { firstName: '=HYPERLINK("http://evil.example","click")' } });
const csv = (await call('GET', '/api/analytics/export/csv')).text;
const line = csv.split('\n').find((l) => l.includes('HYPERLINK')) || '';
rec('SEC-14', 'TSK-312', 'CSV export neutralises spreadsheet formulas in patient names', 'cell does not start with =', line ? line.split(',').slice(1, 3).join(',').slice(0, 60) : '(not found)', line ? !/(^|,)"?=/.test(line.split(',').slice(1).join(',')) : false, 'a name starting with = opens as a live formula in Excel');

// error handling leakage
rec('SEC-15', 'TSK-312', 'Error responses do not reveal configuration details', 'generic message', dispatchMessage.slice(0, 100), !/TWILIO|env|environment variable/i.test(dispatchMessage), 'message names internal env variables');
r = await call('POST', '/api/patients', { body: { ...newPatient, email: 'bad<script>' } });
rec('SEC-16', 'TSK-312', 'Validation errors do not echo rejected input back', 'no rejectedValue', /rejectedValue/.test(r.text) ? 'rejectedValue echoed' : 'not echoed', !/rejectedValue/.test(r.text));

const log = SERVERLOG ? fs.readFileSync(SERVERLOG, 'utf8') : '';
rec('SEC-17', 'TSK-312', 'ENABLE_CRON=false disables every scheduled job', 'no reminder job registered', /Automated Daily Reminder Job registered/.test(log) ? 'reminder job registered anyway' : 'none registered', !/Automated Daily Reminder Job registered/.test(log), 'ReminderCronJob.start() ignores ENABLE_CRON; it could send real messages in a test environment');

fs.writeFileSync(process.argv[2] || 'results.json', JSON.stringify(results, null, 2));
const c = (k) => results.filter((x) => x.result === k).length;
console.log(`\nTOTAL ${results.length}  PASS ${c('PASS')}  FAIL ${c('FAIL')}  SKIP ${c('SKIP')}`);
