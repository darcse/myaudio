'use client';

import type { Album } from '@/app/albums/types';
import type { GearListenHistoryRow, GearSummary } from '@/app/albums/stats/albumListenStats';

export type ListenStatsSnapshot = {
  userId: string;
  albums: Album[];
  historyRows: GearListenHistoryRow[];
  artistProfileUrls: Record<string, string | null>;
  gearById: Map<number, GearSummary>;
};

let snapshot: ListenStatsSnapshot | null = null;
let generation = 0;

// album.id는 재사용되지 않으므로 지우지 않는다.
const deletedAlbumIds = new Set<number>();

export function filterDeletedListenStatsAlbums(albums: Album[]): Album[] {
  if (deletedAlbumIds.size === 0) return albums;
  return albums.filter((album) => !deletedAlbumIds.has(album.id));
}

export function filterDeletedListenStatsHistory<T extends { album_id: number | null }>(rows: T[]): T[] {
  if (deletedAlbumIds.size === 0) return rows;
  return rows.filter((row) => row.album_id == null || !deletedAlbumIds.has(row.album_id));
}

export function hasListenStatsSnapshot(): boolean {
  return snapshot != null;
}

export function readListenStatsSnapshot(userId: string | null): ListenStatsSnapshot | null {
  if (userId == null || !snapshot || snapshot.userId !== userId) return null;
  return {
    ...snapshot,
    albums: filterDeletedListenStatsAlbums(snapshot.albums),
    historyRows: filterDeletedListenStatsHistory(snapshot.historyRows),
  };
}

export function writeListenStatsSnapshot(next: ListenStatsSnapshot) {
  snapshot = next;
}

export function patchListenStatsSnapshot(
  userId: string | null,
  updater: (current: ListenStatsSnapshot) => ListenStatsSnapshot,
) {
  if (userId == null || !snapshot || snapshot.userId !== userId) return;
  snapshot = updater(snapshot);
}

export function markListenStatsAlbumDeleted(albumId: number) {
  deletedAlbumIds.add(albumId);
  if (!snapshot) return;
  snapshot = {
    ...snapshot,
    albums: snapshot.albums.filter((album) => album.id !== albumId),
    historyRows: snapshot.historyRows.filter((row) => row.album_id !== albumId),
  };
}

export function clearListenStatsSnapshot() {
  snapshot = null;
  generation += 1;
}

export function getListenStatsGeneration(): number {
  return generation;
}
