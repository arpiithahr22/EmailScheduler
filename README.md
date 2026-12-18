# ReachInbox: Email Job Scheduler

A full-stack email scheduler: REST API + BullMQ/Redis job queue + PostgreSQL + React dashboard.
Emails are sent through a fake SMTP inbox (Ethereal), with no cron jobs involved.

## Architecture

```
React dashboard ──HTTP──▶ Express API ──▶ PostgreSQL (Prisma)   source of truth for email state
                              │
                              └────────▶ Redis (BullMQ delayed jobs)
                                              │
                                      Email worker (separate process)
                                              │
                                        Ethereal SMTP
```

1. `POST /api/emails/schedule-bulk` saves one row per recipient (`status = scheduled`) and enqueues one **delayed BullMQ job** per email (`delay = scheduledAt - now`).
2. The worker picks each job up when its delay expires, loads the row, sends the email, and marks it `sent` (with the Ethereal preview URL).
3. The dashboard polls the API every 5 seconds and shows Scheduled / Sent / Failed tabs.

## How the requirements are met

| Requirement | Implementation |
|---|---|
| No cron | BullMQ delayed jobs (`delay` option) |
| Survives restarts | Delayed jobs are stored in Redis, email state in PostgreSQL. Restart the API and/or worker: pending emails still go out at their scheduled time, and nothing restarts from scratch. |
| No duplicate sends | `jobId = email.id` (a job can't be queued twice) and the worker skips rows already `sent` |
| Retries | 3 attempts, exponential backoff (5s base). After the final failure the row becomes `failed` with `errorMessage` |
| Delay between emails | Email *i* is scheduled at `startTime + i × delay` |
| Hourly limit | Redis counter `rate:<sender>:<hour>`. Over the limit, the job is **moved to the next hour** (`moveToDelayed`), never dropped. Failed sends don't consume quota. |
| Concurrency | `WORKER_CONCURRENCY` (default 5) |
| Fake SMTP | Ethereal via nodemailer; preview link is logged and shown in the Sent tab |
| Auth | Google OAuth (ID token verified server-side). If `GOOGLE_CLIENT_ID` is empty, runs in demo-user mode |

## Setup

### 1. Prerequisites
Node 18+, PostgreSQL, Redis (or `docker compose up -d` from this folder).

### 2. Backend
```bash
cd backend
npm install
npm install google-auth-library
npm install -D tsx
cp .env.example .env        # fill in values (Ethereal credentials from https://ethereal.email/create)
npx prisma migrate dev --name email_status_enum
npx prisma generate
```
Add to `backend/package.json`:
```json
"scripts": {
  "dev": "tsx watch src/server.ts",
  "worker": "tsx watch src/emailWorker.ts"
}
```
Run **two terminals**:
```bash
npm run dev      # API on :5000
npm run worker   # email worker
```

### 3. Frontend
```bash
cd inbox-frontend
npm install
npm install @react-oauth/google jwt-decode
cp .env.example .env
npm run dev      # http://localhost:5173
```

### 4. Google OAuth (optional)
Create an OAuth **Web** client in Google Cloud Console, add `http://localhost:5173` as an authorized JavaScript origin, then put the client ID in both `GOOGLE_CLIENT_ID` (backend) and `VITE_GOOGLE_CLIENT_ID` (frontend).

## API

| Method | Path | Description |
|---|---|---|
| GET | `/api/emails?status=scheduled\|sent\|failed&limit=100` | List emails |
| POST | `/api/emails/schedule` | Schedule one email `{recipient, subject, body, scheduledAt}` |
| POST | `/api/emails/schedule-bulk` | Schedule a campaign `{subject, body, recipients[], startTime, delay, hourlyLimit}` |
| GET | `/health` | Postgres + Redis health check |

## Testing restart persistence
1. Schedule 10 emails, 10 seconds apart, starting in 1 minute.
2. Stop the worker and the API (Ctrl+C) while they are still "scheduled".
3. Start them again: the remaining emails are sent at their original times; already-sent ones are not resent.

## Testing the rate limit
Set `HOURLY_LIMIT=3` (or use Hourly Limit = 3 in the form), schedule 6 emails 2 seconds apart. The first 3 are sent; the others are delayed to the next hour window (see the worker log).

## Assumptions and trade-offs
- Sender is the shared Ethereal account (`SMTP_USER`); emails are scoped to the signed-in Google user via `ownerEmail`.
- The rate limiter is a fixed-window counter per sender (simple and cheap). A sliding window would be smoother but costlier.
- Google ID tokens expire after about 1 hour; the app then asks the user to sign in again.
- Plain-text emails only.
