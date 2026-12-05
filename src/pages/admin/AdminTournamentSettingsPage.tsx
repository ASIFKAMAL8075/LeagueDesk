import React, { useEffect, useRef, useState } from 'react';
import { Save, Upload } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useSeason } from '@/context/SeasonContext';
import { supabase } from '@/lib/supabase';
import { uploadOptimizedMedia } from '@/lib/imageOptimizer';
import { recordAuditLog } from '@/lib/auditService';
import { TournamentSettings } from '@/types/database';

const TOURNAMENT_IMAGE_TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  svg: 'image/svg+xml',
  webp: 'image/webp',
};
const MAX_TOURNAMENT_IMAGE_BYTES = 5 * 1024 * 1024;
const TOURNAMENT_IMAGE_ACCEPT =
  '.png,.jpg,.jpeg,.svg,.webp,image/png,image/jpeg,image/svg+xml,image/webp';

export const AdminTournamentSettingsPage: React.FC = () => {
  const { activeSeason, settings, refreshSeasonData } = useSeason();
  const { user } = useAuth();

  const [form, setForm] = useState<TournamentSettings>(settings);
  const formRef = useRef(form);
  formRef.current = form;
  const [saving, setSaving] = useState(false);
  const [uploadingAsset, setUploadingAsset] = useState<'logo' | 'banner' | null>(null);
  const [uploadStage, setUploadStage] = useState<
    'preparing' | 'uploading' | 'saving' | null
  >(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [clearingAsset, setClearingAsset] = useState<'logo' | 'banner' | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const assetBusy = uploadingAsset !== null || clearingAsset !== null;

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const persistAssetUrl = async (kind: 'logo' | 'banner', publicUrl: string | null) => {
    if (!supabase) {
      throw new Error('Supabase is not configured.');
    }

    const column = kind === 'logo' ? 'logo_url' : 'banner_url';
    const { error: updateError } = await supabase
      .from('tournament_settings')
      .upsert(
        { season_id: activeSeason.id, [column]: publicUrl },
        { onConflict: 'season_id' }
      );
    if (updateError) throw updateError;
  };

  const handleUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    kind: 'logo' | 'banner'
  ) => {
    const input = e.currentTarget;
    const file = e.target.files?.[0];
    if (!file) return;

    input.value = '';
    setMessage(null);
    const extension = file.name.split('.').pop()?.toLowerCase() || '';
    const expectedType = TOURNAMENT_IMAGE_TYPES[extension];
    if (!expectedType || (file.type && file.type !== expectedType)) {
      setError('Choose a PNG, JPG, JPEG, SVG, or WebP image.');
      return;
    }
    if (file.size === 0) {
      setError('The selected image is empty.');
      return;
    }
    if (file.size > MAX_TOURNAMENT_IMAGE_BYTES) {
      setError('Image must be 5 MB or smaller.');
      return;
    }

    setUploadingAsset(kind);
    setUploadStage('preparing');
    setUploadProgress(null);
    setError(null);
    try {
      const { publicUrl } = await uploadOptimizedMedia(
        'tournament-assets',
        file,
        `${activeSeason.slug}/${kind}`,
        kind === 'logo'
          ? { maxWidth: 512, maxHeight: 512, quality: 0.9 }
          : { maxWidth: 1920, maxHeight: 1080, quality: 0.85 },
        (progress) => {
          setUploadStage('uploading');
          setUploadProgress(progress);
        }
      );
      setUploadStage('saving');
      await persistAssetUrl(kind, publicUrl);

      const column = kind === 'logo' ? 'logo_url' : 'banner_url';
      const formWithAsset = { ...formRef.current, [column]: publicUrl };
      setForm(formWithAsset);
      await refreshSeasonData();
      setForm(formWithAsset);
      setMessage(`${kind === 'logo' ? 'Tournament logo' : 'Stadium banner'} uploaded and saved.`);
    } catch (err) {
      setError(formatError(err, 'Asset upload failed'));
    } finally {
      setUploadingAsset(null);
      setUploadStage(null);
      setUploadProgress(null);
    }
  };

  const handleClearAsset = async (kind: 'logo' | 'banner') => {
    setClearingAsset(kind);
    setError(null);
    setMessage(null);
    try {
      await persistAssetUrl(kind, null);
      const column = kind === 'logo' ? 'logo_url' : 'banner_url';
      const formWithoutAsset = { ...formRef.current, [column]: null };
      setForm(formWithoutAsset);
      await refreshSeasonData();
      setForm(formWithoutAsset);
      setMessage(`${kind === 'logo' ? 'Tournament logo' : 'Stadium banner'} cleared.`);
    } catch (err) {
      setError(formatError(err, 'Failed to clear image'));
    } finally {
      setClearingAsset(null);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) {
      setError('Supabase is not configured.');
      return;
    }
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const payload = {
        season_id: activeSeason.id,
        tournament_title: form.tournament_title.trim(),
        season_name: form.season_name.trim(),
        year: Number(form.year),
        logo_url: form.logo_url || null,
        banner_url: form.banner_url || null,
        win_points: Number(form.win_points),
        draw_points: Number(form.draw_points),
        loss_points: Number(form.loss_points),
        qualifying_spots: Number(form.qualifying_spots),
        tie_break_order: form.tie_break_order,
        match_duration_minutes: Number(form.match_duration_minutes),
        default_venue: form.default_venue.trim(),
        prevent_duplicate_jersey: form.prevent_duplicate_jersey,
        description: form.description,
        rules_text: form.rules_text,
        format_text: form.format_text,
      };

      const { data, error: uErr } = await supabase
        .from('tournament_settings')
        .upsert(payload, { onConflict: 'season_id' })
        .select()
        .single();
      if (uErr) throw uErr;

      await recordAuditLog({
        seasonId: activeSeason.id,
        actorId: user?.id,
        actorEmail: user?.email,
        entityType: 'settings',
        entityId: data.id,
        action: 'update',
        summary: `Updated tournament settings for ${activeSeason.name}`,
        previousData: settings as unknown as Record<string, unknown>,
        newData: data as Record<string, unknown>,
      });

      await supabase.rpc('recalculate_season_standings', { p_season_id: activeSeason.id });
      await refreshSeasonData();
      setMessage('Tournament settings saved and standings recalculated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#263142] pb-5">
        <span className="text-xs font-display font-bold uppercase tracking-widest text-[#B7F34A]">
          {activeSeason.name} CONFIGURATION
        </span>
        <h1 className="font-display font-extrabold text-3xl sm:text-4xl uppercase mt-1">
          TOURNAMENT SETTINGS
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

      <form onSubmit={handleSave} className="space-y-6">
        <div className="kpl-panel p-6 space-y-4">
          <h2 className="font-display text-xl font-bold uppercase border-b border-[#263142] pb-2">
            IDENTITY & BRANDING
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="kpl-label">Tournament Title</label>
              <input
                type="text"
                required
                value={form.tournament_title}
                onChange={(e) => setForm((f) => ({ ...f, tournament_title: e.target.value }))}
                className="kpl-input"
              />
            </div>
            <div>
              <label className="kpl-label">Season Label</label>
              <input
                type="text"
                required
                value={form.season_name}
                onChange={(e) => setForm((f) => ({ ...f, season_name: e.target.value }))}
                className="kpl-input"
              />
            </div>
            <div>
              <label className="kpl-label">Year</label>
              <input
                type="number"
                required
                value={form.year}
                onChange={(e) => setForm((f) => ({ ...f, year: Number(e.target.value) }))}
                className="kpl-input font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="kpl-label">Tournament Logo</label>
              <div className="flex items-center gap-3">
                <label
                  className={`kpl-btn-secondary text-xs py-2 ${
                    assetBusy ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
                  }`}
                >
                  <Upload className="w-4 h-4 text-[#B7F34A]" />
                  {uploadingAsset === 'logo'
                    ? uploadStage === 'preparing'
                      ? 'PREPARING...'
                      : uploadStage === 'saving'
                        ? 'SAVING...'
                        : `UPLOADING${uploadProgress === null ? '...' : ` ${uploadProgress}%`}`
                    : 'UPLOAD LOGO'}
                  <input
                    type="file"
                    accept={TOURNAMENT_IMAGE_ACCEPT}
                    disabled={assetBusy}
                    onChange={(e) => void handleUpload(e, 'logo')}
                    className="hidden"
                  />
                </label>
                {form.logo_url && (
                  <button
                    type="button"
                    onClick={() => void handleClearAsset('logo')}
                    disabled={assetBusy}
                    className="text-xs text-[#EF4444] disabled:opacity-50"
                  >
                    {clearingAsset === 'logo' ? 'CLEARING...' : 'Clear Logo'}
                  </button>
                )}
              </div>
              {uploadingAsset === 'logo' && (
                <div className="mt-2" aria-live="polite">
                  <div
                    className="h-1.5 w-full overflow-hidden rounded bg-[#263142]"
                    role="progressbar"
                    aria-label="Tournament logo upload progress"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={uploadProgress ?? undefined}
                  >
                    <div
                      className={`h-full bg-[#B7F34A] transition-all ${uploadProgress === null ? 'w-1/3 animate-pulse' : ''}`}
                      style={uploadProgress === null ? undefined : { width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}
              {form.logo_url && (
                <img
                  src={form.logo_url}
                  alt="Tournament logo preview"
                  className="mt-3 h-12 w-24 object-contain"
                />
              )}
            </div>

            <div>
              <label className="kpl-label">Hero Stadium Banner</label>
              <div className="flex items-center gap-3">
                <label
                  className={`kpl-btn-secondary text-xs py-2 ${
                    assetBusy ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
                  }`}
                >
                  <Upload className="w-4 h-4 text-[#B7F34A]" />
                  {uploadingAsset === 'banner'
                    ? uploadStage === 'preparing'
                      ? 'PREPARING...'
                      : uploadStage === 'saving'
                        ? 'SAVING...'
                        : `UPLOADING${uploadProgress === null ? '...' : ` ${uploadProgress}%`}`
                    : 'UPLOAD BANNER'}
                  <input
                    type="file"
                    accept={TOURNAMENT_IMAGE_ACCEPT}
                    disabled={assetBusy}
                    onChange={(e) => void handleUpload(e, 'banner')}
                    className="hidden"
                  />
                </label>
                {form.banner_url && (
                  <button
                    type="button"
                    onClick={() => void handleClearAsset('banner')}
                    disabled={assetBusy}
                    className="text-xs text-[#EF4444] disabled:opacity-50"
                  >
                    {clearingAsset === 'banner' ? 'CLEARING...' : 'Clear Banner'}
                  </button>
                )}
              </div>
              {uploadingAsset === 'banner' && (
                <div className="mt-2" aria-live="polite">
                  <div
                    className="h-1.5 w-full overflow-hidden rounded bg-[#263142]"
                    role="progressbar"
                    aria-label="Stadium banner upload progress"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={uploadProgress ?? undefined}
                  >
                    <div
                      className={`h-full bg-[#B7F34A] transition-all ${uploadProgress === null ? 'w-1/3 animate-pulse' : ''}`}
                      style={uploadProgress === null ? undefined : { width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}
              {form.banner_url && (
                <img
                  src={form.banner_url}
                  alt="Hero stadium banner preview"
                  className="mt-3 h-24 w-full rounded border border-[#263142] bg-[#080B10] object-cover"
                />
              )}
            </div>
          </div>
        </div>

        <div className="kpl-panel p-6 space-y-4">
          <h2 className="font-display text-xl font-bold uppercase border-b border-[#263142] pb-2">
            COMPETITION & STANDINGS RULES
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
            <div>
              <label className="kpl-label">Win Points</label>
              <input
                type="number"
                value={form.win_points}
                onChange={(e) => setForm((f) => ({ ...f, win_points: Number(e.target.value) }))}
                className="kpl-input font-mono"
              />
            </div>
            <div>
              <label className="kpl-label">Draw Points</label>
              <input
                type="number"
                value={form.draw_points}
                onChange={(e) => setForm((f) => ({ ...f, draw_points: Number(e.target.value) }))}
                className="kpl-input font-mono"
              />
            </div>
            <div>
              <label className="kpl-label">Loss Points</label>
              <input
                type="number"
                value={form.loss_points}
                onChange={(e) => setForm((f) => ({ ...f, loss_points: Number(e.target.value) }))}
                className="kpl-input font-mono"
              />
            </div>
            <div>
              <label className="kpl-label">Qualifying Spots</label>
              <input
                type="number"
                min={0}
                max={5}
                value={form.qualifying_spots}
                onChange={(e) =>
                  setForm((f) => ({ ...f, qualifying_spots: Number(e.target.value) }))
                }
                className="kpl-input font-mono"
              />
            </div>
            <div>
              <label className="kpl-label">Match Min</label>
              <input
                type="number"
                min={10}
                value={form.match_duration_minutes}
                onChange={(e) =>
                  setForm((f) => ({ ...f, match_duration_minutes: Number(e.target.value) }))
                }
                className="kpl-input font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="kpl-label">Default Venue</label>
              <input
                type="text"
                value={form.default_venue}
                onChange={(e) => setForm((f) => ({ ...f, default_venue: e.target.value }))}
                className="kpl-input"
              />
            </div>
            <div>
              <label className="kpl-label">Tie-Break Order (comma separated)</label>
              <input
                type="text"
                value={form.tie_break_order.join(', ')}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    tie_break_order: e.target.value
                      .split(',')
                      .map((x) => x.trim())
                      .filter(Boolean),
                  }))
                }
                className="kpl-input font-mono text-xs"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm text-white cursor-pointer">
            <input
              type="checkbox"
              checked={form.prevent_duplicate_jersey}
              onChange={(e) =>
                setForm((f) => ({ ...f, prevent_duplicate_jersey: e.target.checked }))
              }
              className="accent-[#B7F34A]"
            />
            Prevent duplicate jersey numbers within the same team
          </label>
        </div>

        <div className="kpl-panel p-6 space-y-4">
          <h2 className="font-display text-xl font-bold uppercase border-b border-[#263142] pb-2">
            ABOUT PAGE & PUBLIC DESCRIPTIONS
          </h2>
          <div>
            <label className="kpl-label">Tournament Description</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              className="kpl-input"
            />
          </div>
          <div>
            <label className="kpl-label">Tournament Format</label>
            <textarea
              rows={3}
              value={form.format_text}
              onChange={(e) => setForm((f) => ({ ...f, format_text: e.target.value }))}
              className="kpl-input"
            />
          </div>
          <div>
            <label className="kpl-label">Competition Rules</label>
            <textarea
              rows={3}
              value={form.rules_text}
              onChange={(e) => setForm((f) => ({ ...f, rules_text: e.target.value }))}
              className="kpl-input"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving || assetBusy}
            className="kpl-btn-primary text-sm px-6"
          >
            <Save className="w-4 h-4" />
            {saving ? 'SAVING SETTINGS...' : 'SAVE TOURNAMENT SETTINGS'}
          </button>
        </div>
      </form>
    </div>
  );
};

function formatError(error: unknown, fallback: string): string {
  if (error instanceof Error) return error.message;
  if (error && typeof error === 'object' && 'message' in error) {
    const message = error.message;
    return typeof message === 'string' ? message : JSON.stringify(error);
  }
  return fallback;
}
