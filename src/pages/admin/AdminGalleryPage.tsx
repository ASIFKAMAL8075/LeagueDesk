import React, { useState } from 'react';
import { FolderPlus, Image as ImageIcon, Trash2, Upload, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useSeason } from '@/context/SeasonContext';
import { useGallery, useMatches, useTeams } from '@/hooks/useLeagueData';
import { supabase } from '@/lib/supabase';
import { removeStoragePaths, uploadOptimizedMedia } from '@/lib/imageOptimizer';
import { recordAuditLog } from '@/lib/auditService';
import { GalleryAlbum, GalleryCategory, GalleryImage } from '@/types/database';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';

export const AdminGalleryPage: React.FC = () => {
  const { activeSeason } = useSeason();
  const { user } = useAuth();
  const { albums, images, loading, refetch } = useGallery();
  const { teams } = useTeams();
  const { matches } = useMatches();

  const [selectedAlbumId, setSelectedAlbumId] = useState<string>('');
  const [albumModalOpen, setAlbumModalOpen] = useState(false);
  const [albumTitle, setAlbumTitle] = useState('');
  const [albumDesc, setAlbumDesc] = useState('');
  const [albumCategory, setAlbumCategory] = useState<GalleryCategory>('general');
  const [albumTeamId, setAlbumTeamId] = useState('');
  const [albumMatchId, setAlbumMatchId] = useState('');
  const [savingAlbum, setSavingAlbum] = useState(false);

  const [uploading, setUploading] = useState(false);
  const [captionPrefix, setCaptionPrefix] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  const [deleteImageTarget, setDeleteImageTarget] = useState<GalleryImage | null>(null);
  const [deleteAlbumTarget, setDeleteAlbumTarget] = useState<GalleryAlbum | null>(null);
  const [deleting, setDeleting] = useState(false);

  const activeAlbumId = selectedAlbumId || albums[0]?.id || '';
  const activeAlbum = albums.find((a) => a.id === activeAlbumId) ?? null;
  const albumImages = images.filter((img) => img.album_id === activeAlbumId);

  const handleCreateAlbum = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    if (!albumTitle.trim()) {
      setModalError('Album title is required.');
      return;
    }
    setSavingAlbum(true);
    setModalError(null);
    try {
      const { data, error: iErr } = await supabase
        .from('gallery_albums')
        .insert({
          season_id: activeSeason.id,
          title: albumTitle.trim(),
          description: albumDesc.trim() || null,
          category: albumCategory,
          team_id: albumCategory === 'team' ? albumTeamId || null : null,
          match_id: albumCategory === 'match' ? albumMatchId || null : null,
        })
        .select()
        .single();
      if (iErr) throw iErr;

      await recordAuditLog({
        seasonId: activeSeason.id,
        actorId: user?.id,
        actorEmail: user?.email,
        entityType: 'gallery_album',
        entityId: data.id,
        action: 'create',
        summary: `Created gallery album "${albumTitle.trim()}"`,
        previousData: null,
        newData: data as Record<string, unknown>,
      });

      setAlbumModalOpen(false);
      setAlbumTitle('');
      setAlbumDesc('');
      setSelectedAlbumId(data.id);
      await refetch();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to create album');
    } finally {
      setSavingAlbum(false);
    }
  };

  const handleUploadMultiple = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0 || !activeAlbum || !supabase) return;

    setUploading(true);
    setError(null);
    let firstUploadedUrl: string | null = null;
    try {
      for (const file of files) {
        const { publicUrl, storagePath } = await uploadOptimizedMedia(
          'gallery',
          file,
          `${activeSeason.slug}/${activeAlbum.id}`,
          { maxWidth: 1600, maxHeight: 1600, quality: 0.84 }
        );
        if (!firstUploadedUrl) firstUploadedUrl = publicUrl;

        const { data: imgRow, error: imgErr } = await supabase
          .from('gallery_images')
          .insert({
            season_id: activeSeason.id,
            album_id: activeAlbum.id,
            image_url: publicUrl,
            storage_path: storagePath,
            caption: captionPrefix.trim() || null,
          })
          .select()
          .single();
        if (imgErr) throw imgErr;

        await recordAuditLog({
          seasonId: activeSeason.id,
          actorId: user?.id,
          actorEmail: user?.email,
          entityType: 'gallery_image',
          entityId: imgRow.id,
          action: 'create',
          summary: `Uploaded photo to "${activeAlbum.title}"`,
          previousData: null,
          newData: imgRow as Record<string, unknown>,
        });
      }

      if (!activeAlbum.cover_image_url && firstUploadedUrl) {
        await supabase
          .from('gallery_albums')
          .update({ cover_image_url: firstUploadedUrl })
          .eq('id', activeAlbum.id);
      }

      setCaptionPrefix('');
      await refetch();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Photo upload failed');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleDeleteImage = async () => {
    if (!supabase || !deleteImageTarget) return;
    setDeleting(true);
    try {
      if (deleteImageTarget.storage_path) {
        await supabase.storage.from('gallery').remove([deleteImageTarget.storage_path]);
      }
      const { error: dErr } = await supabase
        .from('gallery_images')
        .delete()
        .eq('id', deleteImageTarget.id);
      if (dErr) throw dErr;

      await recordAuditLog({
        seasonId: activeSeason.id,
        actorId: user?.id,
        actorEmail: user?.email,
        entityType: 'gallery_image',
        entityId: deleteImageTarget.id,
        action: 'delete',
        summary: `Deleted gallery photo`,
        previousData: deleteImageTarget as unknown as Record<string, unknown>,
        newData: null,
      });

      setDeleteImageTarget(null);
      await refetch();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete photo');
      setDeleteImageTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleDeleteAlbum = async () => {
    if (!supabase || !deleteAlbumTarget) return;
    setDeleting(true);
    try {
      const pathsToRemove = images
        .filter((img) => img.album_id === deleteAlbumTarget.id && img.storage_path)
        .map((img) => img.storage_path as string);
      await removeStoragePaths('gallery', pathsToRemove);

      const { error: dErr } = await supabase
        .from('gallery_albums')
        .delete()
        .eq('id', deleteAlbumTarget.id);
      if (dErr) throw dErr;

      await recordAuditLog({
        seasonId: activeSeason.id,
        actorId: user?.id,
        actorEmail: user?.email,
        entityType: 'gallery_album',
        entityId: deleteAlbumTarget.id,
        action: 'delete',
        summary: `Deleted album "${deleteAlbumTarget.title}"`,
        previousData: deleteAlbumTarget as unknown as Record<string, unknown>,
        newData: null,
      });

      setDeleteAlbumTarget(null);
      setSelectedAlbumId('');
      await refetch();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete album');
      setDeleteAlbumTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#263142] pb-5">
        <div>
          <span className="text-xs font-display font-bold uppercase tracking-widest text-[#B7F34A]">
            {activeSeason.name} MEDIA
          </span>
          <h1 className="font-display font-extrabold text-3xl sm:text-4xl uppercase mt-1">
            GALLERY MANAGEMENT
          </h1>
        </div>

        <button
          type="button"
          onClick={() => {
            setModalError(null);
            setAlbumModalOpen(true);
          }}
          className="kpl-btn-primary text-sm py-2 px-4"
        >
          <FolderPlus className="w-4 h-4" /> NEW ALBUM
        </button>
      </div>

      {error && (
        <div className="p-4 rounded bg-[#EF4444]/10 border border-[#EF4444]/40 text-sm text-[#EF4444]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="text-sm text-[#9CA3AF]">Loading gallery...</div>
      ) : albums.length === 0 ? (
        <div className="kpl-panel p-8 text-center space-y-3">
          <ImageIcon className="w-8 h-8 text-[#263142] mx-auto" />
          <div className="font-display text-xl font-bold uppercase">NO ALBUMS CREATED YET</div>
          <p className="text-sm text-[#9CA3AF]">
            Create a Match, Team, or General album first, then upload tournament photos.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Album List */}
          <div className="lg:col-span-4 space-y-2">
            {albums.map((alb) => (
              <div
                key={alb.id}
                className={`p-4 rounded border transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                  alb.id === activeAlbumId
                    ? 'bg-[#151D29] border-[#B7F34A]'
                    : 'bg-[#111722] border-[#263142] hover:border-[#384860]'
                }`}
                onClick={() => setSelectedAlbumId(alb.id)}
              >
                <div className="min-w-0">
                  <span className="text-[10px] font-display font-bold uppercase tracking-widest text-[#B7F34A]">
                    {alb.category}
                  </span>
                  <div className="font-display font-bold text-lg uppercase text-white truncate">
                    {alb.title}
                  </div>
                  {alb.description && (
                    <div className="text-xs text-[#9CA3AF] truncate">{alb.description}</div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setDeleteAlbumTarget(alb);
                  }}
                  className="p-1.5 text-[#EF4444] hover:bg-[#EF4444]/15 rounded"
                  aria-label="Delete album"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          {/* Active Album Upload & Photos */}
          <div className="lg:col-span-8 space-y-5">
            {activeAlbum && (
              <>
                <div className="kpl-panel p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display text-2xl font-bold uppercase">
                        {activeAlbum.title}
                      </h2>
                      <p className="text-xs text-[#9CA3AF]">
                        {activeAlbum.description || 'Upload multiple optimized photos below.'}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                    <div>
                      <label className="kpl-label">Photo Caption (Optional)</label>
                      <input
                        type="text"
                        value={captionPrefix}
                        onChange={(e) => setCaptionPrefix(e.target.value)}
                        placeholder="Applied to uploaded batch..."
                        className="kpl-input"
                      />
                    </div>
                    <label className="kpl-btn-primary text-xs py-2.5 cursor-pointer">
                      <Upload className="w-4 h-4" />
                      {uploading ? 'OPTIMIZING & UPLOADING...' : 'UPLOAD MULTIPLE PHOTOS'}
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handleUploadMultiple}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                {albumImages.length > 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                    {albumImages.map((img) => (
                      <div key={img.id} className="kpl-panel overflow-hidden group relative">
                        <img
                          src={img.image_url}
                          alt={img.caption || activeAlbum.title}
                          loading="lazy"
                          className="w-full aspect-[4/3] object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => setDeleteImageTarget(img)}
                          className="absolute top-2 right-2 p-1.5 rounded bg-black/80 text-[#EF4444] hover:bg-[#EF4444] hover:text-white transition-colors"
                          aria-label="Delete photo"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                        {img.caption && (
                          <div className="p-2 text-xs text-[#9CA3AF] truncate">{img.caption}</div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="kpl-panel p-8 text-center text-sm text-[#9CA3AF]">
                    No photos in this album yet.
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* New Album Modal */}
      {albumModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#151D29] border border-[#263142] rounded-md p-6">
            <div className="flex items-center justify-between pb-4 border-b border-[#263142]">
              <h2 className="font-display text-2xl font-bold uppercase">CREATE GALLERY ALBUM</h2>
              <button
                type="button"
                onClick={() => setAlbumModalOpen(false)}
                className="text-[#9CA3AF] hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateAlbum} className="mt-4 space-y-4">
              {modalError && (
                <div className="p-3 rounded bg-[#EF4444]/15 border border-[#EF4444]/40 text-xs text-[#EF4444]">
                  {modalError}
                </div>
              )}
              <div>
                <label className="kpl-label">Album Title *</label>
                <input
                  type="text"
                  required
                  value={albumTitle}
                  onChange={(e) => setAlbumTitle(e.target.value)}
                  placeholder="e.g. Matchday 1 Highlights"
                  className="kpl-input"
                />
              </div>

              <div>
                <label className="kpl-label">Category *</label>
                <select
                  value={albumCategory}
                  onChange={(e) => setAlbumCategory(e.target.value as GalleryCategory)}
                  className="kpl-input"
                >
                  <option value="general">General Tournament</option>
                  <option value="match">Match-wise Album</option>
                  <option value="team">Team-wise Album</option>
                </select>
              </div>

              {albumCategory === 'team' && (
                <div>
                  <label className="kpl-label">Link Team</label>
                  <select
                    value={albumTeamId}
                    onChange={(e) => setAlbumTeamId(e.target.value)}
                    className="kpl-input"
                  >
                    <option value="">-- Select Team --</option>
                    {teams.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {albumCategory === 'match' && (
                <div>
                  <label className="kpl-label">Link Match</label>
                  <select
                    value={albumMatchId}
                    onChange={(e) => setAlbumMatchId(e.target.value)}
                    className="kpl-input"
                  >
                    <option value="">-- Select Match --</option>
                    {matches.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.home_team?.short_name} vs {m.away_team?.short_name} ({m.match_date})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="kpl-label">Description (Optional)</label>
                <textarea
                  rows={2}
                  value={albumDesc}
                  onChange={(e) => setAlbumDesc(e.target.value)}
                  className="kpl-input"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-[#263142]">
                <button
                  type="button"
                  onClick={() => setAlbumModalOpen(false)}
                  className="kpl-btn-secondary text-xs py-2"
                >
                  CANCEL
                </button>
                <button
                  type="submit"
                  disabled={savingAlbum}
                  className="kpl-btn-primary text-xs py-2"
                >
                  {savingAlbum ? 'CREATING...' : 'CREATE ALBUM'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteImageTarget)}
        title="Delete Photo"
        description="Remove this photo from the gallery and Supabase Storage?"
        confirmLabel="Delete Photo"
        loading={deleting}
        onConfirm={() => void handleDeleteImage()}
        onCancel={() => setDeleteImageTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(deleteAlbumTarget)}
        title={`Delete Album "${deleteAlbumTarget?.title}"`}
        description="Deleting this album will also delete all photo records inside it."
        confirmLabel="Delete Album"
        loading={deleting}
        onConfirm={() => void handleDeleteAlbum()}
        onCancel={() => setDeleteAlbumTarget(null)}
      />
    </div>
  );
};
