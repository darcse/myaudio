import type { Album } from '@/app/albums/types';
import { isVariousArtistName } from '@/app/albums/utils';
import { filterAlbumsByScope } from '@/lib/catalogScope';
import { liftColor, mostColorful, validHexColors } from './colors';
import { ARTIST_RELATIONS, type ArtistRelation } from './relations';
import { SOFT_TAGS, tidyTags } from './tags';

const FALLBACK_NODE_COLOR = '#7d8a93';

export interface ConstellationAlbum {
  album: Album;
  listens: number;
  color: string | null;
}

export interface ConstellationNode {
  name: string;
  nameAlt: string | null;
  genre1: string | null;
  genre2: string | null;
  mood: string | null;
  tags: string[];
  tagShares: Record<string, number>;
  listens: number;
  radius: number;
  color: string;
  palette: string[];
  albums: ConstellationAlbum[];
}

export interface ConstellationLink {
  source: number;
  target: number;
  rawScore: number;
  score: number;
  reasons: string[];
  weak: boolean;
  relation: string | null;
}

export interface ConstellationNeighbor {
  index: number;
  link: ConstellationLink;
}

export interface ConstellationGraph {
  nodes: ConstellationNode[];
  links: ConstellationLink[];
  neighbors: ConstellationNeighbor[][];
}

interface ArtistMeta {
  artist_name: string;
  name_alt?: string | null;
}

interface ListenRow {
  album_id: number;
}

function isExcludedArtist(name: string): boolean {
  if (!name) return true;
  if (isVariousArtistName(name)) return true;
  const normalized = name.trim().toLowerCase();
  return normalized === 'v.a.' || normalized === 'v.a';
}

function isGraphAlbum(album: Album): boolean {
  if (album.genre1?.trim() === 'Playlist') return false;
  return !isExcludedArtist(album.artist?.trim() ?? '');
}

function mostFrequent(values: readonly (string | null | undefined)[]): string | null {
  const counts = new Map<string, number>();
  let best: string | null = null;
  let bestCount = 0;
  for (const raw of values) {
    const value = raw?.trim();
    if (!value) continue;
    const count = (counts.get(value) ?? 0) + 1;
    counts.set(value, count);
    if (count > bestCount) {
      bestCount = count;
      best = value;
    }
  }
  return best;
}

export function nodeRadius(listens: number): number {
  return Math.round(Math.min(44, 7 + 3.2 * Math.sqrt(listens)) * 10) / 10;
}

export function buildConstellationNodes(
  albums: readonly Album[],
  listenHistory: readonly ListenRow[],
  artistsMeta: readonly ArtistMeta[],
): ConstellationNode[] {
  const listensByAlbum = new Map<number, number>();
  for (const row of listenHistory) {
    listensByAlbum.set(row.album_id, (listensByAlbum.get(row.album_id) ?? 0) + 1);
  }
  const nameAltByArtist = new Map<string, string>();
  for (const meta of artistsMeta) {
    const alt = meta.name_alt?.trim();
    if (alt) nameAltByArtist.set(meta.artist_name.trim(), alt);
  }

  const albumsByArtist = new Map<string, ConstellationAlbum[]>();
  for (const album of filterAlbumsByScope([...albums], 'popular')) {
    if (!isGraphAlbum(album)) continue;
    const name = album.artist?.trim() ?? '';
    const list = albumsByArtist.get(name) ?? [];
    list.push({
      album,
      listens: listensByAlbum.get(album.id) ?? 0,
      color: validHexColors(album.dominant_colors)[0] ?? null,
    });
    albumsByArtist.set(name, list);
  }

  const nodes: ConstellationNode[] = [];
  for (const [name, list] of albumsByArtist) {
    const sortedAlbums = [...list].sort((a, b) => b.listens - a.listens || b.album.id - a.album.id);
    const listens = sortedAlbums.reduce((sum, item) => sum + item.listens, 0);
    const tagCounts = new Map<string, number>();
    for (const item of sortedAlbums) {
      const features = new Set([
        ...tidyTags((item.album.tags ?? []).map((tag) => tag.trim()).filter(Boolean)),
        ...tidyTags((item.album.genre2 ?? '').split('/').map((part) => part.trim()).filter(Boolean)),
      ]);
      if (features.has('Dance Pop')) features.delete('Dance');
      features.forEach((tag) => tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1));
    }
    const tagShares: Record<string, number> = {};
    tagCounts.forEach((count, tag) => {
      tagShares[tag] = count / sortedAlbums.length;
    });
    let color = FALLBACK_NODE_COLOR;
    let palette: string[] = [];
    for (const item of sortedAlbums) {
      const colors = validHexColors(item.album.dominant_colors);
      const chosen = mostColorful(colors);
      if (!chosen) continue;
      color = liftColor(chosen);
      palette = colors.filter((value) => value !== chosen).slice(0, 2);
      break;
    }
    const nameAlt = nameAltByArtist.get(name) ?? null;
    nodes.push({
      name,
      nameAlt: nameAlt && nameAlt !== name ? nameAlt : null,
      genre1: mostFrequent(sortedAlbums.map((item) => item.album.genre1)),
      genre2: mostFrequent(sortedAlbums.map((item) => item.album.genre2)),
      mood: mostFrequent(sortedAlbums.map((item) => item.album.mood_name)),
      tags: [...tagCounts.keys()],
      tagShares,
      listens,
      radius: nodeRadius(listens),
      color,
      palette,
      albums: sortedAlbums,
    });
  }
  return nodes.sort((a, b) => b.listens - a.listens);
}

