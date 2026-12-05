import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  CalendarDays,
  CheckSquare,
  ExternalLink,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  Menu,
  Radio,
  Settings,
  Shield,
  ShieldCheck,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useSeason } from '@/context/SeasonContext';
import { TournamentLogo } from '@/components/ui/TournamentLogo';

const SIDEBAR_ITEMS = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/teams', label: 'Teams', icon: Shield },
  { to: '/admin/players', label: 'Players', icon: Users },
  { to: '/admin/fixtures', label: 'Fixtures', icon: CalendarDays },
  { to: '/admin/live', label: 'Live Match Control', icon: Radio },
  { to: '/admin/results', label: 'Results', icon: CheckSquare },
  { to: '/admin/standings', label: 'Standings', icon: Trophy },
  { to: '/admin/gallery', label: 'Gallery', icon: ImageIcon },
  { to: '/admin/settings', label: 'Tournament Settings', icon: Settings },
  { to: '/admin/admin-settings', label: 'Admin Settings', icon: ShieldCheck },
];

export const AdminLayout: React.FC = () => {
  const { adminProfile, user, signOut } = useAuth();
  const { seasons, activeSeason, settings, selectSeason } = useSeason();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = async () => {
    await signOut();
    navigate('/');
  };

  const SidebarContent = (
    <div className="flex flex-col h-full bg-[#111722] border-r border-[#263142]">
      <div className="p-5 border-b border-[#263142] flex items-center justify-between gap-2">
        <Link to="/admin" className="flex items-center gap-3 min-w-0">
          <TournamentLogo logoUrl={settings.logo_url} size="sm" />
          <div className="min-w-0">
            <div className="font-display font-extrabold text-base uppercase tracking-wider text-white truncate">
              KPL ADMIN
            </div>
            <div className="text-[11px] font-display font-bold uppercase tracking-widest text-[#B7F34A]">
              {activeSeason.name} • {activeSeason.year}
            </div>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1.5 text-[#9CA3AF] hover:text-white"
          aria-label="Close sidebar"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Season Selector */}
      <div className="p-4 border-b border-[#263142]">
        <label htmlFor="admin-season-select" className="kpl-label">
          Active Workspace Season
        </label>
        <select
          id="admin-season-select"
          value={activeSeason.id}
          onChange={(e) => selectSeason(e.target.value)}
          className="kpl-input py-2 text-xs font-display font-bold uppercase tracking-wider"
        >
          {seasons.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} ({s.year}) {s.is_current ? '• CURRENT' : ''}
            </option>
          ))}
        </select>
      </div>

      {/* Nav Links */}
      <nav className="flex-1 overflow-y-auto p-3 space-y-1" aria-label="Admin navigation">
        {SIDEBAR_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-[#B7F34A] text-[#080B10] font-semibold'
                    : 'text-[#9CA3AF] hover:text-white hover:bg-[#151D29]'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* Footer / Logout */}
      <div className="p-3 border-t border-[#263142] space-y-2">
        <div className="px-3 py-2 rounded bg-[#080B10] border border-[#263142] text-xs">
          <div className="font-semibold text-white truncate">
            {adminProfile?.full_name || 'Administrator'}
          </div>
          <div className="text-[#9CA3AF] truncate">{adminProfile?.email || user?.email}</div>
        </div>

        <Link
          to="/"
          className="w-full flex items-center gap-2.5 px-3.5 py-2 rounded text-xs font-display font-bold uppercase tracking-wider text-[#9CA3AF] hover:text-white hover:bg-[#151D29]"
        >
          <ExternalLink className="w-4 h-4" />
          View Public Website
        </Link>

        <button
          type="button"
          onClick={() => void handleLogout()}
          className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded text-xs font-display font-bold uppercase tracking-wider text-[#EF4444] hover:bg-[#EF4444]/10 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          Logout
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#080B10] text-white flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/75 flex"
          onClick={() => setSidebarOpen(false)}
        >
          <aside className="w-72 h-full" onClick={(e) => e.stopPropagation()}>
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 px-4 sm:px-6 bg-[#111722] border-b border-[#263142] flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded bg-[#151D29] border border-[#263142] text-white"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <span className="font-display font-bold uppercase tracking-wider text-sm text-[#9CA3AF]">
              {settings.tournament_title} — {activeSeason.name}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/admin/live"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#B7F34A]/15 border border-[#B7F34A]/40 text-[#B7F34A] text-xs font-display font-bold uppercase tracking-wider hover:bg-[#B7F34A] hover:text-[#080B10] transition-colors"
            >
              <Radio className="w-3.5 h-3.5" />
              Live Control
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
