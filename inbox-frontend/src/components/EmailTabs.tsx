import type { EmailStatus } from "../types";

interface EmailTabsProps {
  activeTab: EmailStatus;
  setActiveTab: (tab: EmailStatus) => void;
  counts: Record<EmailStatus, number>;
}

const TABS: { key: EmailStatus; label: string }[] = [
  { key: "scheduled", label: "◷ Scheduled Emails" },
  { key: "sent", label: "✓ Sent Emails" },
  { key: "failed", label: "✕ Failed Emails" },
];

function EmailTabs({ activeTab, setActiveTab, counts }: EmailTabsProps) {
  return (
    <div className="flex gap-8 border-b border-gray-200 mb-6">
      {TABS.map((tab) => (
        <button
          key={tab.key}
          onClick={() => setActiveTab(tab.key)}
          className={`pb-4 text-sm transition-all ${
            activeTab === tab.key
              ? "border-b-2 border-indigo-600 text-indigo-700 font-semibold"
              : "text-gray-500 hover:text-indigo-600"
          }`}
        >
          {tab.label}
          <span className="ml-2 text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">
            {counts[tab.key]}
          </span>
        </button>
      ))}
    </div>
  );
}

export default EmailTabs;
