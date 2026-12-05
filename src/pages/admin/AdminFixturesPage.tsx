import React, { useState } from 'react';
import { Archive, Ban, CalendarClock, Edit2, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useSeason } from '@/context/SeasonContext';
import { useMatches, useTeams } from '@/hooks/useLeagueData';
import { supabase } from '@/lib/supabase';
import { recordAuditLog } from '@/lib/auditService';
import { Match, MatchStatus } from '@/types/database';
import { TeamBadge } from '@/components/ui/TeamBadge';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import {
  formatKickoffTime,
  formatMatchDate,
  getStatusBadgeClasses,
} from '@/lib/formatters';

type FixtureAction = 'delete' | 'archive' | 'restore';

interface PendingFixtureAction {
  match: Match;
  action: FixtureAction;
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message;

  if (typeof error === 'object' && error !== null && 'message' in error) {
    const message = typeof error.message === 'string' ? error.message : '';
    const details =
      'details' in error && typeof error.details === 'string' ? error.details : '';
    const hint = 'hint' in error && typeof error.hint === 'string' ? error.hint : '';
    const explanation = [message, details, hint].filter(Boolean).join(' — ');
    if (explanation) return explanation;
  }

  return fallback;
}

interface FixtureFormState {
  home_team_id: string;
  away_team_id: string;
  match_date: string;
  kickoff_time: string;
  venue: string;
  match_number: string;
  status: MatchStatus;
}

