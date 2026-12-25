'use client';

import { useLayoutEffect, useRef } from 'react';
import type { ChangeEvent, Dispatch, SetStateAction } from 'react';
import { toast } from 'sonner';
import { validateUploadImageFile } from '@/lib/imageUploadFile';
import { uploadAlbumCoverImage } from './actions';
import type { AlbumFormData } from './types';

export function useAlbumCoverUpload(
  setFormData: Dispatch<SetStateAction<AlbumFormData>>,
  formTarget: unknown,
) {
  const generationRef = useRef(0);
  const latestSeqRef = useRef(0);
  const appliedSeqRef = useRef(0);

  useLayoutEffect(
    () => () => {
      generationRef.current += 1;
    },
    [formTarget],
  );

  return async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const invalidReason = validateUploadImageFile(file, '커버 이미지는');
    if (invalidReason) {
      toast.error(invalidReason);
      return;
    }
    const generation = generationRef.current;
    const seq = ++latestSeqRef.current;
    const toastId = toast.loading('커버 이미지를 올리는 중…');
    try {
      const url = await uploadAlbumCoverImage(file);
      if (generation !== generationRef.current || seq < appliedSeqRef.current) {
        toast.dismiss(toastId);
        return;
      }
      appliedSeqRef.current = seq;
      setFormData((prev) => ({ ...prev, cover_image_url: url }));
      toast.success('커버 이미지를 올렸습니다.', { id: toastId });
    } catch (error) {
      if (generation !== generationRef.current) {
        toast.dismiss(toastId);
        return;
      }
      toast.error(error instanceof Error ? error.message : '커버 이미지를 올리지 못했습니다.', { id: toastId });
    }
  };
}
