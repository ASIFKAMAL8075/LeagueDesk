import React, { useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  CalendarDays,
  Home,
  Image as ImageIcon,
  Info,
  Lock,
  Menu,
  Radio,
  Shield,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { useSeason } from '@/context/SeasonContext';
import { TournamentLogo } from '@/components/ui/TournamentLogo';
import { SupabaseBanner } from '@/components/league/SupabaseBanner';

const DESKTOP_NAV = [
  { to: '/', label: 'HOME' },
  { to: '/standings', label: 'POINTS TABLE' },
  { to: '/live', label: 'LIVE', isLive: true },
  { to: '/fixtures', label: 'FIXTURES' },
  { to: '/teams', label: 'TEAMS' },
  { to: '/players', label: 'PLAYERS' },
  { to: '/gallery', label: 'GALLERY' },
];

export const PublicLayout: React.FC = () => {
  const { seasons, activeSeason, settings, selectSeason } = useSeason();
  const [moreOpen, setMoreOpen] = useState(false);
  const location = useLocation();

  return (
    <div className="min-h-screen flex flex-col bg-[#080B10] text-white pb-16 lg:pb-0">
      <SupabaseBanner />

      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-40 bg-[#080B10]/95 backdrop-blur-md border-b border-[#263142]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Brand + Season Label */}
          <Link to="/" className="flex min-w-0 flex-1 items-center gap-3 group lg:flex-none">
            <TournamentLogo logoUrl={settings.logo_url} size="sm" />
            <div className="min-w-0 leading-none">
              <div className="truncate font-display font-extrabold text-base sm:text-xl uppercase tracking-wider text-white group-hover:text-[#B7F34A] transition-colors">
                {settings.tournament_title || 'KORI PREMIER LEAGUE'}
              </div>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="inline-block px-1.5 py-0.5 bg-[#B7F34A] text-[#080B10] font-display font-extrabold text-[10px] uppercase tracking-widest rounded-sm">
                  {activeSeason.name}
                </span>
                <span className="text-[11px] font-mono text-[#9CA3AF]">
                  {activeSeason.year}
                </span>
              </div>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-1" aria-label="Main navigation">
            {DESKTOP_NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `px-3 py-2 rounded text-sm font-display font-bold uppercase tracking-wider transition-colors flex items-center gap-1.5 ${
                    isActive
                      ? 'text-[#080B10] bg-[#B7F34A]'
                      : 'text-[#9CA3AF] hover:text-white hover:bg-[#151D29]'
                  }`
                }
              >
                {item.isLive && <Radio className="w-3.5 h-3.5" />}
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Right Controls: Season Selector + About + Admin */}
          <div className="flex items-center gap-2.5">
            {seasons.length > 1 && (
              <select
                aria-label="Select season"
                value={activeSeason.id}
                onChange={(e) => selectSeason(e.target.value)}
                className="hidden sm:block bg-[#111722] border border-[#263142] rounded px-2.5 py-1.5 text-xs font-display font-bold uppercase tracking-wider text-white focus:outline-none focus:border-[#B7F34A]"
              >
                {seasons.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.year})
                  </option>
                ))}
              </select>
            )}

            <NavLink
              to="/about"
              className={({ isActive }) =>
                `hidden xl:inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-xs font-display font-bold uppercase tracking-wider border transition-colors ${
                  isActive
                    ? 'border-[#B7F34A] text-[#B7F34A]'
                    : 'border-[#263142] text-[#9CA3AF] hover:text-white'
                }`
              }
            >
              ABOUT
            </NavLink>

            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#111722] border border-[#263142] hover:border-[#B7F34A]/60 text-xs font-display font-bold uppercase tracking-wider text-[#9CA3AF] hover:text-white transition-colors"
            >
              <Lock className="w-3.5 h-3.5 text-[#B7F34A]" />
              <span className="hidden sm:inline">ADMIN</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="bg-[#111722] border-t border-[#263142] mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div>
              <div className="flex items-center gap-3">
                <TournamentLogo logoUrl={settings.logo_url} size="sm" />
                <div>
                  <div className="font-display font-extrabold text-xl uppercase tracking-wider">
                    {settings.tournament_title || 'KORI PREMIER LEAGUE'}
                  </div>
                  <div className="text-xs text-[#B7F34A] font-display font-bold uppercase tracking-widest">
                    {activeSeason.name} • {activeSeason.year}
                  </div>
                </div>
              </div>
              <p className="mt-3 text-sm text-[#9CA3AF] leading-relaxed">
                {settings.description}
              </p>
            </div>

            <div>
              <h4 className="font-display font-bold uppercase tracking-wider text-sm text-white mb-3">
                COMPETITION
              </h4>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <Link to="/standings" className="text-[#9CA3AF] hover:text-[#B7F34A]">
                  Points Table
                </Link>
                <Link to="/live" className="text-[#9CA3AF] hover:text-[#B7F34A]">
                  Live Scoreboard
                </Link>
                <Link to="/fixtures" className="text-[#9CA3AF] hover:text-[#B7F34A]">
                  Fixtures & Results
                </Link>
                <Link to="/teams" className="text-[#9CA3AF] hover:text-[#B7F34A]">
                  Clubs
                </Link>
                <Link to="/players" className="text-[#9CA3AF] hover:text-[#B7F34A]">
                  Player Directory
                </Link>
                <Link to="/gallery" className="text-[#9CA3AF] hover:text-[#B7F34A]">
                  Gallery
                </Link>
                <Link to="/about" className="text-[#9CA3AF] hover:text-[#B7F34A]">
                  About & Rules
                </Link>
                <Link to="/admin" className="text-[#9CA3AF] hover:text-[#B7F34A]">
                  Admin Portal
                </Link>
              </div>
            </div>

            <div>
              <h4 className="font-display font-bold uppercase tracking-wider text-sm text-white mb-3">
                SEASON ARCHIVE
              </h4>
              <div className="flex flex-wrap gap-2">
                {seasons.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => selectSeason(s.id)}
                    className={`px-3 py-1.5 rounded text-xs font-display font-bold uppercase tracking-wider border transition-colors ${
                      s.id === activeSeason.id
                        ? 'bg-[#B7F34A] text-[#080B10] border-[#B7F34A]'
                        : 'bg-[#080B10] text-[#9CA3AF] border-[#263142] hover:text-white'
                    }`}
                  >
                    {s.name} ({s.year})
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-[#263142] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#9CA3AF]">
            <span>
              © {activeSeason.year} {settings.tournament_title || 'KORI PREMIER LEAGUE'}. Official
              Tournament Portal.
            </span>
            <span>Default Venue: {settings.default_venue}</span>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation: HOME | TABLE | LIVE | FIXTURES | MORE */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#080B10]/95 backdrop-blur-md border-t border-[#263142]"
        aria-label="Mobile bottom navigation"
      >
        <div className="grid grid-cols-5 h-16">
          <NavLink
            to="/"
            end
            onClick={() => setMoreOpen(false)}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-1 text-[10px] font-display font-bold uppercase tracking-wider ${
                isActive ? 'text-[#B7F34A]' : 'text-[#9CA3AF]'
              }`
            }
          >
            <Home className="w-5 h-5" />
            <span>HOME</span>
          </NavLink>

          <NavLink
            to="/standings"
            onClick={() => setMoreOpen(false)}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-1 text-[10px] font-display font-bold uppercase tracking-wider ${
                isActive ? 'text-[#B7F34A]' : 'text-[#9CA3AF]'
              }`
            }
          >
            <Trophy className="w-5 h-5" />
            <span>TABLE</span>
          </NavLink>

          <NavLink
            to="/live"
            onClick={() => setMoreOpen(false)}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-1 text-[10px] font-display font-bold uppercase tracking-wider ${
                isActive ? 'text-[#B7F34A]' : 'text-[#9CA3AF]'
              }`
            }
          >
            <Radio className="w-5 h-5" />
            <span>LIVE</span>
          </NavLink>

          <NavLink
            to="/fixtures"
            onClick={() => setMoreOpen(false)}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-1 text-[10px] font-display font-bold uppercase tracking-wider ${
                isActive ? 'text-[#B7F34A]' : 'text-[#9CA3AF]'
              }`
            }
          >
            <CalendarDays className="w-5 h-5" />
            <span>FIXTURES</span>
          </NavLink>

          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            className={`flex flex-col items-center justify-center gap-1 text-[10px] font-display font-bold uppercase tracking-wider ${
              moreOpen ||
              ['/teams', '/players', '/gallery', '/about'].some((p) =>
                location.pathname.startsWith(p)
              )
                ? 'text-[#B7F34A]'
                : 'text-[#9CA3AF]'
            }`}
          >
            {moreOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            <span>MORE</span>
          </button>
        </div>
      </nav>

      {/* Mobile MORE Drawer */}
      {moreOpen && (
        <div
          className="lg:hidden fixed inset-0 z-30 bg-black/70 flex items-end pb-16"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="w-full bg-[#111722] border-t border-[#263142] p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="font-display font-bold uppercase tracking-wider text-sm text-[#9CA3AF]">
                MORE SECTIONS
              </span>
              <span className="px-2 py-0.5 bg-[#B7F34A] text-[#080B10] font-display font-bold text-xs uppercase rounded-sm">
                {activeSeason.name}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Link
                to="/teams"
                onClick={() => setMoreOpen(false)}
                className="kpl-panel p-3.5 flex items-center gap-3"
              >
                <Shield className="w-5 h-5 text-[#B7F34A]" />
                <span className="font-display font-bold uppercase tracking-wider">TEAMS</span>
              </Link>
              <Link
                to="/players"
                onClick={() => setMoreOpen(false)}
                className="kpl-panel p-3.5 flex items-center gap-3"
              >
                <Users className="w-5 h-5 text-[#B7F34A]" />
                <span className="font-display font-bold uppercase tracking-wider">PLAYERS</span>
              </Link>
              <Link
                to="/gallery"
                onClick={() => setMoreOpen(false)}
                className="kpl-panel p-3.5 flex items-center gap-3"
              >
                <ImageIcon className="w-5 h-5 text-[#B7F34A]" />
                <span className="font-display font-bold uppercase tracking-wider">GALLERY</span>
              </Link>
              <Link
                to="/about"
                onClick={() => setMoreOpen(false)}
                className="kpl-panel p-3.5 flex items-center gap-3"
              >
                <Info className="w-5 h-5 text-[#B7F34A]" />
                <span className="font-display font-bold uppercase tracking-wider">ABOUT</span>
              </Link>
            </div>

            {seasons.length > 1 && (
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-[#9CA3AF] mb-2">
                  Switch Season
                </div>
                <div className="flex flex-wrap gap-2">
                  {seasons.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        selectSeason(s.id);
                        setMoreOpen(false);
                      }}
                      className={`px-3 py-1.5 rounded text-xs font-display font-bold uppercase border ${
                        s.id === activeSeason.id
                          ? 'bg-[#B7F34A] text-[#080B10] border-[#B7F34A]'
                          : 'bg-[#151D29] text-white border-[#263142]'
                      }`}
                    >
                      {s.name} ({s.year})
                    </button>
                  ))}
                </div>
              </div>
            )}

            <Link
              to="/admin"
              onClick={() => setMoreOpen(false)}
              className="w-full kpl-btn-secondary py-2.5 text-sm"
            >
              <Lock className="w-4 h-4 text-[#B7F34A]" />
              ADMIN DASHBOARD
            </Link>
          </div>
        </div>
      )}
    </div>
  );
};
