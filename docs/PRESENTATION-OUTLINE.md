# CSE 499 Presentation Outline: DentaCare Connect

Suggested length: 8-10 minutes, one slide per heading. Fill in the live-demo details and screenshots yourself.

1. **Title and team.** DentaCare Connect. Amando Evangelista Santos Filho, Bryan Wesley Santana, Cristian Moisés De La Hoz Escorcia, Heewoong Kim.
2. **The problem.** Dental clinics track follow-up visits by hand, so patients are forgotten and miss needed care.
3. **Our solution.** Automatic follow-up dates, reminders on WhatsApp, SMS and email, self-service booking, escalation of patients who do not answer, and an analytics dashboard.
4. **Architecture.** Four layers (Presentation, API, Automation, Data); Next.js, Express, node-cron, PostgreSQL with Prisma; Twilio and Resend. Use the diagram from `docs/ARCHITECTURE.md`.
5. **Data model.** Patient, Procedure, PatientProcedure, Appointment, Reminder.
6. **Sprint timeline.** Sprint 1: repository, schema, architecture. Sprint 2: patient and procedure API, scheduler, patient portal. Sprint 3: Twilio and Resend notifications, self-service booking, testing. Sprint 4: unresponsive patients, analytics, polish, documentation, deployment.
7. **Demo.** Create patient and treatment, run the reminder sweep, open the booking link, confirm, show the unresponsive list, open the analytics page and export a report.
8. **Quality work.** 59 automated checks against a real database; what passed; the issues found (merge conflicts, authentication, double booking, booking URLs); how the team fixes them. Use `docs/sprint-3-test-report.md`.
9. **What I learned.** Each member adds one lesson (for example: small pull requests, build checks before merging, testing early).
10. **Next steps.** Authentication, rate limiting, unified booking links, deployment to Vercel and Render, real Twilio and Resend accounts.
11. **Questions.**
