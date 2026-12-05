import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRightLeft, Calendar, Clock, MapPin, Radio, ShieldAlert } from 'lucide-react';
import { useSeason } from '@/context/SeasonContext';
import { useMatches, useMatchEvents } from '@/hooks/useLeagueData';
import { TeamBadge } from '@/components/ui/TeamBadge';
import { SkeletonBlock } from '@/components/ui/LoadingSkeleton';
import {
  formatKickoffTime,
  formatMatchDate,
  getStatusBadgeClasses,
} from '@/lib/formatters';
import { Match, MatchEvent } from '@/types/database';

function EventBadge({ event }: { event: MatchEvent }) {
  const labelMap: Record<MatchEvent['event_type'], { tag: string; color: string }> = {
    Goal: { tag: 'GOAL', color: 'text-[#B7F34A] border-[#B7F34A]/50 bg-[#B7F34A]/10' },
    'Own Goal': { tag: 'OG', color: 'text-[#F59E0B] border-[#F59E0B]/50 bg-[#F59E0B]/10' },
    'Yellow Card': { tag: 'YC', color: 'text-[#F59E0B] border-[#F59E0B]/50 bg-[#F59E0B]/15' },
    'Red Card': { tag: 'RC', color: 'text-[#EF4444] border-[#EF4444]/50 bg-[#EF4444]/15' },
    Substitution: { tag: 'SUB', color: 'text-[#38BDF8] border-[#38BDF8]/40 bg-[#38BDF8]/10' },
  };
  const cfg = labelMap[event.event_type];

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded border font-display font-bold text-[11px] uppercase tracking-wider ${cfg.color}`}
    >
      {cfg.tag}
    </span>
  );
}

function LiveClockDisplay({ match }: { match: Match }) {
  const [minute, setMinute] = useState(match.match_minute);

  useEffect(() => {
    setMinute(match.match_minute);
    if (!match.is_clock_running || !match.clock_started_at || match.status !== 'Live') {
      return;
    }
    const updateClock = () => {
      const elapsedMin = Math.floor(
        (Date.now() - new Date(match.clock_started_at!).getTime()) / 60000
      );
      setMinute(Math.max(0, match.match_minute + Math.max(0, elapsedMin)));
    };
    updateClock();
    const timer = setInterval(updateClock, 15000);
    return () => clearInterval(timer);
  }, [match.match_minute, match.is_clock_running, match.clock_started_at, match.status]);

  if (match.status === 'Live') {
    return (
      <span className="inline-flex items-center gap-1.5 font-mono font-bold text-sm text-[#B7F34A]">
        <Radio className="w-3.5 h-3.5 animate-pulse" />
        {minute}&apos;
      </span>
    );
  }
  return <span className="font-mono text-xs text-[#9CA3AF]">{match.status.toUpperCase()}</span>;
}

export const LiveScoreboardPage: React.FC = () => {
  const { activeSeason, settings } = useSeason();
  const { matches, loading, error } = useMatches({ realtime: true });
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);

  const liveMatches = matches.filter((m) => m.status === 'Live' || m.status === 'Half Time');
  const upcomingMatches = matches.filter((m) => m.status === 'Upcoming');
  const recentCompleted = [...matches]
    .filter((m) => m.status === 'Full Time')
    .sort((a, b) => `${b.match_date}${b.kickoff_time}`.localeCompare(`${a.match_date}${a.kickoff_time}`));

  const featuredMatch: Match | null =
    matches.find((m) => m.id === selectedMatchId) ||
    liveMatches[0] ||
    upcomingMatches[0] ||
    recentCompleted[0] ||
    null;

  const { events } = useMatchEvents(featuredMatch?.id, true);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#263142] pb-6">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-display font-bold uppercase tracking-widest text-[#B7F34A]">
            <Radio className="w-3.5 h-3.5" />
            REALTIME MATCH CENTRE • {activeSeason.name}
          </div>
          <h1 className="font-display font-extrabold text-4xl sm:text-5xl uppercase tracking-tight mt-1">
            LIVE SCOREBOARD
          </h1>
        </div>

        {liveMatches.length > 1 && (
          <div className="flex flex-wrap gap-2">
            {liveMatches.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelectedMatchId(m.id)}
                className={`px-3 py-1.5 rounded text-xs font-display font-bold uppercase border ${
                  featuredMatch?.id === m.id
                    ? 'bg-[#B7F34A] text-[#080B10] border-[#B7F34A]'
                    : 'bg-[#151D29] text-white border-[#263142]'
                }`}
              >
                {m.home_team?.short_name} vs {m.away_team?.short_name}
              </button>
            ))}
          </div>
        )}
      </div>

      {error && (
        <div className="p-4 rounded bg-[#EF4444]/10 border border-[#EF4444]/40 text-sm text-[#EF4444]">
          {error}
        </div>
      )}

      {loading ? (
        <SkeletonBlock className="h-72" />
      ) : !featuredMatch ? (
        <div className="kpl-panel p-10 text-center space-y-3">
          <Radio className="w-10 h-10 text-[#263142] mx-auto" />
          <h2 className="font-display text-2xl font-bold uppercase">NO MATCHES SCHEDULED YET</h2>
          <p className="text-sm text-[#9CA3AF] max-w-md mx-auto">
            There are currently no live or scheduled matches in {activeSeason.name}. Check back once
            fixtures are added by tournament administrators.
          </p>
          <div className="pt-2">
            <Link to="/fixtures" className="kpl-btn-secondary text-sm">
              VIEW FIXTURES
            </Link>
          </div>
        </div>
      ) : (
        <>
          {/* Main Broadcast Scoreboard */}
          <div className="kpl-panel overflow-hidden">
            <div className="bg-[#111722] px-5 py-3 border-b border-[#263142] flex flex-wrap items-center justify-between gap-3 text-xs text-[#9CA3AF]">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-display font-bold uppercase tracking-wider text-white">
                  {settings.tournament_title}
                </span>
                <span className="text-[#263142]">•</span>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#B7F34A]" />
                  {formatMatchDate(featuredMatch.match_date)}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  {formatKickoffTime(featuredMatch.kickoff_time)}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" />
                  {featuredMatch.venue}
                </span>
              </div>

              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded border font-display font-bold uppercase tracking-wider ${getStatusBadgeClasses(
                  featuredMatch.status
                )}`}
              >
                {featuredMatch.status === 'Live' && <Radio className="w-3 h-3 animate-pulse" />}
                {featuredMatch.status}
              </span>
            </div>

            {liveMatches.length === 0 && featuredMatch.status === 'Upcoming' && (
              <div className="bg-[#080B10] px-5 py-2.5 border-b border-[#263142] flex items-center justify-between text-xs text-[#9CA3AF]">
                <span>No match is live right now. Displaying next upcoming fixture.</span>
                <span className="text-[#B7F34A] font-display font-bold uppercase">UP NEXT</span>
              </div>
            )}

            <div className="p-6 sm:p-10 grid grid-cols-[1fr_auto_1fr] items-center gap-4 sm:gap-8">
              {/* Home Team */}
              <Link
                to={`/teams/${featuredMatch.home_team?.slug || featuredMatch.home_team_id}`}
                className="flex flex-col items-center text-center gap-3 group"
              >
                <TeamBadge team={featuredMatch.home_team} size="xl" />
                <div>
                  <div className="text-[11px] uppercase tracking-widest text-[#9CA3AF]">HOME</div>
                  <h2 className="font-display font-extrabold text-xl sm:text-3xl uppercase tracking-wide text-white group-hover:text-[#B7F34A] transition-colors">
                    {featuredMatch.home_team?.name ?? 'TBD'}
                  </h2>
                </div>
              </Link>

              {/* Scoreboard Center */}
              <div className="flex flex-col items-center gap-2">
                <div className="px-5 sm:px-8 py-3 sm:py-4 rounded bg-[#080B10] border border-[#263142] text-center min-w-[118px] sm:min-w-[170px]">
                  {featuredMatch.status === 'Upcoming' ||
                  featuredMatch.status === 'Postponed' ||
                  featuredMatch.status === 'Cancelled' ? (
                    <div className="font-display font-extrabold text-3xl sm:text-4xl text-[#B7F34A] tracking-widest">
                      VS
                    </div>
                  ) : (
                    <div className="font-display font-extrabold text-4xl sm:text-6xl text-white tracking-wider">
                      {featuredMatch.home_score}{' '}
                      <span className="text-[#263142]">-</span> {featuredMatch.away_score}
                    </div>
                  )}
                </div>
                <LiveClockDisplay match={featuredMatch} />
              </div>

              {/* Away Team */}
              <Link
                to={`/teams/${featuredMatch.away_team?.slug || featuredMatch.away_team_id}`}
                className="flex flex-col items-center text-center gap-3 group"
              >
                <TeamBadge team={featuredMatch.away_team} size="xl" />
                <div>
                  <div className="text-[11px] uppercase tracking-widest text-[#9CA3AF]">AWAY</div>
                  <h2 className="font-display font-extrabold text-xl sm:text-3xl uppercase tracking-wide text-white group-hover:text-[#B7F34A] transition-colors">
                    {featuredMatch.away_team?.name ?? 'TBD'}
                  </h2>
                </div>
              </Link>
            </div>

            {featuredMatch.notes && (
              <div className="px-6 py-3 bg-[#111722] border-t border-[#263142] text-xs text-[#9CA3AF]">
                {featuredMatch.notes}
              </div>
            )}
          </div>

          {/* Match Events Timeline */}
          <div className="kpl-panel p-6">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#263142]">
              <h3 className="font-display text-2xl font-bold uppercase tracking-wide">
                MATCH EVENTS TIMELINE
              </h3>
              <Link
                to={`/matches/${featuredMatch.id}`}
                className="text-xs font-display font-bold uppercase tracking-wider text-[#B7F34A] hover:underline"
              >
                MATCH DETAILS →
              </Link>
            </div>

            {events.length > 0 ? (
              <div className="divide-y divide-[#263142]/70">
                {events.map((ev) => (
                  <div
                    key={ev.id}
                    className="py-3.5 flex items-center justify-between gap-4 text-sm"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-mono font-bold text-[#B7F34A] w-10 shrink-0">
                        {ev.match_minute}&apos;
                      </span>
                      <EventBadge event={ev} />
                      <div className="min-w-0">
                        <div className="font-medium text-white truncate">
                          {ev.player?.full_name || ev.team?.name || 'Team Event'}
                          {ev.event_type === 'Goal' && ev.secondary_player && (
                            <span className="text-xs text-[#9CA3AF] ml-2">
                              (Assist: {ev.secondary_player.full_name})
                            </span>
                          )}
                          {ev.event_type === 'Substitution' && ev.secondary_player && (
                            <span className="inline-flex items-center gap-1 text-xs text-[#9CA3AF] ml-2">
                              <ArrowRightLeft className="w-3 h-3" />
                              In: {ev.secondary_player.full_name}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[#9CA3AF]">{ev.team?.name}</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-8 text-center text-sm text-[#9CA3AF] flex flex-col items-center gap-2">
                <ShieldAlert className="w-6 h-6 text-[#263142]" />
                <span>No match events logged for this fixture yet.</span>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
