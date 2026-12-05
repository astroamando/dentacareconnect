# Setup Guide

This guide gets DentaCare Connect running on a new computer.

## Requirements

- Node.js 20 or newer and npm
- Docker Desktop (for PostgreSQL), or any PostgreSQL 14+ server
- Git

Twilio (WhatsApp/SMS) and Resend (email) accounts are optional for local work. Without a Resend key the email service uses a safe **mock** transport that only logs messages. Without Twilio credentials the WhatsApp and SMS endpoints return an error.

## 1. Get the code

```bash
git clone https://github.com/cdelahoze/dentacareconnect.git
cd dentacareconnect
```

## 2. Configure the environment

```bash
cp .env.example .env
```

Edit `.env`. These variables are read by the backend (`src/config/env.ts`):

| Variable | Purpose | Default |
|---|---|---|
| `PORT` | API port | `5000` |
| `NODE_ENV` | `development` or `production` | `development` |
| `CLIENT_URL` | Frontend origin allowed by CORS; also used to build booking links | `http://localhost:3001` |
| `APP_BASE_URL` | Base URL used in emails | `CLIENT_URL` |
| `DATABASE_URL` | PostgreSQL connection string | none (required) |
| `DIRECT_URL` | Direct (non-pooled) connection string used by Prisma migrations. **Required by `prisma/schema.prisma` but missing from `.env.example`; add it.** For local work use the same value as `DATABASE_URL`. | none (required) |
| `ENABLE_CRON` | Enables the control engine scheduler | `true` |
| `CRON_SCHEDULE`, `CRON_TIMEZONE` | Control engine schedule | `0 0 * * *` |
| `REMINDER_CRON_SCHEDULE`, `REMINDER_TIMEZONE` | Daily reminder sweep | `0 8 * * *`, `America/Bogota` |
| `REMINDER_LOOKAHEAD_DAYS` | Notify patients whose control date is within N days | `3` |
| `REMINDER_COOLDOWN_HOURS` | Minimum hours between reminders for the same procedure | `24` |
| `UNRESPONSIVE_THRESHOLD_DAYS` | Days without booking before a patient is flagged | `5` |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` | Twilio credentials (SID must start with `AC`) | empty |
| `TWILIO_WHATSAPP_FROM`, `TWILIO_SMS_FROM` | Sender numbers | sandbox / empty |
| `EMAIL_PROVIDER` | `resend` or `mock` | `resend` (falls back to `mock` without a key) |
| `RESEND_API_KEY`, `EMAIL_FROM` | Resend settings | empty |

Local example:

```env
DATABASE_URL="postgresql://postgres:password@localhost:5432/dentacare_db?schema=public"
DIRECT_URL="postgresql://postgres:password@localhost:5432/dentacare_db?schema=public"
CLIENT_URL="http://localhost:3000"
EMAIL_PROVIDER=mock
```

Never commit `.env`; it is already listed in `.gitignore`.

## 3. Start the database

```bash
docker compose up -d
```

This starts PostgreSQL 16 (user `postgres`, password `password`, database `dentacare_db`, port 5432) from `docker-compose.yml`.

## 4. Install, migrate and seed

```bash
npm install
npx prisma migrate deploy
npm run prisma:seed
```

The seed script **deletes existing data** and creates 3 staff users, 5 procedure types, 7 patients with treatments, appointments and reminders. Do not run it against a production database.

## 5. Run

Backend:

```bash
npm run dev          # nodemon + ts-node, http://localhost:5000
npm run build        # compile to dist/
npm start            # run compiled server
```

Check it: `GET http://localhost:5000/api/health` and `GET http://localhost:5000/api/health/db`.

Frontend (Next.js App Router):

```bash
cd frontend
npm install
npm run dev
npm run lint
npm run build
```

Set `NEXT_PUBLIC_API_URL` (default `http://localhost:5000`) if the API runs elsewhere. If port 3000 is taken, set `CLIENT_URL` to the port Next.js actually uses.

`test-api.http` in the repository root contains ready-made requests for the VS Code REST Client extension.

## Common problems

| Problem | Cause and fix |
|---|---|
| `npm install` fails with `EJSONPARSE` | Unresolved merge conflict markers in `package.json`. Resolve the conflict first (see the test report). |
| `Environment variable not found: DIRECT_URL` | Add `DIRECT_URL` to `.env` (see above). |
| Prisma 7 errors | The project is written for Prisma 5. Use `prisma@^5.22.0` and `@prisma/client@^5.22.0`. |
| `table ... does not exist` | Run `npx prisma migrate deploy`. |
| Port 5432 already in use | Stop the other PostgreSQL or change the port mapping in `docker-compose.yml` and `DATABASE_URL`. |
| WhatsApp/SMS endpoints return 500 | Twilio variables are not set. This is expected locally. |

## Deployment plan (not yet completed)

The project plan targets **Vercel** for the Next.js frontend and **Render** for the Express API, with a managed PostgreSQL database (Supabase or Neon). The server log message in `src/server.ts` already refers to Neon. Steps:

1. Create the managed PostgreSQL database and copy its pooled URL into `DATABASE_URL` and its direct URL into `DIRECT_URL`.
2. Run `npx prisma migrate deploy` once against it (do **not** run the seed).
3. Render web service: build `npm install && npx prisma generate && npm run build`, start `npm start`, set all variables above with `NODE_ENV=production` and `CLIENT_URL` set to the Vercel URL.
4. Vercel: root directory `frontend`, set `NEXT_PUBLIC_API_URL` to the Render URL.
5. In the Twilio console set the status callback URLs to `https://<api-host>/api/reminders/whatsapp/webhook` and `/sms/webhook`.

Before going live, fix the high-priority items in the test report (authentication, merge conflicts, booking URLs).
