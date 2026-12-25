export const ALBUM_COVER_IMAGE_EXT = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif']);
export const MAX_ALBUM_COVER_BYTES = 4 * 1024 * 1024;

export function getAlbumCoverExt(fileName: string) {
  return fileName.split('.').pop()?.toLowerCase() ?? '';
}

export function validateAlbumCoverFile(file: { name: string; size: number }): string | null {
  if (file.size > MAX_ALBUM_COVER_BYTES) {
    return '커버 이미지는 4MB 이하만 업로드할 수 있습니다.';
  }
  if (!ALBUM_COVER_IMAGE_EXT.has(getAlbumCoverExt(file.name))) {
    return '커버 이미지는 png, jpg, jpeg, webp, gif만 업로드할 수 있습니다.';
  }
  return null;
}
