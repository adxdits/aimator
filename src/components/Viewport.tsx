import React, { useEffect, useRef, useState } from 'react';
import { evaluateLayerProps, formatTimecode } from '../../shared/engine.js';
import { hitTestLayer, renderComposition } from '../renderer/canvasRenderer';
import { subscribeMediaReady } from '../renderer/celMediaCache';
import type { CelStroke, LayerProps, Project, ToolMode } from '../types';

interface ViewportProps {
  project: Project;
  time: number;
  selectedLayerId: string | null;
  toolMode: ToolMode;
  onionSkin: boolean;
  showGrid: boolean;
  showSafeGuides: boolean;
  showCheckerboard: boolean;
  focused: boolean;
  onFocus: () => void;
  onSelectLayer: (id: string | null) => void;
  onUpdateLayerPropAtTime: (layerId: string, prop: string, value: number | string) => void;
  onAddCelStroke: (stroke: CelStroke) => void;
}

export const Viewport: React.FC<ViewportProps> = ({
  project,
  time,
  selectedLayerId,
  toolMode,
  onionSkin,
  showGrid,
  showSafeGuides,
  showCheckerboard,
  focused,
  onFocus,
  onSelectLayer,
  onUpdateLayerPropAtTime,
  onAddCelStroke,
}) => {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [zoomMode, setZoomMode] = useState<'fit' | number>('fit');
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [wrapSize, setWrapSize] = useState({ w: 800, h: 450 });
  const [brushColor, setBrushColor] = useState('#111216');
  const [brushSize, setBrushSize] = useState(8);
  const [liveStroke, setLiveStroke] = useState<CelStroke | null>(null);
  const [mediaTick, setMediaTick] = useState(0);

  useEffect(() => {
    return subscribeMediaReady(() => setMediaTick((n) => n + 1));
  }, []);

  const dragRef = useRef<
    | null
    | {
        mode: 'pan';
        startClientX: number;
        startClientY: number;
        origPanX: number;
        origPanY: number;
      }
    | {
        mode: 'brush';
        stroke: CelStroke;
      }
    | {
        mode: 'move' | 'rotate' | 'anchor';
        layerId: string;
        startCompX: number;
        startCompY: number;
        origX: number;
        origY: number;
        origRot: number;
        origAnchorX: number;
        origAnchorY: number;
      }
  >(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setWrapSize({
          w: Math.max(100, entry.contentRect.width),
          h: Math.max(100, entry.contentRect.height),
        });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const comp = project.composition;
  const fitScale = Math.min(
    (wrapSize.w - 32) / Math.max(1, comp.width),
    (wrapSize.h - 32) / Math.max(1, comp.height)
  );
  const scale = zoomMode === 'fit' ? Math.max(0.05, fitScale) : zoomMode;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cssW = Math.max(1, Math.round(comp.width * scale));
    const cssH = Math.max(1, Math.round(comp.height * scale));
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
    renderComposition(ctx, project, time, {
      showCheckerboard,
      showGrid,
      showSafeGuides,
      showOverlays: true,
      onionSkin,
      selectedLayerId,
    });

    if (liveStroke && liveStroke.points.length > 1) {
      ctx.save();
      ctx.strokeStyle = liveStroke.color;
      ctx.lineWidth = liveStroke.width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(liveStroke.points[0].x, liveStroke.points[0].y);
      for (let i = 1; i < liveStroke.points.length; i++) {
        ctx.lineTo(liveStroke.points[i].x, liveStroke.points[i].y);
      }
      ctx.stroke();
      ctx.restore();
    }
  }, [
    project,
    time,
    scale,
    showCheckerboard,
    showGrid,
    showSafeGuides,
    onionSkin,
    selectedLayerId,
    liveStroke,
    mediaTick,
  ]);

  const clientToComp = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left) / scale,
      y: (clientY - rect.top) / scale,
    };
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    onFocus();
    if (e.button === 1 || toolMode === 'hand') {
      e.preventDefault();
      dragRef.current = {
        mode: 'pan',
        startClientX: e.clientX,
        startClientY: e.clientY,
        origPanX: pan.x,
        origPanY: pan.y,
      };
      return;
    }
    if (e.button !== 0) return;

    const pt = clientToComp(e.clientX, e.clientY);

    if (toolMode === 'brush') {
      const stroke: CelStroke = {
        color: brushColor,
        width: brushSize,
        points: [pt],
      };
      dragRef.current = { mode: 'brush', stroke };
      setLiveStroke(stroke);
      return;
    }

    const hit = hitTestLayer(project, time, pt.x, pt.y);
    if (!hit) {
      onSelectLayer(null);
      return;
    }

    onSelectLayer(hit.id);
    if (hit.locked) return;
    const curProps = evaluateLayerProps(hit, time) as LayerProps;
    const mode = toolMode === 'rotate' ? 'rotate' : toolMode === 'anchor' ? 'anchor' : 'move';
    dragRef.current = {
      mode,
      layerId: hit.id,
      startCompX: pt.x,
      startCompY: pt.y,
      origX: Number(curProps.x ?? 0),
      origY: Number(curProps.y ?? 0),
      origRot: Number(curProps.rotation ?? 0),
      origAnchorX: Number(curProps.anchorX ?? 0),
      origAnchorY: Number(curProps.anchorY ?? 0),
    };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    const drag = dragRef.current;
    if (!drag) return;
    if (drag.mode === 'pan') {
      setPan({
        x: drag.origPanX + (e.clientX - drag.startClientX),
        y: drag.origPanY + (e.clientY - drag.startClientY),
      });
      return;
    }
    const pt = clientToComp(e.clientX, e.clientY);

    if (drag.mode === 'brush') {
      drag.stroke.points.push(pt);
      setLiveStroke({ ...drag.stroke, points: [...drag.stroke.points] });
      return;
    }

    const dx = pt.x - drag.startCompX;
    const dy = pt.y - drag.startCompY;

    if (drag.mode === 'move') {
      onUpdateLayerPropAtTime(drag.layerId, 'x', Math.round((drag.origX + dx) * 10) / 10);
      onUpdateLayerPropAtTime(drag.layerId, 'y', Math.round((drag.origY + dy) * 10) / 10);
    } else if (drag.mode === 'rotate') {
      const deg = Math.round((drag.origRot + dx * 0.45) * 10) / 10;
      onUpdateLayerPropAtTime(drag.layerId, 'rotation', deg);
    } else if (drag.mode === 'anchor') {
      onUpdateLayerPropAtTime(drag.layerId, 'anchorX', Math.round(drag.origAnchorX + dx));
      onUpdateLayerPropAtTime(drag.layerId, 'anchorY', Math.round(drag.origAnchorY + dy));
    }
  };

  const handleMouseUp = () => {
    if (dragRef.current?.mode === 'brush') {
      if (dragRef.current.stroke.points.length > 1) {
        onAddCelStroke(dragRef.current.stroke);
      }
      setLiveStroke(null);
    }
    dragRef.current = null;
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (e.ctrlKey || Math.abs(e.deltaY) > 0) {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      const next = Math.max(0.1, Math.min(4, scale * factor));
      setZoomMode(Number(next.toFixed(3)));
    }
  };

  return (
    <div
      className={`ae-panel ${focused ? 'focused' : ''}`}
      style={{ flex: 1 }}
      onMouseDown={onFocus}
    >
      <div className="ae-panel-tabs">
        <div className="ae-panel-tabs-left">
          <div className="ae-panel-tab active">
            <span>Stage: {comp.name}</span>
          </div>
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            paddingRight: 8,
            color: '#888',
            fontSize: 10,
            fontFamily: 'var(--font-mono)',
          }}
        >
          {toolMode === 'brush' && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#4aa8f5' }}>
              INK:
              <input
                type="color"
                value={brushColor}
                onChange={(e) => setBrushColor(e.target.value)}
                style={{ width: 16, height: 16, border: '1px solid #444', padding: 0 }}
              />
              <input
                type="range"
                min={2}
                max={28}
                value={brushSize}
                onChange={(e) => setBrushSize(Number(e.target.value))}
                style={{ width: 52, accentColor: '#2d8ceb' }}
              />
            </span>
          )}
          {onionSkin && <span style={{ color: '#4aa8f5' }}>ONION SKIN ON</span>}
          <span>2D ANIME STAGE</span>
          <span>•</span>
          <span>
            {comp.width}×{comp.height}
          </span>
        </div>
      </div>

      <div
        ref={wrapRef}
        className="ae-viewport-wrap"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onWheel={handleWheel}
        style={{
          cursor:
            toolMode === 'hand'
              ? 'grab'
              : toolMode === 'brush' || toolMode === 'rotate'
              ? 'crosshair'
              : 'default',
        }}
      >
        <div
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px)`,
            border: '1px solid #353535',
            lineHeight: 0,
          }}
        >
          <canvas ref={canvasRef} />
        </div>
      </div>

      <div className="ae-viewport-footer">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <select
            className="ae-select"
            style={{ width: 82, height: 19, fontSize: 10 }}
            value={zoomMode === 'fit' ? 'fit' : String(zoomMode)}
            onChange={(e) => {
              const v = e.target.value;
              if (v === 'fit') {
                setZoomMode('fit');
                setPan({ x: 0, y: 0 });
              } else {
                setZoomMode(Number(v));
              }
            }}
          >
            <option value="fit">Fit ({Math.round(scale * 100)}%)</option>
            <option value="0.25">25%</option>
            <option value="0.5">50%</option>
            <option value="0.75">75%</option>
            <option value="1">100%</option>
            <option value="1.5">150%</option>
            <option value="2">200%</option>
          </select>
          <button
            className="ae-btn"
            style={{ height: 19, fontSize: 10, padding: '0 6px' }}
            onClick={() => {
              setZoomMode('fit');
              setPan({ x: 0, y: 0 });
            }}
          >
            Reset View
          </button>
          <span style={{ color: '#777' }}>{comp.fps} fps Cel</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span className="ae-timecode">{formatTimecode(time, comp.fps)}</span>
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10 }}>
            F:{Math.floor(time * comp.fps) + 1} / {Math.floor(comp.duration * comp.fps)}
          </span>
        </div>
      </div>
    </div>
  );
};
