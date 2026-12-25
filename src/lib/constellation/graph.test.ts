import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Album } from '@/app/albums/types';
import { buildConstellationGraph, buildLinks, mergeRelationLinks, type ConstellationLink } from './graph';

interface TestNode {
  name: string;
  tags: string[];
  tagShares: Record<string, number>;
  genre1: string | null;
  genre2: string | null;
  mood: string | null;
  listens: number;
}

function node(name: string, shares: Record<string, number>): TestNode {
  return { name, tags: Object.keys(shares), tagShares: shares, genre1: null, genre2: null, mood: null, listens: 0 };
}

function full(name: string, tags: string[]): TestNode {
  return node(name, Object.fromEntries(tags.map((tag) => [tag, 1])));
}

function linkKeys(nodes: readonly { name: string }[], links: readonly ConstellationLink[]): string[] {
  return links
    .map((link) => {
      const names = [nodes[link.source].name, nodes[link.target].name].sort();
      return `${names.join('|')}|${link.weak ? 'weak' : 'strong'}|${link.reasons.join(',')}|${link.relation ?? ''}`;
    })
    .sort();
}

function findLink(nodes: readonly { name: string }[], links: readonly ConstellationLink[], a: string, b: string) {
  return links.find((link) => {
    const names = [nodes[link.source].name, nodes[link.target].name];
    return names.includes(a) && names.includes(b);
  });
}

function album(id: number, artist: string, tags: string[], genre1: string, genre2: string, mood: string): Album {
  return { id, artist, tags, genre1, genre2, mood_name: mood, album_name: `${artist} ${id}` } as Album;
}

test('노드 순서나 앨범 순서를 뒤집어도 링크가 같다', () => {
  const albums: Album[] = [];
  let id = 1;
  const addArtist = (artist: string, tags: string[], genre1: string, genre2: string) => {
    albums.push(album(id++, artist, tags, genre1, genre2, 'Calm'));
    albums.push(album(id++, artist, tags, genre1 === 'Rock' ? 'Alternative' : 'Hard Rock', `${genre2} Revival`, 'Dark'));
  };
  ['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7'].forEach((name) =>
    addArtist(name, ['Shoegaze', 'Dream Pop', 'Noise Pop'], 'Rock', 'Shoegaze'),
  );
  ['Exodus', 'Slayer', 'B3', 'B4', 'B5', 'B6', 'B7'].forEach((name) =>
    addArtist(name, ['Thrash Metal', 'Speed Metal', 'Heavy'], 'Metal', 'Thrash'),
  );
  addArtist('Lone', ['Shoegaze'], 'Rock', 'Indie');
  addArtist('Bare', [], 'Metal', 'Thrash');

  const forward = buildConstellationGraph(albums, [], []);
  const backward = buildConstellationGraph([...albums].reverse(), [], []);
  assert.notDeepEqual(
    forward.nodes.map((item) => item.name),
    backward.nodes.map((item) => item.name),
  );
  const representative = (nodes: typeof forward.nodes) =>
    Object.fromEntries(nodes.map((item) => [item.name, [item.genre1, item.genre2, item.mood]]));
  assert.deepEqual(representative(backward.nodes), representative(forward.nodes));
  assert.deepEqual(linkKeys(backward.nodes, backward.links), linkKeys(forward.nodes, forward.links));
  assert.ok(findLink(forward.nodes, forward.links, 'Exodus', 'Slayer')?.relation);
});

function addShares(target: TestNode, shares: Record<string, number>) {
  target.tags.push(...Object.keys(shares));
  Object.assign(target.tagShares, shares);
}

