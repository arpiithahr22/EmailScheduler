import type { Email, EmailStatus } from "../types";

interface EmailTableProps {
  emails: Email[];
  total: number;
  activeTab: EmailStatus;
  loading: boolean;
}

const TITLES: Record<EmailStatus, { title: string; subtitle: string; empty: string; icon: string }> = {
  scheduled: {
    title: "Scheduled Emails",
    subtitle: "Manage your upcoming email campaigns.",
    empty: "No scheduled emails yet",
    icon: "◷",
  },
  sent: {
    title: "Sent Emails",
    subtitle: "View your successfully sent emails.",
    empty: "No sent emails yet",
    icon: "✉",
  },
  failed: {
    title: "Failed Emails",
    subtitle: "Emails that could not be delivered after all retries.",
    empty: "No failed emails",
    icon: "✓",
  },
};

const formatDate = (value?: string | null) =>
  value ? new Date(value).toLocaleString() : "-";

function EmailTable({ emails, total, activeTab, loading }: EmailTableProps) {
  const text = TITLES[activeTab];

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
      <div className="px-6 py-5 border-b border-gray-100">
        <h3 className="font-bold text-lg text-gray-800">{text.title}</h3>
        <p className="text-sm text-gray-400 mt-1">{text.subtitle}</p>
      </div>

      {loading ? (
        <div className="text-center py-16 text-sm text-gray-400">
          Loading emails...
        </div>
      ) : emails.length === 0 ? (
        <div className="text-center py-16">
          <div className="text-4xl mb-3">{text.icon}</div>
          <p className="text-gray-700 font-medium">{text.empty}</p>
          <p className="text-sm text-gray-400 mt-1">Your emails will appear here.</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-gray-50/80 text-gray-500 text-xs uppercase tracking-wider">
              <tr>
                <th className="px-6 py-4 font-semibold">Recipient</th>
                <th className="px-6 py-4 font-semibold">Subject</th>
                <th className="px-6 py-4 font-semibold">
                  {activeTab === "sent" ? "Sent Time" : "Scheduled Time"}
                </th>
                <th className="px-6 py-4 font-semibold">Status</th>
                {activeTab !== "scheduled" && (
                  <th className="px-6 py-4 font-semibold">
                    {activeTab === "sent" ? "Preview" : "Error"}
                  </th>
                )}
              </tr>
            </thead>

            <tbody>
              {emails.map((item) => (
                <tr
                  key={item.id}
                  className="border-t border-gray-100 hover:bg-indigo-50/30 transition-colors"
                >
                  <td className="px-6 py-5 text-sm text-gray-700">{item.recipient}</td>
                  <td className="px-6 py-5 text-sm font-medium text-gray-800">{item.subject}</td>
                  <td className="px-6 py-5 text-sm text-gray-500">
                    {activeTab === "sent"
                      ? formatDate(item.sentAt)
                      : formatDate(item.scheduledAt)}
                  </td>
                  <td className="px-6 py-5">
                    <span
                      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold ${
                        item.status === "sent"
                          ? "bg-emerald-50 text-emerald-700"
                          : item.status === "failed"
                            ? "bg-red-50 text-red-700"
                            : "bg-indigo-50 text-indigo-700"
                      }`}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-current" />
                      {item.status}
                    </span>
                  </td>
                  {activeTab === "sent" && (
                    <td className="px-6 py-5 text-sm">
                      {item.previewUrl ? (
                        <a
                          href={item.previewUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-indigo-600 hover:underline"
                        >
                          View
                        </a>
                      ) : (
                        "-"
                      )}
                    </td>
                  )}
                  {activeTab === "failed" && (
                    <td className="px-6 py-5 text-sm text-red-600 max-w-xs truncate" title={item.errorMessage ?? ""}>
                      {item.errorMessage ?? "-"}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="px-6 py-4 bg-gray-50/50 border-t border-gray-100 text-xs text-gray-400">
        Showing {emails.length} of {total} email(s)
      </div>
    </div>
  );
}

export default EmailTable;
