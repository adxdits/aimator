import React, { useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Circle,
  Diamond,
  Eye,
  EyeOff,
  Layers,
  Lock,
  Plus,
  Search,
  Timer,
  Trash2,
  Unlock,
} from 'lucide-react';
import { EASING_NAMES } from '../../shared/easings.js';
import {
  AE_LABEL_COLORS,
  AE_LABEL_NAMES,
  evaluateProperty,
  formatTimecode,
} from '../../shared/engine.js';
import type { Keyframe, Layer, Project, SelectedKeyframeRef } from '../types';
import { ScrubInput } from './ScrubInput';

interface TimelineProps {
  project: Project;
  time: number;
  onionSkin: boolean;
  onToggleOnionSkin: () => void;
  onInsertKeyframeF6: () => void;
  selectedLayerId: string | null;
  selectedKf: SelectedKeyframeRef | null;
  focused: boolean;
  onFocus: () => void;
  onSeek: (time: number) => void;
  onSelectLayer: (id: string | null) => void;
  onSelectKf: (ref: SelectedKeyframeRef | null) => void;
  onUpdateLayerMeta: (layerId: string, patch: Partial<Layer>) => void;
  onUpdateLayerPropAtTime: (layerId: string, prop: string, value: number | string) => void;
  onToggleStopwatch: (layerId: string, prop: string) => void;
  onToggleKeyframe: (layerId: string, prop: string) => void;
  onMoveKeyframe: (layerId: string, prop: string, keyframeId: string, newTime: number) => void;
  onSetKeyframeEasing: (layerId: string, prop: string, keyframeId: string, easing: string) => void;
  onDeleteKeyframe: (layerId: string, prop: string, keyframeId: string) => void;
  onReorderLayer: (layerId: string, direction: 'up' | 'down') => void;
}

const DEFAULT_EXPANDED_PROPS = ['x', 'y', 'scaleX', 'scaleY', 'rotation', 'opacity'];

const PROP_LABELS: Record<string, string> = {
  x: 'Position X',
  y: 'Position Y',
  scaleX: 'Scale X',
  scaleY: 'Scale Y',
  rotation: 'Rotation',
  opacity: 'Opacity',
  trimStart: 'Trim Start',
  trimEnd: 'Trim End',
  trimOffset: 'Trim Offset',
  fill: 'Fill Color',
  stroke: 'Stroke Color',
  strokeWidth: 'Stroke Width',
  cornerRadius: 'Roundness',
  letterSpacing: 'Tracking',
  textReveal: 'Typewriter',
  fontSize: 'Font Size',
  width: 'Width',
  height: 'Height',
  anchorX: 'Anchor X',
  anchorY: 'Anchor Y',
};

