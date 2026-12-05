import React, { useCallback, useEffect, useState } from 'react';
import { Eye, History, Plus, Redo2, ShieldCheck, Undo2, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useSeason } from '@/context/SeasonContext';
import { supabase } from '@/lib/supabase';
import { redoAuditAction, undoAuditAction } from '@/lib/auditService';
import { formatDateTimeRelative, slugify } from '@/lib/formatters';
import { AdminRole, AdminUser, AuditLog, SeasonStatus } from '@/types/database';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';

export const AdminSettingsPage: React.FC = () => {
  const { seasons, refreshSeasonData } = useSeason();
  const { adminProfile } = useAuth();

  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [adminUsers, setAdminUsers] = useState<AdminUser[]>([]);
  const [inspectLog, setInspectLog] = useState<AuditLog | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    type: 'undo' | 'redo';
    log: AuditLog;
  } | null>(null);
  const [processing, setProcessing] = useState(false);

  // New Season Form
  const [newSeasonName, setNewSeasonName] = useState('');
  const [newSeasonYear, setNewSeasonYear] = useState(2027);
  const [newSeasonStatus, setNewSeasonStatus] = useState<SeasonStatus>('upcoming');

  // New Admin Form
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminRole, setNewAdminRole] = useState<AdminRole>('admin');

  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!supabase) return;
    const [{ data: logs }, { data: admins }] = await Promise.all([
      supabase
        .from('audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(40),
      supabase.from('admin_users').select('*').order('created_at', { ascending: true }),
    ]);
    setAuditLogs((logs as AuditLog[]) || []);
    setAdminUsers((admins as AdminUser[]) || []);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleConfirmUndoRedo = async () => {
    if (!confirmAction) return;
    setProcessing(true);
    setError(null);
    setMessage(null);
    try {
      if (confirmAction.type === 'undo') {
        await undoAuditAction(confirmAction.log);
        setMessage(`Successfully undone: ${confirmAction.log.summary}`);
      } else {
        await redoAuditAction(confirmAction.log);
        setMessage(`Successfully redone: ${confirmAction.log.summary}`);
      }
      setConfirmAction(null);
      await Promise.all([loadData(), refreshSeasonData()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Operation failed');
      setConfirmAction(null);
    } finally {
      setProcessing(false);
    }
  };

  const handleCreateSeason = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !newSeasonName.trim()) return;
    setError(null);
    setMessage(null);
    try {
      const slug = slugify(newSeasonName);
      const { data: created, error: sErr } = await supabase
        .from('seasons')
        .insert({
          name: newSeasonName.trim().toUpperCase(),
          slug,
          year: newSeasonYear,
          is_current: false,
          status: newSeasonStatus,
        })
        .select()
        .single();
      if (sErr) throw sErr;

      await supabase.from('tournament_settings').insert({
        season_id: created.id,
        tournament_title: 'KORI PREMIER LEAGUE',
        season_name: created.name,
        year: created.year,
      });

      setNewSeasonName('');
      await refreshSeasonData();
      setMessage(`Created ${created.name} (${created.year}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create season');
    }
  };

  const handleSetCurrentSeason = async (seasonId: string) => {
    if (!supabase) return;
    setError(null);
    try {
      const { error: uErr } = await supabase.rpc('set_current_season', {
        p_season_id: seasonId,
      });
      if (uErr) throw uErr;
      await refreshSeasonData();
      setMessage('Updated current active season.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to switch current season');
    }
  };

  const isSuperAdmin = adminProfile?.role === 'super_admin';

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !newAdminEmail.trim()) return;
    if (!isSuperAdmin) {
      setError('Only Super Admins can add or modify administrator accounts.');
      return;
    }
    setError(null);
    try {
      const { error: aErr } = await supabase.from('admin_users').insert({
        email: newAdminEmail.trim().toLowerCase(),
        full_name: newAdminName.trim() || null,
        role: newAdminRole,
        is_active: true,
      });
      if (aErr) throw aErr;
      setNewAdminEmail('');
      setNewAdminName('');
      await loadData();
      setMessage('Added administrator authorization.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add administrator');
    }
  };

  const toggleAdminActive = async (adm: AdminUser) => {
    if (!supabase || adm.id === adminProfile?.id || !isSuperAdmin) return;
    const { error: uErr } = await supabase
      .from('admin_users')
      .update({ is_active: !adm.is_active })
      .eq('id', adm.id);
    if (uErr) {
      setError(uErr.message);
      return;
    }
    await loadData();
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-[#263142] pb-5">
        <span className="text-xs font-display font-bold uppercase tracking-widest text-[#B7F34A]">
          GOVERNANCE • SEASONS • UNDO / REDO
        </span>
        <h1 className="font-display font-extrabold text-3xl sm:text-4xl uppercase mt-1">
          ADMIN SETTINGS & AUDIT LOGS
        </h1>
      </div>

      {error && (
        <div className="p-4 rounded bg-[#EF4444]/10 border border-[#EF4444]/40 text-sm text-[#EF4444]">
          {error}
        </div>
      )}
      {message && (
        <div className="p-4 rounded bg-[#B7F34A]/10 border border-[#B7F34A]/40 text-sm text-[#B7F34A]">
          {message}
        </div>
      )}

      {/* UNDO / REDO & AUDIT LOGS */}
      <section className="kpl-panel p-6 space-y-4">
        <div className="flex items-center gap-2 border-b border-[#263142] pb-3">
          <History className="w-5 h-5 text-[#B7F34A]" />
          <h2 className="font-display text-2xl font-bold uppercase">
            CHANGE HISTORY (SAFE UNDO & REDO)
          </h2>
        </div>

        {auditLogs.length > 0 ? (
          <div className="divide-y divide-[#263142]">
            {auditLogs.map((log) => (
              <div
                key={log.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-[#111722] border border-[#263142] font-display font-bold text-[11px] uppercase text-[#B7F34A]">
                      {log.entity_type} • {log.action}
                    </span>
                    <span className="text-xs font-mono text-[#9CA3AF]">
                      {formatDateTimeRelative(log.created_at)}
                    </span>
                    {log.undone_at && (
                      <span className="px-2 py-0.5 rounded bg-[#F59E0B]/15 text-[#F59E0B] text-[10px] font-bold uppercase">
                        Undone
                      </span>
                    )}
                  </div>
                  <div className="text-white font-medium truncate">{log.summary}</div>
                  {log.actor_email && (
                    <div className="text-xs text-[#9CA3AF]">By {log.actor_email}</div>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setInspectLog(log)}
                    className="px-2.5 py-1.5 rounded bg-[#111722] border border-[#263142] text-xs text-[#9CA3AF] hover:text-white inline-flex items-center gap-1"
                  >
                    <Eye className="w-3.5 h-3.5" /> Diff
                  </button>

                  {log.is_undoable && !log.undone_at && (
                    <button
                      type="button"
                      onClick={() => setConfirmAction({ type: 'undo', log })}
                      className="px-2.5 py-1.5 rounded bg-[#F59E0B]/10 border border-[#F59E0B]/40 text-xs font-display font-bold uppercase text-[#F59E0B] hover:bg-[#F59E0B] hover:text-[#080B10] inline-flex items-center gap-1"
                    >
                      <Undo2 className="w-3.5 h-3.5" /> Undo
                    </button>
                  )}

                  {log.is_undoable && log.undone_at && (
                    <button
                      type="button"
                      onClick={() => setConfirmAction({ type: 'redo', log })}
                      className="px-2.5 py-1.5 rounded bg-[#B7F34A]/15 border border-[#B7F34A]/40 text-xs font-display font-bold uppercase text-[#B7F34A] hover:bg-[#B7F34A] hover:text-[#080B10] inline-flex items-center gap-1"
                    >
                      <Redo2 className="w-3.5 h-3.5" /> Redo
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-[#9CA3AF]">No administrative changes logged yet.</p>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* SEASON MANAGEMENT */}
        <section className="kpl-panel p-6 space-y-4">
          <h2 className="font-display text-2xl font-bold uppercase border-b border-[#263142] pb-2">
            SEASON MANAGEMENT
          </h2>

          <div className="space-y-2">
            {seasons.map((s) => (
              <div
                key={s.id}
                className="p-3 rounded bg-[#111722] border border-[#263142] flex items-center justify-between gap-2 text-sm"
              >
                <div>
                  <span className="font-display font-bold text-lg uppercase text-white">
                    {s.name}
                  </span>{' '}
                  <span className="font-mono text-xs text-[#9CA3AF]">({s.year})</span>
                </div>
                {s.is_current ? (
                  <span className="px-2.5 py-0.5 rounded bg-[#B7F34A] text-[#080B10] text-xs font-display font-bold uppercase">
                    CURRENT
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleSetCurrentSeason(s.id)}
                    className="kpl-btn-secondary text-xs py-1 px-2.5"
                  >
                    SET CURRENT
                  </button>
                )}
              </div>
            ))}
          </div>

          <form onSubmit={handleCreateSeason} className="pt-3 border-t border-[#263142] space-y-3">
            <div className="text-xs font-display font-bold uppercase tracking-wider text-[#9CA3AF]">
              Create New Season
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                required
                value={newSeasonName}
                onChange={(e) => setNewSeasonName(e.target.value)}
                placeholder="SEASON 3"
                className="kpl-input col-span-2"
              />
              <input
                type="number"
                required
                value={newSeasonYear}
                onChange={(e) => setNewSeasonYear(Number(e.target.value))}
                className="kpl-input font-mono"
              />
            </div>
            <div className="flex items-center gap-2">
              <select
                value={newSeasonStatus}
                onChange={(e) => setNewSeasonStatus(e.target.value as SeasonStatus)}
                className="kpl-input flex-1"
              >
                <option value="upcoming">Upcoming</option>
                <option value="active">Active</option>
                <option value="completed">Completed</option>
              </select>
              <button type="submit" className="kpl-btn-primary text-xs py-2.5">
                <Plus className="w-3.5 h-3.5" /> CREATE
              </button>
            </div>
          </form>
        </section>

        {/* ADMIN USERS */}
        <section className="kpl-panel p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-[#263142] pb-2">
            <ShieldCheck className="w-5 h-5 text-[#B7F34A]" />
            <h2 className="font-display text-2xl font-bold uppercase">AUTHORIZED ADMINS</h2>
          </div>

          <div className="space-y-2">
            {adminUsers.map((adm) => (
              <div
                key={adm.id}
                className="p-3 rounded bg-[#111722] border border-[#263142] flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-white truncate">
                    {adm.full_name || adm.email}
                  </div>
                  <div className="text-[#9CA3AF] truncate">
                    {adm.email} • {adm.role}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!isSuperAdmin || adm.id === adminProfile?.id}
                  onClick={() => void toggleAdminActive(adm)}
                  className={`px-2.5 py-1 rounded border font-display font-bold uppercase ${
                    adm.is_active
                      ? 'border-[#B7F34A]/40 text-[#B7F34A] bg-[#B7F34A]/10'
                      : 'border-[#EF4444]/40 text-[#EF4444] bg-[#EF4444]/10'
                  } disabled:opacity-60`}
                >
                  {adm.is_active ? 'ACTIVE' : 'DISABLED'}
                </button>
              </div>
            ))}
          </div>

          {isSuperAdmin ? (
            <form onSubmit={handleAddAdmin} className="pt-3 border-t border-[#263142] space-y-3">
              <div className="text-xs font-display font-bold uppercase tracking-wider text-[#9CA3AF]">
                Authorize New Admin Email
              </div>
              <input
                type="email"
                required
                value={newAdminEmail}
                onChange={(e) => setNewAdminEmail(e.target.value)}
                placeholder="official@koripremierleague.com"
                className="kpl-input"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newAdminName}
                  onChange={(e) => setNewAdminName(e.target.value)}
                  placeholder="Full Name"
                  className="kpl-input flex-1"
                />
                <select
                  value={newAdminRole}
                  onChange={(e) => setNewAdminRole(e.target.value as AdminRole)}
                  className="kpl-input w-36"
                >
                  <option value="admin">Admin</option>
                  <option value="match_operator">Match Op</option>
                  <option value="super_admin">Super Admin</option>
                </select>
                <button type="submit" className="kpl-btn-primary text-xs py-2">
                  ADD
                </button>
              </div>
            </form>
          ) : (
            <p className="pt-3 border-t border-[#263142] text-xs text-[#9CA3AF]">
              Only <strong className="text-white">Super Admins</strong> can add or deactivate
              administrator accounts.
            </p>
          )}
        </section>
      </div>

      {/* Diff Modal */}
      {inspectLog && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-3xl bg-[#151D29] border border-[#263142] rounded-md p-6 max-h-[85vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#263142]">
              <h3 className="font-display text-2xl font-bold uppercase">
                AUDIT DIFF: {inspectLog.summary}
              </h3>
              <button
                type="button"
                onClick={() => setInspectLog(null)}
                className="text-[#9CA3AF] hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <div className="font-display font-bold uppercase text-[#9CA3AF] mb-1.5">
                  PREVIOUS VALUES
                </div>
                <pre className="p-3 rounded bg-[#080B10] border border-[#263142] overflow-x-auto font-mono text-[11px] text-[#9CA3AF]">
                  {JSON.stringify(inspectLog.previous_data, null, 2)}
                </pre>
              </div>
              <div>
                <div className="font-display font-bold uppercase text-[#B7F34A] mb-1.5">
                  NEW VALUES
                </div>
                <pre className="p-3 rounded bg-[#080B10] border border-[#263142] overflow-x-auto font-mono text-[11px] text-white">
                  {JSON.stringify(inspectLog.new_data, null, 2)}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmAction)}
        title={confirmAction?.type === 'undo' ? 'Confirm Safe Undo' : 'Confirm Safe Redo'}
        description={
          confirmAction
            ? `${confirmAction.type === 'undo' ? 'Revert' : 'Reapply'} "${
                confirmAction.log.summary
              }"? Standings and statistics will automatically recalculate if applicable.`
            : ''
        }
        confirmLabel={confirmAction?.type === 'undo' ? 'Undo Action' : 'Redo Action'}
        variant="accent"
        loading={processing}
        onConfirm={() => void handleConfirmUndoRedo()}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
};
