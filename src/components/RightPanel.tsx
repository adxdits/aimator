import React, { useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Diamond,
  Flame,
  Link2,
  Pause,
  Play,
  Repeat,
  SkipBack,
  SkipForward,
  Sliders,
  Smile,
  Sparkles,
  StepBack,
  StepForward,
  Timer,
  Trash2,
  Unlink2,
  Zap,
} from 'lucide-react';
import {
  ANIME_ACTIONS,
  ANIME_FX_KINDS,
  ANIME_POSES,
  BACKDROP_STYLES,
  EXPRESSIONS,
  HAIR_STYLES,
  HAT_STYLES,
  MOUTH_SHAPES,
  WEAPON_STYLES,
} from '../../shared/animeData.js';
import { AE_LABEL_COLORS, evaluateLayerProps, formatTimecode } from '../../shared/engine.js';
import { PRESET_LIST } from '../../shared/presets.js';
import type { Composition, Layer, LayerProps, PlaybackState, Project } from '../types';
import { ScrubInput } from './ScrubInput';

interface RightPanelProps {
  project: Project;
  playback: PlaybackState;
  selectedLayer: Layer | null;
  focused: boolean;
  onFocus: () => void;
  onPlaybackAction: (
    action: 'play' | 'pause' | 'stop' | 'prevFrame' | 'nextFrame' | 'end' | 'toggleLoop'
  ) => void;
  onUpdateComposition: (patch: Partial<Composition> & { projectName?: string }) => void;
  onUpdateCamera: (patch: Record<string, unknown>) => void;
  onUpdateLayerMeta: (layerId: string, patch: Partial<Layer>) => void;
  onUpdateLayerPropAtTime: (layerId: string, prop: string, value: number | string) => void;
  onUpdateXSheet: (layerId: string, xsheet: { celIndex: number; hold: number; label?: string }[]) => void;
  onToggleKeyframe: (layerId: string, prop: string) => void;
  onToggleStopwatch: (layerId: string, prop: string) => void;
  onJumpKeyframe: (layerId: string, prop: string, dir: -1 | 1) => void;
  onPoseCharacter: (layerId: string, pose: string) => void;
  onAnimateAction: (layerId: string, action: string) => void;
  onApplyPreset: (layerId: string, preset: string) => void;
  onDeleteLayer: (layerId: string) => void;
}

