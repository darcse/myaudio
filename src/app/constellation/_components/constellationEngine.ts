import { deepenColor, hexToRgb, isHexColor, relativeLuminance } from '@/lib/constellation/colors';
import type { ConstellationGraph, ConstellationLink, ConstellationNeighbor } from '@/lib/constellation/graph';
import type { ConstellationCluster, ConstellationLayout, ConstellationView } from '@/lib/constellation/layout';

const TAU = Math.PI * 2;
const MAX_PIXEL_RATIO = 2;
const WIDE_MIN_WIDTH = 640;
const PANEL_SIDE = 344;
const DRIFT = 2;
const DRIFT_INTERVAL = 1000 / 30;

export interface ConstellationTheme {
  dark: boolean;
  background: string;
  foreground: string;
  muted: string;
  accent: string;
  gold: string;
  ring: string;
  halo: string;
  fontFamily: string;
}

export function readConstellationTheme(): ConstellationTheme {
  const style = getComputedStyle(document.documentElement);
  const read = (name: string) => style.getPropertyValue(name).trim();
  const background = read('--background');
  const dark = isHexColor(background) && relativeLuminance(background) < 0.2;
  const halo = isHexColor(background) ? `rgba(${hexToRgb(background).join(',')},.85)` : background;
  return {
    dark,
    background,
    foreground: read('--foreground'),
    muted: read('--muted'),
    accent: read('--accent'),
    gold: read('--gold'),
    ring: dark ? 'rgba(255,255,255,.28)' : 'rgba(0,0,0,.2)',
    halo,
    fontFamily: getComputedStyle(document.body).fontFamily,
  };
}

interface EngineNode {
  name: string;
  radius: number;
  baseColors: string[];
  drawColors: string[];
  glow: HTMLCanvasElement;
  x: number;
  y: number;
  fromX: number;
  fromY: number;
  targetX: number;
  targetY: number;
  phase: number;
  driftX: number;
  driftY: number;
}

interface Camera {
  x: number;
  y: number;
  k: number;
}

interface PointerStart {
  x: number;
  y: number;
  drag: boolean;
}

interface LabelBox {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export class ConstellationEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly context: CanvasRenderingContext2D;
  private readonly motionQuery: MediaQueryList;
  private readonly glowCache = new Map<string, HTMLCanvasElement>();
  private readonly pointers = new Map<number, { x: number; y: number }>();
  private readonly onSelect: (index: number | null) => void;
  private theme: ConstellationTheme;
  private nodes: EngineNode[] = [];
  private links: ConstellationLink[] = [];
  private neighbors: ConstellationNeighbor[][] = [];
  private clusters: ConstellationCluster[] = [];
  private view: ConstellationView | null = null;
  private camera: Camera = { x: 0, y: 0, k: 1 };
  private width = 1;
  private height = 1;
  private appliedRatio = 0;
  private resolutionQuery: MediaQueryList | null = null;
  private frame = 0;
  private driftFrame = 0;
  private lastDrawAt = -Infinity;
  private labelOrder: number[] | null = null;
  private labelOrderFocus: number | null = null;
  private destroyed = false;
  private moved = false;
  private selected: number | null = null;
  private hovered: number | null = null;
  private pointerStart: PointerStart | null = null;
  private pinchDistance = 0;

  constructor(canvas: HTMLCanvasElement, theme: ConstellationTheme, onSelect: (index: number | null) => void) {
    const context = canvas.getContext('2d');
    if (!context) throw new Error('캔버스를 그릴 수 없습니다.');
    this.canvas = canvas;
    this.context = context;
    this.theme = theme;
    this.onSelect = onSelect;
    this.motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    canvas.addEventListener('pointerdown', this.handlePointerDown);
    canvas.addEventListener('pointermove', this.handlePointerMove);
    canvas.addEventListener('pointerup', this.handlePointerUp);
    canvas.addEventListener('pointercancel', this.handlePointerCancel);
    canvas.addEventListener('lostpointercapture', this.handlePointerCancel);
    canvas.addEventListener('pointerleave', this.handlePointerLeave);
    canvas.addEventListener('wheel', this.handleWheel, { passive: false });
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    this.motionQuery.addEventListener('change', this.handleMotionChange);
    this.watchResolution();
  }