test('상위 4개에서 탈락한 강한 후보 중 점수가 높은 것 하나만 떨어진 두 섬을 잇는다', () => {
  const left = ['X1', 'X2', 'X3', 'X4', 'X5'].map((name) => full(name, ['a', 'b', 'c', 'd']));
  const right = ['Y1', 'Y2', 'Y3', 'Y4', 'Y5'].map((name) => full(name, ['e', 'f', 'g', 'h']));
  // X1-Y1(약 0.25)이 X2-Y2(약 0.34)보다 쌍 해시가 작아서 점수로 고르지 않으면 X1-Y1이 먼저 온다
  addShares(left[0], { p: 0.4, q: 0.4 });
  addShares(right[0], { p: 0.4, q: 0.4 });
  addShares(left[1], { m: 0.5, n: 0.5 });
  addShares(right[1], { m: 0.5, n: 0.5 });
  const nodes = [...left, ...right, full('Z1', ['z', 'w']), full('Z2', ['z', 'w'])];

  const links = buildLinks(nodes);
  const high = findLink(nodes, links, 'X2', 'Y2');
  assert.ok(high);
  assert.equal(high.weak, false);
  assert.deepEqual([...high.reasons].sort(), ['m', 'n']);
  assert.ok(high.rawScore > 0.3);
  const fromX2 = links.filter((link) => [link.source, link.target].includes(1) && !link.weak);
  assert.equal(fromX2.length, 5);

  const crossing = links.filter((link) => nodes[link.source].name[0] !== nodes[link.target].name[0]);
  assert.equal(crossing.length, 1);
  assert.equal(findLink(nodes, links, 'X1', 'Y1'), undefined);
});

test('공통 특징이 2개여도 원래 점수가 0.2 미만이면 강한 연결이 아니다', () => {
  const own = (prefix: string) => Array.from({ length: 10 }, (_, i) => `${prefix}${i}`);
  const nodes = [
    full('A', ['s1', 's2', ...own('a')]),
    full('B', ['s1', 's2', ...own('b')]),
    full('C', ['c1', 'c2']),
    full('D', ['c1', 'c2']),
  ];
  const link = findLink(nodes, buildLinks(nodes, []), 'A', 'B');
  assert.ok(link);
  assert.deepEqual(link.reasons, ['s1', 's2']);
  assert.ok(link.rawScore > 0.1 && link.rawScore < 0.2);
  assert.equal(link.weak, true);
});

test('강한 후보가 없는 섬은 이어지지 않는다', () => {
  const left = ['X1', 'X2', 'X3'].map((name) => full(name, ['a', 'b']));
  const right = ['Y1', 'Y2', 'Y3'].map((name) => full(name, ['e', 'f']));
  left[0].tags.push('m');
  left[0].tagShares.m = 1;
  right[0].tags.push('m');
  right[0].tagShares.m = 1;
  const nodes = [...left, ...right];

  const links = buildLinks(nodes);
  assert.equal(findLink(nodes, links, 'X1', 'Y1'), undefined);
  const crossing = links.filter(
    (link) => nodes[link.source].name[0] !== nodes[link.target].name[0],
  );
  assert.deepEqual(crossing, []);
});

test('태그 선이 없던 인맥 쌍의 새 선에 공통 특징이 들어가고, 없으면 빈 배열이다', () => {
  const nodes = [full('A', ['t1', 't2', 's']), full('B', ['t1', 't2']), full('C', ['u1', 'u2', 's']), full('D', ['u1', 'u2'])];
  const links = buildLinks(nodes);
  assert.equal(findLink(nodes, links, 'A', 'C'), undefined);
  assert.equal(findLink(nodes, links, 'A', 'D'), undefined);

  const merged = mergeRelationLinks(nodes, links, [
    { from: 'A', to: 'C', type: 'member', label: '멤버' },
    { from: 'A', to: 'D', type: 'credit', label: '크레딧' },
  ]);
  const shared = findLink(nodes, merged, 'A', 'C');
  assert.ok(shared);
  assert.deepEqual(shared.reasons, ['s']);
  assert.ok(shared.rawScore > 0);
  assert.ok(shared.score > 0);
  assert.equal(shared.weak, false);

  const none = findLink(nodes, merged, 'A', 'D');
  assert.ok(none);
  assert.deepEqual(none.reasons, []);
  assert.equal(none.rawScore, 0);
  assert.equal(none.score, 0);
});

test('1팀에만 있는 특징의 가중치가 절반이다', () => {
  const nodes = [full('A', ['p', 'q', 'u']), full('B', ['p', 'q']), full('C', ['r', 's']), full('D', ['r', 's'])];
  const link = findLink(nodes, buildLinks(nodes, []), 'A', 'B');
  assert.ok(link);
  // p·q·u 가중치가 모두 ln 2라서 코사인 2 / sqrt(6). 감쇠가 없으면 u가 ln 4라서 2 / sqrt(12)
  assert.ok(Math.abs(link.rawScore - 2 / Math.sqrt(6)) < 1e-9);
});
