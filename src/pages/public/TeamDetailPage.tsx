import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Shield, User, Users } from 'lucide-react';
import { useMatches, usePlayers, useStandings, useTeams } from '@/hooks/useLeagueData';
import { TeamBadge } from '@/components/ui/TeamBadge';
import { MatchCard } from '@/components/league/MatchCard';
import { SkeletonBlock } from '@/components/ui/LoadingSkeleton';
import { EmptyState } from '@/components/ui/EmptyState';

export const TeamDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { teams, loading: teamsLoading } = useTeams();
  const { standings } = useStandings();
  const { matches } = useMatches({ realtime: true });

  const team = teams.find((t) => t.slug === slug || t.id === slug) ?? null;
  const { players, loading: playersLoading } = usePlayers(team?.id);

  if (teamsLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        <SkeletonBlock className="h-48" />
        <SkeletonBlock className="h-64" />
      </div>
    );
  }

  if (!team) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12">
        <EmptyState
          icon={Shield}
          title="Team Not Found"
          description="The requested club could not be found in the active season."
          action={
            <Link to="/teams" className="kpl-btn-secondary text-sm">
              <ArrowLeft className="w-4 h-4" /> ALL TEAMS
            </Link>
          }
        />
      </div>
    );
  }

  const standing = standings.find((s) => s.team_id === team.id);
  const teamMatches = matches.filter(
    (m) => m.home_team_id === team.id || m.away_team_id === team.id
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-10">
      <Link
        to="/teams"
        className="inline-flex items-center gap-2 text-xs font-display font-bold uppercase tracking-wider text-[#9CA3AF] hover:text-[#B7F34A]"
      >
        <ArrowLeft className="w-4 h-4" /> BACK TO TEAMS
      </Link>

      {/* Club Header */}
      <div className="kpl-panel overflow-hidden">
        <div className="h-2 w-full" style={{ backgroundColor: team.primary_color }} />
        <div className="p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <TeamBadge team={team} size="xl" />
            <div>
              <span className="text-xs font-mono uppercase tracking-widest text-[#9CA3AF]">
                {team.short_name}
              </span>
              <h1 className="font-display font-extrabold text-4xl sm:text-5xl uppercase tracking-tight text-white">
                {team.name}
              </h1>
              <div className="mt-2 flex flex-wrap gap-4 text-sm text-[#9CA3AF]">
                <span className="inline-flex items-center gap-1.5">
                  <User className="w-4 h-4 text-[#B7F34A]" />
                  Manager: <strong className="text-white">{team.manager_name || 'Not assigned'}</strong>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Shield className="w-4 h-4 text-[#B7F34A]" />
                  Captain: <strong className="text-white">{team.captain_name || 'Not assigned'}</strong>
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-4 sm:grid-cols-6 gap-2.5 text-center">
            {[
              { label: 'POS', val: standing ? `#${standing.position}` : '-' },
              { label: 'PLAYED', val: standing?.played ?? 0 },
              { label: 'WON', val: standing?.won ?? 0 },
              { label: 'GF', val: standing?.goals_for ?? 0 },
              { label: 'GD', val: standing?.goal_difference ?? 0 },
              { label: 'PTS', val: standing?.points ?? 0, accent: true },
            ].map((stat) => (
              <div
                key={stat.label}
                className="bg-[#111722] border border-[#263142] rounded px-3 py-2.5 min-w-[64px]"
              >
                <div className="text-[10px] font-display font-bold uppercase tracking-wider text-[#9CA3AF]">
                  {stat.label}
                </div>
                <div
                  className={`font-mono font-bold text-lg mt-0.5 ${
                    stat.accent ? 'text-[#B7F34A]' : 'text-white'
                  }`}
                >
                  {stat.val}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Squad Roster */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-3xl font-bold uppercase tracking-wide">
            REGISTERED SQUAD ({players.length})
          </h2>
        </div>

        {playersLoading ? (
          <SkeletonBlock className="h-44" />
        ) : players.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {players.map((player) => (
              <div key={player.id} className="kpl-panel p-4 flex items-center gap-4">
                <div className="w-14 h-14 rounded bg-[#111722] border border-[#263142] overflow-hidden shrink-0 flex items-center justify-center">
                  {player.photo_url ? (
                    <img
                      src={player.photo_url}
                      alt={player.full_name}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Users className="w-6 h-6 text-[#263142]" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-xs px-1.5 py-0.5 rounded bg-[#080B10] border border-[#263142] text-[#B7F34A]">
                      {player.jersey_number != null ? `#${player.jersey_number}` : '—'}
                    </span>
                    <span className="text-[11px] font-display font-bold uppercase text-[#9CA3AF]">
                      {player.position}
                    </span>
                  </div>
                  <div className="mt-1 font-display font-bold text-lg uppercase text-white truncate">
                    {player.full_name}
                  </div>
                  <div className="text-xs text-[#9CA3AF] mt-0.5">
                    G: {player.stats?.goals ?? 0} • A: {player.stats?.assists ?? 0} • APP:{' '}
                    {player.stats?.appearances ?? 0}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={Users}
            title="No Players Registered Yet"
            description="Squad members for this club will appear here once added by tournament administrators."
          />
        )}
      </section>

      {/* Match History */}
      <section className="space-y-4">
        <h2 className="font-display text-3xl font-bold uppercase tracking-wide">
          FIXTURES & MATCH HISTORY
        </h2>
        {teamMatches.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {teamMatches.map((match) => (
              <MatchCard key={match.id} match={match} />
            ))}
          </div>
        ) : (
          <div className="kpl-panel p-6 text-sm text-[#9CA3AF]">
            No fixtures scheduled for {team.name} in this season yet.
          </div>
        )}
      </section>
    </div>
  );
};