interface LinkCandidate {
  other: number;
  rawScore: number;
  score: number;
  reasons: string[];
}

type LinkInputNode = Pick<
  ConstellationNode,
  'name' | 'tags' | 'tagShares' | 'genre1' | 'genre2' | 'mood' | 'listens'
>;

function pairHash(from: string, to: string): number {
  const text = `${from}\u0000${to}`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  return hash >>> 0;
}

const compareText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const sameValue = (a: string | null, b: string | null) => a !== null && a === b;
const descending = (a: number, b: number) => Math.round(b * 1e9) - Math.round(a * 1e9);

function createPairScorer(nodes: readonly LinkInputNode[], softTags: ReadonlySet<string>) {
  const documentFrequency = new Map<string, number>();
  nodes.forEach((node) => node.tags.forEach((tag) => documentFrequency.set(tag, (documentFrequency.get(tag) ?? 0) + 1)));
  const inverseFrequency = (tag: string) => {
    const frequency = documentFrequency.get(tag) ?? 1;
    return Math.log(nodes.length / frequency) * (softTags.has(tag) ? 0.5 : 1) * (frequency === 1 ? 0.5 : 1);
  };
  const weight = (node: LinkInputNode, tag: string) => inverseFrequency(tag) * (node.tagShares[tag] ?? 0);
  const norms = nodes.map(
    (node) => Math.sqrt(node.tags.reduce((sum, tag) => sum + weight(node, tag) ** 2, 0)) || 1,
  );
  const tagSets = nodes.map((node) => new Set(node.tags));
  return (i: number, j: number) => {
    const reasons = nodes[j].tags
      .filter((tag) => tagSets[i].has(tag))
      .sort((a, b) => inverseFrequency(b) - inverseFrequency(a) || compareText(a, b));
    const rawScore =
      reasons.reduce((sum, tag) => sum + weight(nodes[i], tag) * weight(nodes[j], tag), 0) / (norms[i] * norms[j]);
    const score = sameValue(nodes[i].genre1, nodes[j].genre1) ? rawScore * 1.3 : rawScore;
    return { rawScore, score, reasons };
  };
}

