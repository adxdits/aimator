import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Pause,
  Play,
  Plug,
  Repeat,
  RotateCcw,
  Send,
  Settings2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { formatTimecode } from '../../shared/engine.js';
import { renderComposition } from '../renderer/canvasRenderer';
import { subscribeMediaReady } from '../renderer/celMediaCache';
import type { LlmConfig, PlaybackState, Project, PromptEntry, PromptMode } from '../types';

interface AiModeWorkspaceProps {
  project: Project;
  playback: PlaybackState;
  promptHistory: PromptEntry[];
  onSeek: (time: number) => void;
  onPlaybackAction: (action: 'play' | 'pause' | 'stop' | 'toggleLoop') => void;
  onSubmitPrompt: (prompt: string, mode: PromptMode, llm: LlmConfig) => Promise<void>;
  onGenerateHandDrawnArt: (opts: {
    prompt: string;
    artType: 'genga_sheet' | 'background' | 'impact_frame' | 'single_cel';
    provider: 'gemini' | 'openai';
    apiKey: string;
  }) => Promise<void>;
  onClearHistory: () => void;
  onOpenAiModal: () => void;
}

const STARTER_PROMPTS = [
  'Load Toei / WIT hand-drawn sakuga slash cut',
  'Make the Toei sakuga cut faster and snappier',
  'Pirate captain throwing a fiery gomu punch in Wano style',
  'Hand-painted WIT Studio stormy ocean cliff sunset',
  'Stark black-and-white One Piece brush-ink impact frame',
  'Add impact camera shake',
];

const DEFAULT_LLM: LlmConfig = {
  provider: 'gemini',
  model: 'gemini-2.0-flash',
  apiKey: '',
  baseUrl: 'http://localhost:11434/v1',
};

function loadSavedLlm(): LlmConfig {
  try {
    const raw = localStorage.getItem('aimator_llm_config');
    if (raw) return { ...DEFAULT_LLM, ...JSON.parse(raw) };
  } catch {
    // ignore
  }
  return DEFAULT_LLM;
}

