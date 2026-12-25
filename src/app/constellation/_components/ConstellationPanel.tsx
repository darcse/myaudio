'use client';

/* eslint-disable @next/next/no-img-element */
import { useState } from 'react';
import Link from 'next/link';
import { Play, X } from 'lucide-react';
import { useAlbumPlayer } from '@/contexts/AlbumPlayerContext';
import { parseYoutubeTracks } from '@/lib/youtubeTracks';
import type { ConstellationAlbum, ConstellationNeighbor, ConstellationNode } from '@/lib/constellation/graph';

const SWATCH_BORDER = 'color-mix(in srgb, var(--muted) 45%, transparent)';

interface ConstellationPanelProps {
  node: ConstellationNode;
  nodes: ConstellationNode[];
  neighbors: ConstellationNeighbor[];
  onSelect: (index: number) => void;
  onClose: () => void;
}

interface AlbumCoverProps {
  url: string | null;
  fallbackColor: string;
}

function AlbumCover({ url, fallbackColor }: AlbumCoverProps) {
  const [failed, setFailed] = useState(false);
  return (
    <div
      className="aspect-square overflow-hidden rounded border"
      style={{ background: fallbackColor, borderColor: SWATCH_BORDER }}
    >
      {url && !failed ? (
        <img
          src={url}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          className="block h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : null}
    </div>
  );
}

interface PanelAlbumProps {
  item: ConstellationAlbum;
  fallbackColor: string;
}

function PanelAlbum({ item, fallbackColor }: PanelAlbumProps) {
  const { openAlbumDetail, playAlbum } = useAlbumPlayer();
  const { album } = item;
  const playlistId = album.youtube_playlist_id?.trim() ?? '';
  return (
    <li className="relative min-w-0 text-[12px] leading-snug">
      <button
        type="button"
        className="block w-full min-w-0 text-left"
        onClick={() => openAlbumDetail(album.id)}
        aria-label={`${album.album_name} 상세 열기`}
      >
        <AlbumCover
          key={album.cover_image_url ?? ''}
          url={album.cover_image_url?.trim() || null}
          fallbackColor={item.color ?? fallbackColor}
        />
        <span className="mt-1.5 line-clamp-2" style={{ color: 'var(--foreground)' }}>
          {album.album_name}
          {item.listens ? <span style={{ color: 'var(--muted)' }}> · {item.listens}회</span> : null}
        </span>
      </button>
      {playlistId ? (
        <button
          type="button"
          onClick={() =>
            playAlbum({
              id: album.id,
              albumName: album.album_name,
              artist: album.artist ?? '',
              coverImageUrl: album.cover_image_url,
              playlistId,
              country: album.country,
              cachedTracks: parseYoutubeTracks(album.youtube_tracks),
            })
          }
          className="absolute right-1 top-1 flex size-7 items-center justify-center rounded-full"
          style={{ background: 'rgba(0,0,0,0.55)' }}
          title="앨범 전체 재생"
          aria-label={`${album.album_name} 재생`}
        >
          <Play className="ml-px size-3 fill-current text-white" strokeWidth={2} />
        </button>
      ) : null}
    </li>
  );
}

export function ConstellationPanel({ node, nodes, neighbors, onSelect, onClose }: ConstellationPanelProps) {
  const genres = [node.genre1, node.genre2].filter(Boolean).join(' · ');
  return (
    <aside
      className="absolute inset-x-2.5 bottom-2.5 z-20 h-[52%] overflow-y-auto overscroll-contain rounded-2xl border p-[18px] min-[641px]:inset-x-auto min-[641px]:bottom-[70px] min-[641px]:right-3.5 min-[641px]:top-16 min-[641px]:h-auto min-[641px]:w-[330px]"
      style={{
        background: 'color-mix(in srgb, var(--card-bg) 97%, transparent)',
        borderColor: 'var(--border)',
        color: 'var(--foreground)',
      }}
      aria-label="아티스트 상세"
    >
      <button
        type="button"
        onClick={onClose}
        className="absolute right-2.5 top-2.5 flex size-9 items-center justify-center rounded-full transition-colors hover:bg-[var(--badge-bg)]"
        style={{ color: 'var(--muted)' }}
        aria-label="닫기"
      >
        <X className="size-5" strokeWidth={2} />
      </button>
      <h2 className="pr-9 text-[21px] font-semibold leading-tight tracking-tight [overflow-wrap:anywhere]">
        <Link
          href={`/artists?role=artist&artist=${encodeURIComponent(node.name)}`}
          className="hover:underline"
        >
          {node.name}
        </Link>
      </h2>
      <div className="mt-1 space-y-0.5 text-[13px]" style={{ color: 'var(--muted)' }}>
        {node.nameAlt ? <p>{node.nameAlt}</p> : null}
        {genres ? <p>{genres}</p> : null}
        {node.mood ? <p>{node.mood}</p> : null}
        <p>
          앨범 {node.albums.length}장 · {node.listens}회 들음
        </p>
      </div>

      <h3 className="mb-2 mt-5 text-[13px] font-semibold" style={{ color: 'var(--muted)' }}>
        {neighbors.length ? `이어진 아티스트 ${neighbors.length}명` : '이어진 아티스트 없음'}
      </h3>
      <ul>
        {neighbors.map(({ index, link }) => {
          const other = nodes[index];
          return (
            <li key={other.name}>
              <button
                type="button"
                onClick={() => onSelect(index)}
                className={`flex w-full items-center gap-2.5 rounded-lg px-1.5 py-[7px] text-left transition-colors hover:bg-[var(--badge-bg)] ${
                  link.weak ? 'opacity-70' : ''
                }`}
              >
                <span
                  className={`size-[22px] flex-none rounded-full border ${link.weak ? 'border-dashed' : ''}`}
                  style={{ background: other.color, borderColor: link.weak ? 'var(--muted)' : SWATCH_BORDER }}
                  aria-hidden
                />
                <span className="min-w-0 text-[14px]">
                  {other.name}
                  {link.relation ? (
                    <span className="block text-[12px] font-semibold" style={{ color: 'var(--gold)' }}>
                      {link.relation}
                    </span>
                  ) : null}
                  {link.reasons.length ? (
                    <span
                      className="block text-[12px]"
                      style={{ color: link.weak ? 'var(--muted)' : 'var(--accent)' }}
                    >
                      {link.weak ? '약한 연결 · ' : ''}
                      {link.reasons.join(', ')}
                    </span>
                  ) : null}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <h3 className="mb-2 mt-5 text-[13px] font-semibold" style={{ color: 'var(--muted)' }}>
        앨범
      </h3>
      <ul className="grid grid-cols-3 gap-2.5">
        {node.albums.map((item) => (
          <PanelAlbum key={item.album.id} item={item} fallbackColor={node.color} />
        ))}
      </ul>
    </aside>
  );
}
