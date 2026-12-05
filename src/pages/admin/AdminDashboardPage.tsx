import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  CalendarDays,
  CheckCircle2,
  Image as ImageIcon,
  Plus,
  Radio,
  Shield,
  Users,
} from 'lucide-react';
import { useSeason } from '@/context/SeasonContext';
import { useMatches, usePlayers, useTeams } from '@/hooks/useLeagueData';
import { supabase } from '@/lib/supabase';
import { AuditLog } from '@/types/database';
import { MatchCard } from '@/components/league/MatchCard';
import { formatDateTimeRelative } from '@/lib/formatters';

export const AdminDashboardPage: React.FC = () => {
  const { activeSeason } = useSeason();
  const { teams } = useTeams();
  const { players } = usePlayers();
  const { matches } = useMatches({ realtime: true });
  const [activities, setActivities] = useState<AuditLog[]>([]);

  useEffect(() => {
    if (!supabase) return;
    supabase
      .from('audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(8)
      .then(({ data }) => {
        setActivities((data as AuditLog[]) || []);
      });
  }, [activeSeason.id]);

  const completedMatches = matches.filter((m) => m.status === 'Full Time');
  const upcomingMatches = matches.filter((m) => m.status === 'Upcoming');
  const liveMatches = matches.filter((m) => m.status === 'Live' || m.status === 'Half Time');

  const stats = [
    { label: 'Total Teams', value: teams.length, icon: Shield, color: 'text-white' },
    { label: 'Total Players', value: players.length, icon: Users, color: 'text-white' },
    { label: 'Total Matches', value: matches.length, icon: CalendarDays, color: 'text-white' },
    {
      label: 'Completed Matches',
      value: completedMatches.length,
      icon: CheckCircle2,
      color: 'text-[#B7F34A]',
    },
    {
      label: 'Upcoming Matches',
      value: upcomingMatches.length,
      icon: CalendarDays,
      color: 'text-[#38BDF8]',
    },
    { label: 'Live Matches', value: liveMatches.length, icon: Radio, color: 'text-[#B7F34A]' },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#263142] pb-5">
        <div>
          <span className="text-xs font-display font-bold uppercase tracking-widest text-[#B7F34A]">
            OPERATIONS CENTER • {activeSeason.name}
          </span>
          <h1 className="font-display font-extrabold text-4xl uppercase tracking-tight mt-1">
            ADMIN DASHBOARD
          </h1>
        </div>

        {/* Quick Actions */}
        <div className="flex flex-wrap gap-2">
          <Link to="/admin/fixtures" className="kpl-btn-primary text-xs py-2 px-3.5">
            <Plus className="w-4 h-4" /> New Fixture
          </Link>
          <Link to="/admin/players" className="kpl-btn-secondary text-xs py-2 px-3.5">
            <Plus className="w-4 h-4 text-[#B7F34A]" /> Add Player
          </Link>
          <Link to="/admin/gallery" className="kpl-btn-secondary text-xs py-2 px-3.5">
            <ImageIcon className="w-4 h-4 text-[#B7F34A]" /> Upload Photos
          </Link>
        </div>
      </div>

      {/* Overview Metric Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {stats.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="kpl-panel p-4">
              <div className="flex items-center justify-between text-[#9CA3AF]">
                <span className="text-[11px] font-display font-bold uppercase tracking-wider">
                  {item.label}
                </span>
                <Icon className="w-4 h-4 text-[#B7F34A]" />
              </div>
              <div className={`font-display font-extrabold text-4xl mt-2 ${item.color}`}>
                {item.value}
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Upcoming Fixtures */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold uppercase">UPCOMING FIXTURES</h2>
            <Link to="/admin/fixtures" className="text-xs text-[#B7F34A] hover:underline">
              Manage →
            </Link>
          </div>
          {upcomingMatches.slice(0, 3).length > 0 ? (
            <div className="space-y-3">
              {upcomingMatches.slice(0, 3).map((m) => (
                <MatchCard key={m.id} match={m} compact />
              ))}
            </div>
          ) : (
            <div className="kpl-panel p-5 text-sm text-[#9CA3AF]">
              No upcoming fixtures scheduled.
            </div>
          )}
        </div>

        {/* Recent Results */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold uppercase">RECENT RESULTS</h2>
            <Link to="/admin/results" className="text-xs text-[#B7F34A] hover:underline">
              Manage →
            </Link>
          </div>
          {completedMatches.slice(-3).reverse().length > 0 ? (
            <div className="space-y-3">
              {completedMatches
                .slice(-3)
                .reverse()
                .map((m) => (
                  <MatchCard key={m.id} match={m} compact />
                ))}
            </div>
          ) : (
            <div className="kpl-panel p-5 text-sm text-[#9CA3AF]">
              No completed match results yet.
            </div>
          )}
        </div>

        {/* Latest Activities */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold uppercase flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#B7F34A]" /> LATEST ACTIVITIES
            </h2>
            <Link to="/admin/admin-settings" className="text-xs text-[#B7F34A] hover:underline">
              Undo / Logs →
            </Link>
          </div>

          <div className="kpl-panel divide-y divide-[#263142]">
            {activities.length > 0 ? (
              activities.map((act) => (
                <div key={act.id} className="p-3.5 text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display font-bold uppercase tracking-wider text-[#B7F34A]">
                      {act.entity_type} • {act.action}
                    </span>
                    <span className="text-[#9CA3AF] font-mono">
                      {formatDateTimeRelative(act.created_at)}
                    </span>
                  </div>
                  <div className="text-white">{act.summary}</div>
                  {act.undone_at && (
                    <span className="inline-block text-[10px] text-[#F59E0B] uppercase">
                      Undone
                    </span>
                  )}
                </div>
              ))
            ) : (
              <div className="p-5 text-sm text-[#9CA3AF]">
                No administrative actions recorded yet.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
