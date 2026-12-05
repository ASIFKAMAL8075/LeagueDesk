import React, { useState } from 'react';
import { CheckCircle2, Edit2, Trash2, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useSeason } from '@/context/SeasonContext';
import { useMatches } from '@/hooks/useLeagueData';
import { supabase } from '@/lib/supabase';
import { recordAuditLog } from '@/lib/auditService';
import { Match, MatchStatus } from '@/types/database';
import { TeamBadge } from '@/components/ui/TeamBadge';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { formatMatchDate, getStatusBadgeClasses } from '@/lib/formatters';

export const AdminResultsPage: React.FC = () => {
  const { activeSeason } = useSeason();
  const { user } = useAuth();
  const { matches, loading, error: matchesError, refetch } = useMatches({
    realtime: true,
    includeArchived: true,
  });

  const [editing, setEditing] = useState<Match | null>(null);
  const [homeScore, setHomeScore] = useState(0);
  const [awayScore, setAwayScore] = useState(0);
  const [status, setStatus] = useState<MatchStatus>('Full Time');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [matchToDelete, setMatchToDelete] = useState<Match | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const isSelectedMatch = (match: Match) =>
    activeSeason.slug === 'season-2' &&
    match.match_date === '2026-12-01' &&
    match.home_team?.name === 'EL PASO FC' &&
    match.away_team?.name === 'LARCO FC' &&
    match.home_score === 3 &&
    match.away_score === 1 &&
    match.status === 'Full Time' &&
    match.is_result_confirmed;

  const visibleMatches = matches.filter((match) => !match.archived_at || isSelectedMatch(match));

  const openEditor = (m: Match) => {
    setEditing(m);
    setHomeScore(m.home_score);
    setAwayScore(m.away_score);
    setStatus(m.status === 'Upcoming' ? 'Full Time' : m.status);
    setNotes(m.notes || '');
    setModalError(null);
  };

  const handleSubmitResult = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !editing) return;
    setSaving(true);
    setModalError(null);
    try {
      const { data, error: rpcErr } = await supabase.rpc('save_match_result', {
        p_match_id: editing.id,
        p_home_score: Math.max(0, homeScore),
        p_away_score: Math.max(0, awayScore),
        p_status: status,
        p_confirm: status === 'Full Time',
        p_notes: notes.trim() || null,
      });

      if (rpcErr) throw rpcErr;

      await recordAuditLog({
        seasonId: activeSeason.id,
        actorId: user?.id,
        actorEmail: user?.email,
        entityType: 'result',
        entityId: editing.id,
        action: 'result_save',
        summary: `Saved result ${editing.home_team?.short_name} ${homeScore}-${awayScore} ${editing.away_team?.short_name} (${status})`,
        previousData: editing as unknown as Record<string, unknown>,
        newData: data as Record<string, unknown>,
      });

      setEditing(null);
      await refetch();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to save result');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSelectedMatch = async () => {
    if (!supabase || !matchToDelete) return;
    setDeleting(true);
    setDeleteError(null);
    setSuccessMessage(null);

    try {
      const { error: deleteErr } = await supabase.rpc('delete_selected_completed_match', {
        p_match_id: matchToDelete.id,
      });
      if (deleteErr) throw deleteErr;

      setMatchToDelete(null);
      setSuccessMessage('Match deleted. Events and standings were recalculated successfully.');
      await refetch();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Failed to delete match');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#263142] pb-5">
        <span className="text-xs font-display font-bold uppercase tracking-widest text-[#B7F34A]">
          VERIFIED SCORES & STANDINGS SYNC
        </span>
        <h1 className="font-display font-extrabold text-3xl sm:text-4xl uppercase mt-1">
          RESULT MANAGEMENT
        </h1>
        <p className="text-xs text-[#9CA3AF] mt-1">
          Saving or editing any Full Time result atomically recalculates standings and statistics in
          PostgreSQL without double-counting.
        </p>
      </div>

      {matchesError && (
        <div className="p-4 rounded bg-[#EF4444]/10 border border-[#EF4444]/40 text-sm text-[#EF4444]">
          {matchesError}
        </div>
      )}
      {deleteError && (
        <div role="alert" className="p-4 rounded bg-[#EF4444]/10 border border-[#EF4444]/40 text-sm text-[#EF4444]">
          {deleteError}
        </div>
      )}
      {successMessage && (
        <div role="status" className="p-4 rounded bg-[#B7F34A]/10 border border-[#B7F34A]/40 text-sm text-[#B7F34A]">
          {successMessage}
        </div>
      )}

      {loading ? (
        <div className="text-sm text-[#9CA3AF]">Loading matches...</div>
      ) : visibleMatches.length > 0 ? (
        <div className="space-y-3">
          {visibleMatches.map((m) => (
            <div
              key={m.id}
              className="kpl-panel p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="flex flex-wrap items-center gap-4">
                <span
                  className={`px-2 py-0.5 rounded border text-[11px] font-display font-bold uppercase ${getStatusBadgeClasses(
                    m.status
                  )}`}
                >
                  {m.status}
                </span>

                <div className="flex items-center gap-2.5">
                  <TeamBadge team={m.home_team} size="xs" />
                  <span className="font-display font-bold text-lg uppercase">
                    {m.home_team?.name}
                  </span>
                  <span className="font-mono font-bold text-sm px-2.5 py-0.5 rounded bg-[#080B10] border border-[#263142] text-white">
                    {m.home_score} - {m.away_score}
                  </span>
                  <span className="font-display font-bold text-lg uppercase">
                    {m.away_team?.name}
                  </span>
                  <TeamBadge team={m.away_team} size="xs" />
                </div>

                <span className="text-xs text-[#9CA3AF]">{formatMatchDate(m.match_date)}</span>
                {m.is_result_confirmed && (
                  <span className="inline-flex items-center gap-1 text-xs text-[#B7F34A]">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Confirmed
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => openEditor(m)}
                  className="kpl-btn-secondary text-xs py-2 px-4"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  {m.status === 'Full Time' ? 'EDIT RESULT' : 'SUBMIT SCORE'}
                </button>
                {isSelectedMatch(m) && (
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteError(null);
                      setSuccessMessage(null);
                      setMatchToDelete(m);
                    }}
                    className="inline-flex items-center gap-1.5 rounded border border-[#EF4444]/50 px-3 py-2 text-xs font-display font-bold uppercase text-[#EF4444] hover:bg-[#EF4444]/10"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    DELETE MATCH
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="kpl-panel p-8 text-center text-sm text-[#9CA3AF]">
          No fixtures found in {activeSeason.name}.
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#151D29] border border-[#263142] rounded-md p-6">
            <div className="flex items-center justify-between pb-4 border-b border-[#263142]">
              <h2 className="font-display text-2xl font-bold uppercase">SUBMIT MATCH RESULT</h2>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="text-[#9CA3AF] hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitResult} className="mt-5 space-y-4">
              {modalError && (
                <div className="p-3 rounded bg-[#EF4444]/15 border border-[#EF4444]/40 text-xs text-[#EF4444]">
                  {modalError}
                </div>
              )}
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-center">
                <div>
                  <div className="text-xs font-display font-bold uppercase text-[#9CA3AF] mb-2">
                    {editing.home_team?.name}
                  </div>
                  <input
                    type="number"
                    min={0}
                    value={homeScore}
                    onChange={(e) => setHomeScore(Math.max(0, Number(e.target.value)))}
                    className="kpl-input text-center font-display font-extrabold text-3xl"
                  />
                </div>
                <span className="font-display font-bold text-xl text-[#9CA3AF] pt-5">-</span>
                <div>
                  <div className="text-xs font-display font-bold uppercase text-[#9CA3AF] mb-2">
                    {editing.away_team?.name}
                  </div>
                  <input
                    type="number"
                    min={0}
                    value={awayScore}
                    onChange={(e) => setAwayScore(Math.max(0, Number(e.target.value)))}
                    className="kpl-input text-center font-display font-extrabold text-3xl"
                  />
                </div>
              </div>

              <div>
                <label className="kpl-label">Match Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as MatchStatus)}
                  className="kpl-input"
                >
                  <option value="Full Time">Full Time (Confirmed in Standings)</option>
                  <option value="Live">Live</option>
                  <option value="Half Time">Half Time</option>
                  <option value="Postponed">Postponed</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
              </div>

              <div>
                <label className="kpl-label">Match Notes (Optional)</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="kpl-input"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[#263142]">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="kpl-btn-secondary text-xs py-2"
                >
                  CANCEL
                </button>
                <button type="submit" disabled={saving} className="kpl-btn-primary text-xs py-2">
                  {saving ? 'SAVING...' : 'CONFIRM RESULT'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(matchToDelete)}
        title="Permanently Delete Match?"
        description="Delete only EL PASO FC 3–1 LARCO FC from December 1, 2026? Its match events and result will be removed, then standings and player event statistics will be recalculated from the remaining matches. This cannot be undone. Gallery-referenced matches cannot be deleted."
        confirmLabel="Delete Match"
        loading={deleting}
        onConfirm={() => void handleDeleteSelectedMatch()}
        onCancel={() => {
          if (!deleting) setMatchToDelete(null);
        }}
      />
    </div>
  );
};