export const RightPanel: React.FC<RightPanelProps> = ({
  project,
  playback,
  selectedLayer,
  focused,
  onFocus,
  onPlaybackAction,
  onUpdateComposition,
  onUpdateCamera,
  onUpdateLayerMeta,
  onUpdateLayerPropAtTime,
  onUpdateXSheet,
  onToggleKeyframe,
  onToggleStopwatch,
  onJumpKeyframe,
  onPoseCharacter,
  onAnimateAction,
  onApplyPreset,
  onDeleteLayer,
}) => {
  const [linkScale, setLinkScale] = useState(true);
  const comp = project.composition;
  const evaluated = selectedLayer
    ? (evaluateLayerProps(selectedLayer, playback.time) as LayerProps)
    : null;

  const hasKeyframes = (prop: string) =>
    Boolean(selectedLayer?.keyframes?.[prop] && selectedLayer.keyframes[prop].length > 0);

  const isAtKeyframe = (prop: string) =>
    Boolean(
      selectedLayer?.keyframes?.[prop]?.some((k) => Math.abs(k.time - playback.time) < 0.015)
    );

  const renderStopwatch = (prop: string) => {
    if (!selectedLayer) return null;
    const active = hasKeyframes(prop);
    return (
      <button
        className={`ae-icon-btn ${active ? 'active' : ''}`}
        style={{ width: 15, height: 15 }}
        onClick={() => onToggleStopwatch(selectedLayer.id, prop)}
        title={active ? `Remove all ${prop} keyframes` : `Enable keyframing for ${prop}`}
      >
        <Timer size={11} />
      </button>
    );
  };

  const renderKfNav = (prop: string) => {
    if (!selectedLayer || !hasKeyframes(prop)) return null;
    const atKf = isAtKeyframe(prop);
    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 1, marginLeft: 'auto' }}>
        <button
          className="ae-icon-btn"
          style={{ width: 13, height: 16 }}
          onClick={() => onJumpKeyframe(selectedLayer.id, prop, -1)}
          title={`Previous ${prop} keyframe`}
        >
          <ChevronLeft size={10} />
        </button>
        <button
          className={`ae-icon-btn ${atKf ? 'active' : ''}`}
          style={{ width: 14, height: 16 }}
          onClick={() => onToggleKeyframe(selectedLayer.id, prop)}
          title={`Add/Remove ${prop} keyframe at current time`}
        >
          <Diamond size={9} fill={atKf ? '#2d8ceb' : 'none'} />
        </button>
        <button
          className="ae-icon-btn"
          style={{ width: 13, height: 16 }}
          onClick={() => onJumpKeyframe(selectedLayer.id, prop, 1)}
          title={`Next ${prop} keyframe`}
        >
          <ChevronRight size={10} />
        </button>
      </span>
    );
  };

  return (
    <div
      className={`ae-panel ${focused ? 'focused' : ''}`}
      style={{ width: 320, flexShrink: 0 }}
      onMouseDown={onFocus}
    >
      <div className="ae-panel-tabs">
        <div className="ae-panel-tabs-left">
          <div className="ae-panel-tab active">
            <Sliders size={12} />
            <span>
              {selectedLayer?.type === 'celSequence'
                ? 'Genga Cel & X-Sheet'
                : selectedLayer?.type === 'image'
                ? 'Artwork Plate & Keyer'
                : selectedLayer?.type === 'character'
                ? 'Anime Puppet Inspector'
                : selectedLayer?.type === 'animeFx'
                ? 'Sakuga VFX Inspector'
                : selectedLayer
                ? 'Layer Properties'
                : 'Scene & Camera'}
            </span>
          </div>
        </div>
        {selectedLayer && (
          <button
            className="ae-icon-btn"
            style={{ marginRight: 4, color: '#c45c5c' }}
            onClick={() => onDeleteLayer(selectedLayer.id)}
            title="Delete selected layer"
          >
            <Trash2 size={12} />
          </button>
        )}
      </div>

      <div className="ae-panel-body">
        {/* Playback Preview Controls */}
        <div className="ae-section">
          <div className="ae-section-header">
            <span>Preview ({comp.fps} fps)</span>
            <span className="ae-timecode">{formatTimecode(playback.time, comp.fps)}</span>
          </div>
          <div className="ae-section-body">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <button className="ae-tool-btn" onClick={() => onPlaybackAction('stop')} title="First Frame">
                  <SkipBack size={13} />
                </button>
                <button className="ae-tool-btn" onClick={() => onPlaybackAction('prevFrame')} title="Prev Frame">
                  <StepBack size={13} />
                </button>
                <button
                  className={`ae-tool-btn ${playback.playing ? 'active' : 'primary'}`}
                  style={{ width: 34 }}
                  onClick={() => onPlaybackAction(playback.playing ? 'pause' : 'play')}
                  title="Play / Pause (Space)"
                >
                  {playback.playing ? <Pause size={13} /> : <Play size={13} />}
                </button>
                <button className="ae-tool-btn" onClick={() => onPlaybackAction('nextFrame')} title="Next Frame">
                  <StepForward size={13} />
                </button>
                <button className="ae-tool-btn" onClick={() => onPlaybackAction('end')} title="Last Frame">
                  <SkipForward size={13} />
                </button>
              </div>
              <button
                className={`ae-tool-btn ${playback.loop ? 'active' : ''}`}
                onClick={() => onPlaybackAction('toggleLoop')}
                title="Loop Playback"
              >
                <Repeat size={13} />
              </button>
            </div>
          </div>
        </div>

        {/* Scene & 2D Anime Camera Settings when no layer selected */}
        {!selectedLayer || !evaluated ? (
          <>
            <div className="ae-section">
              <div className="ae-section-header">
                <span>
                  <Camera size={11} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                  2D Anime Camera
                </span>
              </div>
              <div className="ae-section-body">
                <div className="ae-prop-row">
                  <span className="ae-prop-label">Camera Zoom</span>
                  <ScrubInput
                    value={Number(project.camera?.zoom ?? 1)}
                    multiplier={100}
                    min={0.3}
                    max={3}
                    step={1}
                    decimals={0}
                    suffix="%"
                    onChange={(v) => onUpdateCamera({ zoom: v })}
                  />
                </div>
                <div className="ae-prop-row">
                  <span className="ae-prop-label">Pan X / Y</span>
                  <div className="ae-prop-controls">
                    <ScrubInput
                      label="X"
                      value={Number(project.camera?.x ?? 0)}
                      decimals={0}
                      onChange={(v) => onUpdateCamera({ x: v })}
                    />
                    <ScrubInput
                      label="Y"
                      value={Number(project.camera?.y ?? 0)}
                      decimals={0}
                      onChange={(v) => onUpdateCamera({ y: v })}
                    />
                  </div>
                </div>
                <button
                  className="ae-btn primary"
                  onClick={() =>
                    onUpdateCamera({
                      shakeImpact: {
                        time: Number(playback.time.toFixed(2)),
                        duration: 0.4,
                        intensity: 28,
                      },
                    })
                  }
                >
                  <Zap size={12} />
                  <span>Add Impact Camera Shake at Playhead</span>
                </button>
              </div>
            </div>

            <div className="ae-section">
              <div className="ae-section-header">
                <span>Scene Settings</span>
              </div>
              <div className="ae-section-body">
                <div className="ae-prop-row">
                  <span className="ae-prop-label">Scene Name</span>
                  <input
                    className="ae-input"
                    value={project.name}
                    onChange={(e) => onUpdateComposition({ projectName: e.target.value })}
                  />
                </div>
                <div className="ae-prop-row">
                  <span className="ae-prop-label">Frame Rate</span>
                  <select
                    className="ae-select"
                    value={comp.fps}
                    onChange={(e) => onUpdateComposition({ fps: Number(e.target.value) })}
                  >
                    <option value={12}>12 fps (Anime on 2s)</option>
                    <option value={24}>24 fps (Standard Anime)</option>
                    <option value={30}>30 fps (Smooth)</option>
                  </select>
                </div>
                <div className="ae-prop-row">
                  <span className="ae-prop-label">Duration</span>
                  <ScrubInput
                    value={comp.duration}
                    min={0.5}
                    max={60}
                    step={0.1}
                    decimals={2}
                    suffix=" s"
                    onChange={(v) => onUpdateComposition({ duration: v })}
                  />
                </div>
              </div>
            </div>
          </>
        ) : (
          <>
            {/* NATIVE 60FPS SAKUGA CUT INSPECTOR */}
            {selectedLayer.type === 'sakugaCut' && (
              <div className="ae-section">
                <div className="ae-section-header">
                  <span>60fps Sakuga Scene Colors</span>
                </div>
                <div className="ae-section-body">
                  <div className="ae-prop-row">
                    <span className="ae-prop-label">Coat / Blade</span>
                    <div className="ae-prop-controls">
                      <input
                        type="color"
                        className="ae-color-swatch"
                        title="Haori Coat Color"
                        value={String(evaluated.primaryColor || '#b8252f')}
                        onChange={(e) =>
                          onUpdateLayerPropAtTime(selectedLayer.id, 'primaryColor', e.target.value)
                        }
                      />
                      <input
                        type="color"
                        className="ae-color-swatch"
                        title="Katana Slash / Lightning Accent"
                        value={String(evaluated.secondaryColor || '#48d6ff')}
                        onChange={(e) =>
                          onUpdateLayerPropAtTime(selectedLayer.id, 'secondaryColor', e.target.value)
                        }
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* HAND-DRAWN SAKUGA CEL SEQUENCE & JAPANESE X-SHEET INSPECTOR */}
            {(selectedLayer.type === 'celSequence' || selectedLayer.type === 'image') && (
              <>
                <div className="ae-section">
                  <div className="ae-section-header">
                    <span>Cel Keyer &amp; Compositing</span>
                  </div>
                  <div className="ae-section-body">
                    <div className="ae-prop-row">
                      <span className="ae-prop-label">Auto Keyer</span>
                      <select
                        className="ae-select"
                        value={String(evaluated.keyMode || 'none')}
                        onChange={(e) =>
                          onUpdateLayerPropAtTime(selectedLayer.id, 'keyMode', e.target.value)
                        }
                      >
                        <option value="none">None (Opaque / Native PNG)</option>
                        <option value="green">Green Screen (#00FF00 + Ink Despill)</option>
                        <option value="white">White Genga Paper → Transparent</option>
                        <option value="black">Black BG → Transparent VFX</option>
                      </select>
                    </div>
                    {evaluated.keyMode && evaluated.keyMode !== 'none' && (
                      <div className="ae-prop-row">
                        <span className="ae-prop-label">Key Threshold</span>
                        <ScrubInput
                          value={Number(evaluated.keyThreshold ?? 42)}
                          min={5}
                          max={160}
                          decimals={0}
                          onChange={(v) =>
                            onUpdateLayerPropAtTime(selectedLayer.id, 'keyThreshold', v)
                          }
                        />
                      </div>
                    )}
                    <div className="ae-prop-row">
                      <span className="ae-prop-label">Blend Mode</span>
                      <select
                        className="ae-select"
                        value={String(evaluated.blendMode || 'source-over')}
                        onChange={(e) =>
                          onUpdateLayerPropAtTime(selectedLayer.id, 'blendMode', e.target.value)
                        }
                      >
                        <option value="source-over">Normal</option>
                        <option value="multiply">Multiply (Genga Paper Ink)</option>
                        <option value="screen">Screen (Sakuga Glow)</option>
                        <option value="lighter">Add / Linear Dodge</option>
                        <option value="overlay">Overlay</option>
                      </select>
                    </div>
                    <div className="ae-prop-row">
                      <span className="ae-prop-label">Flip / Fit</span>
                      <div className="ae-prop-controls">
                        <button
                          className={`ae-btn ${Number(evaluated.flipX ?? 1) < 0 ? 'primary' : ''}`}
                          onClick={() =>
                            onUpdateLayerPropAtTime(
                              selectedLayer.id,
                              'flipX',
                              Number(evaluated.flipX ?? 1) < 0 ? 1 : -1
                            )
                          }
                        >
                          Flip H
                        </button>
                        {selectedLayer.type === 'image' && (
                          <select
                            className="ae-select"
                            value={String(evaluated.fit || 'cover')}
                            onChange={(e) =>
                              onUpdateLayerPropAtTime(selectedLayer.id, 'fit', e.target.value)
                            }
                          >
                            <option value="cover">Cover Stage</option>
                            <option value="contain">Fit Inside</option>
                            <option value="native">Custom Size</option>
                          </select>
                        )}
                      </div>
                    </div>
                    {selectedLayer.type === 'celSequence' && (
                      <>
                        <div className="ae-prop-row">
                          <span className="ae-prop-label">Smooth / Pin</span>
                          <div className="ae-prop-controls">
                            <button
                              className={`ae-btn ${Number(evaluated.alignFeet ?? 1) ? 'primary' : ''}`}
                              style={{ fontSize: 10 }}
                              title="Auto-align character feet across multi-sheet cels to prevent hopping"
                              onClick={() =>
                                onUpdateLayerPropAtTime(
                                  selectedLayer.id,
                                  'alignFeet',
                                  Number(evaluated.alignFeet ?? 1) ? 0 : 1
                                )
                              }
                            >
                              Foot-Pin
                            </button>
                            <ScrubInput
                              label="Trail"
                              value={Number(evaluated.motionTrail ?? 0)}
                              multiplier={100}
                              min={0}
                              max={0.6}
                              step={2}
                              decimals={0}
                              suffix="%"
                              onChange={(v) =>
                                onUpdateLayerPropAtTime(selectedLayer.id, 'motionTrail', v)
                              }
                            />
                          </div>
                        </div>
                        <div className="ae-prop-row">
                          <span className="ae-prop-label">Genga Grid</span>
                          <div className="ae-prop-controls">
                            <ScrubInput
                              label="C"
                              value={Number(evaluated.cols ?? 2)}
                              min={1}
                              max={8}
                              decimals={0}
                              onChange={(v) =>
                                onUpdateLayerPropAtTime(selectedLayer.id, 'cols', Math.round(v))
                              }
                            />
                            <ScrubInput
                              label="R"
                              value={Number(evaluated.rows ?? 2)}
                              min={1}
                              max={8}
                              decimals={0}
                              onChange={(v) =>
                                onUpdateLayerPropAtTime(selectedLayer.id, 'rows', Math.round(v))
                              }
                            />
                            <button
                              className={`ae-btn ${Number(evaluated.loopSequence ?? 1) ? 'primary' : ''}`}
                              style={{ fontSize: 10 }}
                              onClick={() =>
                                onUpdateLayerPropAtTime(
                                  selectedLayer.id,
                                  'loopSequence',
                                  Number(evaluated.loopSequence ?? 1) ? 0 : 1
                                )
                              }
                            >
                              Loop
                            </button>
                          </div>
                        </div>
                        <div className="ae-prop-row">
                          <span className="ae-prop-label">Display Size</span>
                          <div className="ae-prop-controls">
                            <ScrubInput
                              label="W"
                              value={Number(evaluated.width ?? 1120)}
                              min={100}
                              max={2400}
                              decimals={0}
                              onChange={(v) =>
                                onUpdateLayerPropAtTime(selectedLayer.id, 'width', Math.round(v))
                              }
                            />
                            <ScrubInput
                              label="H"
                              value={Number(evaluated.height ?? 820)}
                              min={100}
                              max={2400}
                              decimals={0}
                              onChange={(v) =>
                                onUpdateLayerPropAtTime(selectedLayer.id, 'height', Math.round(v))
                              }
                            />
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {/* Japanese Anime Exposure Sheet (X-Sheet / Timesheet) */}
                {selectedLayer.type === 'celSequence' && (
                  <div className="ae-section">
                    <div className="ae-section-header">
                      <span>Japanese Anime X-Sheet (Hold Frames)</span>
                    </div>
                    <div className="ae-section-body">
                      {(selectedLayer.xsheet || []).map((row, idx) => (
                        <div
                          key={idx}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 6,
                            padding: '3px 6px',
                            background: '#171717',
                            border: '1px solid #2b2b2b',
                          }}
                        >
                          <span style={{ color: '#d8d8d8', fontSize: 10 }}>
                            {row.label || `Cel #${row.celIndex + 1}`}
                          </span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                            <ScrubInput
                              label="Hold"
                              value={row.hold}
                              min={1}
                              max={96}
                              decimals={0}
                              suffix="f"
                              onChange={(v) => {
                                const next = [...(selectedLayer.xsheet || [])];
                                next[idx] = { ...row, hold: Math.max(1, Math.round(v)) };
                                onUpdateXSheet(selectedLayer.id, next);
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}

            {/* AI VIDEO IN-BETWEENER LAYER INSPECTOR */}
            {selectedLayer.type === 'video' && (
              <div className="ae-section">
                <div className="ae-section-header">
                  <span>AI Video In-Betweener (Anime Cadence)</span>
                </div>
                <div className="ae-section-body">
                  <div className="ae-prop-row">
                    <span className="ae-prop-label">Anime Cadence</span>
                    <select
                      className="ae-select"
                      value={String(evaluated.animeStep ?? 2)}
                      onChange={(e) =>
                        onUpdateLayerPropAtTime(selectedLayer.id, 'animeStep', Number(e.target.value))
                      }
                    >
                      <option value="1">On 1s (Full 24fps Fluid)</option>
                      <option value="2">On 2s (Classic Toei 12fps Sakuga)</option>
                      <option value="3">On 3s (Dramatic 8fps Anime)</option>
                    </select>
                  </div>
                  <div className="ae-prop-row">
                    <span className="ae-prop-label">Speed</span>
                    <ScrubInput
                      value={Number(evaluated.speed ?? 1)}
                      min={0.2}
                      max={3}
                      step={0.05}
                      decimals={2}
                      suffix="x"
                      onChange={(v) => onUpdateLayerPropAtTime(selectedLayer.id, 'speed', v)}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* ANIME CHARACTER PUPPET CONTROLS (ZERO DRAWING NEEDED!) */}
            {selectedLayer.type === 'character' && (
              <>
                <div className="ae-section">
                  <div className="ae-section-header">
                    <span>
                      <Flame size={11} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                      One-Click Anime Actions
                    </span>
                  </div>
                  <div className="ae-section-body">
                    <div className="ae-preset-grid">
                      {ANIME_ACTIONS.map((act) => (
                        <button
                          key={act.id}
                          className="ae-btn primary"
                          style={{ fontSize: 10 }}
                          title={act.description}
                          onClick={() => onAnimateAction(selectedLayer.id, act.id)}
                        >
                          {act.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="ae-section">
                  <div className="ae-section-header">
                    <span>Pose Picker (Keyframes at Frame)</span>
                  </div>
                  <div className="ae-section-body">
                    <div className="ae-preset-grid">
                      {Object.entries(ANIME_POSES).map(([key, pose]) => (
                        <button
                          key={key}
                          className="ae-btn"
                          style={{ fontSize: 10 }}
                          onClick={() => onPoseCharacter(selectedLayer.id, key)}
                        >
                          {pose.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="ae-section">
                  <div className="ae-section-header">
                    <span>
                      <Smile size={11} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                      Face Expression &amp; Lip-Sync
                    </span>
                  </div>
                  <div className="ae-section-body">
                    <div className="ae-prop-row">
                      <span className="ae-prop-label">
                        {renderStopwatch('expression')} Eyes / Face
                      </span>
                      <select
                        className="ae-select"
                        value={String(evaluated.expression || 'determined')}
                        onChange={(e) =>
                          onUpdateLayerPropAtTime(selectedLayer.id, 'expression', e.target.value)
                        }
                      >
                        {EXPRESSIONS.map((ex) => (
                          <option key={ex} value={ex}>
                            {ex}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="ae-prop-row">
                      <span className="ae-prop-label">
                        {renderStopwatch('mouth')} Lip-Sync
                      </span>
                      <select
                        className="ae-select"
                        value={String(evaluated.mouth || 'closed')}
                        onChange={(e) =>
                          onUpdateLayerPropAtTime(selectedLayer.id, 'mouth', e.target.value)
                        }
                      >
                        {MOUTH_SHAPES.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                <div className="ae-section">
                  <div className="ae-section-header">
                    <span>Character Gear &amp; Colors (Flat Cel)</span>
                  </div>
                  <div className="ae-section-body">
                    <div className="ae-prop-row">
                      <span className="ae-prop-label">Facing</span>
                      <div className="ae-prop-controls">
                        <button
                          className={`ae-btn ${Number(evaluated.facing ?? 1) >= 0 ? 'primary' : ''}`}
                          onClick={() => onUpdateLayerPropAtTime(selectedLayer.id, 'facing', 1)}
                        >
                          Right →
                        </button>
                        <button
                          className={`ae-btn ${Number(evaluated.facing ?? 1) < 0 ? 'primary' : ''}`}
                          onClick={() => onUpdateLayerPropAtTime(selectedLayer.id, 'facing', -1)}
                        >
                          ← Left
                        </button>
                      </div>
                    </div>
                    <div className="ae-prop-row">
                      <span className="ae-prop-label">Headgear</span>
                      <select
                        className="ae-select"
                        value={String(evaluated.hat || 'none')}
                        onChange={(e) => onUpdateLayerPropAtTime(selectedLayer.id, 'hat', e.target.value)}
                      >
                        {HAT_STYLES.map((h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="ae-prop-row">
                      <span className="ae-prop-label">Weapon / Fist</span>
                      <select
                        className="ae-select"
                        value={String(evaluated.weapon || 'none')}
                        onChange={(e) =>
                          onUpdateLayerPropAtTime(selectedLayer.id, 'weapon', e.target.value)
                        }
                      >
                        {WEAPON_STYLES.map((w) => (
                          <option key={w} value={w}>
                            {w}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="ae-prop-row">
                      <span className="ae-prop-label">Hair Style</span>
                      <select
                        className="ae-select"
                        value={String(evaluated.hairStyle || 'spiky')}
                        onChange={(e) =>
                          onUpdateLayerPropAtTime(selectedLayer.id, 'hairStyle', e.target.value)
                        }
                      >
                        {HAIR_STYLES.map((h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="ae-prop-row">
                      <span className="ae-prop-label">Outfit / Hair</span>
                      <div className="ae-prop-controls">
                        <input
                          type="color"
                          className="ae-color-swatch"
                          title="Outfit Color"
                          value={String(evaluated.outfitPrimary || '#c93333')}
                          onChange={(e) =>
                            onUpdateLayerPropAtTime(selectedLayer.id, 'outfitPrimary', e.target.value)
                          }
                        />
                        <input
                          type="color"
                          className="ae-color-swatch"
                          title="Hair Color"
                          value={String(evaluated.hairColor || '#1b1d24')}
                          onChange={(e) =>
                            onUpdateLayerPropAtTime(selectedLayer.id, 'hairColor', e.target.value)
                          }
                        />
                        <input
                          type="color"
                          className="ae-color-swatch"
                          title="Cape Color"
                          value={
                            String(evaluated.capeColor).startsWith('#')
                              ? String(evaluated.capeColor)
                              : '#1d2029'
                          }
                          onChange={(e) =>
                            onUpdateLayerPropAtTime(selectedLayer.id, 'capeColor', e.target.value)
                          }
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="ae-section">
                  <div className="ae-section-header">
                    <span>Puppet Bones &amp; Rubber Stretch</span>
                  </div>
                  <div className="ae-section-body">
                    <div className="ae-prop-row">
                      <span className="ae-prop-label">
                        {renderStopwatch('armStretch')} Arm Stretch
                      </span>
                      <div className="ae-prop-controls">
                        <ScrubInput
                          value={Number(evaluated.armStretch ?? 0)}
                          min={0}
                          max={6}
                          step={0.1}
                          decimals={2}
                          suffix="x"
                          onChange={(v) =>
                            onUpdateLayerPropAtTime(selectedLayer.id, 'armStretch', v)
                          }
                        />
                        {renderKfNav('armStretch')}
                      </div>
                    </div>
                    <div className="ae-prop-row">
                      <span className="ae-prop-label">
                        {renderStopwatch('capeFlow')} Cape Wind
                      </span>
                      <ScrubInput
                        value={Number(evaluated.capeFlow ?? 12)}
                        min={-80}
                        max={120}
                        decimals={0}
                        onChange={(v) => onUpdateLayerPropAtTime(selectedLayer.id, 'capeFlow', v)}
                      />
                    </div>
                    <div className="ae-prop-row">
                      <span className="ae-prop-label">Torso / Head</span>
                      <div className="ae-prop-controls">
                        <ScrubInput
                          label="T"
                          value={Number(evaluated.torsoTilt ?? 0)}
                          decimals={0}
                          suffix="°"
                          onChange={(v) =>
                            onUpdateLayerPropAtTime(selectedLayer.id, 'torsoTilt', v)
                          }
                        />
                        <ScrubInput
                          label="H"
                          value={Number(evaluated.headTilt ?? 0)}
                          decimals={0}
                          suffix="°"
                          onChange={(v) => onUpdateLayerPropAtTime(selectedLayer.id, 'headTilt', v)}
                        />
                      </div>
                    </div>
                    <div className="ae-prop-row">
                      <span className="ae-prop-label">Front Arm</span>
                      <div className="ae-prop-controls">
                        <ScrubInput
                          label="U"
                          value={Number(evaluated.rightUpperArm ?? 0)}
                          decimals={0}
                          suffix="°"
                          onChange={(v) =>
                            onUpdateLayerPropAtTime(selectedLayer.id, 'rightUpperArm', v)
                          }
                        />
                        <ScrubInput
                          label="F"
                          value={Number(evaluated.rightForearm ?? 0)}
                          decimals={0}
                          suffix="°"
                          onChange={(v) =>
                            onUpdateLayerPropAtTime(selectedLayer.id, 'rightForearm', v)
                          }
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* ANIME SAKUGA VFX INSPECTOR */}
            {selectedLayer.type === 'animeFx' && (
              <div className="ae-section">
                <div className="ae-section-header">
                  <span>Sakuga VFX Settings</span>
                </div>
                <div className="ae-section-body">
                  <div className="ae-prop-row">
                    <span className="ae-prop-label">FX Kind</span>
                    <select
                      className="ae-select"
                      value={String(evaluated.fxKind || 'speedLines')}
                      onChange={(e) =>
                        onUpdateLayerPropAtTime(selectedLayer.id, 'fxKind', e.target.value)
                      }
                    >
                      {ANIME_FX_KINDS.map((fx) => (
                        <option key={fx.id} value={fx.id}>
                          {fx.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  {(evaluated.fxKind === 'sfxText' || evaluated.fxKind === 'speechBubble') && (
                    <div className="ae-prop-row" style={{ alignItems: 'start' }}>
                      <span className="ae-prop-label">Text</span>
                      <textarea
                        className="ae-textarea"
                        rows={2}
                        value={String(evaluated.text || '')}
                        onChange={(e) =>
                          onUpdateLayerPropAtTime(selectedLayer.id, 'text', e.target.value)
                        }
                      />
                    </div>
                  )}
                  <div className="ae-prop-row">
                    <span className="ae-prop-label">Colors</span>
                    <div className="ae-prop-controls">
                      <input
                        type="color"
                        className="ae-color-swatch"
                        value={String(evaluated.primaryColor || '#ffffff')}
                        onChange={(e) =>
                          onUpdateLayerPropAtTime(selectedLayer.id, 'primaryColor', e.target.value)
                        }
                      />
                      <input
                        type="color"
                        className="ae-color-swatch"
                        value={String(evaluated.secondaryColor || '#d93636')}
                        onChange={(e) =>
                          onUpdateLayerPropAtTime(
                            selectedLayer.id,
                            'secondaryColor',
                            e.target.value
                          )
                        }
                      />
                    </div>
                  </div>
                  <div className="ae-prop-row">
                    <span className="ae-prop-label">
                      {renderStopwatch('fxProgress')} Progress
                    </span>
                    <div className="ae-prop-controls">
                      <ScrubInput
                        value={Number(evaluated.fxProgress ?? 0.5)}
                        multiplier={100}
                        min={0}
                        max={1}
                        step={1}
                        decimals={0}
                        suffix="%"
                        onChange={(v) =>
                          onUpdateLayerPropAtTime(selectedLayer.id, 'fxProgress', v)
                        }
                      />
                      {renderKfNav('fxProgress')}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* BACKDROP INSPECTOR */}
            {selectedLayer.type === 'backdrop' && (
              <div className="ae-section">
                <div className="ae-section-header">
                  <span>Cel Anime Backdrop</span>
                </div>
                <div className="ae-section-body">
                  <div className="ae-prop-row">
                    <span className="ae-prop-label">Stage Style</span>
                    <select
                      className="ae-select"
                      value={String(evaluated.backdropStyle || 'grandLineSea')}
                      onChange={(e) =>
                        onUpdateLayerPropAtTime(selectedLayer.id, 'backdropStyle', e.target.value)
                      }
                    >
                      {BACKDROP_STYLES.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* Layer Name & Transform (Shared for all layers) */}
            <div className="ae-section">
              <div className="ae-section-header">
                <span>Layer &amp; Transform</span>
                <span style={{ color: '#777', fontFamily: 'var(--font-mono)', fontSize: 10 }}>
                  {selectedLayer.type}
                </span>
              </div>
              <div className="ae-section-body">
                <div className="ae-prop-row">
                  <span className="ae-prop-label">Name</span>
                  <input
                    className="ae-input"
                    value={selectedLayer.name}
                    onChange={(e) => onUpdateLayerMeta(selectedLayer.id, { name: e.target.value })}
                  />
                </div>
                <div className="ae-prop-row">
                  <span className="ae-prop-label">Label Color</span>
                  <select
                    className="ae-select"
                    value={selectedLayer.labelColor}
                    onChange={(e) =>
                      onUpdateLayerMeta(selectedLayer.id, { labelColor: e.target.value })
                    }
                  >
                    {Object.keys(AE_LABEL_COLORS).map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="ae-prop-row">
                  <span className="ae-prop-label">
                    {renderStopwatch('x')} Position
                  </span>
                  <div className="ae-prop-controls">
                    <ScrubInput
                      label="X"
                      value={Number(evaluated.x)}
                      decimals={0}
                      onChange={(v) => onUpdateLayerPropAtTime(selectedLayer.id, 'x', v)}
                    />
                    <ScrubInput
                      label="Y"
                      value={Number(evaluated.y)}
                      decimals={0}
                      onChange={(v) => onUpdateLayerPropAtTime(selectedLayer.id, 'y', v)}
                    />
                    {renderStopwatch('y')}
                    {renderKfNav('y')}
                  </div>
                </div>
                <div className="ae-prop-row">
                  <span className="ae-prop-label">
                    {renderStopwatch('scaleX')} Scale
                  </span>
                  <div className="ae-prop-controls">
                    <button
                      className={`ae-icon-btn ${linkScale ? 'active' : ''}`}
                      onClick={() => setLinkScale(!linkScale)}
                      title="Constrain Proportions"
                    >
                      {linkScale ? <Link2 size={11} /> : <Unlink2 size={11} />}
                    </button>
                    <ScrubInput
                      value={Number(evaluated.scaleX)}
                      multiplier={100}
                      step={1}
                      decimals={0}
                      suffix="%"
                      onChange={(v) => {
                        onUpdateLayerPropAtTime(selectedLayer.id, 'scaleX', v);
                        if (linkScale) onUpdateLayerPropAtTime(selectedLayer.id, 'scaleY', v);
                      }}
                    />
                  </div>
                </div>
                <div className="ae-prop-row">
                  <span className="ae-prop-label">
                    {renderStopwatch('rotation')} Rotation
                  </span>
                  <div className="ae-prop-controls">
                    <ScrubInput
                      value={Number(evaluated.rotation)}
                      step={1}
                      decimals={0}
                      suffix="°"
                      onChange={(v) => onUpdateLayerPropAtTime(selectedLayer.id, 'rotation', v)}
                    />
                    {renderKfNav('rotation')}
                  </div>
                </div>
                <div className="ae-prop-row">
                  <span className="ae-prop-label">
                    {renderStopwatch('opacity')} Opacity
                  </span>
                  <div className="ae-prop-controls">
                    <ScrubInput
                      value={Number(evaluated.opacity)}
                      multiplier={100}
                      min={0}
                      max={1}
                      step={1}
                      decimals={0}
                      suffix="%"
                      onChange={(v) => onUpdateLayerPropAtTime(selectedLayer.id, 'opacity', v)}
                    />
                    {renderKfNav('opacity')}
                  </div>
                </div>
              </div>
            </div>

            {selectedLayer.type !== 'character' && selectedLayer.type !== 'backdrop' && (
              <div className="ae-section">
                <div className="ae-section-header">
                  <span>
                    <Sparkles size={11} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                    Motion Tweens (at Playhead)
                  </span>
                </div>
                <div className="ae-section-body">
                  <div className="ae-preset-grid">
                    {PRESET_LIST.slice(0, 8).map((pr) => (
                      <button
                        key={pr.id}
                        className="ae-btn"
                        title={pr.description}
                        onClick={() => onApplyPreset(selectedLayer.id, pr.id)}
                      >
                        {pr.id}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
