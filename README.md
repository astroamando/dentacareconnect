# dentacareconnect
DentaCare Connect is an automated patient tracking and smart appointment management platform for dental clinics. It automatically schedules follow-up controls, triggers multi-channel reminders (Email, WhatsApp, SMS), and features a patient self-service portal to reduce post-procedure drop-off rates.

## Team

• Amando Evangelista Santos Filho
• Bryan Wesley Santana
• Cristian Moisés De La Hoz Escorcia
• Heewoong Kim

## Favorite quotes

Each team member adds one favorite quote here.

> 11 And again I say unto you as I have said before, that as ye have come to the knowledge of the glory of God, or if ye have known of his goodness and have tasted of his love, and have received a remission of your sins, which causeth such exceedingly great joy in your souls, even so I would that ye should remember, and always retain in remembrance, the greatness of God, and your own nothingness, and his goodness and long-suffering towards you, unworthy creatures, and humble yourselves even in the depths of humility, calling on the name of the Lord daily, and standing steadfastly in the faith of that which is to come, which was spoken by the mouth of the angel.

> Mosiah 4:11, chose by Cristian De La Hoz

> “Through small and simple things, great things are brought about.” - Alma 36:37, chose by Bryan Santana

## Documentation

| Document | What it covers |
|---|---|
| [docs/SETUP.md](docs/SETUP.md) | Local setup, environment variables, running, deployment plan |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Four-layer architecture, data model, main flows |
| [docs/API-REFERENCE.md](docs/API-REFERENCE.md) | Every REST endpoint |
| [docs/USER-GUIDE.md](docs/USER-GUIDE.md) | How clinic staff and patients use the system |
| [docs/sprint-3-test-report.md](docs/sprint-3-test-report.md) | Test and security findings |
| [docs/PRESENTATION-OUTLINE.md](docs/PRESENTATION-OUTLINE.md) | Slide outline for the CSE 499 evaluation |

## Quick start

```bash
npm install
cp .env.example .env        # then fill in DATABASE_URL and DIRECT_URL
docker compose up -d        # PostgreSQL 16
npx prisma migrate deploy
npm run prisma:seed
npm run dev                 # API on http://localhost:5000
cd frontend && npm install && npm run dev
```

See [docs/SETUP.md](docs/SETUP.md) for the details and common problems.
