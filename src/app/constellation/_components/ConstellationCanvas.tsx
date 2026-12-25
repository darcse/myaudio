'use client';

import { useEffect, useImperativeHandle, useRef, type Ref } from 'react';
import type { ConstellationGraph } from '@/lib/constellation/graph';
import type { ConstellationLayout, ConstellationView } from '@/lib/constellation/layout';
import { ConstellationEngine, readConstellationTheme } from './constellationEngine';

export interface ConstellationCanvasHandle {
  focus: (index: number) => void;
  zoomBy: (factor: number) => void;
  fitAll: () => void;
}

interface ConstellationCanvasProps {
  graph: ConstellationGraph;
  layout: ConstellationLayout;
  view: ConstellationView;
  selectedIndex: number | null;
  onSelect: (index: number | null) => void;
  handleRef: Ref<ConstellationCanvasHandle>;
}

export function ConstellationCanvas({
  graph,
  layout,
  view,
  selectedIndex,
  onSelect,
  handleRef,
}: ConstellationCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<ConstellationEngine | null>(null);
  const onSelectRef = useRef(onSelect);

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const engine = new ConstellationEngine(canvas, readConstellationTheme(), (index) => onSelectRef.current(index));
    engineRef.current = engine;
    engine.resize(container.clientWidth, container.clientHeight);

    const resizeObserver = new ResizeObserver(() => {
      engine.resize(container.clientWidth, container.clientHeight);
    });
    resizeObserver.observe(container);

    const repaint = () => engine.setTheme(readConstellationTheme());
    const themeObserver = new MutationObserver(repaint);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-palette'] });
    const colorScheme = window.matchMedia('(prefers-color-scheme: dark)');
    colorScheme.addEventListener('change', repaint);

    return () => {
      resizeObserver.disconnect();
      themeObserver.disconnect();
      colorScheme.removeEventListener('change', repaint);
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setSelected(selectedIndex);
  }, [selectedIndex]);

  useEffect(() => {
    engineRef.current?.setGraph(graph, layout, view);
  }, [graph, layout, view]);

  useImperativeHandle(
    handleRef,
    () => ({
      focus: (index) => engineRef.current?.focus(index),
      zoomBy: (factor) => engineRef.current?.zoomBy(factor),
      fitAll: () => engineRef.current?.fitAll(),
    }),
    [],
  );

  return (
    <div ref={containerRef} className="absolute inset-0">
      <canvas
        ref={canvasRef}
        role="img"
        className="absolute inset-0 h-full w-full cursor-grab touch-none"
        aria-label="아티스트 연결 그래프. 검색으로도 아티스트를 고를 수 있습니다"
      />
    </div>
  );
}