  destroy() {
    this.destroyed = true;
    this.stopFrame();
    this.stopDrift();
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.motionQuery.removeEventListener('change', this.handleMotionChange);
    this.resolutionQuery?.removeEventListener('change', this.handleResolutionChange);
    this.resolutionQuery = null;
    const canvas = this.canvas;
    canvas.removeEventListener('pointerdown', this.handlePointerDown);
    canvas.removeEventListener('pointermove', this.handlePointerMove);
    canvas.removeEventListener('pointerup', this.handlePointerUp);
    canvas.removeEventListener('pointercancel', this.handlePointerCancel);
    canvas.removeEventListener('lostpointercapture', this.handlePointerCancel);
    canvas.removeEventListener('pointerleave', this.handlePointerLeave);
    canvas.removeEventListener('wheel', this.handleWheel);
    this.pointers.clear();
    this.pointerStart = null;
  }

  resize(width: number, height: number) {
    const nextWidth = Math.max(1, width);
    const nextHeight = Math.max(1, height);
    const ratio = this.pixelRatio();
    if (nextWidth === this.width && nextHeight === this.height && ratio === this.appliedRatio) return;
    this.width = nextWidth;
    this.height = nextHeight;
    this.appliedRatio = ratio;
    this.canvas.width = Math.round(this.width * ratio);
    this.canvas.height = Math.round(this.height * ratio);
    if (this.nodes.length && !this.moved) this.animateTo(this.fit(), 1);
    else this.draw();
  }

  private watchResolution() {
    this.resolutionQuery?.removeEventListener('change', this.handleResolutionChange);
    this.resolutionQuery = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
    this.resolutionQuery.addEventListener('change', this.handleResolutionChange);
  }

  private readonly handleResolutionChange = () => {
    this.watchResolution();
    this.resize(this.width, this.height);
  };

  setTheme(theme: ConstellationTheme) {
    this.theme = theme;
    this.nodes.forEach((node) => Object.assign(node, this.paintColors(node.baseColors)));
    this.draw();
  }

  setGraph(graph: ConstellationGraph, layout: ConstellationLayout, view: ConstellationView) {
    const previous = new Map(this.nodes.map((node) => [node.name, node]));
    this.nodes = graph.nodes.map((source, index) => {
      const old = previous.get(source.name);
      const target = layout.positions[index];
      const baseColors = [source.color, ...source.palette].slice(0, 3);
      return {
        name: source.name,
        radius: source.radius,
        baseColors,
        ...this.paintColors(baseColors),
        x: old?.x ?? 0,
        y: old?.y ?? 0,
        fromX: 0,
        fromY: 0,
        targetX: target.x,
        targetY: target.y,
        phase: old?.phase ?? index * 2.4,
        driftX: old?.driftX ?? 0,
        driftY: old?.driftY ?? 0,
      };
    });
    this.labelOrder = null;
    this.links = graph.links;
    this.neighbors = graph.neighbors;
    this.clusters = layout.clusters;
    this.hovered = null;
    const refit = view !== this.view || !this.moved;
    this.view = view;
    if (refit) {
      this.moved = false;
      this.animateTo(this.fit(), 900);
    } else {
      this.animateTo({ ...this.camera }, 900);
    }
    this.scheduleDrift();
  }

  setSelected(index: number | null) {
    if (this.selected === index) return;
    this.selected = index;
    this.hovered = null;
    this.requestDraw();
  }