// 공통 태그를 드문 것일수록(1팀에만 있으면 절반) 크게 쳐서 가까운 상대를 고른다. 태그 2개 이상이고 원래 점수 0.2 이상이면 강한 연결
export function buildLinks(
  nodes: readonly LinkInputNode[],
  softTagList: readonly string[] = SOFT_TAGS,
): ConstellationLink[] {
  const softTags = new Set(softTagList);
  const scorePair = createPairScorer(nodes, softTags);
  const isStrong = (candidate: LinkCandidate) =>
    candidate.reasons.length > 1 &&
    candidate.reasons.some((tag) => !softTags.has(tag)) &&
    candidate.rawScore >= 0.2;
  const tieBreak = (self: LinkInputNode, other: LinkInputNode) =>
    (sameValue(self.genre2, other.genre2) ? 4 : 0) +
    (sameValue(self.genre1, other.genre1) ? 2 : 0) +
    (sameValue(self.mood, other.mood) ? 1 : 0);
  const byPair = (index: number, a: number, b: number) =>
    pairHash(nodes[index].name, nodes[a].name) - pairHash(nodes[index].name, nodes[b].name) ||
    compareText(nodes[a].name, nodes[b].name);

  const candidates: LinkCandidate[][] = nodes.map(() => []);
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const pair = scorePair(i, j);
      if (!pair.reasons.length) continue;
      candidates[i].push({ other: j, ...pair });
      candidates[j].push({ other: i, ...pair });
    }
  }

  const links = new Map<string, ConstellationLink>();
  const addLink = (index: number, candidate: LinkCandidate, weak: boolean) => {
    const source = Math.min(index, candidate.other);
    const target = Math.max(index, candidate.other);
    const key = `${source}-${target}`;
    const { rawScore, score, reasons } = candidate;
    if (!links.has(key)) links.set(key, { source, target, rawScore, score, reasons, weak, relation: null });
  };

  candidates.forEach((list, index) =>
    list.sort(
      (a, b) =>
        descending(a.score, b.score) ||
        tieBreak(nodes[index], nodes[b.other]) - tieBreak(nodes[index], nodes[a.other]) ||
        byPair(index, a.other, b.other),
    ),
  );
  const parents = nodes.map((_, index) => index);
  const findRoot = (index: number): number => {
    let root = index;
    while (parents[root] !== root) root = parents[root];
    parents[index] = root;
    return root;
  };
  const linked = new Set<number>();
  const addStrong = (index: number, candidate: LinkCandidate) => {
    addLink(index, candidate, false);
    linked.add(index);
    linked.add(candidate.other);
    parents[findRoot(index)] = findRoot(candidate.other);
  };
  const strong = candidates.map((list) => list.filter(isStrong));
  strong.forEach((list, index) => list.slice(0, 4).forEach((candidate) => addStrong(index, candidate)));

  // 강한 태그 연결로 나뉜 섬은 탈락한 강한 후보 중 점수가 높은 것부터 이어 붙인다
  strong
    .flatMap((list, index) =>
      list
        .filter((candidate) => nodes[index].name < nodes[candidate.other].name)
        .map((candidate) => ({ index, candidate })),
    )
    .sort(
      (a, b) =>
        descending(a.candidate.score, b.candidate.score) ||
        tieBreak(nodes[b.index], nodes[b.candidate.other]) - tieBreak(nodes[a.index], nodes[a.candidate.other]) ||
        pairHash(nodes[a.index].name, nodes[a.candidate.other].name) -
          pairHash(nodes[b.index].name, nodes[b.candidate.other].name) ||
        compareText(nodes[a.index].name, nodes[b.index].name) ||
        compareText(nodes[a.candidate.other].name, nodes[b.candidate.other].name),
    )
    .forEach(({ index, candidate }) => {
      if (findRoot(index) !== findRoot(candidate.other)) addStrong(index, candidate);
    });

  const lonely = nodes.map((_, index) => index).filter((index) => !linked.has(index));
  lonely.forEach((index) => {
    const self = nodes[index];
    const closeness = (candidate: LinkCandidate) => {
      const other = nodes[candidate.other];
      const boost = !softTags.size ? 1 : other.genre2 === self.genre2 ? 2.5 : other.genre1 === self.genre1 ? 1.7 : 1;
      return candidate.rawScore * boost;
    };
    const nearest = [...candidates[index]]
      .sort((a, b) => descending(closeness(a), closeness(b)) || byPair(index, a.other, b.other))
      .slice(0, 2);
    if (nearest.length) {
      nearest.forEach((candidate) => addLink(index, candidate, true));
      return;
    }
    const genre2 = self.genre2;
    if (!genre2) return;
    nodes
      .map((node, other) => ({ node, other }))
      .filter((item) => item.other !== index && item.node.genre2 === genre2)
      .sort((a, b) => b.node.listens - a.node.listens || byPair(index, a.other, b.other))
      .slice(0, 2)
      .forEach((item) => addLink(index, { other: item.other, rawScore: 0.1, score: 0.1, reasons: [genre2] }, true));
  });

  return [...links.values()];
}

// 이름이 정확히 같은 원끼리만 잇는다. 이미 선이 있으면 관계 문구만 붙이고 강한 연결로 올리고, 새 선은 공통 특징과 점수를 채운다
export function mergeRelationLinks(
  nodes: readonly LinkInputNode[],
  links: readonly ConstellationLink[],
  relations: readonly ArtistRelation[],
): ConstellationLink[] {
  const scorePair = createPairScorer(nodes, new Set(SOFT_TAGS));
  const indexByName = new Map(nodes.map((node, index) => [node.name, index]));
  const merged = links.map((link) => ({ ...link }));
  const linkByKey = new Map(merged.map((link) => [`${link.source}-${link.target}`, link]));
  for (const relation of relations) {
    const from = indexByName.get(relation.from);
    const to = indexByName.get(relation.to);
    if (from === undefined || to === undefined || from === to) continue;
    const source = Math.min(from, to);
    const target = Math.max(from, to);
    const key = `${source}-${target}`;
    const existing = linkByKey.get(key);
    if (existing) {
      if (existing.relation !== null) continue;
      existing.relation = relation.label;
      existing.weak = false;
      continue;
    }
    const link: ConstellationLink = { source, target, ...scorePair(source, target), weak: false, relation: relation.label };
    merged.push(link);
    linkByKey.set(key, link);
  }
  return merged;
}

export function buildNeighbors(nodeCount: number, links: readonly ConstellationLink[]): ConstellationNeighbor[][] {
  const neighbors: ConstellationNeighbor[][] = Array.from({ length: nodeCount }, () => []);
  links.forEach((link) => {
    neighbors[link.source].push({ index: link.target, link });
    neighbors[link.target].push({ index: link.source, link });
  });
  neighbors.forEach((list) =>
    list.sort(
      (a, b) =>
        Number(b.link.relation !== null) - Number(a.link.relation !== null) ||
        Number(a.link.weak) - Number(b.link.weak) ||
        b.link.score - a.link.score,
    ),
  );
  return neighbors;
}

export function buildConstellationGraph(
  albums: readonly Album[],
  listenHistory: readonly ListenRow[],
  artistsMeta: readonly ArtistMeta[],
): ConstellationGraph {
  const nodes = buildConstellationNodes(albums, listenHistory, artistsMeta);
  const links = mergeRelationLinks(nodes, buildLinks(nodes), ARTIST_RELATIONS);
  return { nodes, links, neighbors: buildNeighbors(nodes.length, links) };
}