export const AdminFixturesPage: React.FC = () => {
  const { activeSeason, settings } = useSeason();
  const { user, adminProfile } = useAuth();
  const isSuperAdmin = adminProfile?.role === 'super_admin';
  const { teams } = useTeams();
  const { matches, loading, refetch } = useMatches({ includeArchived: true });
  const activeMatches = matches.filter((match) => !match.archived_at);
  const archivedMatches = matches.filter((match) => match.archived_at);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingMatch, setEditingMatch] = useState<Match | null>(null);
  const [form, setForm] = useState<FixtureFormState>({
    home_team_id: '',
    away_team_id: '',
    match_date: new Date().toISOString().slice(0, 10),
    kickoff_time: '18:00',
    venue: settings.default_venue,
    match_number: '',
    status: 'Upcoming',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [pendingFixtureAction, setPendingFixtureAction] = useState<PendingFixtureAction | null>(
    null
  );
  const [processingFixtureAction, setProcessingFixtureAction] = useState(false);

  const openCreate = () => {
    setEditingMatch(null);
    setForm({
      home_team_id: teams[0]?.id || '',
      away_team_id: teams[1]?.id || '',
      match_date: new Date().toISOString().slice(0, 10),
      kickoff_time: '18:00',
      venue: settings.default_venue,
      match_number: String(activeMatches.length + 1),
      status: 'Upcoming',
    });
    setModalError(null);
    setModalOpen(true);
  };

  const openEdit = (m: Match) => {
    setEditingMatch(m);
    setForm({
      home_team_id: m.home_team_id,
      away_team_id: m.away_team_id,
      match_date: m.match_date,
      kickoff_time: m.kickoff_time.slice(0, 5),
      venue: m.venue,
      match_number: m.match_number != null ? String(m.match_number) : '',
      status: m.status,
    });
    setModalError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setModalError(null);

    if (form.home_team_id === form.away_team_id) {
      setModalError('Home team and Away team cannot be the same club.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        season_id: activeSeason.id,
        home_team_id: form.home_team_id,
        away_team_id: form.away_team_id,
        match_date: form.match_date,
        kickoff_time: form.kickoff_time,
        venue: form.venue.trim() || settings.default_venue,
        match_number: form.match_number ? Number(form.match_number) : null,
        status: form.status,
        is_result_confirmed:
          editingMatch && form.status === 'Full Time' ? editingMatch.is_result_confirmed : false,
        is_clock_running:
          editingMatch && form.status === 'Live' ? editingMatch.is_clock_running : false,
      };

      if (editingMatch) {
        const { data, error: uErr } = await supabase
          .from('matches')
          .update(payload)
          .eq('id', editingMatch.id)
          .select()
          .single();
        if (uErr) throw uErr;

        await recordAuditLog({
          seasonId: activeSeason.id,
          actorId: user?.id,
          actorEmail: user?.email,
          entityType: 'match',
          entityId: editingMatch.id,
          action: 'update',
          summary: `Updated fixture #${payload.match_number ?? ''}`,
          previousData: editingMatch as unknown as Record<string, unknown>,
          newData: data as Record<string, unknown>,
        });

        await supabase.rpc('recalculate_season_standings', { p_season_id: activeSeason.id });
      } else {
        const { data, error: iErr } = await supabase
          .from('matches')
          .insert(payload)
          .select()
          .single();
        if (iErr) throw iErr;

        await recordAuditLog({
          seasonId: activeSeason.id,
          actorId: user?.id,
          actorEmail: user?.email,
          entityType: 'match',
          entityId: data.id,
          action: 'create',
          summary: `Scheduled new fixture on ${payload.match_date}`,
          previousData: null,
          newData: data as Record<string, unknown>,
        });
      }

      setModalOpen(false);
      await refetch();
    } catch (err) {
      setModalError(getErrorMessage(err, 'Failed to save fixture'));
    } finally {
      setSaving(false);
    }
  };

  const quickStatusChange = async (match: Match, nextStatus: 'Postponed' | 'Cancelled') => {
    if (!supabase) return;
    const { data, error: uErr } = await supabase
      .from('matches')
      .update({ status: nextStatus, is_clock_running: false })
      .eq('id', match.id)
      .select()
      .single();

    if (uErr) {
      setError(uErr.message);
      return;
    }

    await recordAuditLog({
      seasonId: activeSeason.id,
      actorId: user?.id,
      actorEmail: user?.email,
      entityType: 'match',
      entityId: match.id,
      action: 'status_change',
      summary: `Marked ${match.home_team?.short_name} vs ${match.away_team?.short_name} as ${nextStatus}`,
      previousData: match as unknown as Record<string, unknown>,
      newData: data as Record<string, unknown>,
    });

    await supabase.rpc('recalculate_season_standings', { p_season_id: activeSeason.id });
    await refetch();
  };

  const handleFixtureAction = async () => {
    if (!supabase || !pendingFixtureAction) return;
    const { match, action } = pendingFixtureAction;
    setProcessingFixtureAction(true);
    setError(null);

    try {
      if (action === 'delete') {
        const { data, error: deleteError } = await supabase
          .from('matches')
          .delete()
          .eq('id', match.id)
          .select('id')
          .maybeSingle();
        if (deleteError) throw deleteError;
        if (!data) throw new Error('Fixture was not deleted; it may already be unavailable.');

        await recordAuditLog({
          seasonId: activeSeason.id,
          actorId: user?.id,
          actorEmail: user?.email,
          entityType: 'match',
          entityId: match.id,
          action: 'delete',
          summary: `Deleted unplayed fixture ${match.home_team?.short_name} vs ${match.away_team?.short_name}`,
          previousData: match as unknown as Record<string, unknown>,
          newData: null,
        });
      } else {
        const archivedAt = action === 'archive' ? new Date().toISOString() : null;
        const { data, error: updateError } = await supabase
          .from('matches')
          .update({ archived_at: archivedAt })
          .eq('id', match.id)
          .select()
          .maybeSingle();
        if (updateError) throw updateError;
        if (!data) throw new Error('Fixture was not updated; refresh and try again.');

        await recordAuditLog({
          seasonId: activeSeason.id,
          actorId: user?.id,
          actorEmail: user?.email,
          entityType: 'match',
          entityId: match.id,
          action: 'status_change',
          summary: `${action === 'archive' ? 'Archived' : 'Restored'} fixture ${match.home_team?.short_name} vs ${match.away_team?.short_name}`,
          previousData: match as unknown as Record<string, unknown>,
          newData: data as Record<string, unknown>,
        });
      }

      if (action === 'delete') {
        const { error: recalculateError } = await supabase.rpc('recalculate_season_standings', {
          p_season_id: activeSeason.id,
        });
        if (recalculateError) {
          throw new Error(
            `Fixture was deleted, but standings recalculation failed: ${getErrorMessage(
              recalculateError,
              'Unknown database error'
            )}`
          );
        }
      }

      setPendingFixtureAction(null);
      await refetch();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to update fixture.'));
      setPendingFixtureAction(null);
      await refetch();
    } finally {
      setProcessingFixtureAction(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#263142] pb-5">
        <div>
          <span className="text-xs font-display font-bold uppercase tracking-widest text-[#B7F34A]">
            {activeSeason.name} SCHEDULE
          </span>
          <h1 className="font-display font-extrabold text-3xl sm:text-4xl uppercase mt-1">
            FIXTURE MANAGEMENT
          </h1>
        </div>
        <button
          type="button"
          onClick={openCreate}
          disabled={teams.length < 2}
          className="kpl-btn-primary text-sm py-2 px-4"
        >
          <Plus className="w-4 h-4" /> CREATE FIXTURE
        </button>
      </div>

      {error && (
        <div className="p-4 rounded bg-[#EF4444]/10 border border-[#EF4444]/40 text-sm text-[#EF4444]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="text-sm text-[#9CA3AF]">Loading fixtures...</div>
      ) : activeMatches.length > 0 ? (
        <div className="space-y-3">
          {activeMatches.map((m) => {
            const canArchive = m.status === 'Full Time' || m.is_result_confirmed;
            const canDelete =
              ['Upcoming', 'Postponed', 'Cancelled'].includes(m.status) &&
              !m.is_result_confirmed &&
              m.home_score === 0 &&
              m.away_score === 0 &&
              m.match_minute === 0 &&
              !m.is_clock_running;

            return (
              <div
                key={m.id}
                className="kpl-panel p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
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
                    <span className="font-mono text-sm px-2 py-0.5 rounded bg-[#080B10] border border-[#263142]">
                      {m.status === 'Full Time' ||
                      m.status === 'Live' ||
                      m.status === 'Half Time'
                        ? `${m.home_score} - ${m.away_score}`
                        : 'VS'}
                    </span>
                    <span className="font-display font-bold text-lg uppercase">
                      {m.away_team?.name}
                    </span>
                    <TeamBadge team={m.away_team} size="xs" />
                  </div>

                  <div className="text-xs text-[#9CA3AF]">
                    {formatMatchDate(m.match_date)} • {formatKickoffTime(m.kickoff_time)} • {m.venue}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(m)}
                    className="kpl-btn-secondary text-xs py-1.5 px-3"
                  >
                    <Edit2 className="w-3.5 h-3.5" /> EDIT
                  </button>
                  {m.status !== 'Postponed' && m.status !== 'Full Time' && (
                    <button
                      type="button"
                      onClick={() => void quickStatusChange(m, 'Postponed')}
                      className="px-3 py-1.5 rounded bg-[#F59E0B]/10 border border-[#F59E0B]/40 text-[#F59E0B] text-xs font-display font-bold uppercase hover:bg-[#F59E0B] hover:text-[#080B10]"
                    >
                      <CalendarClock className="w-3.5 h-3.5 inline mr-1" /> Postpone
                    </button>
                  )}
                  {m.status !== 'Cancelled' && m.status !== 'Full Time' && (
                    <button
                      type="button"
                      onClick={() => void quickStatusChange(m, 'Cancelled')}
                      className="px-3 py-1.5 rounded bg-[#EF4444]/10 border border-[#EF4444]/40 text-[#EF4444] text-xs font-display font-bold uppercase hover:bg-[#EF4444] hover:text-white"
                    >
                      <Ban className="w-3.5 h-3.5 inline mr-1" /> Cancel
                    </button>
                  )}
                  {canArchive ? (
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setPendingFixtureAction({ match: m, action: 'archive' });
                      }}
                      className="px-3 py-1.5 rounded bg-[#B7F34A]/10 border border-[#B7F34A]/40 text-[#B7F34A] text-xs font-display font-bold uppercase hover:bg-[#B7F34A] hover:text-[#080B10]"
                    >
                      <Archive className="w-3.5 h-3.5 inline mr-1" /> ARCHIVE
                    </button>
                  ) : canDelete ? (
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setPendingFixtureAction({ match: m, action: 'delete' });
                      }}
                      className="p-1.5 rounded bg-[#EF4444]/10 border border-[#EF4444]/40 text-[#EF4444] hover:bg-[#EF4444] hover:text-white"
                      aria-label="Delete unplayed fixture"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="kpl-panel p-8 text-center text-sm text-[#9CA3AF]">
          No fixtures scheduled for {activeSeason.name} yet.
        </div>
      )}

      {isSuperAdmin && archivedMatches.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display font-bold text-xl uppercase tracking-wide text-[#9CA3AF]">
            Archived Fixtures
          </h2>
          {archivedMatches.map((m) => (
            <div
              key={m.id}
              className="kpl-panel p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="flex flex-wrap items-center gap-4">
                <span className="px-2 py-0.5 rounded border border-[#9CA3AF]/40 text-[11px] font-display font-bold uppercase text-[#9CA3AF]">
                  Archived • {m.status}
                </span>
                <div className="flex items-center gap-2.5">
                  <TeamBadge team={m.home_team} size="xs" />
                  <span className="font-display font-bold text-lg uppercase">{m.home_team?.name}</span>
                  <span className="font-mono text-sm px-2 py-0.5 rounded bg-[#080B10] border border-[#263142]">
                    {m.home_score} - {m.away_score}
                  </span>
                  <span className="font-display font-bold text-lg uppercase">{m.away_team?.name}</span>
                  <TeamBadge team={m.away_team} size="xs" />
                </div>
                <div className="text-xs text-[#9CA3AF]">
                  {formatMatchDate(m.match_date)} • {formatKickoffTime(m.kickoff_time)} • {m.venue}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setPendingFixtureAction({ match: m, action: 'restore' });
                }}
                className="kpl-btn-secondary text-xs py-1.5 px-3"
              >
                <RotateCcw className="w-3.5 h-3.5" /> RESTORE
              </button>
            </div>
          ))}
        </section>
      )}

      {/* Fixture Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-[#151D29] border border-[#263142] rounded-md p-6">
            <div className="flex items-center justify-between pb-4 border-b border-[#263142]">
              <h2 className="font-display text-2xl font-bold uppercase">
                {editingMatch ? 'EDIT FIXTURE' : 'CREATE FIXTURE'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-[#9CA3AF] hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-5 space-y-4">
              {modalError && (
                <div className="p-3 rounded bg-[#EF4444]/15 border border-[#EF4444]/40 text-xs text-[#EF4444]">
                  {modalError}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="kpl-label">Home Team *</label>
                  <select
                    required
                    value={form.home_team_id}
                    onChange={(e) => setForm((f) => ({ ...f, home_team_id: e.target.value }))}
                    className="kpl-input"
                  >
                    {teams.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="kpl-label">Away Team *</label>
                  <select
                    required
                    value={form.away_team_id}
                    onChange={(e) => setForm((f) => ({ ...f, away_team_id: e.target.value }))}
                    className="kpl-input"
                  >
                    {teams.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="kpl-label">Match Date *</label>
                  <input
                    type="date"
                    required
                    value={form.match_date}
                    onChange={(e) => setForm((f) => ({ ...f, match_date: e.target.value }))}
                    className="kpl-input"
                  />
                </div>
                <div>
                  <label className="kpl-label">Kickoff Time *</label>
                  <input
                    type="time"
                    required
                    value={form.kickoff_time}
                    onChange={(e) => setForm((f) => ({ ...f, kickoff_time: e.target.value }))}
                    className="kpl-input"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="kpl-label">Venue *</label>
                  <input
                    type="text"
                    required
                    value={form.venue}
                    onChange={(e) => setForm((f) => ({ ...f, venue: e.target.value }))}
                    className="kpl-input"
                  />
                </div>
                <div>
                  <label className="kpl-label">Match #</label>
                  <input
                    type="number"
                    min={1}
                    value={form.match_number}
                    onChange={(e) => setForm((f) => ({ ...f, match_number: e.target.value }))}
                    className="kpl-input font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="kpl-label">Status</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as MatchStatus }))}
                  className="kpl-input"
                >
                  <option value="Upcoming">Upcoming</option>
                  <option value="Live">Live</option>
                  <option value="Half Time">Half Time</option>
                  <option value="Full Time">Full Time</option>
                  <option value="Postponed">Postponed</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[#263142]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="kpl-btn-secondary text-xs py-2"
                >
                  CANCEL
                </button>
                <button type="submit" disabled={saving} className="kpl-btn-primary text-xs py-2">
                  {saving ? 'SAVING...' : 'SAVE FIXTURE'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingFixtureAction)}
        title={
          pendingFixtureAction?.action === 'archive'
            ? 'Archive Completed Fixture'
            : pendingFixtureAction?.action === 'restore'
              ? 'Restore Archived Fixture'
              : 'Delete Unplayed Fixture'
        }
        description={
          pendingFixtureAction?.action === 'archive'
            ? `Archive ${pendingFixtureAction.match.home_team?.name} vs ${pendingFixtureAction.match.away_team?.name}? Its result, events, and standings will be preserved. A Super Admin can restore it.`
            : pendingFixtureAction?.action === 'restore'
              ? `Restore ${pendingFixtureAction.match.home_team?.name} vs ${pendingFixtureAction.match.away_team?.name} to the active fixture lists?`
              : `Permanently delete ${pendingFixtureAction?.match.home_team?.name} vs ${pendingFixtureAction?.match.away_team?.name}? Only an unplayed fixture with no score, events, or gallery references can be deleted.`
        }
        confirmLabel={
          pendingFixtureAction?.action === 'archive'
            ? 'Archive Fixture'
            : pendingFixtureAction?.action === 'restore'
              ? 'Restore Fixture'
              : 'Delete Fixture'
        }
        variant={pendingFixtureAction?.action === 'delete' ? 'danger' : 'accent'}
        loading={processingFixtureAction}
        onConfirm={() => void handleFixtureAction()}
        onCancel={() => {
          if (!processingFixtureAction) setPendingFixtureAction(null);
        }}
      />
    </div>
  );
};