export const Timeline: React.FC<TimelineProps> = ({
  project,
  time,
  onionSkin,
  onToggleOnionSkin,
  onInsertKeyframeF6,
  selectedLayerId,
  selectedKf,
  focused,
  onFocus,
  onSeek,
  onSelectLayer,
  onSelectKf,
  onUpdateLayerMeta,
  onUpdateLayerPropAtTime,
  onToggleStopwatch,
  onToggleKeyframe,
  onMoveKeyframe,
  onSetKeyframeEasing,
  onDeleteKeyframe,
  onReorderLayer,
}) => {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [search, setSearch] = useState('');
  const [pxPerSec, setPxPerSec] = useState(140);
  const [graphMode, setGraphMode] = useState(false);
  const [activeGraphProp, setActiveGraphProp] = useState<string>('y');

  const leftScrollRef = useRef<HTMLDivElement>(null);
  const rightScrollRef = useRef<HTMLDivElement>(null);
  const rulerRef = useRef<HTMLDivElement>(null);

  const comp = project.composition;
  const duration = Math.max(0.5, comp.duration);
  const trackWidth = Math.max(600, Math.ceil(duration * pxPerSec) + 80);

  const timeToX = (t: number) => Math.max(0, t * pxPerSec);
  const xToTime = (x: number) => Math.max(0, Math.min(duration, x / pxPerSec));

  const filteredLayers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return project.layers;
    return project.layers.filter((l) => l.name.toLowerCase().includes(q));
  }, [project.layers, search]);

  const syncScrollFromLeft = () => {
    if (leftScrollRef.current && rightScrollRef.current) {
      rightScrollRef.current.scrollTop = leftScrollRef.current.scrollTop;
    }
  };
  const syncScrollFromRight = () => {
    if (leftScrollRef.current && rightScrollRef.current) {
      leftScrollRef.current.scrollTop = rightScrollRef.current.scrollTop;
    }
  };

  const getLayerPropsToShow = (layer: Layer) => {
    const animated = Object.keys(layer.keyframes || {}).filter(
      (k) => (layer.keyframes[k]?.length || 0) > 0
    );
    const merged = [...DEFAULT_EXPANDED_PROPS];
    for (const k of animated) {
      if (!merged.includes(k)) merged.push(k);
    }
    return merged;
  };

  // Drag playhead scrubbing on ruler
  const startScrubRuler = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const updateFromEvent = (ev: MouseEvent | React.MouseEvent) => {
      const scrollEl = rightScrollRef.current;
      const rulerEl = rulerRef.current;
      if (!rulerEl) return;
      const rect = rulerEl.getBoundingClientRect();
      const scrollLeft = scrollEl ? scrollEl.scrollLeft : 0;
      const x = ev.clientX - rect.left + scrollLeft;
      onSeek(Number(xToTime(x).toFixed(3)));
    };
    updateFromEvent(e);
    const onMove = (ev: MouseEvent) => updateFromEvent(ev);
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  // Drag layer duration bar (move, trim-left, trim-right)
  const startDragBar = (
    e: React.MouseEvent,
    layer: Layer,
    mode: 'move' | 'left' | 'right'
  ) => {
    e.stopPropagation();
    e.preventDefault();
    onSelectLayer(layer.id);
    if (layer.locked) return;
    const startX = e.clientX;
    const origIn = layer.inTime;
    const origOut = layer.outTime;
    const len = origOut - origIn;

    const onMove = (ev: MouseEvent) => {
      const dt = (ev.clientX - startX) / pxPerSec;
      if (mode === 'move') {
        const nextIn = Math.max(0, Math.min(duration - len, origIn + dt));
        onUpdateLayerMeta(layer.id, {
          inTime: Number(nextIn.toFixed(3)),
          outTime: Number((nextIn + len).toFixed(3)),
        });
      } else if (mode === 'left') {
        const nextIn = Math.max(0, Math.min(origOut - 0.1, origIn + dt));
        onUpdateLayerMeta(layer.id, { inTime: Number(nextIn.toFixed(3)) });
      } else {
        const nextOut = Math.max(origIn + 0.1, Math.min(duration, origOut + dt));
        onUpdateLayerMeta(layer.id, { outTime: Number(nextOut.toFixed(3)) });
      }
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  // Drag keyframe horizontally
  const startDragKeyframe = (
    e: React.MouseEvent,
    layerId: string,
    prop: string,
    kf: Keyframe
  ) => {
    e.stopPropagation();
    e.preventDefault();
    onSelectLayer(layerId);
    onSelectKf({ layerId, prop, keyframeId: kf.id });
    setActiveGraphProp(prop);

    const startX = e.clientX;
    const origTime = kf.time;
    const onMove = (ev: MouseEvent) => {
      const dt = (ev.clientX - startX) / pxPerSec;
      const nextTime = Math.max(0, Math.min(duration, origTime + dt));
      onMoveKeyframe(layerId, prop, kf.id, Number(nextTime.toFixed(3)));
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  // Find currently selected keyframe object for toolbar easing dropdown
  const selectedKfObj = useMemo(() => {
    if (!selectedKf) return null;
    const l = project.layers.find((x) => x.id === selectedKf.layerId);
    const kf = l?.keyframes?.[selectedKf.prop]?.find((k) => k.id === selectedKf.keyframeId);
    return kf || null;
  }, [project.layers, selectedKf]);

  // Ruler ticks
  const ticks = useMemo(() => {
    const arr: { t: number; major: boolean; label?: string }[] = [];
    const step = pxPerSec >= 180 ? 0.25 : pxPerSec >= 90 ? 0.5 : 1;
    for (let t = 0; t <= duration + 0.001; t += step) {
      const rounded = Number(t.toFixed(3));
      const isMajor = Math.abs(rounded - Math.round(rounded)) < 0.001;
      arr.push({
        t: rounded,
        major: isMajor,
        label: isMajor ? `${Math.round(rounded)}s` : undefined,
      });
    }
    return arr;
  }, [duration, pxPerSec]);

  // Graph editor curve data for selected layer & property
  const selectedLayer = project.layers.find((l) => l.id === selectedLayerId) || project.layers[0] || null;
  const graphPropOptions = useMemo(() => {
    if (!selectedLayer) return [];
    const animated = Object.keys(selectedLayer.keyframes || {}).filter(
      (k) => (selectedLayer.keyframes[k]?.length || 0) > 0 && k !== 'fill' && k !== 'stroke'
    );
    return animated.length > 0 ? animated : ['x', 'y', 'scaleX', 'rotation', 'opacity'];
  }, [selectedLayer]);

  const effectiveGraphProp = graphPropOptions.includes(activeGraphProp)
    ? activeGraphProp
    : graphPropOptions[0] || 'y';

  const renderGraphEditor = () => {
    if (!selectedLayer) {
      return (
        <div style={{ padding: 24, color: '#777' }}>
          Select a layer with keyframes to inspect its motion curve.
        </div>
      );
    }
    const graphH = 175;
    const padY = 20;
    const samples = 140;
    const values: { t: number; v: number }[] = [];
    let minV = Infinity;
    let maxV = -Infinity;

    for (let i = 0; i <= samples; i++) {
      const t = (duration * i) / samples;
      const v = Number(evaluateProperty(selectedLayer, effectiveGraphProp, t) ?? 0);
      if (Number.isFinite(v)) {
        values.push({ t, v });
        if (v < minV) minV = v;
        if (v > maxV) maxV = v;
      }
    }
    if (!Number.isFinite(minV) || !Number.isFinite(maxV)) {
      minV = 0;
      maxV = 1;
    }
    if (Math.abs(maxV - minV) < 1e-4) {
      minV -= 1;
      maxV += 1;
    }

    const valToY = (v: number) =>
      graphH - padY - ((v - minV) / (maxV - minV)) * (graphH - padY * 2);

    const pathD = values
      .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${timeToX(pt.t).toFixed(1)} ${valToY(pt.v).toFixed(1)}`)
      .join(' ');

    const kfs = selectedLayer.keyframes?.[effectiveGraphProp] || [];

    return (
      <div style={{ position: 'relative', width: trackWidth, height: graphH + 28, background: '#141414' }}>
        <div
          style={{
            height: 24,
            background: '#1c1c1c',
            borderBottom: '1px solid #2b2b2b',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '0 8px',
            position: 'sticky',
            left: 0,
          }}
        >
          <span style={{ color: '#999', fontSize: 10 }}>VALUE GRAPH:</span>
          <span style={{ color: '#f0f0f0', fontWeight: 600 }}>{selectedLayer.name}</span>
          <select
            className="ae-select"
            style={{ width: 120, height: 18, fontSize: 10 }}
            value={effectiveGraphProp}
            onChange={(e) => setActiveGraphProp(e.target.value)}
          >
            {graphPropOptions.map((p) => (
              <option key={p} value={p}>
                {PROP_LABELS[p] || p}
              </option>
            ))}
          </select>
          <span style={{ color: '#666', fontFamily: 'var(--font-mono)', fontSize: 10 }}>
            min: {minV.toFixed(2)} | max: {maxV.toFixed(2)}
          </span>
        </div>

        <svg width={trackWidth} height={graphH} style={{ display: 'block' }}>
          {/* Horizontal grid lines */}
          {[0.2, 0.5, 0.8].map((r) => (
            <line
              key={r}
              x1={0}
              y1={graphH * r}
              x2={trackWidth}
              y2={graphH * r}
              stroke="#242424"
              strokeWidth={1}
            />
          ))}
          {/* Vertical second grid lines */}
          {ticks
            .filter((tk) => tk.major)
            .map((tk) => (
              <line
                key={tk.t}
                x1={timeToX(tk.t)}
                y1={0}
                x2={timeToX(tk.t)}
                y2={graphH}
                stroke="#222222"
                strokeWidth={1}
              />
            ))}
          {/* Value curve */}
          <path d={pathD} fill="none" stroke="#3fa9f5" strokeWidth={2} />
          {/* Keyframe markers */}
          {kfs.map((kf) => {
            const x = timeToX(kf.time);
            const y = valToY(Number(kf.value));
            const isSel = selectedKf?.keyframeId === kf.id;
            return (
              <g
                key={kf.id}
                transform={`translate(${x}, ${y})`}
                style={{ cursor: 'pointer' }}
                onMouseDown={(e) => startDragKeyframe(e, selectedLayer.id, effectiveGraphProp, kf)}
              >
                <rect
                  x={-5}
                  y={-5}
                  width={10}
                  height={10}
                  transform="rotate(45)"
                  fill={isSel ? '#2d8ceb' : '#d9a536'}
                  stroke="#0d0d0d"
                  strokeWidth={1}
                />
              </g>
            );
          })}
          {/* Playhead line */}
          <line
            x1={timeToX(time)}
            y1={0}
            x2={timeToX(time)}
            y2={graphH}
            stroke="#2d8ceb"
            strokeWidth={1.5}
          />
        </svg>
      </div>
    );
  };

  return (
    <div
      className={`ae-panel ae-timeline ${focused ? 'focused' : ''}`}
      style={{ flex: 1 }}
      onMouseDown={onFocus}
    >
      {/* Timeline Header Bar */}
      <div className="ae-timeline-toolbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="ae-timecode-lg">{formatTimecode(time, comp.fps)}</span>
          <span
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: 10,
              color: '#9fb8d1',
              padding: '2px 6px',
              background: '#141414',
              border: '1px solid #2e2e2e',
            }}
          >
            F {Math.floor(time * comp.fps) + 1} / {Math.floor(duration * comp.fps)} • {comp.fps}fps
          </span>

          <button
            className={`ae-tool-btn ${onionSkin ? 'active' : ''}`}
            onClick={onToggleOnionSkin}
            title="Toggle Onion Skin (Adobe Animate ghost frames)"
          >
            <Layers size={12} />
            <span>Onion</span>
          </button>

          <button
            className="ae-tool-btn"
            onClick={onInsertKeyframeF6}
            title="Insert Keyframe at current frame (F6)"
          >
            <Plus size={12} />
            <span>F6 Key</span>
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <Search size={12} color="#777" />
            <input
              className="ae-input"
              style={{ width: 112, height: 20 }}
              placeholder="Filter layers..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <button
            className={`ae-tool-btn ${graphMode ? 'active' : ''}`}
            onClick={() => setGraphMode(!graphMode)}
            title="Toggle Value Graph Editor"
          >
            <Activity size={13} />
            <span>Graph</span>
          </button>

          {selectedLayerId && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <button
                className="ae-icon-btn"
                onClick={() => onReorderLayer(selectedLayerId, 'up')}
                title="Move Layer Up (Forward)"
              >
                <ArrowUp size={12} />
              </button>
              <button
                className="ae-icon-btn"
                onClick={() => onReorderLayer(selectedLayerId, 'down')}
                title="Move Layer Down (Backward)"
              >
                <ArrowDown size={12} />
              </button>
            </div>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {selectedKf && selectedKfObj && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <span style={{ color: '#8c8c8c', fontSize: 10 }}>Easing:</span>
              <select
                className="ae-select"
                style={{ width: 126, height: 20, fontSize: 10 }}
                value={typeof selectedKfObj.easing === 'string' ? selectedKfObj.easing : 'linear'}
                onChange={(e) =>
                  onSetKeyframeEasing(
                    selectedKf.layerId,
                    selectedKf.prop,
                    selectedKf.keyframeId,
                    e.target.value
                  )
                }
              >
                {EASING_NAMES.map((en) => (
                  <option key={en} value={en}>
                    {en}
                  </option>
                ))}
              </select>
              <button
                className="ae-icon-btn"
                style={{ color: '#d95353' }}
                title="Delete Selected Keyframe (Del)"
                onClick={() =>
                  onDeleteKeyframe(selectedKf.layerId, selectedKf.prop, selectedKf.keyframeId)
                }
              >
                <Trash2 size={12} />
              </button>
            </div>
          )}

          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <span style={{ color: '#777', fontSize: 10 }}>Zoom</span>
            <input
              type="range"
              min={50}
              max={360}
              value={pxPerSec}
              onChange={(e) => setPxPerSec(Number(e.target.value))}
              style={{ width: 84, accentColor: '#2d8ceb' }}
            />
          </div>
        </div>
      </div>

      {/* Main Split Timeline Body */}
      <div className="ae-timeline-body">
        {/* Left Columns: Layer Switches, Label, Name, Parent */}
        <div className="ae-tl-left">
          <div className="ae-tl-col-header">
            <span style={{ width: 54 }}>Switches</span>
            <span style={{ width: 22 }}>#</span>
            <span style={{ flex: 1 }}>Layer Name</span>
            <span style={{ width: 92 }}>Parent</span>
          </div>

          <div
            ref={leftScrollRef}
            className="ae-tl-rows-scroll"
            onScroll={syncScrollFromLeft}
          >
            {filteredLayers.map((layer, index) => {
              const isSelected = layer.id === selectedLayerId;
              const isExp = Boolean(expanded[layer.id]);
              const labelHex =
                AE_LABEL_COLORS[layer.labelColor as keyof typeof AE_LABEL_COLORS] || '#4da8b8';

              const cycleLabelColor = (e: React.MouseEvent) => {
                e.stopPropagation();
                const idx = AE_LABEL_NAMES.indexOf(layer.labelColor);
                const next = AE_LABEL_NAMES[(idx + 1) % AE_LABEL_NAMES.length];
                onUpdateLayerMeta(layer.id, { labelColor: next });
              };

              return (
                <React.Fragment key={layer.id}>
                  <div
                    className={`ae-tl-row ${index % 2 === 1 ? 'odd' : ''} ${
                      isSelected ? 'selected' : ''
                    }`}
                    onClick={() => onSelectLayer(layer.id)}
                  >
                    <button
                      className="ae-icon-btn"
                      style={{ width: 16, height: 16 }}
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdateLayerMeta(layer.id, { visible: !layer.visible });
                      }}
                      title="Toggle Visibility"
                    >
                      {layer.visible ? (
                        <Eye size={11} color="#cfcfcf" />
                      ) : (
                        <EyeOff size={11} color="#555" />
                      )}
                    </button>

                    <button
                      className="ae-icon-btn"
                      style={{ width: 16, height: 16 }}
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdateLayerMeta(layer.id, { solo: !layer.solo });
                      }}
                      title="Solo Layer"
                    >
                      <Circle
                        size={8}
                        fill={layer.solo ? '#4aa8f5' : 'none'}
                        color={layer.solo ? '#4aa8f5' : '#555'}
                      />
                    </button>

                    <button
                      className="ae-icon-btn"
                      style={{ width: 16, height: 16 }}
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdateLayerMeta(layer.id, { locked: !layer.locked });
                      }}
                      title="Lock Layer"
                    >
                      {layer.locked ? (
                        <Lock size={10} color="#d9a536" />
                      ) : (
                        <Unlock size={10} color="#555" />
                      )}
                    </button>

                    <span
                      className="ae-label-chip"
                      style={{ background: labelHex }}
                      onClick={cycleLabelColor}
                      title="Click to cycle After Effects label color"
                    />

                    <button
                      className="ae-icon-btn"
                      style={{ width: 14, height: 16 }}
                      onClick={(e) => {
                        e.stopPropagation();
                        setExpanded((prev) => ({ ...prev, [layer.id]: !prev[layer.id] }));
                      }}
                      title="Expand / Collapse Animatable Properties"
                    >
                      {isExp ? <ChevronDown size={11} /> : <ChevronRight size={11} />}
                    </button>

                    <span
                      style={{
                        width: 18,
                        color: '#777',
                        fontFamily: 'var(--font-mono)',
                        fontSize: 10,
                      }}
                    >
                      {index + 1}
                    </span>

                    <span
                      style={{
                        flex: 1,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        color: isSelected ? '#ffffff' : '#d8d8d8',
                        fontWeight: isSelected ? 600 : 400,
                      }}
                    >
                      {layer.name}
                    </span>

                    <select
                      className="ae-select"
                      style={{ width: 88, height: 18, fontSize: 10 }}
                      value={layer.parentId || ''}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) =>
                        onUpdateLayerMeta(layer.id, { parentId: e.target.value || null })
                      }
                    >
                      <option value="">None</option>
                      {project.layers
                        .filter((other) => other.id !== layer.id)
                        .map((other, oIdx) => (
                          <option key={other.id} value={other.id}>
                            {oIdx + 1}. {other.name}
                          </option>
                        ))}
                    </select>
                  </div>

                  {isExp &&
                    getLayerPropsToShow(layer).map((prop) => {
                      const kfs = layer.keyframes?.[prop] || [];
                      const hasKf = kfs.length > 0;
                      const atKf = kfs.some((k) => Math.abs(k.time - time) < 0.015);
                      const curVal = evaluateProperty(layer, prop, time);
                      const isPct =
                        prop === 'scaleX' ||
                        prop === 'scaleY' ||
                        prop === 'opacity' ||
                        prop === 'trimStart' ||
                        prop === 'trimEnd' ||
                        prop === 'textReveal';
                      const isColor = prop === 'fill' || prop === 'stroke';

                      return (
                        <div
                          key={`${layer.id}_${prop}`}
                          className={`ae-tl-row subrow ${
                            selectedKf?.layerId === layer.id && selectedKf?.prop === prop
                              ? 'selected'
                              : ''
                          }`}
                          onClick={() => {
                            onSelectLayer(layer.id);
                            setActiveGraphProp(prop);
                          }}
                        >
                          <button
                            className={`ae-icon-btn ${hasKf ? 'active' : ''}`}
                            style={{ width: 15, height: 15 }}
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleStopwatch(layer.id, prop);
                            }}
                            title="Toggle Keyframing"
                          >
                            <Timer size={10} />
                          </button>

                          <button
                            className={`ae-icon-btn ${atKf ? 'active' : ''}`}
                            style={{ width: 14, height: 15 }}
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleKeyframe(layer.id, prop);
                            }}
                            title="Add/Remove Keyframe at CTI"
                          >
                            <Diamond size={8} fill={atKf ? '#2d8ceb' : 'none'} />
                          </button>

                          <span style={{ flex: 1, color: '#9c9c9c', fontSize: 10 }}>
                            {PROP_LABELS[prop] || prop}
                          </span>

                          {isColor ? (
                            <span
                              style={{
                                width: 14,
                                height: 12,
                                background: String(curVal),
                                border: '1px solid #444',
                                display: 'inline-block',
                                marginRight: 6,
                              }}
                            />
                          ) : (
                            <ScrubInput
                              value={Number(curVal ?? 0)}
                              multiplier={isPct ? 100 : 1}
                              suffix={isPct ? '%' : prop === 'rotation' ? '°' : ''}
                              decimals={isPct ? 0 : 1}
                              step={isPct ? 1 : 1}
                              width={56}
                              onChange={(v) => onUpdateLayerPropAtTime(layer.id, prop, v)}
                            />
                          )}
                        </div>
                      );
                    })}
                </React.Fragment>
              );
            })}
          </div>
        </div>

        {/* Right Side: Time Ruler + Track Bars / Keyframes OR Graph Editor */}
        <div className="ae-tl-right">
          {/* Time Ruler */}
          <div
            ref={rulerRef}
            style={{
              height: 24,
              background: '#222222',
              borderBottom: '1px solid #0d0d0d',
              position: 'relative',
              overflow: 'hidden',
              cursor: 'ew-resize',
              flexShrink: 0,
            }}
            onMouseDown={startScrubRuler}
          >
            <div style={{ position: 'relative', width: trackWidth, height: '100%' }}>
              {ticks.map((tk) => (
                <div
                  key={tk.t}
                  style={{
                    position: 'absolute',
                    left: timeToX(tk.t),
                    bottom: 0,
                    height: tk.major ? 12 : 6,
                    borderLeft: `1px solid ${tk.major ? '#555' : '#353535'}`,
                  }}
                >
                  {tk.label && (
                    <span
                      style={{
                        position: 'absolute',
                        top: -9,
                        left: 3,
                        fontSize: 9,
                        fontFamily: 'var(--font-mono)',
                        color: '#888',
                      }}
                    >
                      {tk.label}
                    </span>
                  )}
                </div>
              ))}
              {/* CTI Playhead Handle */}
              <div
                style={{
                  position: 'absolute',
                  left: timeToX(time) - 6,
                  top: 0,
                  width: 12,
                  height: 14,
                  background: '#2d8ceb',
                  borderBottom: '2px solid #75bcff',
                  pointerEvents: 'none',
                }}
              />
            </div>
          </div>

          {/* Tracks Scroll Area */}
          <div
            ref={rightScrollRef}
            className="ae-tl-tracks-scroll"
            onScroll={syncScrollFromRight}
          >
            {graphMode ? (
              renderGraphEditor()
            ) : (
              <div style={{ position: 'relative', width: trackWidth, minHeight: '100%' }}>
                {/* Vertical Second Grid Lines */}
                {ticks
                  .filter((tk) => tk.major)
                  .map((tk) => (
                    <div
                      key={tk.t}
                      style={{
                        position: 'absolute',
                        top: 0,
                        bottom: 0,
                        left: timeToX(tk.t),
                        width: 1,
                        background: '#222222',
                        pointerEvents: 'none',
                      }}
                    />
                  ))}

                {/* Layer Bars & Keyframe Diamond Rows */}
                {filteredLayers.map((layer, index) => {
                  const isSelected = layer.id === selectedLayerId;
                  const isExp = Boolean(expanded[layer.id]);
                  const labelHex =
                    AE_LABEL_COLORS[layer.labelColor as keyof typeof AE_LABEL_COLORS] || '#4da8b8';
                  const barLeft = timeToX(layer.inTime);
                  const barWidth = Math.max(10, timeToX(layer.outTime) - barLeft);

                  // Unique summary keyframe times when collapsed
                  const summaryTimes = new Set<number>();
                  if (!isExp) {
                    for (const arr of Object.values(layer.keyframes || {})) {
                      for (const k of arr || []) summaryTimes.add(Number(k.time.toFixed(3)));
                    }
                  }

                  return (
                    <React.Fragment key={layer.id}>
                      <div
                        className={`ae-tl-track-row ${index % 2 === 1 ? 'odd' : ''} ${
                          isSelected ? 'selected' : ''
                        }`}
                        onClick={() => onSelectLayer(layer.id)}
                      >
                        {/* Solid flat AE Layer Duration Bar */}
                        <div
                          className="ae-layer-bar"
                          style={{
                            left: barLeft,
                            width: barWidth,
                            background: labelHex,
                            opacity: layer.visible ? 0.82 : 0.25,
                          }}
                          onMouseDown={(e) => startDragBar(e, layer, 'move')}
                        >
                          <div
                            className="ae-layer-bar-handle left"
                            onMouseDown={(e) => startDragBar(e, layer, 'left')}
                          />
                          <span
                            style={{
                              fontSize: 9,
                              color: '#111111',
                              fontWeight: 700,
                              padding: '0 8px',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              pointerEvents: 'none',
                            }}
                          >
                            {layer.name}
                          </span>
                          <div
                            className="ae-layer-bar-handle right"
                            onMouseDown={(e) => startDragBar(e, layer, 'right')}
                          />
                        </div>

                        {/* Collapsed Summary Keyframe Diamonds */}
                        {!isExp &&
                          [...summaryTimes].map((t) => (
                            <div
                              key={t}
                              className="ae-kf-summary"
                              style={{ left: timeToX(t) }}
                            />
                          ))}
                      </div>

                      {isExp &&
                        getLayerPropsToShow(layer).map((prop) => {
                          const kfs = layer.keyframes?.[prop] || [];
                          return (
                            <div
                              key={`${layer.id}_${prop}_track`}
                              className="ae-tl-track-row subrow"
                            >
                              {kfs.map((kf) => {
                                const isSelKf =
                                  selectedKf?.layerId === layer.id &&
                                  selectedKf?.prop === prop &&
                                  selectedKf?.keyframeId === kf.id;
                                const isEased = kf.easing && kf.easing !== 'linear';
                                return (
                                  <div
                                    key={kf.id}
                                    className={`ae-kf ${isEased ? 'eased' : ''} ${
                                      isSelKf ? 'selected' : ''
                                    }`}
                                    style={{ left: timeToX(kf.time) }}
                                    title={`${prop} = ${kf.value} @ ${kf.time}s (${kf.easing})`}
                                    onMouseDown={(e) =>
                                      startDragKeyframe(e, layer.id, prop, kf)
                                    }
                                    onContextMenu={(e) => {
                                      e.preventDefault();
                                      onDeleteKeyframe(layer.id, prop, kf.id);
                                    }}
                                  />
                                );
                              })}
                            </div>
                          );
                        })}
                    </React.Fragment>
                  );
                })}

                {/* Full-Height Blue CTI Playhead Line */}
                <div
                  style={{
                    position: 'absolute',
                    top: 0,
                    bottom: 0,
                    left: timeToX(time),
                    width: 1.5,
                    background: '#2d8ceb',
                    pointerEvents: 'none',
                    zIndex: 10,
                  }}
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
