import React from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Clock, MapPin, Radio } from 'lucide-react';
import { Match } from '@/types/database';
import { TeamBadge } from '@/components/ui/TeamBadge';
import {
  formatKickoffTime,
  formatMatchDate,
  getStatusBadgeClasses,
} from '@/lib/formatters';

interface MatchCardProps {
  match: Match;
  compact?: boolean;
}

export const MatchCard: React.FC<MatchCardProps> = ({ match, compact = false }) => {
  const isLive = match.status === 'Live' || match.status === 'Half Time';
  const isCompleted = match.status === 'Full Time';
  const showScore = isLive || isCompleted;

  return (
    <Link
      to={isLive ? '/live' : `/matches/${match.id}`}
      className={`block kpl-panel hover:border-[#B7F34A]/60 transition-colors ${
        compact ? 'p-4' : 'p-5'
      }`}
    >
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#263142]">
        <div className="flex items-center gap-2 text-xs text-[#9CA3AF]">
          <Calendar className="w-3.5 h-3.5 text-[#B7F34A]" />
          <span>{formatMatchDate(match.match_date)}</span>
          {!showScore && (
            <>
              <span className="text-[#263142]">•</span>
              <Clock className="w-3.5 h-3.5" />
              <span>{formatKickoffTime(match.kickoff_time)}</span>
            </>
          )}
        </div>

        <span
          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-[11px] font-display font-bold uppercase tracking-wider ${getStatusBadgeClasses(
            match.status
          )}`}
        >
          {match.status === 'Live' && <Radio className="w-3 h-3 animate-pulse" />}
          {match.status === 'Live' ? `LIVE ${match.match_minute}'` : match.status}
        </span>
      </div>

      <div className="py-4 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        {/* Home Team */}
        <div className="flex items-center justify-end gap-3 min-w-0 text-right">
          <span className="font-display font-bold text-base sm:text-lg uppercase tracking-wide text-white truncate">
            {match.home_team?.name ?? 'TBD'}
          </span>
          <TeamBadge team={match.home_team} size={compact ? 'sm' : 'md'} />
        </div>

        {/* Center Score / VS */}
        <div className="px-3 py-1.5 rounded bg-[#080B10] border border-[#263142] min-w-[74px] text-center">
          {showScore ? (
            <span className="font-display text-2xl sm:text-3xl font-extrabold tracking-wider text-white">
              {match.home_score} <span className="text-[#9CA3AF]">-</span> {match.away_score}
            </span>
          ) : (
            <span className="font-display text-sm font-bold uppercase tracking-widest text-[#B7F34A]">
              VS
            </span>
          )}
        </div>

        {/* Away Team */}
        <div className="flex items-center gap-3 min-w-0 text-left">
          <TeamBadge team={match.away_team} size={compact ? 'sm' : 'md'} />
          <span className="font-display font-bold text-base sm:text-lg uppercase tracking-wide text-white truncate">
            {match.away_team?.name ?? 'TBD'}
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-[#9CA3AF] pt-2 border-t border-[#263142]/60">
        <span className="inline-flex items-center gap-1.5 truncate">
          <MapPin className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{match.venue}</span>
        </span>
        <span className="text-[#B7F34A] font-display font-bold uppercase tracking-wider text-xs shrink-0">
          {isLive ? 'Match Centre →' : 'Details →'}
        </span>
      </div>
    </Link>
  );
};
