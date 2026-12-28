import React, { useRef, useState } from 'react';
import { Bot, Film, Flame, ImagePlus, Library, Play, Plug, Terminal, Users } from 'lucide-react';
import {
  ANIME_FX_KINDS,
  BACKDROP_STYLES,
  CHARACTER_ARCHETYPES,
} from '../../shared/animeData.js';
import { getTemplateList } from '../../shared/templates.js';
import type { AiLogEntry, LayerType, Project } from '../types';

interface LeftPanelProps {
  project: Project;
  aiLog: AiLogEntry[];
  wsConnected: boolean;
  focused: boolean;
  onFocus: () => void;
  onLoadTemplate: (id: string) => void;
  onAddLayer: (type: LayerType, extra?: Record<string, unknown>) => void;
  onImportHandDrawnFiles: (files: FileList, kind: 'genga' | 'bg' | 'sequence' | 'video') => void;
  onOpenAiModal: () => void;
  onRunJsonOp: (opJson: string) => Promise<{ ok: boolean; message: string }>;
}

const SAMPLE_ANIME_OP = JSON.stringify(
  {
    op: 'batch',
    operations: [
      {
        op: 'add_layer',
        id: 'ninja_1',
        name: 'Shadow Shinobi',
        layerType: 'character',
        archetype: 'ninja',
        x: 360,
        y: 785,
        facing: 1,
      },
      {
        op: 'animate_action',
        layer: 'ninja_1',
        action: 'jumpAttack',
        startTime: 0.2,
        duration: 1.8,
      },
    ],
  },
  null,
  2
);

