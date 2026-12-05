import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Pause,
  Play,
  Plus,
  Radio,
  Square,
  Trash2,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useSeason } from '@/context/SeasonContext';
import { useMatches, useMatchEvents, usePlayers } from '@/hooks/useLeagueData';
import { supabase } from '@/lib/supabase';
import { recordAuditLog } from '@/lib/auditService';
import { Match, MatchEvent, MatchEventType, MatchStatus } from '@/types/database';
import { TeamBadge } from '@/components/ui/TeamBadge';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { getStatusBadgeClasses } from '@/lib/formatters';

export const AdminLiveControlPage: React.FC = () => {
  const { activeSeason } = useSeason();
  const { user } = useAuth();
  const { matches, refetch: refetchMatches } = useMatches({ realtime: true });
  const { players } = usePlayers();

  const [selectedMatchId, setSelectedMatchId] = useState<string>('');
  const activeMatch: Match | null =
    matches.find((m) => m.id === selectedMatchId) ||
    matches.find((m) => m.status === 'Live' || m.status === 'Half Time') ||
    matches.find((m) => m.status === 'Upcoming') ||
    matches[0] ||
    null;

  const { events, refetch: refetchEvents } = useMatchEvents(activeMatch?.id, true);

  const [homeScore, setHomeScore] = useState(0);
  const [awayScore, setAwayScore] = useState(0);
  const [matchMinute, setMatchMinute] = useState(0);
  const [syncScoreWithGoals, setSyncScoreWithGoals] = useState(true);

  const [eventTeamId, setEventTeamId] = useState('');
  const [eventType, setEventType] = useState<MatchEventType>('Goal');
  const [eventPlayerId, setEventPlayerId] = useState('');
  const [secondaryPlayerId, setSecondaryPlayerId] = useState('');
  const [eventMinute, setEventMinute] = useState(0);
  const [eventNotes, setEventNotes] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);

  useEffect(() => {
    if (!activeMatch) return;
    setSelectedMatchId(activeMatch.id);
    setHomeScore(activeMatch.home_score);
    setAwayScore(activeMatch.away_score);
    setMatchMinute(activeMatch.match_minute);
    setEventMinute(activeMatch.match_minute);
    if (
      eventTeamId !== activeMatch.home_team_id &&
      eventTeamId !== activeMatch.away_team_id
    ) {
      setEventTeamId(activeMatch.home_team_id);
      setEventPlayerId('');
      setSecondaryPlayerId('');
    }
  }, [activeMatch, eventTeamId]);

  const teamPlayers = players.filter((p) => p.team_id === eventTeamId);

  const updateMatchFields = async (
    patch: Partial<Match>,
    summary: string,
    action: 'update' | 'status_change' = 'update'
  ) => {
    if (!supabase || !activeMatch) return;
    setBusy(true);
    setError(null);
    try {
      const { data, error: uErr } = await supabase
        .from('matches')
        .update(patch)
        .eq('id', activeMatch.id)
        .select()
        .single();
      if (uErr) throw uErr;

      await recordAuditLog({
        seasonId: activeSeason.id,
        actorId: user?.id,
        actorEmail: user?.email,
        entityType: 'match',
        entityId: activeMatch.id,
        action,
        summary,
        previousData: activeMatch as unknown as Record<string, unknown>,
        newData: data as Record<string, unknown>,
      });

      await refetchMatches();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update match');
    } finally {
      setBusy(false);
    }
  };

  const handleStartMatch = () =>
    updateMatchFields(
      {
        status: 'Live' as MatchStatus,
        is_clock_running: true,
        clock_started_at: new Date().toISOString(),
      },
      `Started match ${activeMatch?.home_team?.short_name} vs ${activeMatch?.away_team?.short_name}`,
      'status_change'
    );

  const handlePauseClock = () =>
    updateMatchFields(
      { is_clock_running: false, match_minute: matchMinute },
      `Paused match clock at ${matchMinute}'`
    );

  const handleResumeClock = () =>
    updateMatchFields(
      {
        status: 'Live' as MatchStatus,
        is_clock_running: true,
        clock_started_at: new Date().toISOString(),
        match_minute: matchMinute,
      },
      `Resumed match at ${matchMinute}'`,
      'status_change'
    );

  const handleHalfTime = () =>
    updateMatchFields(
      { status: 'Half Time' as MatchStatus, is_clock_running: false, match_minute: matchMinute },
      `Marked Half Time`,
      'status_change'
    );

  const handleSaveScoreAndClock = () =>
    updateMatchFields(
      {
        home_score: Math.max(0, homeScore),
        away_score: Math.max(0, awayScore),
        match_minute: Math.max(0, matchMinute),
      },
      `Updated live score ${homeScore}-${awayScore} (${matchMinute}')`
    );

  const handleEndMatch = async () => {
    if (!supabase || !activeMatch) return;
    setBusy(true);
    setError(null);
    try {
      await supabase
        .from('matches')
        .update({ match_minute: Math.max(0, matchMinute) })
        .eq('id', activeMatch.id);

      const { data, error: rpcErr } = await supabase.rpc('save_match_result', {
        p_match_id: activeMatch.id,
        p_home_score: Math.max(0, homeScore),
        p_away_score: Math.max(0, awayScore),
        p_status: 'Full Time',
        p_confirm: true,
        p_notes: activeMatch.notes,
      });
      if (rpcErr) throw rpcErr;

      await recordAuditLog({
        seasonId: activeSeason.id,
        actorId: user?.id,
        actorEmail: user?.email,
        entityType: 'result',
        entityId: activeMatch.id,
        action: 'result_save',
        summary: `Ended match ${activeMatch.home_team?.short_name} ${homeScore}-${awayScore} ${activeMatch.away_team?.short_name} (Full Time)`,
        previousData: activeMatch as unknown as Record<string, unknown>,
        newData: data as Record<string, unknown>,
      });

      setConfirmEndOpen(false);
      await refetchMatches();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to end match');
    } finally {
      setBusy(false);
    }
  };

  const handleAddEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !activeMatch) return;
    setBusy(true);
    setError(null);

    try {
      const { data: createdEv, error: evErr } = await supabase
        .from('match_events')
        .insert({
          season_id: activeSeason.id,
          match_id: activeMatch.id,
          team_id: eventTeamId,
          player_id: eventPlayerId || null,
          secondary_player_id: secondaryPlayerId || null,
          event_type: eventType,
          match_minute: Math.max(0, eventMinute),
          notes: eventNotes.trim() || null,
        })
        .select()
        .single();
      if (evErr) throw evErr;

      await recordAuditLog({
        seasonId: activeSeason.id,
        actorId: user?.id,
        actorEmail: user?.email,
        entityType: 'match_event',
        entityId: createdEv.id,
        action: 'create',
        summary: `Logged ${eventType} at ${eventMinute}'`,
        previousData: null,
        newData: createdEv as Record<string, unknown>,
      });

      // Synchronize match score automatically when Goal or Own Goal is logged
      if (syncScoreWithGoals && (eventType === 'Goal' || eventType === 'Own Goal')) {
        const isHomeTeam = eventTeamId === activeMatch.home_team_id;
        // Own goal credits the opposing side
        const creditHome = eventType === 'Goal' ? isHomeTeam : !isHomeTeam;
        const nextHome = creditHome ? homeScore + 1 : homeScore;
        const nextAway = !creditHome ? awayScore + 1 : awayScore;
        setHomeScore(nextHome);
        setAwayScore(nextAway);
        await supabase
          .from('matches')
          .update({ home_score: nextHome, away_score: nextAway })
          .eq('id', activeMatch.id);
      }

      await supabase.rpc('recalculate_season_standings', { p_season_id: activeSeason.id });

      setEventPlayerId('');
      setSecondaryPlayerId('');
      setEventNotes('');
      await Promise.all([refetchEvents(), refetchMatches()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to log event');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteEvent = async (ev: MatchEvent) => {
    if (!supabase || !activeMatch) return;
    setBusy(true);
    setError(null);
    try {
      const { error: dErr } = await supabase.from('match_events').delete().eq('id', ev.id);
      if (dErr) throw dErr;

      await recordAuditLog({
        seasonId: activeSeason.id,
        actorId: user?.id,
        actorEmail: user?.email,
        entityType: 'match_event',
        entityId: ev.id,
        action: 'delete',
        summary: `Removed ${ev.event_type} event at ${ev.match_minute}'`,
        previousData: ev as unknown as Record<string, unknown>,
        newData: null,
      });

      if (syncScoreWithGoals && (ev.event_type === 'Goal' || ev.event_type === 'Own Goal')) {
        const isHomeTeam = ev.team_id === activeMatch.home_team_id;
        const creditHome = ev.event_type === 'Goal' ? isHomeTeam : !isHomeTeam;
        const nextHome = creditHome ? Math.max(0, homeScore - 1) : homeScore;
        const nextAway = !creditHome ? Math.max(0, awayScore - 1) : awayScore;
        setHomeScore(nextHome);
        setAwayScore(nextAway);
        await supabase
          .from('matches')
          .update({ home_score: nextHome, away_score: nextAway })
          .eq('id', activeMatch.id);
      }

      await supabase.rpc('recalculate_season_standings', { p_season_id: activeSeason.id });
      await Promise.all([refetchEvents(), refetchMatches()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete event');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#263142] pb-5">
        <div>
          <span className="text-xs font-display font-bold uppercase tracking-widest text-[#B7F34A]">
            REALTIME MATCH OPERATIONS
          </span>
          <h1 className="font-display font-extrabold text-3xl sm:text-4xl uppercase mt-1">
            LIVE MATCH CONTROL
          </h1>
        </div>

        <div className="w-full sm:w-80">
          <label className="kpl-label">Select Match</label>
          <select
            value={activeMatch?.id || ''}
            onChange={(e) => setSelectedMatchId(e.target.value)}
            className="kpl-input"
          >
            {matches.map((m) => (
              <option key={m.id} value={m.id}>
                [{m.status}] {m.home_team?.short_name} vs {m.away_team?.short_name} ({m.match_date})
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded bg-[#EF4444]/10 border border-[#EF4444]/40 text-sm text-[#EF4444]">
          {error}
        </div>
      )}

      {!activeMatch ? (
        <div className="kpl-panel p-8 text-center text-sm text-[#9CA3AF]">
          Create a fixture first in Fixture Management to operate Live Match Control.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Scoreboard & Clock Controls */}
          <div className="lg:col-span-7 space-y-6">
            <div className="kpl-panel p-6 space-y-6">
              <div className="flex items-center justify-between border-b border-[#263142] pb-3">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded border text-xs font-display font-bold uppercase ${getStatusBadgeClasses(
                    activeMatch.status
                  )}`}
                >
                  {activeMatch.status === 'Live' && <Radio className="w-3 h-3 animate-pulse" />}
                  {activeMatch.status}
                </span>
                <span className="text-xs text-[#9CA3AF]">
                  {activeMatch.match_date} • {activeMatch.venue}
                </span>
              </div>

              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4 text-center">
                <div className="flex flex-col items-center gap-2">
                  <TeamBadge team={activeMatch.home_team} size="lg" />
                  <div className="font-display font-bold text-xl uppercase">
                    {activeMatch.home_team?.name}
                  </div>
                  <input
                    type="number"
                    min={0}
                    aria-label="Home score"
                    value={homeScore}
                    onChange={(e) => setHomeScore(Math.max(0, Number(e.target.value)))}
                    className="w-20 text-center font-display font-extrabold text-3xl bg-[#080B10] border border-[#263142] rounded py-1.5"
                  />
                </div>

                <div className="space-y-2">
                  <div className="text-xs uppercase text-[#9CA3AF]">MINUTE</div>
                  <input
                    type="number"
                    min={0}
                    max={130}
                    aria-label="Match minute"
                    value={matchMinute}
                    onChange={(e) => setMatchMinute(Math.max(0, Number(e.target.value)))}
                    className="w-20 text-center font-mono font-bold text-xl text-[#B7F34A] bg-[#080B10] border border-[#263142] rounded py-1.5"
                  />
                </div>

                <div className="flex flex-col items-center gap-2">
                  <TeamBadge team={activeMatch.away_team} size="lg" />
                  <div className="font-display font-bold text-xl uppercase">
                    {activeMatch.away_team?.name}
                  </div>
                  <input
                    type="number"
                    min={0}
                    aria-label="Away score"
                    value={awayScore}
                    onChange={(e) => setAwayScore(Math.max(0, Number(e.target.value)))}
                    className="w-20 text-center font-display font-extrabold text-3xl bg-[#080B10] border border-[#263142] rounded py-1.5"
                  />
                </div>
              </div>

              {/* Match State Buttons */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2 border-t border-[#263142]">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleStartMatch()}
                  className="kpl-btn-primary text-xs py-2.5"
                >
                  <Play className="w-3.5 h-3.5" /> START
                </button>
                {activeMatch.is_clock_running ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handlePauseClock()}
                    className="kpl-btn-secondary text-xs py-2.5"
                  >
                    <Pause className="w-3.5 h-3.5 text-[#F59E0B]" /> PAUSE
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleResumeClock()}
                    className="kpl-btn-secondary text-xs py-2.5"
                  >
                    <Play className="w-3.5 h-3.5 text-[#B7F34A]" /> RESUME
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleHalfTime()}
                  className="kpl-btn-secondary text-xs py-2.5"
                >
                  <Square className="w-3.5 h-3.5 text-[#F59E0B]" /> HALF TIME
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSaveScoreAndClock()}
                  className="kpl-btn-secondary text-xs py-2.5"
                >
                  SYNC SCORE
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmEndOpen(true)}
                  className="px-3 py-2.5 rounded bg-[#B7F34A]/15 border border-[#B7F34A]/50 text-[#B7F34A] font-display font-bold uppercase text-xs hover:bg-[#B7F34A] hover:text-[#080B10] transition-colors flex items-center justify-center gap-1"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> END MATCH
                </button>
              </div>
            </div>

            {/* Events Log */}
            <div className="kpl-panel p-5 space-y-3">
              <h2 className="font-display text-xl font-bold uppercase">LOGGED MATCH EVENTS</h2>
              {events.length > 0 ? (
                <div className="divide-y divide-[#263142]">
                  {events.map((ev) => (
                    <div key={ev.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="font-mono font-bold text-[#B7F34A] w-9">
                          {ev.match_minute}&apos;
                        </span>
                        <span className="px-2 py-0.5 rounded bg-[#111722] border border-[#263142] text-xs font-display font-bold uppercase">
                          {ev.event_type}
                        </span>
                        <span className="truncate text-white">
                          {ev.player?.full_name || ev.team?.short_name}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleDeleteEvent(ev)}
                        disabled={busy}
                        className="text-[#EF4444] hover:text-white p-1"
                        title="Remove event"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#9CA3AF]">No events recorded for this match yet.</p>
              )}
            </div>
          </div>

          {/* Right: Add Event Form */}
          <div className="lg:col-span-5">
            <form onSubmit={handleAddEvent} className="kpl-panel p-6 space-y-4">
              <h2 className="font-display text-2xl font-bold uppercase border-b border-[#263142] pb-3">
                RECORD MATCH EVENT
              </h2>

              <div>
                <label className="kpl-label">Team *</label>
                <select
                  value={eventTeamId}
                  onChange={(e) => {
                    setEventTeamId(e.target.value);
                    setEventPlayerId('');
                    setSecondaryPlayerId('');
                  }}
                  className="kpl-input"
                >
                  <option value={activeMatch.home_team_id}>
                    {activeMatch.home_team?.name} (Home)
                  </option>
                  <option value={activeMatch.away_team_id}>
                    {activeMatch.away_team?.name} (Away)
                  </option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="kpl-label">Event Type *</label>
                  <select
                    value={eventType}
                    onChange={(e) => setEventType(e.target.value as MatchEventType)}
                    className="kpl-input"
                  >
                    <option value="Goal">Goal</option>
                    <option value="Own Goal">Own Goal</option>
                    <option value="Yellow Card">Yellow Card</option>
                    <option value="Red Card">Red Card</option>
                    <option value="Substitution">Substitution</option>
                  </select>
                </div>
                <div>
                  <label className="kpl-label">Minute *</label>
                  <input
                    type="number"
                    min={0}
                    max={130}
                    required
                    value={eventMinute}
                    onChange={(e) => setEventMinute(Math.max(0, Number(e.target.value)))}
                    className="kpl-input font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="kpl-label">
                  {eventType === 'Substitution' ? 'Player Out' : 'Player'}
                </label>
                <select
                  value={eventPlayerId}
                  onChange={(e) => setEventPlayerId(e.target.value)}
                  className="kpl-input"
                >
                  <option value="">-- Select Player (Optional) --</option>
                  {teamPlayers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.jersey_number != null ? `#${p.jersey_number} ` : ''}
                      {p.full_name} ({p.position})
                    </option>
                  ))}
                </select>
              </div>

              {(eventType === 'Goal' || eventType === 'Substitution') && (
                <div>
                  <label className="kpl-label">
                    {eventType === 'Goal' ? 'Assist Player (Optional)' : 'Player In'}
                  </label>
                  <select
                    value={secondaryPlayerId}
                    onChange={(e) => setSecondaryPlayerId(e.target.value)}
                    className="kpl-input"
                  >
                    <option value="">-- None --</option>
                    {teamPlayers
                      .filter((p) => p.id !== eventPlayerId)
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.jersey_number != null ? `#${p.jersey_number} ` : ''}
                          {p.full_name}
                        </option>
                      ))}
                  </select>
                </div>
              )}

              <div>
                <label className="kpl-label">Notes (Optional)</label>
                <input
                  type="text"
                  value={eventNotes}
                  onChange={(e) => setEventNotes(e.target.value)}
                  placeholder="Penalty, header, tactical sub..."
                  className="kpl-input"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-[#9CA3AF] cursor-pointer">
                <input
                  type="checkbox"
                  checked={syncScoreWithGoals}
                  onChange={(e) => setSyncScoreWithGoals(e.target.checked)}
                  className="accent-[#B7F34A]"
                />
                Automatically update match score when logging Goal / Own Goal
              </label>

              <button type="submit" disabled={busy} className="kpl-btn-primary w-full text-sm">
                <Plus className="w-4 h-4" /> ADD MATCH EVENT
              </button>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmEndOpen}
        title="End Match & Confirm Result"
        description={`Confirm final score ${activeMatch?.home_team?.name} ${homeScore} - ${awayScore} ${activeMatch?.away_team?.name}? Standings and player statistics will recalculate immediately.`}
        confirmLabel="Confirm Full Time"
        variant="accent"
        loading={busy}
        onConfirm={() => void handleEndMatch()}
        onCancel={() => setConfirmEndOpen(false)}
      />
    </div>
  );
};
