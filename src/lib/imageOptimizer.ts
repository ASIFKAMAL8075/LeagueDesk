import { supabase } from '@/lib/supabase';

export interface OptimizeOptions {
  maxWidth: number;
  maxHeight: number;
  quality?: number;
}

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB
const MIME_TYPES_BY_EXTENSION: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  svg: 'image/svg+xml',
  webp: 'image/webp',
};

/**
 * Validates, resizes, and compresses image files client-side before uploading to Supabase Storage.
 * Preserves PNG transparency and SVG vector assets.
 */
export async function optimizeImageFile(
  file: File,
  options: OptimizeOptions
): Promise<{ blob: Blob; extension: string; contentType: string }> {
  const fileExtension = file.name.split('.').pop()?.toLowerCase() || '';
  const contentType = file.type || MIME_TYPES_BY_EXTENSION[fileExtension] || '';
  if (!contentType.startsWith('image/')) {
    throw new Error(`"${file.name}" is not a valid image file.`);
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error(`"${file.name}" exceeds the 15 MB upload limit.`);
  }

  const { maxWidth, maxHeight, quality = 0.85 } = options;

  if (contentType === 'image/svg+xml') {
    return { blob: file, extension: 'svg', contentType: 'image/svg+xml' };
  }

  const imageBitmap = await createImageBitmap(file);
  const ratio = Math.min(maxWidth / imageBitmap.width, maxHeight / imageBitmap.height, 1);
  const targetWidth = Math.max(1, Math.round(imageBitmap.width * ratio));
  const targetHeight = Math.max(1, Math.round(imageBitmap.height * ratio));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    imageBitmap.close();
    return { blob: file, extension: fileExtension || 'png', contentType };
  }

  ctx.drawImage(imageBitmap, 0, 0, targetWidth, targetHeight);
  imageBitmap.close();

  const isPng = contentType === 'image/png';
  const targetType = isPng ? 'image/png' : 'image/webp';
  const extension = isPng ? 'png' : 'webp';

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error('Image compression failed'));
      },
      targetType,
      quality
    );
  });

  return { blob, extension, contentType: targetType };
}

export async function uploadOptimizedMedia(
  bucket: 'team-logos' | 'player-photos' | 'gallery' | 'tournament-assets',
  file: File,
  folderPath: string,
  optimize: OptimizeOptions = { maxWidth: 1600, maxHeight: 1600, quality: 0.84 },
  onProgress?: (percentage: number) => void
): Promise<{ publicUrl: string; storagePath: string }> {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const { blob, extension, contentType } = await optimizeImageFile(file, optimize);
  const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension}`;
  const storagePath = `${folderPath}/${fileName}`.replace(/\/+/g, '/');

  if (onProgress) {
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) throw sessionError;
    if (!sessionData.session) {
      throw new Error('You must be signed in to upload tournament images.');
    }

    const storageUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
    const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
    if (!storageUrl || !anonKey) {
      throw new Error('Supabase is not configured.');
    }

    await new Promise<void>((resolve, reject) => {
      const request = new XMLHttpRequest();
      const encodedPath = storagePath.split('/').map(encodeURIComponent).join('/');
      request.open(
        'POST',
        `${storageUrl.replace(/\/+$/, '')}/storage/v1/object/${bucket}/${encodedPath}`
      );
      request.setRequestHeader('apikey', anonKey);
      request.setRequestHeader('Authorization', `Bearer ${sessionData.session.access_token}`);
      request.setRequestHeader('x-upsert', 'false');
      request.upload.addEventListener('progress', (event) => {
        if (event.lengthComputable) {
          onProgress(Math.round((event.loaded / event.total) * 100));
        }
      });
      request.addEventListener('load', () => {
        if (request.status >= 200 && request.status < 300) {
          onProgress(100);
          resolve();
          return;
        }

        let responseMessage = request.responseText;
        try {
          const response = JSON.parse(request.responseText) as {
            message?: string;
            error?: string;
            statusCode?: string;
          };
          const parsedMessage = [response.message, response.error, response.statusCode]
            .filter(Boolean)
            .join(' — ');
          if (parsedMessage) responseMessage = parsedMessage;
        } catch {
          // Keep the response body as-is when Storage does not return JSON.
        }
        reject(new Error(responseMessage || `Storage upload failed with status ${request.status}.`));
      });
      request.addEventListener('error', () => reject(new Error('Storage upload network error.')));
      request.addEventListener('timeout', () => reject(new Error('Storage upload timed out.')));
      request.timeout = 120000;
      onProgress(0);
      const body = new FormData();
      body.append('cacheControl', '3600');
      body.append('', blob);
      request.send(body);
    });
  } else {
    const { error } = await supabase.storage.from(bucket).upload(storagePath, blob, {
      contentType,
      cacheControl: '3600',
      upsert: false,
    });

    if (error) {
      throw error;
    }
  }

  const { data } = supabase.storage.from(bucket).getPublicUrl(storagePath);
  return {
    publicUrl: data.publicUrl,
    storagePath,
  };
}

export async function removeStoragePaths(
  bucket: 'team-logos' | 'player-photos' | 'gallery' | 'tournament-assets',
  paths: string[]
): Promise<void> {
  if (!supabase || paths.length === 0) return;
  await supabase.storage.from(bucket).remove(paths);
}
