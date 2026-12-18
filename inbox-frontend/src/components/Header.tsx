import type { User } from "../hooks/useAuth";

interface HeaderProps {
  user: User;
  onLogout?: () => void;
}

function Header({ user, onLogout }: HeaderProps) {
  return (
    <header className="bg-white border-b border-gray-100 px-8 py-5 flex justify-between items-center sticky top-0 z-30">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-indigo-700">
          ReachInbox<span className="text-indigo-400">.</span>
        </h1>
        <p className="text-xs text-gray-400 mt-1">Email Management</p>
      </div>

      <div className="flex items-center gap-3">
        <div className="text-right">
          <p className="font-semibold text-sm text-gray-800">{user.name}</p>
          <p className="text-xs text-gray-400">{user.email}</p>
        </div>

        {user.picture ? (
          <img
            src={user.picture}
            alt={user.name}
            referrerPolicy="no-referrer"
            className="w-11 h-11 rounded-full border-2 border-indigo-200"
          />
        ) : (
          <div className="w-11 h-11 rounded-full bg-indigo-100 border-2 border-indigo-200 flex items-center justify-center text-indigo-700 font-bold">
            {user.name.charAt(0).toUpperCase()}
          </div>
        )}

        {onLogout && (
          <button
            onClick={onLogout}
            className="ml-2 text-xs font-semibold text-gray-500 hover:text-red-600 transition"
          >
            Sign out
          </button>
        )}
      </div>
    </header>
  );
}

export default Header;
