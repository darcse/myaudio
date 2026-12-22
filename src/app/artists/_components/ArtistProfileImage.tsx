/* eslint-disable @next/next/no-img-element */
'use client';

import { useState, type ReactNode } from 'react';

const HERO_BACKGROUND =
  'linear-gradient(110deg, color-mix(in srgb, var(--accent) 9%, var(--card-bg)), var(--card-bg))';
const SMALL_SOURCE_PX = 400;

type ArtistProfileHeroProps = {
  profileImageUrl: string | null;
  retryKey: number;
  children: ReactNode;
};

type PhotoStatus = {
  url: string;
  retryKey: number;
  failed: boolean;
  small: boolean;
};

export function ArtistProfileHero({ profileImageUrl, retryKey, children }: ArtistProfileHeroProps) {
  const url = profileImageUrl?.trim() || null;
  const [status, setStatus] = useState<PhotoStatus | null>(null);
  const current =
    url && status?.url === url && (!status.failed || status.retryKey === retryKey) ? status : null;
  const showPhoto = Boolean(url) && current?.failed !== true;
  const loaded = current != null && !current.failed;

  return (
    <div
      className="relative overflow-hidden rounded-[8px]"
      style={{ background: HERO_BACKGROUND, color: 'var(--foreground)' }}
    >
      {showPhoto && url ? (
        <img
          key={url}
          src={url}
          alt=""
          onLoad={(e) => {
            const img = e.currentTarget;
            setStatus({
              url,
              retryKey,
              failed: false,
              small: Math.min(img.naturalWidth, img.naturalHeight) < SMALL_SOURCE_PX,
            });
          }}
          onError={() => setStatus({ url, retryKey, failed: true, small: false })}
          className={`pointer-events-none absolute inset-x-0 top-0 h-60 w-full object-cover object-[50%_25%] transition-opacity duration-300 [-webkit-mask-image:linear-gradient(to_bottom,#000_35%,transparent_90%)] [mask-image:linear-gradient(to_bottom,#000_35%,transparent_90%)] @xl:left-auto @xl:h-full @xl:[-webkit-mask-image:linear-gradient(to_right,transparent,#000_60%)] @xl:[mask-image:linear-gradient(to_right,transparent,#000_60%)] ${current?.small ? '@xl:w-64' : '@xl:w-1/2'} ${loaded ? 'opacity-100' : 'opacity-0'}`}
        />
      ) : null}
      <div
        className={`relative flex flex-col px-4 pb-5 sm:px-6 ${showPhoto ? 'pt-52 @xl:min-h-[270px] @xl:justify-end @xl:pt-5' : 'pt-5'}`}
      >
        <div className="min-w-0 @xl:max-w-[58%]">{children}</div>
      </div>
    </div>
  );
}

type ArtistProfileImageFormProps = {
  profileImageUrl: string | null;
  saving: boolean;
  onSave: (profileImageUrl: string | null) => Promise<boolean>;
  onClose: () => void;
};

function normalizeUrl(value: string): string | null {
  const trimmed = value.trim();
  return trimmed || null;
}

export function ArtistProfileImageForm({
  profileImageUrl,
  saving,
  onSave,
  onClose,
}: ArtistProfileImageFormProps) {
  const [draft, setDraft] = useState(profileImageUrl?.trim() || '');

  const handleSave = async () => {
    const ok = await onSave(normalizeUrl(draft));
    if (ok) onClose();
  };

  return (
    <div className="mt-3 max-w-sm space-y-2">
      <input
        type="url"
        className="input-apple w-full px-3 py-2 text-sm"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder="프로필 이미지 URL"
        aria-label="프로필 이미지 URL"
        disabled={saving}
      />
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={saving}
          className="btn-apple btn-apple-primary px-3 py-1.5 text-xs disabled:pointer-events-none disabled:opacity-50"
        >
          저장
        </button>
        <button
          type="button"
          onClick={onClose}
          disabled={saving}
          className="btn-apple px-3 py-1.5 text-xs disabled:opacity-50"
        >
          취소
        </button>
      </div>
    </div>
  );
}
