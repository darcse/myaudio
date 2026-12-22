'use client';

import { Heart } from 'lucide-react';

type ArtistFavoriteToggleProps = {
  favorite: boolean;
  saving: boolean;
  onToggle: () => void;
};

export function ArtistFavoriteToggle({ favorite, saving, onToggle }: ArtistFavoriteToggleProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={saving}
      className="shrink-0 rounded-lg p-1 transition-opacity hover:opacity-100 disabled:opacity-60"
      style={{
        color: favorite ? 'var(--accent)' : undefined,
        opacity: favorite ? 1 : 0.6,
      }}
      title="Favorite"
      aria-label="Favorite"
      aria-pressed={favorite}
    >
      <Heart className="size-4" strokeWidth={2} fill={favorite ? 'currentColor' : 'none'} />
    </button>
  );
}
