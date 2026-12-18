interface ToastProps {
  type: "success" | "error";
  message: string;
  onClose: () => void;
}

function Toast({ type, message, onClose }: ToastProps) {
  return (
    <div
      className={`fixed bottom-6 right-6 z-[60] flex items-center gap-4 rounded-xl px-5 py-4 text-sm font-medium shadow-lg ${
        type === "success"
          ? "bg-emerald-600 text-white"
          : "bg-red-600 text-white"
      }`}
      role="status"
    >
      <span>{message}</span>
      <button onClick={onClose} aria-label="Dismiss" className="text-white/80 hover:text-white text-lg leading-none">
        ×
      </button>
    </div>
  );
}

export default Toast;
