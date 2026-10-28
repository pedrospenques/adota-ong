import { AppError } from './errors.js';

export const IMAGE_BUCKET = 'imagens';
export const MAX_IMAGE_BYTES = 2097152;
export const IMAGE_OUTPUT_TYPE = 'image/webp';
export const IMAGE_OUTPUT_EXTENSION = 'webp';
export const IMAGE_MAX_DIMENSION = 1200;
export const IMAGE_QUALITY = 0.75;

const imageError = (message) => new AppError('IMAGE_UPLOAD', message, { field: 'fotoArquivo' });
const INVALID_IMAGE_MESSAGE = 'Não foi possível processar esta imagem. Escolha outro arquivo JPG, PNG ou WEBP.';

export function imagePathFor(folder, ownerId, {
  now = Date.now,
  random = Math.random,
  extension = IMAGE_OUTPUT_EXTENSION,
} = {}) {
  const safeFolder = String(folder || '').replace(/[^a-z0-9-]/gi, '-').toLowerCase();
  const safeOwner = String(ownerId || '').replace(/[^a-z0-9-]/gi, '-').toLowerCase();
  const suffix = Math.floor(random() * 1000000).toString().padStart(6, '0');
  return `${safeFolder}/${safeOwner}/${now()}-${suffix}.${extension}`;
}

export function extensionForMimeType(type) {
  if (type === 'image/jpeg') return 'jpg';
  if (type === 'image/png') return 'png';
  return 'webp';
}

export function resolveImageUrl({
  storagePath,
  externalUrl,
  fallback = 'assets/img/placeholder-animal.svg',
  getPublicUrl,
  transform,
}) {
  if (storagePath && getPublicUrl) return getPublicUrl(storagePath, transform ? { transform } : undefined);
  try {
    const url = new URL(externalUrl);
    if (url.protocol === 'https:') return url.href;
  } catch {
    // fallback below
  }
  return fallback;
}

export function imageStoragePatch(storageColumn, externalColumn, storagePath) {
  if (!storagePath) return {};
  return {
    [storageColumn]: storagePath,
    [externalColumn]: null,
  };
}

function blobFromCanvas(canvas, type, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(imageError(INVALID_IMAGE_MESSAGE));
    }, type, quality);
  });
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(imageError(INVALID_IMAGE_MESSAGE));
    };
    img.src = url;
  });
}

function browserSupportsWebp() {
  try {
    const canvas = document.createElement('canvas');
    return canvas.toDataURL(IMAGE_OUTPUT_TYPE).startsWith(`data:${IMAGE_OUTPUT_TYPE}`);
  } catch {
    return false;
  }
}

export function selectedImageFile(form, fieldName) {
  const input = form?.elements?.[fieldName];
  return input?.files?.[0] || null;
}

export async function compressImageFile(file, {
  maxDimension = IMAGE_MAX_DIMENSION,
  outputType,
  quality = IMAGE_QUALITY,
  maxBytes = MAX_IMAGE_BYTES,
} = {}) {
  if (!file) return null;
  if (!file.type?.startsWith('image/')) {
    throw imageError(INVALID_IMAGE_MESSAGE);
  }

  const img = await loadImage(file);
  const scale = Math.min(1, maxDimension / Math.max(img.naturalWidth, img.naturalHeight));
  const width = Math.max(1, Math.round(img.naturalWidth * scale));
  const height = Math.max(1, Math.round(img.naturalHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw imageError(INVALID_IMAGE_MESSAGE);
  context.drawImage(img, 0, 0, width, height);

  const finalOutputType = outputType || (browserSupportsWebp() ? IMAGE_OUTPUT_TYPE : 'image/jpeg');
  const blob = await blobFromCanvas(canvas, finalOutputType, quality);
  if (blob.size > maxBytes) {
    throw imageError('A imagem ficou muito grande. Escolha uma imagem menor que 2 MB.');
  }
  return blob;
}

export async function uploadImageFile({ supabase, file, folder, ownerId }) {
  if (!file) return '';
  const blob = await compressImageFile(file);
  const path = imagePathFor(folder, ownerId, { extension: extensionForMimeType(blob.type) });
  const { error } = await supabase.storage.from(IMAGE_BUCKET).upload(path, blob, {
    contentType: blob.type || IMAGE_OUTPUT_TYPE,
    cacheControl: '31536000',
    upsert: true,
  });
  if (error) throw imageError('A imagem não pôde ser enviada. Tente novamente.');
  return path;
}

export async function removeImageFile({ supabase, storagePath }) {
  if (!storagePath) return;
  const { error } = await supabase.storage.from(IMAGE_BUCKET).remove([storagePath]);
  if (error) throw error;
}
