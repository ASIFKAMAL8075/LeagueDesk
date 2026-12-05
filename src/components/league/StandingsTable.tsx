import React from 'react';
import { Link } from 'react-router-dom';
import { TeamStanding } from '@/types/database';
import { TeamBadge } from '@/components/ui/TeamBadge';

interface StandingsTableProps {
  standings: TeamStanding[];
  qualifyingSpots?: number;
  compact?: boolean;
}

export const StandingsTable: React.FC<StandingsTableProps> = ({
  standings,
  qualifyingSpots = 2,
  compact = false,
}) => {
  return (
    <div className="kpl-panel overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#111722] border-b border-[#263142] text-[11px] font-display font-bold uppercase tracking-wider text-[#9CA3AF]">
              <th className="py-3 pl-4 pr-2 w-12">POS</th>
              <th className="py-3 px-3 min-w-[160px]">TEAM</th>
              <th className="py-3 px-2.5 text-center">P</th>
              <th className="py-3 px-2.5 text-center">W</th>
              <th className="py-3 px-2.5 text-center">D</th>
              <th className="py-3 px-2.5 text-center">L</th>
              {!compact && (
                <>
                  <th className="py-3 px-2.5 text-center">GF</th>
                  <th className="py-3 px-2.5 text-center">GA</th>
                </>
              )}
              <th className="py-3 px-2.5 text-center">GD</th>
              {!compact && (
                <>
                  <th className="py-3 px-2.5 text-center">YC</th>
                  <th className="py-3 px-2.5 text-center">RC</th>
                </>
              )}
              <th className="py-3 pl-2.5 pr-4 text-right text-white">PTS</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#263142]/80 text-sm">
            {standings.map((row, idx) => {
              const pos = row.position || idx + 1;
              const isQualifying = pos <= qualifyingSpots;
              return (
                <tr
                  key={row.id || row.team_id}
                  className="hover:bg-[#1a2433]/60 transition-colors"
                >
                  <td className="py-3.5 pl-4 pr-2 font-mono font-bold text-xs">
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-1 h-5 rounded-sm ${
                          isQualifying ? 'bg-[#B7F34A]' : 'bg-transparent'
                        }`}
                      />
                      <span className={isQualifying ? 'text-[#B7F34A]' : 'text-[#9CA3AF]'}>
                        {String(pos).padStart(2, '0')}
                      </span>
                    </div>
                  </td>
                  <td className="py-3.5 px-3">
                    {row.team ? (
                      <Link
                        to={`/teams/${row.team.slug || row.team.id}`}
                        className="flex items-center gap-3 group"
                      >
                        <TeamBadge team={row.team} size="sm" />
                        <span className="font-display font-bold uppercase tracking-wide text-white group-hover:text-[#B7F34A] transition-colors">
                          {row.team.name}
                        </span>
                      </Link>
                    ) : (
                      <span className="text-[#9CA3AF]">Unknown Team</span>
                    )}
                  </td>
                  <td className="py-3.5 px-2.5 text-center font-mono text-[#9CA3AF]">
                    {row.played}
                  </td>
                  <td className="py-3.5 px-2.5 text-center font-mono text-white">{row.won}</td>
                  <td className="py-3.5 px-2.5 text-center font-mono text-[#9CA3AF]">
                    {row.drawn}
                  </td>
                  <td className="py-3.5 px-2.5 text-center font-mono text-[#9CA3AF]">
                    {row.lost}
                  </td>
                  {!compact && (
                    <>
                      <td className="py-3.5 px-2.5 text-center font-mono text-[#9CA3AF]">
                        {row.goals_for}
                      </td>
                      <td className="py-3.5 px-2.5 text-center font-mono text-[#9CA3AF]">
                        {row.goals_against}
                      </td>
                    </>
                  )}
                  <td
                    className={`py-3.5 px-2.5 text-center font-mono ${
                      row.goal_difference > 0
                        ? 'text-[#B7F34A]'
                        : row.goal_difference < 0
                        ? 'text-[#EF4444]'
                        : 'text-[#9CA3AF]'
                    }`}
                  >
                    {row.goal_difference > 0 ? `+${row.goal_difference}` : row.goal_difference}
                  </td>
                  {!compact && (
                    <>
                      <td className="py-3.5 px-2.5 text-center font-mono text-[#F59E0B]">
                        {row.yellow_cards}
                      </td>
                      <td className="py-3.5 px-2.5 text-center font-mono text-[#EF4444]">
                        {row.red_cards}
                      </td>
                    </>
                  )}
                  <td className="py-3.5 pl-2.5 pr-4 text-right font-mono font-bold text-base text-white">
                    {row.points}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {qualifyingSpots > 0 && (
        <div className="px-4 py-2.5 bg-[#111722] border-t border-[#263142] flex items-center justify-between text-xs text-[#9CA3AF]">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#B7F34A]" />
            <span>Top {qualifyingSpots} Qualifying Positions</span>
          </div>
          {!compact && (
            <span className="hidden sm:inline">
              Sorted by: Points • Goal Difference • Goals Scored
            </span>
          )}
        </div>
      )}
    </div>
  );
};
