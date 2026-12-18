import { useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import type { ScheduleEmailData } from "../types";

interface ComposeModalProps {
  onClose: () => void;
  onSchedule: (data: ScheduleEmailData) => Promise<void>;
}

const inputClass =
  "w-full border border-slate-200 rounded-xl px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-50 transition placeholder:text-slate-400";

function ComposeMail({ onClose, onSchedule }: ComposeModalProps) {
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [recipients, setRecipients] = useState<string[]>([]);
  const [startTime, setStartTime] = useState("");
  const [delay, setDelay] = useState(2);
  const [hourlyLimit, setHourlyLimit] = useState(100);
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleFileUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const content = await file.text();
    const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
    const emails = content.match(emailRegex) || [];
    const uniqueEmails = [...new Set(emails.map((e) => e.toLowerCase()))];

    setRecipients(uniqueEmails);
    setFileName(file.name);
    setError(
      uniqueEmails.length === 0
        ? "No valid email addresses found. Please check your file."
        : ""
    );
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");

    if (recipients.length === 0) {
      setError("Please upload a file containing email addresses.");
      return;
    }

    if (!startTime || new Date(startTime).getTime() <= Date.now()) {
      setError("Please select a future start time.");
      return;
    }

    setSubmitting(true);

    try {
      await onSchedule({
        subject,
        body,
        recipients,
        // datetime-local has no timezone: convert to an absolute instant here
        startTime: new Date(startTime).toISOString(),
        delay,
        hourlyLimit,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not schedule emails.");
    } finally {
      setSubmitting(false);
    }
  };

  const spanMinutes = Math.ceil((Math.max(recipients.length - 1, 0) * delay) / 60);
  const exceedsLimit = delay > 0 && 3600 / delay > hourlyLimit;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden my-6">
        {/* Header */}
        <div className="bg-gradient-to-r from-indigo-600 to-violet-600 px-7 py-6 text-white">
          <div className="flex justify-between items-start">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="bg-white/20 p-2 rounded-lg text-lg">✉</span>
                <span className="text-indigo-100 text-xs font-semibold uppercase tracking-widest">
                  Campaign Composer
                </span>
              </div>
              <h2 className="text-2xl font-bold">Create a new campaign</h2>
              <p className="text-indigo-100 text-sm mt-1">
                Compose, schedule and reach your audience.
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="text-white/80 hover:text-white hover:bg-white/20 rounded-xl w-9 h-9 text-2xl transition"
              aria-label="Close"
            >
              ×
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-7 space-y-6">
          {/* Subject */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">Email Subject</label>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. Exciting updates for you!"
              className={inputClass}
            />
          </div>

          {/* Body */}
          <div>
            <div className="flex justify-between mb-2">
              <label className="text-sm font-semibold text-slate-700">Email Message</label>
              <span className="text-xs text-slate-400">Plain text</span>
            </div>
            <textarea
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={"Hi there,\n\nWrite your email message here..."}
              rows={5}
              className={`${inputClass} resize-none`}
            />
          </div>

          {/* Recipients */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              Audience / Recipients
            </label>

            <label className="flex flex-col items-center justify-center border-2 border-dashed border-indigo-200 bg-indigo-50/40 hover:bg-indigo-50 hover:border-indigo-400 rounded-2xl p-6 cursor-pointer transition">
              <span className="w-12 h-12 rounded-xl bg-indigo-100 flex items-center justify-center text-2xl mb-3">
                ↑
              </span>
              <span className="text-sm font-semibold text-indigo-700">
                Click to upload your recipient list
              </span>
              <span className="text-xs text-slate-400 mt-2">CSV or TXT files supported</span>
              <input
                type="file"
                accept=".csv,.txt"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>

            {fileName && (
              <div className="mt-3 flex items-center justify-between bg-slate-50 border border-slate-100 rounded-xl p-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-xl">📄</span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-700 truncate">{fileName}</p>
                    <p className="text-xs text-slate-400">Recipient file uploaded</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setFileName("");
                    setRecipients([]);
                  }}
                  className="text-xs font-semibold text-red-500 hover:text-red-700"
                >
                  Remove
                </button>
              </div>
            )}

            <div className="flex items-center justify-between mt-3">
              <p className="text-xs text-slate-400">
                Duplicate email addresses are automatically removed.
              </p>
              <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-full whitespace-nowrap">
                {recipients.length} recipients
              </span>
            </div>
          </div>

          {/* Scheduling */}
          <div className="border-t border-slate-100 pt-5">
            <div className="mb-4">
              <h3 className="text-sm font-bold text-slate-800">Scheduling Settings</h3>
              <p className="text-xs text-slate-400 mt-1">
                Configure when and how frequently emails are sent.
              </p>
            </div>

            <div className="mb-4">
              <label className="block text-sm font-semibold text-slate-700 mb-2">
                Start Date & Time
              </label>
              <input
                type="datetime-local"
                required
                min={new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
                  .toISOString()
                  .slice(0, 16)}
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className={inputClass}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">
                  Delay between emails
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min="2"
                    required
                    value={delay}
                    onChange={(e) => setDelay(Number(e.target.value))}
                    className={`${inputClass} pr-16`}
                  />
                  <span className="absolute right-4 top-3 text-xs text-slate-400">Seconds</span>
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">
                  Hourly Sending Limit
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min="1"
                    required
                    value={hourlyLimit}
                    onChange={(e) => setHourlyLimit(Number(e.target.value))}
                    className={`${inputClass} pr-20`}
                  />
                  <span className="absolute right-3 top-3 text-xs text-slate-400">Emails/hr</span>
                </div>
              </div>
            </div>

            {recipients.length > 0 && (
              <p className="text-xs text-slate-500 mt-3">
                Emails go out over about {spanMinutes} min.
                {exceedsLimit &&
                  " This delay is faster than your hourly limit, so extra emails roll over to the next hour."}
              </p>
            )}
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {/* Footer */}
          <div className="flex flex-col-reverse sm:flex-row gap-3 border-t border-slate-100 pt-5">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 border border-slate-200 text-slate-600 py-3 rounded-xl text-sm font-semibold hover:bg-slate-50 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 bg-indigo-600 text-white py-3 rounded-xl text-sm font-semibold hover:bg-indigo-700 shadow-lg shadow-indigo-100 transition disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {submitting ? "Scheduling..." : "Schedule →"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default ComposeMail;
