import { ShieldCheck, LogOut, User } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();

  return (
    <header className="sticky top-0 z-20 h-14 bg-slate-900/95 backdrop-blur border-b border-slate-800/90 px-4 sm:px-6 flex items-center justify-between gap-4">
      <Link
        to="/dashboard"
        className="flex items-center gap-2.5 font-semibold tracking-tight text-white hover:text-emerald-300 transition-colors shrink-0"
      >
        <span className="p-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-400">
          <ShieldCheck className="w-4 h-4" />
        </span>
        <span className="text-sm sm:text-base">SecureVault</span>
      </Link>

      {user && (
        <div className="flex items-center gap-2.5 sm:gap-3 text-sm min-w-0">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-slate-950/70 border border-slate-800 text-slate-300 min-w-0">
            <User className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="truncate max-w-28 sm:max-w-48 text-xs sm:text-sm font-medium">
              {user.name}
            </span>
          </div>

          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700/80 text-slate-200 text-xs sm:text-sm font-medium cursor-pointer transition-colors shrink-0"
          >
            <LogOut className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400" />
            <span>Logout</span>
          </button>
        </div>
      )}
    </header>
  );
}