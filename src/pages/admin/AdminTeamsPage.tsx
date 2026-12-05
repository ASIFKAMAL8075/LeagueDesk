import React, { useState } from 'react';
import { Edit2, Plus, Trash2, Upload, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useSeason } from '@/context/SeasonContext';
import { useTeams } from '@/hooks/useLeagueData';
import { supabase } from '@/lib/supabase';
import { uploadOptimizedMedia } from '@/lib/imageOptimizer';
import { recordAuditLog } from '@/lib/auditService';
import { slugify } from '@/lib/formatters';
import { Team } from '@/types/database';
import { TeamBadge } from '@/components/ui/TeamBadge';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';

interface TeamFormState {
  name: string;
  short_name: string;
  primary_color: string;
  manager_name: string;
  captain_name: string;
  logo_url: string;
}

const EMPTY_FORM: TeamFormState = {
  name: '',
  short_name: '',
  primary_color: '#B7F34A',
  manager_name: '',
  captain_name: '',
  logo_url: '',
};

export const AdminTeamsPage: React.FC = () => {
  const { activeSeason } = useSeason();
  const { user } = useAuth();
  const { teams, loading, refetch } = useTeams();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTeam, setEditingTeam] = useState<Team | null>(null);
  const [form, setForm] = useState<TeamFormState>(EMPTY_FORM);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Team | null>(null);
  const [deleting, setDeleting] = useState(false);

  const openCreate = () => {
    setEditingTeam(null);
    setForm(EMPTY_FORM);
    setModalError(null);
    setModalOpen(true);
  };

  const openEdit = (team: Team) => {
    setEditingTeam(team);
    setForm({
      name: team.name,
      short_name: team.short_name,
      primary_color: team.primary_color,
      manager_name: team.manager_name || '',
      captain_name: team.captain_name || '',
      logo_url: team.logo_url || '',
    });
    setModalError(null);
    setModalOpen(true);
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setModalError(null);
    try {
      const { publicUrl } = await uploadOptimizedMedia(
        'team-logos',
        file,
        `${activeSeason.slug}`,
        { maxWidth: 512, maxHeight: 512, quality: 0.9 }
      );
      setForm((f) => ({ ...f, logo_url: publicUrl }));
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Logo upload failed');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setModalError(null);
    const trimmedName = form.name.trim().toUpperCase();
    const trimmedShort =
      form.short_name.trim().toUpperCase() || trimmedName.replace(/\bFC\b/g, '').trim().slice(0, 3);

    if (!trimmedName) {
      setModalError('Team name is required.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        season_id: activeSeason.id,
        name: trimmedName,
        short_name: trimmedShort,
        slug: slugify(trimmedName),
        primary_color: form.primary_color,
        manager_name: form.manager_name.trim() || null,
        captain_name: form.captain_name.trim() || null,
        logo_url: form.logo_url.trim() || null,
      };

      if (editingTeam) {
        const { data, error: uErr } = await supabase
          .from('teams')
          .update(payload)
          .eq('id', editingTeam.id)
          .select()
          .single();
        if (uErr) throw uErr;

        await recordAuditLog({
          seasonId: activeSeason.id,
          actorId: user?.id,
          actorEmail: user?.email,
          entityType: 'team',
          entityId: editingTeam.id,
          action: 'update',
          summary: `Updated team ${trimmedName}`,
          previousData: editingTeam as unknown as Record<string, unknown>,
          newData: data as Record<string, unknown>,
        });
      } else {
        const { data, error: iErr } = await supabase
          .from('teams')
          .insert(payload)
          .select()
          .single();
        if (iErr) throw iErr;

        await recordAuditLog({
          seasonId: activeSeason.id,
          actorId: user?.id,
          actorEmail: user?.email,
          entityType: 'team',
          entityId: data.id,
          action: 'create',
          summary: `Created team ${trimmedName}`,
          previousData: null,
          newData: data as Record<string, unknown>,
        });
      }

      setModalOpen(false);
      await refetch();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to save team');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !supabase) return;
    setDeleting(true);
    setError(null);
    try {
      const { error: dErr } = await supabase.from('teams').delete().eq('id', deleteTarget.id);
      if (dErr) throw dErr;

      await recordAuditLog({
        seasonId: activeSeason.id,
        actorId: user?.id,
        actorEmail: user?.email,
        entityType: 'team',
        entityId: deleteTarget.id,
        action: 'delete',
        summary: `Deleted team ${deleteTarget.name}`,
        previousData: deleteTarget as unknown as Record<string, unknown>,
        newData: null,
      });

      setDeleteTarget(null);
      await refetch();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Cannot delete team if matches reference it. Cancel or remove its fixtures first.'
      );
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
            {activeSeason.name} CLUBS
          </span>
          <h1 className="font-display font-extrabold text-3xl sm:text-4xl uppercase mt-1">
            TEAM MANAGEMENT
          </h1>
        </div>
        <button type="button" onClick={openCreate} className="kpl-btn-primary text-sm py-2 px-4">
          <Plus className="w-4 h-4" /> ADD TEAM
        </button>
      </div>

      {error && (
        <div className="p-4 rounded bg-[#EF4444]/10 border border-[#EF4444]/40 text-sm text-[#EF4444]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="text-sm text-[#9CA3AF]">Loading teams...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {teams.map((team) => (
            <div key={team.id} className="kpl-panel overflow-hidden flex flex-col">
              <div className="h-1.5 w-full" style={{ backgroundColor: team.primary_color }} />
              <div className="p-5 flex-1 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <TeamBadge team={team} size="md" />
                    <div>
                      <h3 className="font-display font-bold text-xl uppercase text-white">
                        {team.name}
                      </h3>
                      <span className="text-xs font-mono text-[#9CA3AF]">
                        {team.short_name} • {team.primary_color}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5 text-xs text-[#9CA3AF] border-t border-[#263142] pt-3">
                  <div className="flex justify-between">
                    <span>Manager</span>
                    <span className="text-white">{team.manager_name || 'Not assigned'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Captain</span>
                    <span className="text-white">{team.captain_name || 'Not assigned'}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => openEdit(team)}
                    className="flex-1 kpl-btn-secondary text-xs py-2"
                  >
                    <Edit2 className="w-3.5 h-3.5" /> EDIT
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(team)}
                    className="kpl-btn-danger py-2 px-3"
                    aria-label={`Delete ${team.name}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-[#151D29] border border-[#263142] rounded-md p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-[#263142]">
              <h2 className="font-display text-2xl font-bold uppercase">
                {editingTeam ? `EDIT ${editingTeam.name}` : 'ADD NEW TEAM'}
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
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="kpl-label">Team Name *</label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    placeholder="e.g. LARCO FC"
                    className="kpl-input"
                  />
                </div>
                <div>
                  <label className="kpl-label">Short Code *</label>
                  <input
                    type="text"
                    maxLength={4}
                    required
                    value={form.short_name}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, short_name: e.target.value.toUpperCase() }))
                    }
                    placeholder="LAR"
                    className="kpl-input uppercase font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="kpl-label">Manager Name</label>
                  <input
                    type="text"
                    value={form.manager_name}
                    onChange={(e) => setForm((f) => ({ ...f, manager_name: e.target.value }))}
                    placeholder="Optional"
                    className="kpl-input"
                  />
                </div>
                <div>
                  <label className="kpl-label">Captain Name</label>
                  <input
                    type="text"
                    value={form.captain_name}
                    onChange={(e) => setForm((f) => ({ ...f, captain_name: e.target.value }))}
                    placeholder="Optional"
                    className="kpl-input"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                <div>
                  <label className="kpl-label">Team Color</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={form.primary_color}
                      onChange={(e) => setForm((f) => ({ ...f, primary_color: e.target.value }))}
                      className="w-11 h-10 bg-[#080B10] border border-[#263142] rounded cursor-pointer p-1"
                    />
                    <input
                      type="text"
                      value={form.primary_color}
                      onChange={(e) => setForm((f) => ({ ...f, primary_color: e.target.value }))}
                      className="kpl-input font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="kpl-label">Upload Logo</label>
                  <label className="kpl-btn-secondary w-full text-xs py-2.5 cursor-pointer">
                    <Upload className="w-4 h-4 text-[#B7F34A]" />
                    {uploading ? 'UPLOADING...' : 'UPLOAD LOGO'}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleLogoUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {form.logo_url && (
                <div className="flex items-center justify-between p-3 rounded bg-[#080B10] border border-[#263142]">
                  <div className="flex items-center gap-3">
                    <img src={form.logo_url} alt="Logo preview" className="w-10 h-10 object-contain" />
                    <span className="text-xs text-[#9CA3AF]">Official logo ready</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, logo_url: '' }))}
                    className="text-xs text-[#EF4444] hover:underline"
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
                  {saving ? 'SAVING...' : 'SAVE TEAM'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete ${deleteTarget?.name}`}
        description="Deleting this team will remove its squad players and standings entry. If fixtures reference this team, delete or reassign those fixtures first."
        confirmLabel="Delete Team"
        loading={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
