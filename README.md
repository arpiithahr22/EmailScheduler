# ReachInbox: Email Job Scheduler

A full-stack email scheduler: REST API + BullMQ/Redis job queue + PostgreSQL + React dashboard.
Emails are sent through a SMTP inbox (Ethereal).

## Architecture

```
React dashboard ──HTTP──▶ Express API ──▶ PostgreSQL (Prisma)   
                              │
                              └────────▶ Redis (BullMQ delayed jobs)
                                              │
                                      Email worker 
                                              │
                                        Ethereal SMTP
```

How it works
1. Schedule emails: The user uploads a CSV file, enters the email content and scheduling settings, and submits the form.
2. Backend processing: The Express API receives the recipients and creates a separate database record for each recipient in PostgreSQL.
3. Job scheduling: BullMQ adds a delayed job to Redis for each email based on its scheduled time.
4. Email sending: The separate worker picks up jobs when their delay expires, retrieves the corresponding email record, and sends the email using Ethereal SMTP.
5. Status update: After successful sending, the worker updates the email status and sent time in PostgreSQL.
6. Dashboard updates: The React dashboard fetches email records from the backend API and displays them under Scheduled, Sent, or Failed.

## How the requirements are met

| Requirement | Implementation |
|---|---|
| No cron | BullMQ delayed jobs (`delay` option) |
| Delayed jobs are stored in Redis, email state in PostgreSQL. Restart the API and/or worker: pending emails still go out at their scheduled time, and nothing restarts from scratch. |
| No duplicate sends | `jobId = email.id` (a job can't be queued twice) and the worker skips rows already `sent` |
| Retries | 3 attempts, exponential backoff (5s base). After the final failure the row becomes `failed` with `errorMessage` |
| Delay between emails | Email *i* is scheduled at `startTime + i × delay` |
| Hourly limit | Redis counter `rate:<sender>:<hour>`. Over the limit, the job is **moved to the next hour** (`moveToDelayed`), never dropped. Failed sends don't consume quota. |
| Concurrency | `WORKER_CONCURRENCY` (default 5) |
| SMTP | Ethereal via nodemailer; preview link is logged and shown in the Sent tab |
| Auth | Google OAuth (ID token verified server-side). If `GOOGLE_CLIENT_ID` is empty, runs in demo-user mode |

## Setup

### 1. Prerequisites
Node 18+, PostgreSQL, Redis.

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
cp .env.example .env
npm run dev      # http://localhost:5173
```

## Testing the rate limit
Set `HOURLY_LIMIT=3` (or use Hourly Limit = 3 in the form), schedule 6 emails 2 seconds apart. The first 3 are sent; the others are delayed to the next hour window (see the worker log).

## Assumptions and trade-offs
-Single sender email: All emails are sent using one shared Ethereal email account.
-Hourly rate limit: The application uses a Redis counter to track how many emails are sent by the sender within an hour. If the limit is reached, remaining emails are postponed until the next hour instead of being discarded.
-Fixed hourly window: The rate limiter uses fixed one-hour time windows. This is simpler to implement, but it may allow email sending to be concentrated around the boundary between two hourly windows.
-Plain-text emails: Currently, the application supports plain-text email messages. HTML email formatting and attachments are not supported.
-Ethereal testing: Ethereal is used for testing email delivery. Emails are captured in a test inbox and are not delivered to real recipients.
-Email delivery and duplicate prevention: BullMQ job IDs prevent the same email job from being added more than once, and the worker skips emails already marked as sent.
-Database and Redis dependency: PostgreSQL stores email records, while Redis stores queued jobs.
