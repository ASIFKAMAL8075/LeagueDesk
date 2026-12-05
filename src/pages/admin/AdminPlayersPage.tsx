import React, { useMemo, useState } from 'react';
import { BarChart3, Edit2, Plus, Search, Trash2, Upload, Users, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useSeason } from '@/context/SeasonContext';
import { usePlayers, useTeams } from '@/hooks/useLeagueData';
import { supabase } from '@/lib/supabase';
import { uploadOptimizedMedia } from '@/lib/imageOptimizer';
import { recordAuditLog } from '@/lib/auditService';
import { Player, PlayerPosition } from '@/types/database';
import { TeamBadge } from '@/components/ui/TeamBadge';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';

interface PlayerFormState {
  full_name: string;
  team_id: string;
  jersey_number: string;
  position: PlayerPosition;
  photo_url: string;
}

interface StatsFormState {
  manual_appearances: number;
  manual_goals: number;
  manual_assists: number;
  manual_yellow_cards: number;
  manual_red_cards: number;
}

export const AdminPlayersPage: React.FC = () => {
  const { activeSeason, settings } = useSeason();
  const { user } = useAuth();
  const { teams } = useTeams();
  const { players, loading, refetch } = usePlayers();

  const [search, setSearch] = useState('');
  const [teamFilter, setTeamFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPlayer, setEditingPlayer] = useState<Player | null>(null);
  const [form, setForm] = useState<PlayerFormState>({
    full_name: '',
    team_id: '',
    jersey_number: '',
    position: 'MID',
    photo_url: '',
  });
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  const [statsTarget, setStatsTarget] = useState<Player | null>(null);
  const [statsForm, setStatsForm] = useState<StatsFormState>({
    manual_appearances: 0,
    manual_goals: 0,
    manual_assists: 0,
    manual_yellow_cards: 0,
    manual_red_cards: 0,
  });

  const [deleteTarget, setDeleteTarget] = useState<Player | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return players.filter((p) => {
      if (teamFilter !== 'ALL' && p.team_id !== teamFilter) return false;
      if (q && !p.full_name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [players, search, teamFilter]);

  const openCreate = () => {
    setEditingPlayer(null);
    setForm({
      full_name: '',
      team_id: teams[0]?.id || '',
      jersey_number: '',
      position: 'MID',
      photo_url: '',
    });
    setModalError(null);
    setModalOpen(true);
  };

  const openEdit = (player: Player) => {
    setEditingPlayer(player);
    setForm({
      full_name: player.full_name,
      team_id: player.team_id,
      jersey_number: player.jersey_number != null ? String(player.jersey_number) : '',
      position: player.position,
      photo_url: player.photo_url || '',
    });
    setModalError(null);
    setModalOpen(true);
  };

  const openStats = (player: Player) => {
    setStatsTarget(player);
    setStatsForm({
      manual_appearances: player.stats?.manual_appearances ?? 0,
      manual_goals: player.stats?.manual_goals ?? 0,
      manual_assists: player.stats?.manual_assists ?? 0,
      manual_yellow_cards: player.stats?.manual_yellow_cards ?? 0,
      manual_red_cards: player.stats?.manual_red_cards ?? 0,
    });
    setModalError(null);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setModalError(null);
    try {
      const { publicUrl } = await uploadOptimizedMedia(
        'player-photos',
        file,
        `${activeSeason.slug}`,
        { maxWidth: 640, maxHeight: 640, quality: 0.86 }
      );
      setForm((f) => ({ ...f, photo_url: publicUrl }));
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Photo upload failed');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSavePlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setModalError(null);

    if (!form.full_name.trim()) {
      setModalError('Player full name is required.');
      return;
    }

    const parsedNum = form.jersey_number.trim() ? Number(form.jersey_number) : null;
    if (parsedNum !== null && (Number.isNaN(parsedNum) || parsedNum < 1 || parsedNum > 99)) {
      setModalError('Jersey number must be between 1 and 99.');
      return;
    }

    if (settings.prevent_duplicate_jersey && parsedNum !== null) {
      const duplicate = players.find(
        (p) =>
          p.team_id === form.team_id &&
          p.jersey_number === parsedNum &&
          p.id !== editingPlayer?.id
      );
      if (duplicate) {
        setModalError(`Jersey #${parsedNum} is already assigned to ${duplicate.full_name} in this team.`);
        return;
      }
    }

    setSaving(true);
    try {
      const payload = {
        season_id: activeSeason.id,
        team_id: form.team_id,
        full_name: form.full_name.trim(),
        jersey_number: parsedNum,
        position: form.position,
        photo_url: form.photo_url.trim() || null,
      };

      if (editingPlayer) {
        const { data, error: uErr } = await supabase
          .from('players')
          .update(payload)
          .eq('id', editingPlayer.id)
          .select()
          .single();
        if (uErr) throw uErr;

        await recordAuditLog({
          seasonId: activeSeason.id,
          actorId: user?.id,
          actorEmail: user?.email,
          entityType: 'player',
          entityId: editingPlayer.id,
          action: 'update',
          summary: `Updated player ${payload.full_name}`,
          previousData: editingPlayer as unknown as Record<string, unknown>,
          newData: data as Record<string, unknown>,
        });
      } else {
        const { data, error: iErr } = await supabase
          .from('players')
          .insert(payload)
          .select()
          .single();
        if (iErr) throw iErr;

        await recordAuditLog({
          seasonId: activeSeason.id,
          actorId: user?.id,
          actorEmail: user?.email,
          entityType: 'player',
          entityId: data.id,
          action: 'create',
          summary: `Added player ${payload.full_name}`,
          previousData: null,
          newData: data as Record<string, unknown>,
        });
      }

      setModalOpen(false);
      await refetch();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to save player');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveStats = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !statsTarget) return;
    setSaving(true);
    setModalError(null);
    try {
      const prevStats = statsTarget.stats;
      const { data, error: sErr } = await supabase
        .from('player_statistics')
        .upsert(
          {
            season_id: activeSeason.id,
            player_id: statsTarget.id,
            ...statsForm,
          },
          { onConflict: 'player_id' }
        )
        .select()
        .single();
      if (sErr) throw sErr;

      await recordAuditLog({
        seasonId: activeSeason.id,
        actorId: user?.id,
        actorEmail: user?.email,
        entityType: 'player_stats',
        entityId: data.id,
        action: 'update',
        summary: `Updated statistics for ${statsTarget.full_name}`,
        previousData: (prevStats as unknown as Record<string, unknown>) || null,
        newData: data as Record<string, unknown>,
      });

      setStatsTarget(null);
      await refetch();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to update player stats');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!supabase || !deleteTarget) return;
    setDeleting(true);
    try {
      const { error: dErr } = await supabase.from('players').delete().eq('id', deleteTarget.id);
      if (dErr) throw dErr;

      await recordAuditLog({
        seasonId: activeSeason.id,
        actorId: user?.id,
        actorEmail: user?.email,
        entityType: 'player',
        entityId: deleteTarget.id,
        action: 'delete',
        summary: `Deleted player ${deleteTarget.full_name}`,
        previousData: deleteTarget as unknown as Record<string, unknown>,
        newData: null,
      });

      setDeleteTarget(null);
      await refetch();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete player');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#263142] pb-5">
        <div>
          <span className="text-xs font-display font-bold uppercase tracking-widest text-[#B7F34A]">
            {activeSeason.name} SQUADS
          </span>
          <h1 className="font-display font-extrabold text-3xl sm:text-4xl uppercase mt-1">
            PLAYER MANAGEMENT
          </h1>
        </div>
        <button
          type="button"
          onClick={openCreate}
          disabled={teams.length === 0}
          className="kpl-btn-primary text-sm py-2 px-4"
        >
          <Plus className="w-4 h-4" /> ADD PLAYER
        </button>
      </div>

      {/* Filters */}
      <div className="kpl-panel p-4 grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search players..."
            className="kpl-input pl-10"
          />
        </div>
        <select
          value={teamFilter}
          onChange={(e) => setTeamFilter(e.target.value)}
          className="kpl-input"
        >
          <option value="ALL">All Teams</option>
          {teams.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="p-4 rounded bg-[#EF4444]/10 border border-[#EF4444]/40 text-sm text-[#EF4444]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="text-sm text-[#9CA3AF]">Loading players...</div>
      ) : filtered.length > 0 ? (
        <div className="kpl-panel overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#111722] border-b border-[#263142] text-[11px] font-display font-bold uppercase tracking-wider text-[#9CA3AF]">
                <th className="py-3 px-4">PLAYER</th>
                <th className="py-3 px-3">TEAM</th>
                <th className="py-3 px-3 text-center">#</th>
                <th className="py-3 px-3 text-center">POS</th>
                <th className="py-3 px-3 text-center">APP</th>
                <th className="py-3 px-3 text-center">G</th>
                <th className="py-3 px-3 text-center">A</th>
                <th className="py-3 px-3 text-center">YC / RC</th>
                <th className="py-3 px-4 text-right">ACTIONS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#263142]">
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-[#1a2433]/60">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded bg-[#080B10] border border-[#263142] overflow-hidden shrink-0 flex items-center justify-center">
                        {p.photo_url ? (
                          <img
                            src={p.photo_url}
                            alt={p.full_name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Users className="w-4 h-4 text-[#263142]" />
                        )}
                      </div>
                      <span className="font-medium text-white">{p.full_name}</span>
                    </div>
                  </td>
                  <td className="py-3 px-3">
                    <div className="flex items-center gap-2">
                      <TeamBadge team={p.team} size="xs" />
                      <span className="text-xs text-[#9CA3AF]">{p.team?.short_name}</span>
                    </div>
                  </td>
                  <td className="py-3 px-3 text-center font-mono text-[#B7F34A]">
                    {p.jersey_number ?? '—'}
                  </td>
                  <td className="py-3 px-3 text-center font-mono text-xs">{p.position}</td>
                  <td className="py-3 px-3 text-center font-mono">{p.stats?.appearances ?? 0}</td>
                  <td className="py-3 px-3 text-center font-mono">{p.stats?.goals ?? 0}</td>
                  <td className="py-3 px-3 text-center font-mono">{p.stats?.assists ?? 0}</td>
                  <td className="py-3 px-3 text-center font-mono text-xs">
                    <span className="text-[#F59E0B]">{p.stats?.yellow_cards ?? 0}</span> /{' '}
                    <span className="text-[#EF4444]">{p.stats?.red_cards ?? 0}</span>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => openStats(p)}
                        title="Update statistics"
                        className="p-1.5 rounded bg-[#111722] border border-[#263142] text-[#B7F34A] hover:border-[#B7F34A]"
                      >
                        <BarChart3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        title="Edit player"
                        className="p-1.5 rounded bg-[#111722] border border-[#263142] text-white hover:border-[#B7F34A]"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(p)}
                        title="Delete player"
                        className="p-1.5 rounded bg-[#EF4444]/10 border border-[#EF4444]/40 text-[#EF4444] hover:bg-[#EF4444] hover:text-white"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="kpl-panel p-8 text-center text-sm text-[#9CA3AF]">
          No players registered yet. Click &ldquo;Add Player&rdquo; to build club squads.
        </div>
      )}

      {/* Player Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-[#151D29] border border-[#263142] rounded-md p-6">
            <div className="flex items-center justify-between pb-4 border-b border-[#263142]">
              <h2 className="font-display text-2xl font-bold uppercase">
                {editingPlayer ? 'EDIT PLAYER' : 'ADD PLAYER'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-[#9CA3AF] hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSavePlayer} className="mt-5 space-y-4">
              {modalError && (
                <div className="p-3 rounded bg-[#EF4444]/15 border border-[#EF4444]/40 text-xs text-[#EF4444]">
                  {modalError}
                </div>
              )}
              <div>
                <label className="kpl-label">Full Name *</label>
                <input
                  type="text"
                  required
                  value={form.full_name}
                  onChange={(e) => setForm((f) => ({ ...f, full_name: e.target.value }))}
                  className="kpl-input"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="kpl-label">Team *</label>
                  <select
                    required
                    value={form.team_id}
                    onChange={(e) => setForm((f) => ({ ...f, team_id: e.target.value }))}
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
                  <label className="kpl-label">Jersey #</label>
                  <input
                    type="number"
                    min={1}
                    max={99}
                    value={form.jersey_number}
                    onChange={(e) => setForm((f) => ({ ...f, jersey_number: e.target.value }))}
                    placeholder="1-99"
                    className="kpl-input font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                <div>
                  <label className="kpl-label">Position *</label>
                  <select
                    value={form.position}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, position: e.target.value as PlayerPosition }))
                    }
                    className="kpl-input"
                  >
                    <option value="GK">GK — Goalkeeper</option>
                    <option value="DEF">DEF — Defender</option>
                    <option value="MID">MID — Midfielder</option>
                    <option value="FWD">FWD — Forward</option>
                  </select>
                </div>

                <div>
                  <label className="kpl-label">Player Photo</label>
                  <label className="kpl-btn-secondary w-full text-xs py-2.5 cursor-pointer">
                    <Upload className="w-4 h-4 text-[#B7F34A]" />
                    {uploading ? 'UPLOADING...' : 'UPLOAD PHOTO'}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {form.photo_url && (
                <div className="flex items-center justify-between p-2.5 rounded bg-[#080B10] border border-[#263142]">
                  <img src={form.photo_url} alt="Preview" className="w-10 h-10 object-cover rounded" />
                  <button
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, photo_url: '' }))}
                    className="text-xs text-[#EF4444]"
                  >
                    Remove
                  </button>
                </div>
              )}

              <div className="flex justify-end gap-3 pt-4 border-t border-[#263142]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="kpl-btn-secondary text-xs py-2"
                >
                  CANCEL
                </button>
                <button
                  type="submit"
                  disabled={saving || uploading}
                  className="kpl-btn-primary text-xs py-2"
                >
                  {saving ? 'SAVING...' : 'SAVE PLAYER'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Player Stats Modal */}
      {statsTarget && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#151D29] border border-[#263142] rounded-md p-6">
            <div className="flex items-center justify-between pb-4 border-b border-[#263142]">
              <h2 className="font-display text-2xl font-bold uppercase">
                STATS: {statsTarget.full_name}
              </h2>
              <button
                type="button"
                onClick={() => setStatsTarget(null)}
                className="text-[#9CA3AF] hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveStats} className="mt-4 space-y-4">
              {modalError && (
                <div className="p-3 rounded bg-[#EF4444]/15 border border-[#EF4444]/40 text-xs text-[#EF4444]">
                  {modalError}
                </div>
              )}
              <p className="text-xs text-[#9CA3AF]">
                Event-derived totals (from Live Match Control) are combined automatically with manual
                entries below without double-counting. Event totals: {statsTarget.stats?.event_goals ?? 0}G,{' '}
                {statsTarget.stats?.event_assists ?? 0}A, {statsTarget.stats?.event_yellow_cards ?? 0}YC,{' '}
                {statsTarget.stats?.event_red_cards ?? 0}RC.
              </p>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="kpl-label">Appearances</label>
                  <input
                    type="number"
                    min={0}
                    value={statsForm.manual_appearances}
                    onChange={(e) =>
                      setStatsForm((s) => ({
                        ...s,
                        manual_appearances: Math.max(0, Number(e.target.value)),
                      }))
                    }
                    className="kpl-input font-mono"
                  />
                </div>
                <div>
                  <label className="kpl-label">Manual Goals</label>
                  <input
                    type="number"
                    min={0}
                    value={statsForm.manual_goals}
                    onChange={(e) =>
                      setStatsForm((s) => ({
                        ...s,
                        manual_goals: Math.max(0, Number(e.target.value)),
                      }))
                    }
                    className="kpl-input font-mono"
                  />
                </div>
                <div>
                  <label className="kpl-label">Manual Assists</label>
                  <input
                    type="number"
                    min={0}
                    value={statsForm.manual_assists}
                    onChange={(e) =>
                      setStatsForm((s) => ({
                        ...s,
                        manual_assists: Math.max(0, Number(e.target.value)),
                      }))
                    }
                    className="kpl-input font-mono"
                  />
                </div>
                <div>
                  <label className="kpl-label">Manual Yellow Cards</label>
                  <input
                    type="number"
                    min={0}
                    value={statsForm.manual_yellow_cards}
                    onChange={(e) =>
                      setStatsForm((s) => ({
                        ...s,
                        manual_yellow_cards: Math.max(0, Number(e.target.value)),
                      }))
                    }
                    className="kpl-input font-mono"
                  />
                </div>
                <div>
                  <label className="kpl-label">Manual Red Cards</label>
                  <input
                    type="number"
                    min={0}
                    value={statsForm.manual_red_cards}
                    onChange={(e) =>
                      setStatsForm((s) => ({
                        ...s,
                        manual_red_cards: Math.max(0, Number(e.target.value)),
                      }))
                    }
                    className="kpl-input font-mono"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[#263142]">
                <button
                  type="button"
                  onClick={() => setStatsTarget(null)}
                  className="kpl-btn-secondary text-xs py-2"
                >
                  CANCEL
                </button>
                <button type="submit" disabled={saving} className="kpl-btn-primary text-xs py-2">
                  {saving ? 'SAVING...' : 'SAVE STATS'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete ${deleteTarget?.full_name}`}
        description="Are you sure you want to remove this player from the squad? This action is recorded in audit logs."
        confirmLabel="Delete Player"
        loading={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
