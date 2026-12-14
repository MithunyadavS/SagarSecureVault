import { NavLink } from 'react-router-dom';
import { LayoutDashboard, Files, Link2, ScrollText } from 'lucide-react';

const navItems = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/files', label: 'My Files', icon: Files },
  { to: '/shares', label: 'Shared Links', icon: Link2 },
  { to: '/logs', label: 'Activity Logs', icon: ScrollText },
];

export default function Sidebar() {
  return (
    <aside className="w-56 shrink-0 bg-[#070b14]/95 text-slate-300 min-h-[calc(100vh-3.5rem)] sticky top-14 p-4 border-r border-slate-800/90">
      <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
        Navigation
      </p>
      <nav className="space-y-1">
        {navItems.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium border transition-colors ${
                isActive
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/25'
                  : 'border-transparent hover:bg-slate-900/80 hover:text-white text-slate-400'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-emerald-400' : 'text-slate-500'
                  }`}
                />
                <span className="truncate">{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}