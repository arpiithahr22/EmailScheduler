import type { EmailList, EmailStatus, ScheduleEmailData } from "./types";

const API_URL: string =
  import.meta.env.VITE_API_URL ?? "http://localhost:5000/api";

let authToken: string | null = null;

export const setAuthToken = (token: string | null) => {
  authToken = token;
};

export class UnauthorizedError extends Error {}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
    },
  });

  if (response.status === 401) {
    throw new UnauthorizedError("Session expired. Please sign in again.");
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message ?? "Request failed");
  }

  return data as T;
}

export const fetchEmails = (status: EmailStatus) =>
  request<EmailList>(`/emails?status=${status}`);

export const scheduleCampaign = (data: ScheduleEmailData) =>
  request<{ message: string; scheduled: number }>("/emails/schedule-bulk", {
    method: "POST",
    body: JSON.stringify(data),
  });
