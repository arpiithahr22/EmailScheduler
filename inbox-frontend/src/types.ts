export type EmailStatus = "scheduled" | "sent" | "failed";

export interface Email {
  id: string;
  recipient: string;
  subject: string;
  scheduledAt: string;
  sentAt?: string | null;
  status: EmailStatus;
  errorMessage?: string | null;
  previewUrl?: string | null;
}

export interface EmailList {
  count: number;
  emails: Email[];
}

export interface ScheduleEmailData {
  subject: string;
  body: string;
  recipients: string[];
  startTime: string; // ISO string
  delay: number; // seconds between emails
  hourlyLimit: number;
}
