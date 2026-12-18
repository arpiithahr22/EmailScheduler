import "dotenv/config";
import { DelayedError, UnrecoverableError, Worker } from "bullmq";
import nodemailer from "nodemailer";

import redis from "./redis";
import prisma from "./prisma";
import { config } from "./config";

const HOUR_MS = 3_600_000;

const smtpPort = Number(process.env.SMTP_PORT);

// Ethereal SMTP (fake inbox): https://ethereal.email
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: smtpPort,
  secure: smtpPort === 465,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

const emailWorker = new Worker(
  "email-queue",
  async (job, token) => {
    const { emailId } = job.data as { emailId: string };

    const email = await prisma.email.findUnique({ where: { id: emailId } });

    if (!email) {
      // Retrying cannot help if the row doesn't exist
      throw new UnrecoverableError("Email not found");
    }

    // Idempotency: never send twice (e.g. job replayed after a crash)
    if (email.status === "sent") {
      return;
    }

    // ---- Hourly rate limit (Redis counter per sender per hour window) ----
    const limit = email.hourlyLimit || config.defaultHourlyLimit;
    const hourWindow = Math.floor(Date.now() / HOUR_MS);
    const rateKey = `rate:${email.senderEmail}:${hourWindow}`;

    const results = await redis.multi().incr(rateKey).expire(rateKey, 7200).exec();
    const count = Number(results?.[0]?.[1]);

    if (count > limit) {
      await redis.decr(rateKey);

      // Not dropped: pushed to the start of the next hour (+ jitter to spread load)
      const nextWindow = (hourWindow + 1) * HOUR_MS + Math.floor(Math.random() * 30_000);
      await job.moveToDelayed(nextWindow, token);

      console.log(`Rate limit hit for ${email.senderEmail}; job ${job.id} delayed to next hour`);
      throw new DelayedError();
    }

    // ---- Send ----
    try {
      const info = await transporter.sendMail({
        from: email.senderEmail,
        to: email.recipient,
        subject: email.subject,
        text: email.body,
      });

      const previewUrl = nodemailer.getTestMessageUrl(info) || null;

      await prisma.email.update({
        where: { id: emailId },
        data: { status: "sent", sentAt: new Date(), previewUrl, errorMessage: null },
      });

      console.log(`Email sent to ${email.recipient}${previewUrl ? ` | Preview: ${previewUrl}` : ""}`);
    } catch (error) {
      // A failed send must not consume rate-limit quota
      await redis.decr(rateKey);
      throw error;
    }
  },
  {
    connection: redis,
    concurrency: config.workerConcurrency,
  }
);

emailWorker.on("failed", async (job, error) => {
  console.error(`Email job ${job?.id} failed (attempt ${job?.attemptsMade}):`, error.message);

  if (!job) return;

  const attempts = job.opts.attempts ?? 1;
  const isFinal =
    job.attemptsMade >= attempts || error.name === "UnrecoverableError";

  if (isFinal) {
    await prisma.email
      .updateMany({
        where: { id: job.data.emailId, status: "scheduled" },
        data: { status: "failed", errorMessage: error.message.slice(0, 500) },
      })
      .catch((e) => console.error("Could not mark email as failed:", e));
  }
});

emailWorker.on("error", (error) => {
  console.error("Worker error:", error.message);
});

const shutdown = async () => {
  console.log("Shutting down worker...");
  await emailWorker.close();
  await prisma.$disconnect();
  process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

console.log(
  `Email worker started (concurrency ${config.workerConcurrency}, default limit ${config.defaultHourlyLimit}/hr)`
);

export default emailWorker;