export const AiModeWorkspace: React.FC<AiModeWorkspaceProps> = ({
  project,
  playback,
  promptHistory,
  onSeek,
  onPlaybackAction,
  onSubmitPrompt,
  onGenerateHandDrawnArt,
  onClearHistory,
  onOpenAiModal,
}) => {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const feedRef = useRef<HTMLDivElement>(null);
  const scrubberRef = useRef<HTMLDivElement>(null);

  const [wrapSize, setWrapSize] = useState({ w: 860, h: 520 });
  const [promptText, setPromptText] = useState('');
  const [panelTab, setPanelTab] = useState<'art' | 'instant' | 'mcp'>('art');
  const [artType, setArtType] = useState<'genga_sheet' | 'background' | 'impact_frame' | 'single_cel'>('genga_sheet');
  const [artProvider, setArtProvider] = useState<'gemini' | 'openai'>('gemini');
  const [llmConfig, setLlmConfig] = useState<LlmConfig>(loadSavedLlm);
  const [showApiConfig, setShowApiConfig] = useState(false);
  const [busy, setBusy] = useState(false);
  const [mediaTick, setMediaTick] = useState(0);

  const comp = project.composition;
  const duration = Math.max(0.2, comp.duration);

  useEffect(() => subscribeMediaReady(() => setMediaTick((n) => n + 1)), []);

  useEffect(() => {
    try {
      localStorage.setItem('aimator_llm_config', JSON.stringify(llmConfig));
    } catch {
      // ignore
    }
  }, [llmConfig]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setWrapSize({
          w: Math.max(120, entry.contentRect.width),
          h: Math.max(120, entry.contentRect.height),
        });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const scale = Math.max(
      0.05,
      Math.min((wrapSize.w - 36) / comp.width, (wrapSize.h - 36) / comp.height)
    );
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
    renderComposition(ctx, project, playback.time, { showOverlays: false });
  }, [project, playback.time, wrapSize, comp.width, comp.height, mediaTick]);

  useEffect(() => {
    if (feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight;
    }
  }, [promptHistory]);

  const handleSend = async (customText?: string) => {
    const text = (customText ?? promptText).trim();
    if (!text || busy) return;
    if (!customText) setPromptText('');
    setBusy(true);
    try {
      if (panelTab === 'art') {
        if (llmConfig.apiKey.trim()) {
          await onGenerateHandDrawnArt({
            prompt: text,
            artType,
            provider: artProvider,
            apiKey: llmConfig.apiKey.trim(),
          });
        } else if (/\b(toei|wit|sakuga|fast|snappy|shake|clear)\b/i.test(text)) {
          await onSubmitPrompt(text, 'instant', llmConfig);
        } else {
          // Automatically queue for Antigravity / Claude MCP if no direct image key is entered yet
          await onSubmitPrompt(`[Hand-Drawn ${artType}] ${text}`, 'mcp', llmConfig);
        }
      } else if (panelTab === 'mcp') {
        await onSubmitPrompt(text, 'mcp', llmConfig);
      } else {
        await onSubmitPrompt(text, 'instant', llmConfig);
      }
    } finally {
      setBusy(false);
    }
  };

  const scrubFromClientX = (clientX: number) => {
    const el = scrubberRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    onSeek(Number((ratio * duration).toFixed(3)));
  };

  const handleScrubDown = (e: React.MouseEvent) => {
    e.preventDefault();
    scrubFromClientX(e.clientX);
    const onMove = (ev: MouseEvent) => scrubFromClientX(ev.clientX);
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const pct = Math.max(0, Math.min(100, (playback.time / duration) * 100));

  return (
    <div className="ae-aimode-layout">
      <div className="ae-aimode-stage">
        <div className="ae-panel-tabs">
          <div className="ae-panel-tabs-left">
            <div className="ae-panel-tab active">
              <span>Sakuga Preview: {comp.name}</span>
            </div>
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              paddingRight: 10,
              color: '#888',
              fontSize: 10,
              fontFamily: 'var(--font-mono)',
            }}
          >
            <span>{comp.width}×{comp.height}</span>
            <span>{comp.fps} FPS</span>
            <span>{project.layers.length} LAYERS</span>
          </div>
        </div>

        <div ref={wrapRef} className="ae-viewport-wrap">
          <div style={{ border: '1px solid #303030', lineHeight: 0 }}>
            <canvas ref={canvasRef} />
          </div>
        </div>

        <div className="ae-aimode-playback">
          <button className="ae-tool-btn" onClick={() => onPlaybackAction('stop')} title="Restart">
            <RotateCcw size={13} />
          </button>
          <button
            className={`ae-tool-btn ${playback.playing ? 'active' : 'primary'}`}
            style={{ width: 34 }}
            onClick={() => onPlaybackAction(playback.playing ? 'pause' : 'play')}
            title="Play / Pause (Space)"
          >
            {playback.playing ? <Pause size={13} /> : <Play size={13} />}
          </button>

          <span className="ae-timecode" style={{ minWidth: 78 }}>
            {formatTimecode(playback.time, comp.fps)}
          </span>

          <div ref={scrubberRef} className="ae-scrubber-track" onMouseDown={handleScrubDown}>
            <div className="ae-scrubber-rail">
              <div className="ae-scrubber-fill" style={{ width: `${pct}%` }} />
              <div className="ae-scrubber-head" style={{ left: `${pct}%` }} />
            </div>
          </div>

          <span style={{ color: '#777', fontFamily: 'var(--font-mono)', fontSize: 10 }}>
            F:{Math.floor(playback.time * comp.fps) + 1}/{Math.floor(duration * comp.fps)}
          </span>

          <button
            className={`ae-tool-btn ${playback.loop ? 'active' : ''}`}
            onClick={() => onPlaybackAction('toggleLoop')}
            title="Loop Playback"
          >
            <Repeat size={13} />
          </button>
        </div>
      </div>

      {/* Prompts-Only Hand-Drawn Sakuga Director */}
      <div className="ae-aimode-prompt-panel">
        <div className="ae-panel-tabs">
          <div className="ae-panel-tabs-left">
            <div className="ae-panel-tab active">
              <Bot size={12} color="#4aa8f5" />
              <span>AI Sakuga Director (Hand-Drawn)</span>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, paddingRight: 6 }}>
            {promptHistory.length > 0 && (
              <button className="ae-icon-btn" onClick={onClearHistory} title="Clear history">
                <Trash2 size={12} />
              </button>
            )}
            <button className="ae-icon-btn" onClick={onOpenAiModal} title="Connect Antigravity / Claude MCP">
              <Plug size={12} />
            </button>
          </div>
        </div>

        <div
          style={{
            padding: '7px 10px',
            background: '#191919',
            borderBottom: '1px solid #2b2b2b',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 6,
          }}
        >
          <div style={{ display: 'flex', gap: 4 }}>
            <button
              className={`ae-btn ${panelTab === 'art' ? 'primary' : ''}`}
              onClick={() => setPanelTab('art')}
              title="Generate real hand-drawn Toei/WIT Genga sheets, painted BGs & impact frames"
            >
              <Sparkles size={11} />
              <span>Hand-Drawn Art</span>
            </button>
            <button
              className={`ae-btn ${panelTab === 'instant' ? 'primary' : ''}`}
              onClick={() => setPanelTab('instant')}
            >
              Quick Timing
            </button>
            <button
              className={`ae-btn ${panelTab === 'mcp' ? 'primary' : ''}`}
              onClick={() => setPanelTab('mcp')}
            >
              MCP Queue
            </button>
          </div>

          {panelTab === 'art' && (
            <button
              className={`ae-icon-btn ${showApiConfig ? 'active' : ''}`}
              onClick={() => setShowApiConfig((v) => !v)}
              title="Set Gemini (Nano Banana) or OpenAI Image API Key"
            >
              <Settings2 size={13} />
            </button>
          )}
        </div>

        {/* Hand-Drawn Art Type Selector + Optional Direct API Key */}
        {panelTab === 'art' && (
          <div
            style={{
              padding: '7px 10px',
              background: '#151515',
              borderBottom: '1px solid #2c2c2c',
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
              {(
                [
                  ['genga_sheet', '2×2 Genga Cel Sheet'],
                  ['background', 'Hand-Painted BG'],
                  ['impact_frame', 'B&W Impact Frame'],
                  ['single_cel', 'Single Cel Frame'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  className={`ae-btn ${artType === id ? 'primary' : ''}`}
                  style={{ fontSize: 10 }}
                  onClick={() => setArtType(id)}
                >
                  {label}
                </button>
              ))}
            </div>

            {showApiConfig && (
              <>
                <div className="ae-prop-row">
                  <span className="ae-prop-label">Image AI</span>
                  <select
                    className="ae-select"
                    value={artProvider}
                    onChange={(e) => setArtProvider(e.target.value as 'gemini' | 'openai')}
                  >
                    <option value="gemini">Gemini Image / Nano Banana</option>
                    <option value="openai">OpenAI gpt-image-1 (Transparent)</option>
                  </select>
                </div>
                <div className="ae-prop-row">
                  <span className="ae-prop-label">API Key</span>
                  <input
                    type="password"
                    className="ae-input"
                    value={llmConfig.apiKey}
                    onChange={(e) => setLlmConfig((prev) => ({ ...prev, apiKey: e.target.value }))}
                    placeholder="Optional — or use Antigravity MCP for free"
                  />
                </div>
              </>
            )}
          </div>
        )}

        {/* Prompt History Feed */}
        <div ref={feedRef} className="ae-prompt-feed">
          {promptHistory.length === 0 ? (
            <div
              style={{
                padding: 12,
                background: '#171717',
                border: '1px solid #2b2b2b',
                color: '#9c9c9c',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
              }}
            >
              <div style={{ color: '#f0f0f0', fontWeight: 700, fontSize: 12 }}>
                True Hand-Drawn Toei / WIT Anime Pipeline
              </div>
              <div>
                No cheap stick figures — Aimator composites <strong>real hand-drawn AI Genga
                keyframe sheets</strong> (auto-sliced &amp; green/paper-keyed into transparent
                cels) with <strong>Japanese X-Sheet exposure timing</strong>, hand-painted
                backgrounds, and B&amp;W sumi-ink impact frames.
              </div>
              <div style={{ color: '#789bc0', fontSize: 10 }}>
                • Click <strong>Play</strong> on the left to watch the built-in hand-drawn Toei/WIT
                sakuga cut!
                <br />• Enter a Gemini/OpenAI key (gear icon) OR connect <strong>Antigravity via MCP</strong> to
                generate brand-new hand-drawn Genga sheets from prompts.
              </div>
            </div>
          ) : (
            promptHistory.map((item) => (
              <div key={item.id} className="ae-prompt-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="ae-badge">
                    {item.mode} • {item.status}
                  </span>
                  <span style={{ color: '#666', fontFamily: 'var(--font-mono)', fontSize: 9 }}>
                    {item.operationsCount > 0 ? `${item.operationsCount} ops • ` : ''}
                    {item.timestamp.slice(11, 19)}
                  </span>
                </div>
                <div className="ae-prompt-user">{item.prompt}</div>
                {item.reply && (
                  <div
                    className={`ae-prompt-reply ${
                      item.status === 'error'
                        ? 'error'
                        : item.status === 'pending'
                        ? 'pending'
                        : ''
                    }`}
                  >
                    {item.reply}
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        <div className="ae-chip-row">
          {STARTER_PROMPTS.map((chip) => (
            <button key={chip} className="ae-chip" disabled={busy} onClick={() => handleSend(chip)}>
              {chip}
            </button>
          ))}
        </div>

        <div className="ae-prompt-composer">
          <textarea
            className="ae-textarea"
            rows={3}
            value={promptText}
            onChange={(e) => setPromptText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder='Describe your hand-drawn Toei / WIT anime shot (e.g. "Pirate throwing a blazing punch in Wano sakuga style")...'
            disabled={busy}
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <button className="ae-btn" disabled={busy} onClick={() => handleSend('Load Toei / WIT hand-drawn sakuga slash cut')}>
              Reset Sakuga Cut
            </button>
            <button
              className="ae-btn primary"
              style={{ padding: '0 14px', height: 26, fontWeight: 600 }}
              disabled={busy || !promptText.trim()}
              onClick={() => handleSend()}
            >
              <Send size={12} />
              <span>{busy ? 'Drawing...' : panelTab === 'art' && llmConfig.apiKey ? 'Draw Hand-Drawn Cel' : 'Direct Cut'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
