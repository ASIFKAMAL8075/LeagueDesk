import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, Clock, MapPin, Radio } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { useMatchEvents } from '@/hooks/useLeagueData';
import { Match } from '@/types/database';
import { TeamBadge } from '@/components/ui/TeamBadge';
import { SkeletonBlock } from '@/components/ui/LoadingSkeleton';
import {
  formatKickoffTime,
  formatMatchDate,
  getStatusBadgeClasses,
} from '@/lib/formatters';

export const MatchDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [match, setMatch] = useState<Match | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { events } = useMatchEvents(id, true);

  useEffect(() => {
    if (!id || !isSupabaseConfigured || !supabase) {
      setLoading(false);
      return;
    }

    const loadMatch = async () => {
      setLoading(true);
      const { data, error: qErr } = await supabase!
        .from('matches')
        .select(
          '*, home_team:teams!matches_home_team_id_fkey(*), away_team:teams!matches_away_team_id_fkey(*)'
        )
        .eq('id', id)
        .is('archived_at', null)
        .maybeSingle();

      if (qErr) setError(qErr.message);
      else setMatch((data as Match) || null);
      setLoading(false);
    };

    void loadMatch();

    const channel = supabase
      .channel(`match-detail-${id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'matches', filter: `id=eq.${id}` },
        () => {
          void loadMatch();
        }
      )
      .subscribe();

    return () => {
      void supabase?.removeChannel(channel);
    };
  }, [id]);

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        <SkeletonBlock className="h-64" />
        <SkeletonBlock className="h-48" />
      </div>
    );
  }

  if (error || !match) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12">
        <div className="kpl-panel p-8 text-center space-y-4">
          <h1 className="font-display text-3xl font-bold uppercase">MATCH NOT FOUND</h1>
          <p className="text-sm text-[#9CA3AF]">{error || 'This fixture could not be located.'}</p>
          <Link to="/fixtures" className="kpl-btn-secondary text-sm">
            <ArrowLeft className="w-4 h-4" /> BACK TO FIXTURES
          </Link>
        </div>
      </div>
    );
  }

  const showScore =
    match.status === 'Live' || match.status === 'Half Time' || match.status === 'Full Time';

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <Link
        to="/fixtures"
        className="inline-flex items-center gap-2 text-xs font-display font-bold uppercase tracking-wider text-[#9CA3AF] hover:text-[#B7F34A]"
      >
        <ArrowLeft className="w-4 h-4" />
        BACK TO FIXTURES
      </Link>

      {/* Match Header Card */}
      <div className="kpl-panel overflow-hidden">
        <div className="bg-[#111722] px-5 py-3 border-b border-[#263142] flex flex-wrap items-center justify-between gap-3 text-xs text-[#9CA3AF]">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#B7F34A]" />
              {formatMatchDate(match.match_date)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              {formatKickoffTime(match.kickoff_time)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5" />
              {match.venue}
            </span>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded border font-display font-bold uppercase tracking-wider ${getStatusBadgeClasses(
              match.status
            )}`}
          >
            {match.status === 'Live' && <Radio className="w-3 h-3 animate-pulse" />}
            {match.status === 'Live' ? `LIVE ${match.match_minute}'` : match.status}
          </span>
        </div>

        <div className="p-6 sm:p-10 grid grid-cols-[1fr_auto_1fr] items-center gap-4">
          <Link
            to={`/teams/${match.home_team?.slug || match.home_team_id}`}
            className="flex flex-col items-center text-center gap-3 group"
          >
            <TeamBadge team={match.home_team} size="xl" />
            <span className="font-display font-extrabold text-xl sm:text-2xl uppercase group-hover:text-[#B7F34A]">
              {match.home_team?.name}
            </span>
          </Link>

          <div className="px-5 py-3 rounded bg-[#080B10] border border-[#263142] text-center">
            {showScore ? (
              <span className="font-display font-extrabold text-4xl sm:text-5xl">
                {match.home_score} - {match.away_score}
              </span>
            ) : (
              <span className="font-display font-bold text-2xl text-[#B7F34A] tracking-widest">
                VS
              </span>
            )}
          </div>

          <Link
            to={`/teams/${match.away_team?.slug || match.away_team_id}`}
            className="flex flex-col items-center text-center gap-3 group"
          >
            <TeamBadge team={match.away_team} size="xl" />
            <span className="font-display font-extrabold text-xl sm:text-2xl uppercase group-hover:text-[#B7F34A]">
              {match.away_team?.name}
            </span>
          </Link>
        </div>
      </div>

      {/* Events Timeline */}
      <div className="kpl-panel p-6">
        <h2 className="font-display text-2xl font-bold uppercase tracking-wide pb-3 border-b border-[#263142]">
          MATCH TIMELINE
        </h2>
        {events.length > 0 ? (
          <div className="divide-y divide-[#263142]/70 mt-2">
            {events.map((ev) => (
              <div key={ev.id} className="py-3.5 flex items-center justify-between gap-4 text-sm">
                <div className="flex items-center gap-3">
                  <span className="font-mono font-bold text-[#B7F34A] w-10">
                    {ev.match_minute}&apos;
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#111722] border border-[#263142] font-display font-bold text-xs uppercase">
                    {ev.event_type}
                  </span>
                  <div>
                    <span className="font-medium text-white">
                      {ev.player?.full_name || ev.team?.name}
                    </span>
                    {ev.secondary_player && (
                      <span className="text-xs text-[#9CA3AF] ml-2">
                        ({ev.event_type === 'Goal' ? 'Assist' : 'In'}:{' '}
                        {ev.secondary_player.full_name})
                      </span>
                    )}
                  </div>
                </div>
                <span className="text-xs text-[#9CA3AF]">{ev.team?.short_name}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="py-8 text-center text-sm text-[#9CA3AF]">
            No match events recorded for this fixture yet.
          </p>
        )}
      </div>
    </div>
  );
};
