import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Image as ImageIcon, X } from 'lucide-react';
import { useSeason } from '@/context/SeasonContext';
import { useGallery } from '@/hooks/useLeagueData';
import { SkeletonBlock } from '@/components/ui/LoadingSkeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { GalleryCategory } from '@/types/database';

export const GalleryPage: React.FC = () => {
  const { activeSeason, settings } = useSeason();
  const { albums, images, loading, error } = useGallery();

  const [categoryFilter, setCategoryFilter] = useState<'all' | GalleryCategory>('all');
  const [selectedAlbumId, setSelectedAlbumId] = useState<string>('all');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const visibleAlbums = useMemo(() => {
    if (categoryFilter === 'all') return albums;
    return albums.filter((a) => a.category === categoryFilter);
  }, [albums, categoryFilter]);

  const visibleImages = useMemo(() => {
    const allowedAlbumIds = new Set(visibleAlbums.map((a) => a.id));
    return images.filter((img) => {
      if (!allowedAlbumIds.has(img.album_id)) return false;
      if (selectedAlbumId !== 'all' && img.album_id !== selectedAlbumId) return false;
      return true;
    });
  }, [images, visibleAlbums, selectedAlbumId]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIndex(null);
      if (e.key === 'ArrowRight') {
        setLightboxIndex((idx) =>
          idx === null ? null : (idx + 1) % Math.max(1, visibleImages.length)
        );
      }
      if (e.key === 'ArrowLeft') {
        setLightboxIndex((idx) =>
          idx === null
            ? null
            : (idx - 1 + visibleImages.length) % Math.max(1, visibleImages.length)
        );
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxIndex, visibleImages.length]);

  const activePhoto = lightboxIndex !== null ? visibleImages[lightboxIndex] : null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#263142] pb-6">
        <div>
          <span className="text-xs font-display font-bold uppercase tracking-widest text-[#B7F34A]">
            {settings.tournament_title} • {activeSeason.name}
          </span>
          <h1 className="font-display font-extrabold text-4xl sm:text-5xl uppercase tracking-tight mt-1">
            TOURNAMENT GALLERY
          </h1>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'all', label: 'All Albums' },
              { id: 'match', label: 'Match Albums' },
              { id: 'team', label: 'Team Albums' },
              { id: 'general', label: 'General' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setCategoryFilter(tab.id);
                setSelectedAlbumId('all');
              }}
              className={`px-3.5 py-1.5 rounded text-xs font-display font-bold uppercase tracking-wider border transition-colors ${
                categoryFilter === tab.id
                  ? 'bg-[#B7F34A] text-[#080B10] border-[#B7F34A]'
                  : 'bg-[#151D29] text-[#9CA3AF] border-[#263142] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {visibleAlbums.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedAlbumId('all')}
            className={`px-3 py-1 rounded text-xs font-medium border ${
              selectedAlbumId === 'all'
                ? 'border-[#B7F34A] text-[#B7F34A] bg-[#B7F34A]/10'
                : 'border-[#263142] text-[#9CA3AF] bg-[#111722] hover:text-white'
            }`}
          >
            All ({images.length})
          </button>
          {visibleAlbums.map((alb) => (
            <button
              key={alb.id}
              type="button"
              onClick={() => setSelectedAlbumId(alb.id)}
              className={`px-3 py-1 rounded text-xs font-medium border ${
                selectedAlbumId === alb.id
                  ? 'border-[#B7F34A] text-[#B7F34A] bg-[#B7F34A]/10'
                  : 'border-[#263142] text-[#9CA3AF] bg-[#111722] hover:text-white'
              }`}
            >
              {alb.title}
            </button>
          ))}
        </div>
      )}

      {error && (
        <div className="p-4 rounded bg-[#EF4444]/10 border border-[#EF4444]/40 text-sm text-[#EF4444]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <SkeletonBlock key={i} className="aspect-[4/3]" />
          ))}
        </div>
      ) : visibleImages.length > 0 ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {visibleImages.map((img, idx) => (
            <button
              key={img.id}
              type="button"
              onClick={() => setLightboxIndex(idx)}
              className="group relative aspect-[4/3] kpl-panel overflow-hidden text-left focus:outline-none focus:ring-2 focus:ring-[#B7F34A]"
            >
              <img
                src={img.image_url}
                alt={img.caption || img.album?.title || 'Tournament photo'}
                loading="lazy"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
              {(img.caption || img.album?.title) && (
                <div className="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-black/90 via-black/50 to-transparent">
                  <div className="text-xs font-medium text-white truncate">
                    {img.caption || img.album?.title}
                  </div>
                </div>
              )}
            </button>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={ImageIcon}
          title="No Gallery Photos Yet"
          description="Match-wise and team-wise photo albums for this season will appear here once uploaded by tournament organizers."
        />
      )}

      {/* Lightbox Modal */}
      {activePhoto && (
        <div
          className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxIndex(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxIndex(null)}
            className="absolute top-4 right-4 p-2 rounded bg-[#151D29] border border-[#263142] text-white hover:border-[#B7F34A]"
            aria-label="Close lightbox"
          >
            <X className="w-5 h-5" />
          </button>

          {visibleImages.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIndex(
                    (idx) =>
                      ((idx ?? 0) - 1 + visibleImages.length) % visibleImages.length
                  );
                }}
                className="absolute left-4 p-2.5 rounded bg-[#151D29]/90 border border-[#263142] text-white hover:border-[#B7F34A]"
                aria-label="Previous photo"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIndex((idx) => ((idx ?? 0) + 1) % visibleImages.length);
                }}
                className="absolute right-4 p-2.5 rounded bg-[#151D29]/90 border border-[#263142] text-white hover:border-[#B7F34A]"
                aria-label="Next photo"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            </>
          )}

          <div
            className="max-w-5xl max-h-[85vh] flex flex-col items-center"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={activePhoto.image_url}
              alt={activePhoto.caption || 'Gallery photo'}
              className="max-h-[75vh] w-auto object-contain rounded border border-[#263142]"
            />
            {(activePhoto.caption || activePhoto.album?.title) && (
              <div className="mt-3 text-center">
                {activePhoto.album?.title && (
                  <div className="text-xs font-display font-bold uppercase tracking-wider text-[#B7F34A]">
                    {activePhoto.album.title}
                  </div>
                )}
                {activePhoto.caption && (
                  <p className="text-sm text-white mt-0.5">{activePhoto.caption}</p>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
