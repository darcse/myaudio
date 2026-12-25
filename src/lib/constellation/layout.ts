import { hexToHsl } from './colors';
import type { ConstellationLink, ConstellationNode } from './graph';

const TAU = Math.PI * 2;

export type ConstellationView = 'link' | 'genre' | 'mood' | 'hue';

export interface Point {
  x: number;
  y: number;
}

export interface ConstellationCluster {
  label: string;
  count: number;
  x: number;
  y: number;
  radius: number;
}

export interface ConstellationLayout {
  positions: Point[];
  clusters: ConstellationCluster[];
}

interface Body {
  x: number;
  y: number;
  R: number;
}

type LayoutNode = Pick<ConstellationNode, 'radius' | 'color' | 'genre1' | 'mood'>;

function relax(bodies: Body[], padding: number, times: number) {
  for (let t = 0; t < times; t++) {
    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i];
        const b = bodies[j];
        let dx = a.x - b.x;
        const dy = a.y - b.y;
        const minDistance = a.R + b.R + padding;
        const squared = dx * dx + dy * dy;
        if (squared >= minDistance * minDistance) continue;
        const distance = Math.sqrt(squared) || 0.1;
        const push = (minDistance - distance) / distance / 2;
        if (!dx && !dy) dx = 0.1;
        a.x += dx * push;
        a.y += dy * push;
        b.x -= dx * push;
        b.y -= dy * push;
      }
    }
  }
}

export function forceLayout(nodes: readonly LayoutNode[], links: readonly ConstellationLink[]): Point[] {
  const bodies = nodes.map((node, i) => ({
    x: Math.cos(i * 2.4) * 30 * Math.sqrt(i),
    y: Math.sin(i * 2.4) * 20 * Math.sqrt(i),
    vx: 0,
    vy: 0,
    R: node.radius,
  }));
  for (let t = 0; t < 400; t++) {
    const alpha = (1 - t / 400) ** 1.3;
    for (let i = 0; i < bodies.length; i++) {
      const a = bodies[i];
      a.vx -= a.x * 0.012 * alpha;
      a.vy -= a.y * 0.026 * alpha;
      for (let j = i + 1; j < bodies.length; j++) {
        const b = bodies[j];
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const squared = dx * dx + dy * dy + 30;
        if (squared >= 90000) continue;
        const force = ((120 + a.R * b.R * 0.9) * alpha) / squared;
        a.vx += dx * force;
        a.vy += dy * force;
        b.vx -= dx * force;
        b.vy -= dy * force;
      }
    }
    for (const link of links) {
      const a = bodies[link.source];
      const b = bodies[link.target];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const distance = Math.hypot(dx, dy) || 1;
      const force = ((distance - a.R - b.R - 16) / distance) * (link.weak ? 0.05 : 0.06 + 0.04 * link.rawScore) * alpha;
      a.vx += dx * force;
      a.vy += dy * force;
      b.vx -= dx * force;
      b.vy -= dy * force;
    }
    for (const body of bodies) {
      body.vx = Math.max(-40, Math.min(40, body.vx));
      body.vy = Math.max(-40, Math.min(40, body.vy));
      body.x += body.vx;
      body.y += body.vy;
      body.vx *= 0.62;
      body.vy *= 0.62;
    }
  }
  relax(bodies, 6, 100);
  return bodies.map(({ x, y }) => ({ x, y }));
}

export function hueLayout(nodes: readonly LayoutNode[]): Point[] {
  const bodies = nodes.map((node, i) => {
    const hsl = hexToHsl(node.color);
    const gray = hsl.chroma < 0.14;
    const angle = gray ? i * 2.4 : (hsl.hue / 360) * TAU - Math.PI / 2;
    const distance = gray ? 25 + (i % 9) * 10 : 270 + hsl.lightness * 170;
    return { x: Math.cos(angle) * distance * (gray ? 1 : 1.3), y: Math.sin(angle) * distance, R: node.radius };
  });
  relax(bodies, 5, 200);
  return bodies.map(({ x, y }) => ({ x, y }));
}

interface ClusterBody extends Body {
  label: string;
  members: (Body & { id: number })[];
  count: number;
}

export function clusterLayout(nodes: readonly LayoutNode[], key: 'genre1' | 'mood'): ConstellationLayout {
  const emptyLabel = key === 'mood' ? '무드 없음' : '장르 없음';
  const groups = new Map<string, number[]>();
  nodes.forEach((node, i) => {
    const label = node[key] || emptyLabel;
    const ids = groups.get(label) ?? [];
    ids.push(i);
    groups.set(label, ids);
  });
  const clusters: ClusterBody[] = [...groups]
    .map(([label, ids]) => {
      ids.sort((a, b) => nodes[b].radius - nodes[a].radius);
      let area = 0;
      const members = ids.map((id, i) => {
        const R = nodes[id].radius;
        const distance = i ? Math.sqrt(area) * 1.12 + R * 0.5 : 0;
        area += (R + 3) ** 2;
        return { id, R, x: Math.cos(i * 2.4) * distance, y: Math.sin(i * 2.4) * distance };
      });
      relax(members, 5, 120);
      return {
        label,
        members,
        count: ids.length,
        R: Math.max(...members.map((member) => Math.hypot(member.x, member.y) + member.R)) + 14,
        x: 0,
        y: 0,
      };
    })
    .sort((a, b) => b.R - a.R);
  clusters.forEach((cluster, i) => {
    cluster.x = Math.cos(i * 2.4) * 160 * Math.sqrt(i);
    cluster.y = Math.sin(i * 2.4) * 90 * Math.sqrt(i);
  });
  for (let t = 0; t < 500; t++) {
    clusters.forEach((cluster) => {
      cluster.x *= 0.994;
      cluster.y *= 0.985;
    });
    relax(clusters, 34, 1);
  }
  relax(clusters, 32, 40);
  const positions: Point[] = [];
  clusters.forEach((cluster) =>
    cluster.members.forEach((member) => {
      positions[member.id] = { x: cluster.x + member.x, y: cluster.y + member.y };
    }),
  );
  return {
    positions,
    clusters: clusters.map(({ label, count, x, y, R }) => ({ label, count, x, y, radius: R })),
  };
}

export function computeLayout(
  nodes: readonly LayoutNode[],
  links: readonly ConstellationLink[],
  view: ConstellationView,
): ConstellationLayout {
  if (view === 'link') return { positions: forceLayout(nodes, links), clusters: [] };
  if (view === 'hue') return { positions: hueLayout(nodes), clusters: [] };
  return clusterLayout(nodes, view === 'genre' ? 'genre1' : 'mood');
}