export const LeftPanel: React.FC<LeftPanelProps> = ({
  project,
  aiLog,
  wsConnected,
  focused,
  onFocus,
  onLoadTemplate,
  onAddLayer,
  onImportHandDrawnFiles,
  onOpenAiModal,
  onRunJsonOp,
}) => {
  const [tab, setTab] = useState<'library' | 'ai'>('library');
  const [jsonInput, setJsonInput] = useState(SAMPLE_ANIME_OP);
  const [runResult, setRunResult] = useState<{ ok: boolean; message: string } | null>(null);
  const gengaInputRef = useRef<HTMLInputElement>(null);
  const bgInputRef = useRef<HTMLInputElement>(null);
  const seqInputRef = useRef<HTMLInputElement>(null);
  const vidInputRef = useRef<HTMLInputElement>(null);
  const templates = getTemplateList();

  const handleRun = async () => {
    const res = await onRunJsonOp(jsonInput);
    setRunResult(res);
  };

  return (
    <div
      className={`ae-panel ${focused ? 'focused' : ''}`}
      style={{ width: 264, flexShrink: 0 }}
      onMouseDown={onFocus}
    >
      <div className="ae-panel-tabs">
        <div className="ae-panel-tabs-left">
          <button
            className={`ae-panel-tab ${tab === 'library' ? 'active' : ''}`}
            onClick={() => setTab('library')}
          >
            <Library size={12} />
            <span>Anime Library</span>
          </button>
          <button
            className={`ae-panel-tab ${tab === 'ai' ? 'active' : ''}`}
            onClick={() => setTab('ai')}
          >
            <Bot size={12} />
            <span>AI Bridge</span>
            {aiLog.length > 0 && <span className="ae-badge">{aiLog.length}</span>}
          </button>
        </div>
      </div>

      <div className="ae-panel-body">
        {tab === 'library' ? (
          <>
            <div className="ae-section">
              <div className="ae-section-header">
                <span>Active Scene</span>
                <span style={{ color: '#4aa8f5', fontFamily: 'var(--font-mono)', fontSize: 10 }}>
                  {project.composition.fps} fps
                </span>
              </div>
              <div className="ae-section-body">
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '6px 7px',
                    background: '#172330',
                    border: '1px solid #2d8ceb',
                  }}
                >
                  <Film size={15} color="#4aa8f5" />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ color: '#f0f0f0', fontWeight: 600 }}>{project.composition.name}</div>
                    <div style={{ color: '#8eaac7', fontSize: 10, fontFamily: 'var(--font-mono)' }}>
                      {project.composition.width}×{project.composition.height} • {project.composition.duration}s •{' '}
                      {project.layers.length} layers
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Hand-Drawn Studio Cel & Genga Importers (Toei / WIT Pipeline) */}
            <div className="ae-section">
              <div className="ae-section-header">
                <span>
                  <ImagePlus size={11} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                  Hand-Drawn Sakuga Cels
                </span>
              </div>
              <div className="ae-section-body">
                <input
                  ref={gengaInputRef}
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    if (e.target.files?.length) onImportHandDrawnFiles(e.target.files, 'genga');
                    e.target.value = '';
                  }}
                />
                <input
                  ref={bgInputRef}
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    if (e.target.files?.length) onImportHandDrawnFiles(e.target.files, 'bg');
                    e.target.value = '';
                  }}
                />
                <input
                  ref={seqInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    if (e.target.files?.length) onImportHandDrawnFiles(e.target.files, 'sequence');
                    e.target.value = '';
                  }}
                />
                <input
                  ref={vidInputRef}
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    if (e.target.files?.length) onImportHandDrawnFiles(e.target.files, 'video');
                    e.target.value = '';
                  }}
                />
                <button
                  className="ae-btn primary"
                  onClick={() => gengaInputRef.current?.click()}
                  title="Import a 2x2 or 3x2 hand-drawn Genga sprite sheet (auto green/white key + foot-pin)"
                >
                  + Import Genga Sheet (2×2)
                </button>
                <div className="ae-preset-grid">
                  <button
                    className="ae-btn"
                    onClick={() => vidInputRef.current?.click()}
                    title="Import AI Video In-Between clip (.mp4/.webm from Kling/Veo/Wan) with Anime-on-2s cadence"
                  >
                    + AI Video (2s)
                  </button>
                  <button
                    className="ae-btn"
                    onClick={() => seqInputRef.current?.click()}
                    title="Select multiple hand-drawn PNG frames for an X-Sheet cel sequence"
                  >
                    + Frame Cels
                  </button>
                  <button
                    className="ae-btn"
                    onClick={() => bgInputRef.current?.click()}
                    title="Import a hand-painted anime background or B&W impact frame"
                  >
                    + Painted BG
                  </button>
                  <button
                    className="ae-btn"
                    onClick={() => onAddLayer('animeFx', { fxKind: 'sakugaEmbers' })}
                    title="Add live 24fps wind & sakuga ember particles"
                  >
                    + 24fps Embers
                  </button>
                </div>
              </div>
            </div>

            {/* Ready-to-Animate Characters (Zero Drawing Needed!) */}
            <div className="ae-section">
              <div className="ae-section-header">
                <span>
                  <Users size={11} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                  Anime Character Puppets
                </span>
              </div>
              <div className="ae-section-body">
                <div className="ae-preset-grid">
                  {Object.entries(CHARACTER_ARCHETYPES).map(([key, arch]) => (
                    <button
                      key={key}
                      className="ae-btn"
                      onClick={() => onAddLayer('character', { archetype: key })}
                      title={`Spawn articulated ${arch.name} puppet`}
                    >
                      + {arch.name.split(' ')[0]}
                    </button>
                  ))}
                  <button
                    className="ae-btn"
                    onClick={() => onAddLayer('cel')}
                    title="Add blank frame-by-frame Cel Ink Layer"
                  >
                    + Cel Ink
                  </button>
                </div>
              </div>
            </div>

            {/* Anime Sakuga VFX Library */}
            <div className="ae-section">
              <div className="ae-section-header">
                <span>
                  <Flame size={11} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                  Sakuga VFX &amp; Manga SFX
                </span>
              </div>
              <div className="ae-section-body">
                <div className="ae-preset-grid">
                  {ANIME_FX_KINDS.map((fx) => (
                    <button
                      key={fx.id}
                      className="ae-btn"
                      title={fx.description}
                      onClick={() => onAddLayer('animeFx', { fxKind: fx.id })}
                    >
                      + {fx.shortLabel}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Cel Backdrops */}
            <div className="ae-section">
              <div className="ae-section-header">
                <span>Cel Anime Stages</span>
              </div>
              <div className="ae-section-body">
                <div className="ae-preset-grid">
                  {BACKDROP_STYLES.map((bg) => (
                    <button
                      key={bg.id}
                      className="ae-btn"
                      onClick={() =>
                        onAddLayer('backdrop', { backdropStyle: bg.id, position: 'bottom' })
                      }
                    >
                      {bg.label.split(' ')[0]} {bg.label.split(' ')[1] || ''}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Starter Anime Scenes */}
            <div className="ae-section">
              <div className="ae-section-header">
                <span>Anime Starter Scenes</span>
              </div>
              <div className="ae-section-body">
                {templates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="ae-list-item"
                    onClick={() => onLoadTemplate(tpl.id)}
                  >
                    <div style={{ color: '#eaeaea', fontWeight: 600 }}>{tpl.name}</div>
                    <div style={{ color: '#8a8a8a', fontSize: 10 }}>{tpl.description}</div>
                  </div>
                ))}
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="ae-section">
              <div className="ae-section-header">
                <span>MCP &amp; REST Connection</span>
                <span className={`ae-dot ${wsConnected ? 'online' : 'offline'}`} />
              </div>
              <div className="ae-section-body">
                <div style={{ color: '#a6a6a6', fontSize: 11 }}>
                  Connect Claude, Antigravity, or Cursor to direct 2D anime characters, poses,
                  actions, and sakuga VFX live.
                </div>
                <button className="ae-btn primary" onClick={onOpenAiModal}>
                  <Plug size={12} />
                  <span>Setup MCP / Copy AI Config</span>
                </button>
              </div>
            </div>

            <div className="ae-section">
              <div className="ae-section-header">
                <span>
                  <Terminal size={11} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                  Quick AI JSON Command
                </span>
              </div>
              <div className="ae-section-body">
                <textarea
                  className="ae-textarea"
                  rows={8}
                  value={jsonInput}
                  onChange={(e) => setJsonInput(e.target.value)}
                  spellCheck={false}
                />
                <button className="ae-btn primary" onClick={handleRun}>
                  <Play size={11} />
                  <span>Execute Operation</span>
                </button>
                {runResult && (
                  <div
                    style={{
                      padding: '4px 6px',
                      background: runResult.ok ? '#192b1d' : '#301919',
                      border: `1px solid ${runResult.ok ? '#387a44' : '#803434'}`,
                      color: runResult.ok ? '#96e0a4' : '#f2a2a2',
                      fontSize: 10,
                      wordBreak: 'break-word',
                    }}
                  >
                    {runResult.message}
                  </div>
                )}
              </div>
            </div>

            <div className="ae-section">
              <div className="ae-section-header">
                <span>Live AI Activity Log</span>
              </div>
              <div>
                {aiLog.length === 0 ? (
                  <div style={{ padding: 10, color: '#6e6e6e', fontSize: 11 }}>
                    No AI commands received yet. Use AI Mode or connect MCP to watch live edits.
                  </div>
                ) : (
                  aiLog.slice(0, 25).map((entry) => (
                    <div key={entry.id} className="ae-log-entry">
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                        <span className="ae-badge">
                          {entry.source} : {entry.op}
                        </span>
                        <span style={{ color: '#666', fontSize: 9, fontFamily: 'var(--font-mono)' }}>
                          {entry.timestamp.slice(11, 19)}
                        </span>
                      </div>
                      <div style={{ color: '#d0d0d0', wordBreak: 'break-word' }}>{entry.message}</div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
