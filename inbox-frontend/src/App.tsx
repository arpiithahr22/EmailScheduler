import { useCallback, useEffect, useState } from "react";

import Header from "./components/Header";
import EmailTabs from "./components/EmailTabs";
import EmailTable from "./components/EmailTable";
import ComposeModal from "./components/ComposeMail";
import Login from "./components/Login";
import Toast from "./components/Toast";

import { fetchEmails, scheduleCampaign, UnauthorizedError } from "./api";
import { googleEnabled, useAuth } from "./hooks/useAuth";
import type { EmailList, EmailStatus, ScheduleEmailData } from "./types";

const EMPTY: EmailList = { count: 0, emails: [] };

function App() {
  const { user, login, logout } = useAuth();

  const [activeTab, setActiveTab] = useState<EmailStatus>("scheduled");
  const [showCompose, setShowCompose] = useState(false);
  const [data, setData] = useState<Record<EmailStatus, EmailList>>({
    scheduled: EMPTY,
    sent: EMPTY,
    failed: EMPTY,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const loadEmails = useCallback(async () => {
    try {
      const [scheduled, sent, failed] = await Promise.all([
        fetchEmails("scheduled"),
        fetchEmails("sent"),
        fetchEmails("failed"),
      ]);

      setData({ scheduled, sent, failed });
      setError(null);
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        logout();
        return;
      }
      setError(err instanceof Error ? err.message : "Failed to load emails");
    } finally {
      setLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    if (!user) return;

    loadEmails();
    const interval = setInterval(loadEmails, 5000);

    return () => clearInterval(interval);
  }, [user, loadEmails]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  // One request schedules the whole campaign; the server does the staggering.
  const handleSchedule = async (payload: ScheduleEmailData) => {
    const result = await scheduleCampaign(payload); // errors surface in the modal
    await loadEmails();
    setShowCompose(false);
    setToast({ type: "success", message: result.message });
  };

  if (!user) {
    return <Login onLogin={login} />;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Header user={user} onLogout={googleEnabled ? logout : undefined} />

      <main className="max-w-6xl mx-auto p-8">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h2 className="text-2xl font-semibold text-gray-800">Email Dashboard</h2>
            <p className="text-gray-500 mt-1">Manage your scheduled and sent emails.</p>
          </div>

          <button
            onClick={() => setShowCompose(true)}
            className="bg-blue-600 text-white px-5 py-3 rounded-lg hover:bg-blue-700"
          >
            + Compose New Email
          </button>
        </div>

        {error && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}. Retrying automatically...
          </div>
        )}

        <EmailTabs
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          counts={{
            scheduled: data.scheduled.count,
            sent: data.sent.count,
            failed: data.failed.count,
          }}
        />

        <EmailTable
          emails={data[activeTab].emails}
          total={data[activeTab].count}
          activeTab={activeTab}
          loading={loading}
        />
      </main>

      {showCompose && (
        <ComposeModal
          onClose={() => setShowCompose(false)}
          onSchedule={handleSchedule}
        />
      )}

      {toast && (
        <Toast type={toast.type} message={toast.message} onClose={() => setToast(null)} />
      )}
    </div>
  );
}

export default App;
