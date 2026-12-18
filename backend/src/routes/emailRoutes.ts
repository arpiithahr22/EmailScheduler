import express from "express";
import { EmailStatus, Prisma } from "@prisma/client";
import prisma from "../prisma";
import { config } from "../config";
import { requireAuth } from "../middleware/auth";
import { scheduleBulk, scheduleEmail } from "../services/emailServices";

const router = express.Router();

router.use(requireAuth);

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX_RECIPIENTS = 5000;
const PAST_GRACE_MS = 60_000;

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;

// List emails, optionally filtered by status
router.get("/", async (req, res) => {
  try {
    const status = req.query.status as string | undefined;
    const limit = Math.min(Number(req.query.limit) || 100, 500);
    const ownerEmail: string | null = res.locals.userEmail;

    if (status && !(status in EmailStatus)) {
      return res.status(400).json({ message: "Invalid status" });
    }

    const where: Prisma.EmailWhereInput = {
      ...(status ? { status: status as EmailStatus } : {}),
      ...(ownerEmail ? { ownerEmail } : {}),
    };

    const orderBy: Prisma.EmailOrderByWithRelationInput =
      status === "sent"
        ? { sentAt: "desc" }
        : status === "scheduled"
          ? { scheduledAt: "asc" }
          : { updatedAt: "desc" };

    const [emails, total] = await Promise.all([
      prisma.email.findMany({ where, orderBy, take: limit }),
      prisma.email.count({ where }),
    ]);

    res.status(200).json({ count: total, emails });
  } catch (error) {
    console.error("Error fetching emails:", error);
    res.status(500).json({ message: "Failed to fetch emails" });
  }
});

// Schedule one email
router.post("/schedule", async (req, res) => {
  try {
    const { recipient, subject, body, scheduledAt } = req.body;
    const hourlyLimit =
      Number(req.body.hourlyLimit) || config.defaultHourlyLimit;

    if (
      !isNonEmptyString(recipient) ||
      !isNonEmptyString(subject) ||
      !isNonEmptyString(body) ||
      !scheduledAt
    ) {
      return res.status(400).json({ message: "All fields are required" });
    }

    if (!EMAIL_REGEX.test(recipient.trim())) {
      return res.status(400).json({ message: "Invalid recipient email" });
    }

    const date = new Date(scheduledAt);

    if (isNaN(date.getTime())) {
      return res.status(400).json({ message: "Invalid scheduled date" });
    }

    if (date.getTime() < Date.now() - PAST_GRACE_MS) {
      return res
        .status(400)
        .json({ message: "Scheduled time is in the past" });
    }

    const email = await scheduleEmail({
      recipient: recipient.trim().toLowerCase(),
      subject,
      body,
      scheduledAt: date,
      hourlyLimit,
      ownerEmail: res.locals.userEmail,
    });

    res.status(201).json({ message: "Email scheduled successfully!", email });
  } catch (error) {
    console.error("Error scheduling email:", error);
    res.status(500).json({ message: "Failed to schedule email" });
  }
});

// Schedule a whole campaign in one request
router.post("/schedule-bulk", async (req, res) => {
  try {
    const { subject, body, recipients, startTime } = req.body;
    const delaySeconds = Number(req.body.delay ?? 2);
    const hourlyLimit =
      Number(req.body.hourlyLimit) || config.defaultHourlyLimit;

    if (!isNonEmptyString(subject) || !isNonEmptyString(body)) {
      return res
        .status(400)
        .json({ message: "Subject and body are required" });
    }

    if (!Array.isArray(recipients) || recipients.length === 0) {
      return res
        .status(400)
        .json({ message: "At least one recipient is required" });
    }

    const unique = [
      ...new Set(
        recipients
          .filter((r): r is string => typeof r === "string")
          .map((r) => r.trim().toLowerCase())
      ),
    ];

    const invalid = unique.filter((r) => !EMAIL_REGEX.test(r));

    if (invalid.length > 0) {
      return res.status(400).json({
        message: `Invalid recipient email: ${invalid[0]}`,
      });
    }

    if (unique.length > MAX_RECIPIENTS) {
      return res
        .status(400)
        .json({ message: `Maximum ${MAX_RECIPIENTS} recipients per campaign` });
    }

    const start = new Date(startTime);

    if (isNaN(start.getTime())) {
      return res.status(400).json({ message: "Invalid start time" });
    }

    if (start.getTime() < Date.now() - PAST_GRACE_MS) {
      return res.status(400).json({ message: "Start time is in the past" });
    }

    if (!Number.isFinite(delaySeconds) || delaySeconds < 0) {
      return res.status(400).json({ message: "Invalid delay" });
    }

    if (!Number.isInteger(hourlyLimit) || hourlyLimit < 1) {
      return res.status(400).json({ message: "Invalid hourly limit" });
    }

    const rows = await scheduleBulk({
      recipients: unique,
      subject,
      body,
      startTime: start,
      delaySeconds,
      hourlyLimit,
      ownerEmail: res.locals.userEmail,
    });

    res.status(201).json({
      message: `${rows.length} emails scheduled successfully!`,
      scheduled: rows.length,
    });
  } catch (error) {
    console.error("Error scheduling campaign:", error);
    res.status(500).json({ message: "Failed to schedule campaign" });
  }
});

export default router;