  focus(index: number) {
    const node = this.nodes[index];
    if (!node) return;
    this.selected = index;
    this.hovered = null;
    const k = Math.max(this.camera.k, 0.95);
    const wide = this.width > WIDE_MIN_WIDTH;
    this.animateTo(
      {
        k,
        x: node.targetX + (wide ? 172 / k : 0),
        y: node.targetY + (wide ? 0 : (this.height * 0.22) / k),
      },
      500,
    );
    this.moved = true;
  }

  fitAll() {
    this.selected = null;
    this.hovered = null;
    this.moved = false;
    this.animateTo(this.fit(), 500);
  }

  zoomBy(factor: number, pointX = this.width / 2, pointY = this.height / 2) {
    this.stopFrame();
    this.snapToTargets();
    const camera = this.camera;
    const k = Math.max(0.08, Math.min(5, camera.k * factor));
    const worldX = (pointX - this.width / 2) / camera.k + camera.x;
    const worldY = (pointY - this.height / 2) / camera.k + camera.y;
    this.camera = { k, x: worldX - (pointX - this.width / 2) / k, y: worldY - (pointY - this.height / 2) / k };
    this.moved = true;
    this.draw();
  }

  private pixelRatio() {
    return Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
  }

  private paintColors(baseColors: string[]): Pick<EngineNode, 'drawColors' | 'glow'> {
    const drawColors = this.theme.dark ? baseColors : baseColors.map(deepenColor);
    return { drawColors, glow: this.glowFor(drawColors[0]) };
  }

  private glowFor(color: string): HTMLCanvasElement {
    const cached = this.glowCache.get(color);
    if (cached) return cached;
    const glow = document.createElement('canvas');
    glow.width = 64;
    glow.height = 64;
    const context = glow.getContext('2d');
    if (context) {
      const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
      gradient.addColorStop(0, color);
      gradient.addColorStop(1, `${color}00`);
      context.fillStyle = gradient;
      context.fillRect(0, 0, 64, 64);
    }
    this.glowCache.set(color, glow);
    return glow;
  }

  private fit(): Camera {
    if (!this.nodes.length) return { ...this.camera };
    let left = Infinity;
    let right = -Infinity;
    let top = Infinity;
    let bottom = -Infinity;
    for (const node of this.nodes) {
      left = Math.min(left, node.targetX - node.radius);
      right = Math.max(right, node.targetX + node.radius);
      top = Math.min(top, node.targetY - node.radius);
      bottom = Math.max(bottom, node.targetY + node.radius);
    }
    const side = this.selected != null && this.width > WIDE_MIN_WIDTH ? PANEL_SIDE : 0;
    const k = Math.min((this.width - 50 - side) / (right - left), (this.height - 150) / (bottom - top), 1.6);
    return { k: Math.max(k, 0.05), x: (left + right) / 2 + side / 2 / k, y: (top + bottom) / 2 };
  }

