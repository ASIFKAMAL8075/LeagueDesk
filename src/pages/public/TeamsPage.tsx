import React from 'react';
import { Link } from 'react-router-dom';
import { Shield, User, Users } from 'lucide-react';
import { useSeason } from '@/context/SeasonContext';
import { usePlayers, useStandings, useTeams } from '@/hooks/useLeagueData';
import { TeamBadge } from '@/components/ui/TeamBadge';
import { SkeletonBlock } from '@/components/ui/LoadingSkeleton';
import { EmptyState } from '@/components/ui/EmptyState';

export const TeamsPage: React.FC = () => {
  const { activeSeason, settings } = useSeason();
  const { teams, loading: teamsLoading } = useTeams();
  const { standings } = useStandings();
  const { players } = usePlayers();

  const standingMap = new Map(standings.map((s) => [s.team_id, s]));
  const squadCounts = new Map<string, number>();
  for (const p of players) {
    squadCounts.set(p.team_id, (squadCounts.get(p.team_id) ?? 0) + 1);
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div className="border-b border-[#263142] pb-6">
        <span className="text-xs font-display font-bold uppercase tracking-widest text-[#B7F34A]">
          {settings.tournament_title} • {activeSeason.name}
        </span>
        <h1 className="font-display font-extrabold text-4xl sm:text-5xl uppercase tracking-tight mt-1">
          PARTICIPATING TEAMS
        </h1>
      </div>

      {teamsLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 5 }).map((_, i) => (
            <SkeletonBlock key={i} className="h-64" />
          ))}
        </div>
      ) : teams.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {teams.map((team) => {
            const st = standingMap.get(team.id);
            const squadSize = squadCounts.get(team.id) ?? 0;

            return (
              <Link
                key={team.id}
                to={`/teams/${team.slug || team.id}`}
                className="kpl-panel overflow-hidden hover:border-[#B7F34A]/60 transition-colors flex flex-col group"
              >
                <div className="h-1.5 w-full" style={{ backgroundColor: team.primary_color }} />
                <div className="p-6 flex-1 flex flex-col">
                  <div className="flex items-center gap-4">
                    <TeamBadge team={team} size="lg" />
                    <div>
                      <h2 className="font-display font-extrabold text-2xl uppercase tracking-wide text-white group-hover:text-[#B7F34A] transition-colors">
                        {team.name}
                      </h2>
                      <span className="text-xs font-mono text-[#9CA3AF]">{team.short_name}</span>
                    </div>
                  </div>

                  <div className="mt-5 space-y-2 text-sm border-t border-[#263142] pt-4">
                    <div className="flex items-center justify-between">
                      <span className="text-[#9CA3AF] inline-flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5" /> Manager
                      </span>
                      <span className="text-white font-medium">
                        {team.manager_name || 'Not assigned'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#9CA3AF] inline-flex items-center gap-1.5">
                        <Shield className="w-3.5 h-3.5" /> Captain
                      </span>
                      <span className="text-white font-medium">
                        {team.captain_name || 'Not assigned'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#9CA3AF] inline-flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5" /> Squad Size
                      </span>
                      <span className="font-mono text-white">{squadSize}</span>
                    </div>
                  </div>

                  <div className="mt-5 grid grid-cols-3 gap-2 pt-4 border-t border-[#263142] text-center">
                    <div className="bg-[#111722] rounded p-2">
                      <div className="text-[10px] uppercase tracking-wider text-[#9CA3AF]">
                        PLAYED
                      </div>
                      <div className="font-mono font-bold text-base text-white">
                        {st?.played ?? 0}
                      </div>
                    </div>
                    <div className="bg-[#111722] rounded p-2">
                      <div className="text-[10px] uppercase tracking-wider text-[#9CA3AF]">
                        WINS
                      </div>
                      <div className="font-mono font-bold text-base text-white">
                        {st?.won ?? 0}
                      </div>
                    </div>
                    <div className="bg-[#111722] rounded p-2">
                      <div className="text-[10px] uppercase tracking-wider text-[#9CA3AF]">
                        POINTS
                      </div>
                      <div className="font-mono font-bold text-base text-[#B7F34A]">
                        {st?.points ?? 0}
                      </div>
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={Shield}
          title={`No teams in ${activeSeason.name}`}
          description="Teams for this season have not been registered yet."
        />
      )}
    </div>
  );
};
