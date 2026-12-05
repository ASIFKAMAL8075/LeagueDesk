import React from 'react';
import { Trophy } from 'lucide-react';
import { useSeason } from '@/context/SeasonContext';
import { useStandings } from '@/hooks/useLeagueData';
import { StandingsTable } from '@/components/league/StandingsTable';
import { TableSkeleton } from '@/components/ui/LoadingSkeleton';
import { EmptyState } from '@/components/ui/EmptyState';

export const StandingsPage: React.FC = () => {
  const { activeSeason, settings, seasons, selectSeason } = useSeason();
  const { standings, loading, error } = useStandings();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#263142] pb-6">
        <div>
          <span className="text-xs font-display font-bold uppercase tracking-widest text-[#B7F34A]">
            {settings.tournament_title} • {activeSeason.name}
          </span>
          <h1 className="font-display font-extrabold text-4xl sm:text-5xl uppercase tracking-tight mt-1">
            POINTS TABLE
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {seasons.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => selectSeason(s.id)}
              className={`px-3 py-1.5 rounded text-xs font-display font-bold uppercase tracking-wider border transition-colors ${
                s.id === activeSeason.id
                  ? 'bg-[#B7F34A] text-[#080B10] border-[#B7F34A]'
                  : 'bg-[#151D29] text-[#9CA3AF] border-[#263142] hover:text-white'
              }`}
            >
              {s.name} ({s.year})
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="p-4 rounded bg-[#EF4444]/10 border border-[#EF4444]/40 text-sm text-[#EF4444]">
          {error}
        </div>
      )}

      {loading ? (
        <TableSkeleton rows={5} />
      ) : standings.length > 0 ? (
        <StandingsTable standings={standings} qualifyingSpots={settings.qualifying_spots} />
      ) : (
        <EmptyState
          icon={Trophy}
          title={`No standings data for ${activeSeason.name}`}
          description="Standings will populate automatically as soon as teams and verified match results are saved."
        />
      )}

      {/* Points & Tie-Break Legend */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="kpl-panel-subtle p-5">
          <h3 className="font-display font-bold uppercase tracking-wider text-sm text-white mb-2">
            POINTS SYSTEM
          </h3>
          <div className="flex flex-wrap gap-4 text-xs text-[#9CA3AF]">
            <span>
              Win: <strong className="text-[#B7F34A]">{settings.win_points} PTS</strong>
            </span>
            <span>
              Draw: <strong className="text-white">{settings.draw_points} PT</strong>
            </span>
            <span>
              Loss: <strong className="text-white">{settings.loss_points} PTS</strong>
            </span>
          </div>
        </div>

        <div className="kpl-panel-subtle p-5">
          <h3 className="font-display font-bold uppercase tracking-wider text-sm text-white mb-2">
            TIE-BREAK ORDER
          </h3>
          <div className="text-xs text-[#9CA3AF] uppercase tracking-wider">
            {(settings.tie_break_order || ['points', 'goal_difference', 'goals_for'])
              .map((k, idx) => `${idx + 1}. ${k.replace(/_/g, ' ')}`)
              .join('  •  ')}
          </div>
        </div>
      </div>
    </div>
  );
};