  private stopFrame() {
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  private snapToTargets() {
    this.nodes.forEach((node) => {
      node.x = node.targetX;
      node.y = node.targetY;
    });
  }

  private requestDraw() {
    if (this.frame) return;
    this.frame = requestAnimationFrame((now) => {
      this.frame = 0;
      this.draw(now);
    });
  }

  private scheduleDrift() {
    if (this.destroyed || this.driftFrame || !this.nodes.length || document.hidden || this.motionQuery.matches) return;
    this.driftFrame = requestAnimationFrame(this.driftStep);
  }

  private stopDrift() {
    if (this.driftFrame) cancelAnimationFrame(this.driftFrame);
    this.driftFrame = 0;
  }

  private readonly driftStep = (now: number) => {
    this.driftFrame = 0;
    if (!this.frame && now - this.lastDrawAt >= DRIFT_INTERVAL - 1) this.draw(now);
    this.scheduleDrift();
  };

  private readonly handleVisibilityChange = () => {
    if (document.hidden) this.stopDrift();
    else this.scheduleDrift();
  };

  private readonly handleMotionChange = () => {
    if (this.motionQuery.matches) {
      this.stopDrift();
      this.draw();
    } else {
      this.scheduleDrift();
    }
  };

  private animateTo(to: Camera, duration: number) {
    this.stopFrame();
    const from = { ...this.camera };
    const startedAt = performance.now();
    this.nodes.forEach((node) => {
      node.fromX = node.x;
      node.fromY = node.y;
    });
    const step = (now: number) => {
      const progress = this.motionQuery.matches ? 1 : Math.min(1, Math.max(0, (now - startedAt) / duration));
      const eased = 1 - (1 - progress) ** 3;
      this.nodes.forEach((node) => {
        node.x = node.fromX + (node.targetX - node.fromX) * eased;
        node.y = node.fromY + (node.targetY - node.fromY) * eased;
      });
      this.camera = {
        x: from.x + (to.x - from.x) * eased,
        y: from.y + (to.y - from.y) * eased,
        k: from.k + (to.k - from.k) * eased,
      };
      this.draw(now);
      this.frame = progress < 1 ? requestAnimationFrame(step) : 0;
    };
    this.frame = requestAnimationFrame(step);
  }

  private draw(time = performance.now()) {
    const context = this.context;
    const theme = this.theme;
    const { width, height, camera } = this;
    this.lastDrawAt = time;
    const still = this.motionQuery.matches;
    for (const node of this.nodes) {
      node.driftX = still ? 0 : Math.sin(time * 0.0005 + node.phase) * DRIFT;
      node.driftY = still ? 0 : Math.cos(time * 0.0004 + node.phase * 1.7) * DRIFT;
    }
    const ratio = this.appliedRatio;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.globalAlpha = 1;
    context.globalCompositeOperation = 'source-over';
    context.fillStyle = theme.background;
    context.fillRect(0, 0, width, height);

    const toScreenX = (x: number) => (x - camera.x) * camera.k + width / 2;
    const toScreenY = (y: number) => (y - camera.y) * camera.k + height / 2;
    const focusIndex = this.hovered ?? this.selected;
    const focused = focusIndex != null && focusIndex < this.nodes.length ? focusIndex : null;
    const highlighted =
      focused != null ? new Set([focused, ...this.neighbors[focused].map((neighbor) => neighbor.index)]) : null;

    context.globalCompositeOperation = theme.dark ? 'lighter' : 'source-over';
    this.nodes.forEach((node, index) => {
      const size = (node.radius * 4 + 16) * camera.k;
      if (theme.dark) context.globalAlpha = highlighted ? (highlighted.has(index) ? 0.3 : 0.03) : 0.15;
      else context.globalAlpha = highlighted ? (highlighted.has(index) ? 0.16 : 0.02) : 0.08;
      context.drawImage(
        node.glow,
        toScreenX(node.x + node.driftX) - size,
        toScreenY(node.y + node.driftY) - size,
        size * 2,
        size * 2,
      );
    });
    context.globalCompositeOperation = 'source-over';

    const hitAccent = theme.gold === theme.accent ? theme.foreground : theme.accent;
    for (const link of this.links) {
      if (link.relation !== null) continue;
      const hit = focused != null && (link.source === focused || link.target === focused);
      if (!hit && (focused != null || this.view !== 'link')) continue;
      const a = this.nodes[link.source];
      const b = this.nodes[link.target];
      if (hit) context.globalAlpha = 0.9;
      else if (link.weak) context.globalAlpha = theme.dark ? 0.13 : 0.2;
      else context.globalAlpha = theme.dark ? 0.26 : 0.34;
      context.strokeStyle = hit && !link.weak ? hitAccent : theme.muted;
      context.lineWidth = hit ? 1.6 : 1;
      context.setLineDash(link.weak ? [3, 4] : []);
      context.beginPath();
      context.moveTo(toScreenX(a.x + a.driftX), toScreenY(a.y + a.driftY));
      context.lineTo(toScreenX(b.x + b.driftX), toScreenY(b.y + b.driftY));
      context.stroke();
    }
    context.setLineDash([]);
    context.strokeStyle = theme.gold;
    context.lineWidth = 2;
    for (const link of this.links) {
      if (link.relation === null) continue;
      const hit = focused != null && (link.source === focused || link.target === focused);
      if (!hit && (focused != null || this.view !== 'link')) continue;
      const a = this.nodes[link.source];
      const b = this.nodes[link.target];
      context.globalAlpha = hit ? 0.95 : 0.8;
      context.beginPath();
      context.moveTo(toScreenX(a.x + a.driftX), toScreenY(a.y + a.driftY));
      context.lineTo(toScreenX(b.x + b.driftX), toScreenY(b.y + b.driftY));
      context.stroke();
    }

    this.nodes.forEach((node, index) => {
      const x = toScreenX(node.x + node.driftX);
      const y = toScreenY(node.y + node.driftY);
      const radius = Math.max(1.5, node.radius * camera.k);
      context.globalAlpha = highlighted && !highlighted.has(index) ? (theme.dark ? 0.16 : 0.22) : 1;
      node.drawColors.forEach((color, ring) => {
        context.fillStyle = color;
        context.beginPath();
        context.arc(x, y, radius * [1, 0.62, 0.3][ring], 0, TAU);
        context.fill();
      });
      const isSelected = index === this.selected;
      context.strokeStyle = isSelected ? theme.foreground : theme.ring;
      context.lineWidth = isSelected ? 2.5 : 1;
      context.beginPath();
      context.arc(x, y, radius, 0, TAU);
      context.stroke();
    });

    context.textAlign = 'center';
    context.textBaseline = 'middle';
    const boxes: LabelBox[] = [];
    const drawLabel = (text: string, x: number, y: number, size: number, color: string, force: boolean, dx = 0, dy = 0) => {
      context.font = `600 ${size}px ${theme.fontFamily}`;
      const halfWidth = context.measureText(text).width / 2 + 4;
      const halfHeight = size * 0.7;
      if (
        !force &&
        boxes.some(
          (box) => x - halfWidth < box.right && x + halfWidth > box.left && y - halfHeight < box.bottom && y + halfHeight > box.top,
        )
      ) {
        return;
      }
      boxes.push({ left: x - halfWidth, right: x + halfWidth, top: y - halfHeight, bottom: y + halfHeight });
      context.lineWidth = 4;
      context.lineJoin = 'round';
      context.strokeStyle = theme.halo;
      context.strokeText(text, x + dx, y + dy);
      context.fillStyle = color;
      context.fillText(text, x + dx, y + dy);
    };

    context.globalAlpha = highlighted ? 0.45 : 1;
    for (const cluster of this.clusters) {
      drawLabel(
        `${cluster.label} ${cluster.count}`,
        toScreenX(cluster.x),
        toScreenY(cluster.y - cluster.radius) - 4,
        13,
        theme.accent,
        true,
      );
    }
    context.globalAlpha = 1;

    if (!this.labelOrder || this.labelOrderFocus !== focused) {
      const nodes = this.nodes;
      this.labelOrder = nodes
        .map((_, index) => index)
        .sort((a, b) => Number(b === focused) - Number(a === focused) || nodes[b].radius - nodes[a].radius);
      this.labelOrderFocus = focused;
    }
    const minLabelRadius = width < 640 ? 8 : 6.5;
    for (const index of this.labelOrder) {
      const node = this.nodes[index];
      if (highlighted ? !highlighted.has(index) : node.radius * camera.k < minLabelRadius) continue;
      // 떠다니는 좌표로 겹침을 판정하면 이름표가 깜빡이므로 판정은 멈춘 좌표로 한다.
      const x = toScreenX(node.x);
      const y = toScreenY(node.y) + node.radius * camera.k + 10;
      if (x < -50 || x > width + 50 || y < 0 || y > height + 20) continue;
      const label = node.name.length > 24 ? `${node.name.slice(0, 23)}…` : node.name;
      const isFocused = index === focused;
      drawLabel(
        label,
        x,
        y,
        isFocused ? 14 : 11.5,
        theme.foreground,
        isFocused,
        node.driftX * camera.k,
        node.driftY * camera.k,
      );
    }
  }

  private pointFromEvent(event: PointerEvent | WheelEvent) {
    const rect = this.canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  private pick(pointX: number, pointY: number): number | null {
    const camera = this.camera;
    const x = (pointX - this.width / 2) / camera.k + camera.x;
    const y = (pointY - this.height / 2) / camera.k + camera.y;
    let best: number | null = null;
    let bestDistance = Infinity;
    for (let index = 0; index < this.nodes.length; index++) {
      const node = this.nodes[index];
      const distance = Math.hypot(node.x + node.driftX - x, node.y + node.driftY - y) - node.radius;
      if (distance < 6 / camera.k && distance < bestDistance) {
        bestDistance = distance;
        best = index;
      }
    }
    return best;
  }

  private readonly handlePointerDown = (event: PointerEvent) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    this.canvas.setPointerCapture(event.pointerId);
    const point = this.pointFromEvent(event);
    this.pointers.set(event.pointerId, point);
    if (this.pointers.size === 1) {
      this.pointerStart = { ...point, drag: false };
    } else {
      if (this.pointerStart) this.pointerStart.drag = true;
      this.stopFrame();
      this.snapToTargets();
      this.requestDraw();
    }
    this.pinchDistance = 0;
  };

  private readonly handlePointerMove = (event: PointerEvent) => {
    const point = this.pointFromEvent(event);
    const previous = this.pointers.get(event.pointerId);
    if (!previous) {
      if (event.pointerType === 'touch') return;
      const hit = this.pick(point.x, point.y);
      this.canvas.style.cursor = hit != null ? 'pointer' : 'grab';
      if (hit !== this.hovered) {
        this.hovered = hit;
        this.requestDraw();
      }
      return;
    }
    this.pointers.set(event.pointerId, point);
    if (this.pointers.size > 2) return;
    if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      if (this.pinchDistance) this.zoomBy(distance / this.pinchDistance, (a.x + b.x) / 2, (a.y + b.y) / 2);
      this.pinchDistance = distance;
      return;
    }
    const start = this.pointerStart;
    if (!start) return;
    if (!start.drag && Math.hypot(point.x - start.x, point.y - start.y) < 5) return;
    if (!start.drag) {
      start.drag = true;
      this.hovered = null;
      this.canvas.style.cursor = 'grabbing';
      this.stopFrame();
      this.snapToTargets();
    }
    this.camera.x -= (point.x - previous.x) / this.camera.k;
    this.camera.y -= (point.y - previous.y) / this.camera.k;
    this.moved = true;
    this.requestDraw();
  };

  private finishPointer(event: PointerEvent, accepted: boolean) {
    if (!this.pointers.has(event.pointerId)) return;
    const start = this.pointerStart;
    if (accepted && start && !start.drag && this.pointers.size === 1) {
      const point = this.pointFromEvent(event);
      this.onSelect(this.pick(point.x, point.y));
    }
    this.pointers.delete(event.pointerId);
    this.pinchDistance = 0;
    if (!this.pointers.size) {
      this.pointerStart = null;
      this.canvas.style.cursor = 'grab';
    }
  }

  private readonly handlePointerUp = (event: PointerEvent) => {
    this.finishPointer(event, true);
  };

  private readonly handlePointerCancel = (event: PointerEvent) => {
    this.finishPointer(event, false);
  };

  private readonly handlePointerLeave = () => {
    if (this.hovered != null && !this.pointers.size) {
      this.hovered = null;
      this.requestDraw();
    }
  };

  private readonly handleWheel = (event: WheelEvent) => {
    event.preventDefault();
    const point = this.pointFromEvent(event);
    this.zoomBy(Math.exp(-event.deltaY * (event.ctrlKey ? 0.01 : 0.0015)), point.x, point.y);
  };
}
