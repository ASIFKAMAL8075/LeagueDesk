import React, { useMemo, useState } from 'react';
import { Search, Users } from 'lucide-react';
import { useSeason } from '@/context/SeasonContext';
import { usePlayers, useTeams } from '@/hooks/useLeagueData';
import { TeamBadge } from '@/components/ui/TeamBadge';
import { SkeletonBlock } from '@/components/ui/LoadingSkeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { PlayerPosition } from '@/types/database';

const PAGE_SIZE = 16;

export const PlayersPage: React.FC = () => {
  const { activeSeason, settings } = useSeason();
  const { teams } = useTeams();
  const { players, loading, error } = usePlayers();

  const [search, setSearch] = useState('');
  const [teamFilter, setTeamFilter] = useState<string>('ALL');
  const [positionFilter, setPositionFilter] = useState<'ALL' | PlayerPosition>('ALL');
  const [page, setPage] = useState(1);

  const filteredPlayers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return players.filter((p) => {
      if (teamFilter !== 'ALL' && p.team_id !== teamFilter) return false;
      if (positionFilter !== 'ALL' && p.position !== positionFilter) return false;
      if (q) {
        const matchName = p.full_name.toLowerCase().includes(q);
        const matchNum = p.jersey_number != null && String(p.jersey_number).includes(q);
        const matchTeam = p.team?.name.toLowerCase().includes(q);
        if (!matchName && !matchNum && !matchTeam) return false;
      }
      return true;
    });
  }, [players, search, teamFilter, positionFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredPlayers.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginatedPlayers = filteredPlayers.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div className="border-b border-[#263142] pb-6">
        <span className="text-xs font-display font-bold uppercase tracking-widest text-[#B7F34A]">
          {settings.tournament_title} • {activeSeason.name}
        </span>
        <h1 className="font-display font-extrabold text-4xl sm:text-5xl uppercase tracking-tight mt-1">
          PLAYER DIRECTORY
        </h1>
      </div>

      {/* Filters */}
      <div className="kpl-panel p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search player name, jersey #, or team..."
            className="kpl-input pl-10"
          />
        </div>

        <select
          aria-label="Filter by team"
          value={teamFilter}
          onChange={(e) => {
            setTeamFilter(e.target.value);
            setPage(1);
          }}
          className="kpl-input"
        >
          <option value="ALL">All Teams</option>
          {teams.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by position"
          value={positionFilter}
          onChange={(e) => {
            setPositionFilter(e.target.value as 'ALL' | PlayerPosition);
            setPage(1);
          }}
          className="kpl-input"
        >
          <option value="ALL">All Positions</option>
          <option value="GK">Goalkeeper (GK)</option>
          <option value="DEF">Defender (DEF)</option>
          <option value="MID">Midfielder (MID)</option>
          <option value="FWD">Forward (FWD)</option>
        </select>
      </div>

      {error && (
        <div className="p-4 rounded bg-[#EF4444]/10 border border-[#EF4444]/40 text-sm text-[#EF4444]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <SkeletonBlock key={i} className="h-52" />
          ))}
        </div>
      ) : paginatedPlayers.length > 0 ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {paginatedPlayers.map((player) => {
              const st = player.stats;
              const hasAnyStats = Boolean(
                st &&
                  (st.appearances > 0 ||
                    st.goals > 0 ||
                    st.assists > 0 ||
                    st.yellow_cards > 0 ||
                    st.red_cards > 0)
              );

              return (
                <div key={player.id} className="kpl-panel overflow-hidden flex flex-col">
                  <div className="p-4 flex items-center gap-3.5 border-b border-[#263142]">
                    <div className="w-16 h-16 rounded bg-[#111722] border border-[#263142] overflow-hidden shrink-0 flex items-center justify-center">
                      {player.photo_url ? (
                        <img
                          src={player.photo_url}
                          alt={player.full_name}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Users className="w-7 h-7 text-[#263142]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="px-1.5 py-0.5 rounded bg-[#080B10] border border-[#263142] font-mono text-xs font-bold text-[#B7F34A]">
                          {player.jersey_number != null ? `#${player.jersey_number}` : '—'}
                        </span>
                        <span className="text-xs font-display font-bold uppercase text-[#9CA3AF]">
                          {player.position}
                        </span>
                      </div>
                      <h2 className="mt-1 font-display font-bold text-xl uppercase text-white truncate">
                        {player.full_name}
                      </h2>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <TeamBadge team={player.team} size="xs" />
                        <span className="text-xs text-[#9CA3AF] truncate">
                          {player.team?.name}
                        </span>
                      </div>
                    </div>
                  </div>

                  {hasAnyStats && st ? (
                    <div className="grid grid-cols-5 divide-x divide-[#263142] bg-[#111722] text-center py-2.5 text-xs">
                      <div>
                        <div className="text-[10px] text-[#9CA3AF]">APP</div>
                        <div className="font-mono font-bold text-white">{st.appearances}</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[#9CA3AF]">GLS</div>
                        <div className="font-mono font-bold text-[#B7F34A]">{st.goals}</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[#9CA3AF]">AST</div>
                        <div className="font-mono font-bold text-white">{st.assists}</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[#9CA3AF]">YC</div>
                        <div className="font-mono font-bold text-[#F59E0B]">{st.yellow_cards}</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[#9CA3AF]">RC</div>
                        <div className="font-mono font-bold text-[#EF4444]">{st.red_cards}</div>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-[#111722] px-4 py-2.5 text-xs text-[#9CA3AF] text-center">
                      No match statistics recorded yet
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-4">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="kpl-btn-secondary text-xs py-1.5 px-3"
              >
                PREV
              </button>
              <span className="font-mono text-xs text-[#9CA3AF] px-3">
                Page {currentPage} of {totalPages}
              </span>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="kpl-btn-secondary text-xs py-1.5 px-3"
              >
                NEXT
              </button>
            </div>
          )}
        </>
      ) : (
        <EmptyState
          icon={Users}
          title="No Players Found"
          description={
            players.length === 0
              ? `No players have been registered for ${activeSeason.name} yet.`
              : 'No players match your current search or filter criteria.'
          }
        />
      )}
    </div>
  );
};
