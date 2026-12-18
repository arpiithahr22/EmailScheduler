import { randomUUID } from "crypto";
import prisma from "../prisma";
import emailQueue from "../queue";

export interface BulkScheduleInput {
  recipients: string[];
  subject: string;
  body: string;
  startTime: Date;
  delaySeconds: number; // gap between consecutive emails
  hourlyLimit: number;
  ownerEmail: string | null;
}

/**
 * Persists every email in PostgreSQL, then enqueues one delayed BullMQ job
 * per email. Email i is scheduled at startTime + i * delaySeconds.
 *
 * - jobId === email.id, so the same email can never be queued twice.
 * - If enqueueing fails, the rows are marked failed (no orphaned "scheduled" rows).
 */
export const scheduleBulk = async (input: BulkScheduleInput) => {
  const senderEmail = process.env.SMTP_USER!;
  const now = Date.now();

  const rows = input.recipients.map((recipient, index) => ({
    id: randomUUID(),
    recipient,
    senderEmail,
    ownerEmail: input.ownerEmail,
    subject: input.subject,
    body: input.body,
    hourlyLimit: input.hourlyLimit,
    scheduledAt: new Date(
      input.startTime.getTime() + index * input.delaySeconds * 1000
    ),
  }));

  await prisma.email.createMany({ data: rows });

  try {
    await emailQueue.addBulk(
      rows.map((row) => ({
        name: "send-email",
        data: { emailId: row.id },
        opts: {
          jobId: row.id,
          delay: Math.max(0, row.scheduledAt.getTime() - now),
          attempts: 3,
          backoff: { type: "exponential", delay: 5000 },
          removeOnComplete: true,
          removeOnFail: { count: 1000 },
        },
      }))
    );
  } catch (error) {
    await prisma.email.updateMany({
      where: { id: { in: rows.map((row) => row.id) } },
      data: { status: "failed", errorMessage: "Could not enqueue job" },
    });
    throw error;
  }

  return rows;
};

// Single-email helper (kept for POST /schedule)
export const scheduleEmail = async (data: {
  recipient: string;
  subject: string;
  body: string;
  scheduledAt: Date;
  hourlyLimit: number;
  ownerEmail: string | null;
}) => {
  const [row] = await scheduleBulk({
    recipients: [data.recipient],
    subject: data.subject,
    body: data.body,
    startTime: data.scheduledAt,
    delaySeconds: 0,
    hourlyLimit: data.hourlyLimit,
    ownerEmail: data.ownerEmail,
  });

  return row;
};
