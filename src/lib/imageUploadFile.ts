export const UPLOAD_IMAGE_EXT = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif']);
export const MAX_UPLOAD_IMAGE_BYTES = 4 * 1024 * 1024;

export function getUploadFileExt(fileName: string) {
  return fileName.split('.').pop()?.toLowerCase() ?? '';
}

export function validateUploadImageSize(file: { size: number }, subject: string): string | null {
  if (file.size > MAX_UPLOAD_IMAGE_BYTES) {
    return `${subject} 4MB 이하만 업로드할 수 있습니다.`;
  }
  return null;
}

export function validateUploadImageFile(file: { name: string; size: number }, subject: string): string | null {
  const sizeReason = validateUploadImageSize(file, subject);
  if (sizeReason) return sizeReason;
  if (!UPLOAD_IMAGE_EXT.has(getUploadFileExt(file.name))) {
    return `${subject} png, jpg, jpeg, webp, gif만 업로드할 수 있습니다.`;
  }
  return null;
}
