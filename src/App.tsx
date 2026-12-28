import React, { useCallback, useEffect, useRef, useState } from 'react';
import { POSE_BONE_PROPS } from '../shared/animeData.js';
import { evaluateProperty, genId } from '../shared/engine.js';
import { applyOperation } from '../shared/operations.js';
import { buildTemplate } from '../shared/templates.js';
import { AiConnectModal } from './components/AiConnectModal';
import { AiModeWorkspace } from './components/AiModeWorkspace';
import { ExportModal } from './components/ExportModal';
import { LeftPanel } from './components/LeftPanel';
import { RightPanel } from './components/RightPanel';
import { Timeline } from './components/Timeline';
import { TopBar } from './components/TopBar';
import { Viewport } from './components/Viewport';
import { captureProjectToPng } from './renderer/canvasRenderer';
import type {
  AiLogEntry,
  CelStroke,
  Composition,
  Layer,
  LayerType,
  LlmConfig,
  PlaybackState,
  Project,
  PromptEntry,
  PromptMode,
  SelectedKeyframeRef,
  ServerInfo,
  ToolMode,
} from './types';

function cloneProject(p: Project): Project {
  return JSON.parse(JSON.stringify(p));
}

export const App: React.FC = () => {
  const [project, setProject] = useState<Project>(() => buildTemplate('toei-sakuga-slash') as Project);
  const [playback, setPlayback] = useState<PlaybackState>({
    time: 0.62,
    playing: true,
    loop: true,
  });
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>('cel_swordsman');
  const [selectedKf, setSelectedKf] = useState<SelectedKeyframeRef | null>(null);
  const [toolMode, setToolMode] = useState<ToolMode>('select');
  const [focusedPanel, setFocusedPanel] = useState<'left' | 'viewport' | 'right' | 'timeline'>('viewport');

  const [onionSkin, setOnionSkin] = useState(false);
  const [showGrid, setShowGrid] = useState(false);
  const [showSafeGuides, setShowSafeGuides] = useState(false);
  const [showCheckerboard, setShowCheckerboard] = useState(false);

  const [wsConnected, setWsConnected] = useState(false);
  const [aiMode, setAiMode] = useState(false);
  const [aiLog, setAiLog] = useState<AiLogEntry[]>([]);
  const [promptHistory, setPromptHistory] = useState<PromptEntry[]>([]);
  const [serverInfo, setServerInfo] = useState<ServerInfo | null>(null);
  const [showAiModal, setShowAiModal] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [timelineHeight, setTimelineHeight] = useState(275);

  const [undoStack, setUndoStack] = useState<Project[]>([]);
  const [redoStack, setRedoStack] = useState<Project[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const projectRef = useRef(project);
  projectRef.current = project;
  const playbackRef = useRef(playback);
  playbackRef.current = playback;
  const fileInputRef = useRef<HTMLInputElement>(null);

  const syncProjectToServer = useCallback((nextProject: Project) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'sync_project', project: nextProject }));
    }
  }, []);

  const commitProject = useCallback(
    (updater: (prev: Project) => Project, pushHistory = true) => {
      setProject((prev) => {
        const next = updater(prev);
        if (pushHistory) {
          setUndoStack((u) => [...u.slice(-39), cloneProject(prev)]);
          setRedoStack([]);
        }
        syncProjectToServer(next);
        return next;
      });
    },
    [syncProjectToServer]
  );

  // Live WebSocket bridge to Aimator server
  useEffect(() => {
    let closed = false;
    let reconnectTimer: number | null = null;

    const connect = () => {
      if (closed) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${proto}//${window.location.host}/ws`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => setWsConnected(true);

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg.type === 'init') {
            if (msg.project) setProject(msg.project);
            if (msg.playback) setPlayback(msg.playback);
            if (Array.isArray(msg.aiLog)) setAiLog(msg.aiLog);
            if (Array.isArray(msg.promptHistory)) setPromptHistory(msg.promptHistory);
            if (msg.serverInfo) setServerInfo(msg.serverInfo);
          } else if (msg.type === 'prompts_updated' && Array.isArray(msg.promptHistory)) {
            setPromptHistory(msg.promptHistory);
          } else if (msg.type === 'project_updated' && msg.project) {
            setProject(msg.project);
            if (msg.logEntry) setAiLog((prev) => [msg.logEntry, ...prev].slice(0, 100));
          } else if (msg.type === 'playback_updated' && msg.playback) {
            setPlayback(msg.playback);
            if (msg.logEntry) setAiLog((prev) => [msg.logEntry, ...prev].slice(0, 100));
          } else if (msg.type === 'capture_frame' && msg.requestId) {
            const result = captureProjectToPng(projectRef.current, {
              time: msg.time ?? playbackRef.current.time,
              times: msg.times ?? null,
              width: msg.width ?? 960,
              height: msg.height ?? null,
            });
            ws.send(JSON.stringify({ type: 'frame_captured', requestId: msg.requestId, ...result }));
          }
        } catch {
          // ignore
        }
      };

      ws.onclose = () => {
        setWsConnected(false);
        if (!closed) reconnectTimer = window.setTimeout(connect, 2000);
      };

      ws.onerror = () => ws.close();
    };

    connect();
    return () => {
      closed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, []);

  // Playback loop
  useEffect(() => {
    if (!playback.playing) return;
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;
      setPlayback((prev) => {
        if (!prev.playing) return prev;
        const dur = Math.max(0.2, projectRef.current.composition.duration);
        let nextTime = prev.time + dt;
        if (nextTime >= dur) {
          if (prev.loop) nextTime = nextTime % dur;
          else return { ...prev, time: dur, playing: false };
        }
        return { ...prev, time: nextTime };
      });
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [playback.playing]);

  const handleUndo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setRedoStack((r) => [...r, cloneProject(projectRef.current)]);
      setProject(last);
      syncProjectToServer(last);
      return prev.slice(0, -1);
    });
  }, [syncProjectToServer]);

  const handleRedo = useCallback(() => {
    setRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setUndoStack((u) => [...u, cloneProject(projectRef.current)]);
      setProject(last);
      syncProjectToServer(last);
      return prev.slice(0, -1);
    });
  }, [syncProjectToServer]);

  const handleDeleteLayer = useCallback(
    (layerId: string) => {
      commitProject((prev) => applyOperation(prev, { op: 'delete_layer', layerId }).project as Project);
      setSelectedLayerId((cur) => (cur === layerId ? null : cur));
    },
    [commitProject]
  );

  const handleDeleteKeyframe = useCallback(
    (layerId: string, prop: string, keyframeId: string) => {
      commitProject(
        (prev) =>
          applyOperation(prev, { op: 'delete_keyframe', layerId, property: prop, keyframeId })
            .project as Project
      );
      setSelectedKf(null);
    },
    [commitProject]
  );

  const handleSetKeyframeEasing = useCallback(
    (layerId: string, prop: string, keyframeId: string, easing: string) => {
      commitProject((prev) => {
        const next = cloneProject(prev);
        const layer = next.layers.find((l) => l.id === layerId);
        const kf = layer?.keyframes?.[prop]?.find((k) => k.id === keyframeId);
        if (kf) kf.easing = easing;
        return next;
      });
    },
    [commitProject]
  );

  // Adobe Animate F6: Insert Keyframe on selected layer at current frame!
  const handleInsertKeyframeF6 = useCallback(() => {
    const id = selectedLayerId;
    if (!id) return;
    const t = Number(playbackRef.current.time.toFixed(3));
    commitProject((prev) => {
      const next = cloneProject(prev);
      const target = next.layers.find((l) => l.id === id);
      if (!target) return next;
      const propsToKey =
        target.type === 'character'
          ? ['x', 'y', 'expression', 'mouth', ...POSE_BONE_PROPS]
          : ['x', 'y', 'scaleX', 'scaleY', 'rotation', 'opacity'];
      for (const prop of propsToKey) {
        if (!target.keyframes[prop]) target.keyframes[prop] = [];
        const arr = target.keyframes[prop];
        const val = evaluateProperty(target, prop, t);
        const idx = arr.findIndex((k) => Math.abs(k.time - t) < 0.015);
        if (idx >= 0) arr[idx].value = val;
        else {
          arr.push({ id: genId('kf'), time: t, value: val, easing: 'easeInOutCubic' });
          arr.sort((a, b) => a.time - b.time);
        }
      }
      return next;
    });
  }, [selectedLayerId, commitProject]);

  // Keyboard shortcuts (Adobe Animate + After Effects)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isInput) return;

      if (e.code === 'Space') {
        e.preventDefault();
        setPlayback((p) => ({ ...p, playing: !p.playing }));
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if (e.key === 'F6') {
        e.preventDefault();
        handleInsertKeyframeF6();
      } else if (e.key === 'v' || e.key === 'V') {
        setToolMode('select');
      } else if (e.key === 'h' || e.key === 'H') {
        setToolMode('hand');
      } else if (e.key === 'w' || e.key === 'W') {
        setToolMode('rotate');
      } else if (e.key === 'b' || e.key === 'B') {
        setToolMode('brush');
      } else if (e.key === 'Home') {
        setPlayback((p) => ({ ...p, time: 0, playing: false }));
      } else if (e.key === 'End') {
        setPlayback((p) => ({ ...p, time: projectRef.current.composition.duration, playing: false }));
      } else if (e.key === 'F9' && selectedKf) {
        e.preventDefault();
        handleSetKeyframeEasing(
          selectedKf.layerId,
          selectedKf.prop,
          selectedKf.keyframeId,
          'easeInOutCubic'
        );
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedKf) {
          handleDeleteKeyframe(selectedKf.layerId, selectedKf.prop, selectedKf.keyframeId);
        } else if (selectedLayerId) {
          handleDeleteLayer(selectedLayerId);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleUndo,
    handleRedo,
    handleInsertKeyframeF6,
    handleDeleteLayer,
    handleDeleteKeyframe,
    handleSetKeyframeEasing,
    selectedKf,
    selectedLayerId,
  ]);

  const handleAddLayer = (type: LayerType, extra: Record<string, unknown> = {}) => {
    let createdId: string | null = null;
    commitProject((prev) => {
      const res = applyOperation(prev, { op: 'add_layer', layerType: type, ...extra });
      createdId = res.createdIds?.[0] || null;
      return res.project as Project;
    });
    if (createdId) setSelectedLayerId(createdId);
  };

  const handleLoadTemplate = (id: string) => {
    commitProject((prev) => applyOperation(prev, { op: 'load_template', template: id }).project as Project);
    setPlayback((p) => ({ ...p, time: 0, playing: true }));
    setSelectedLayerId(null);
    setSelectedKf(null);
  };

  const handleUpdateComposition = (patch: Partial<Composition> & { projectName?: string }) => {
    commitProject((prev) => applyOperation(prev, { op: 'update_composition', ...patch }).project as Project);
  };

  const handleUpdateCamera = (patch: Record<string, unknown>) => {
    commitProject((prev) => applyOperation(prev, { op: 'update_camera', ...patch }).project as Project);
  };

  const handleUpdateLayerMeta = (layerId: string, patch: Partial<Layer>) => {
    commitProject((prev) => {
      const next = cloneProject(prev);
      const target = next.layers.find((l) => l.id === layerId);
      if (target) Object.assign(target, patch);
      return next;
    });
  };

  const handleUpdateLayerPropAtTime = (layerId: string, prop: string, value: number | string) => {
    const t = Number(playbackRef.current.time.toFixed(3));
    commitProject((prev) => {
      const next = cloneProject(prev);
      const target = next.layers.find((l) => l.id === layerId);
      if (!target) return next;
      const existingKfs = target.keyframes?.[prop];
      if (existingKfs && existingKfs.length > 0) {
        const idx = existingKfs.findIndex((k) => Math.abs(k.time - t) < 0.015);
        if (idx >= 0) existingKfs[idx].value = value;
        else {
          existingKfs.push({ id: genId('kf'), time: t, value, easing: 'easeInOutCubic' });
          existingKfs.sort((a, b) => a.time - b.time);
        }
      } else {
        target.props[prop] = value;
      }
      return next;
    }, false);
  };

  const handleUpdateXSheet = (
    layerId: string,
    xsheet: { celIndex: number; hold: number; label?: string }[]
  ) => {
    commitProject(
      (prev) => applyOperation(prev, { op: 'set_xsheet', layerId, xsheet }).project as Project
    );
  };

  const handleImportHandDrawnFiles = async (
    files: FileList,
    kind: 'genga' | 'bg' | 'sequence' | 'video'
  ) => {
    const readAsDataUrl = (file: File) =>
      new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsDataURL(file);
      });

    const uploadOne = async (file: File) => {
      const dataUrl = await readAsDataUrl(file);
      try {
        const res = await fetch('/api/assets/upload', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ dataUrl, filename: file.name }),
        });
        const data = await res.json();
        if (res.ok && data.url) return data.url as string;
      } catch {
        // fallback to inline dataUrl if server offline
      }
      return dataUrl;
    };

    try {
      if (kind === 'video') {
        const url = await uploadOne(files[0]);
        handleAddLayer('video', {
          name: `AI Video: ${files[0].name.slice(0, 20)}`,
          src: url,
          animeStep: 2,
          fit: 'cover',
        });
      } else if (kind === 'sequence') {
        const urls: { src: string; label: string }[] = [];
        const xsheet: { celIndex: number; hold: number; label: string }[] = [];
        for (let i = 0; i < files.length; i++) {
          const url = await uploadOne(files[i]);
          urls.push({ src: url, label: `Cel #${i + 1}` });
          xsheet.push({ celIndex: i, hold: 2, label: `Cel #${i + 1}` });
        }
        handleAddLayer('celSequence', {
          name: `Hand-Drawn Cels (${files.length}f)`,
          celImages: urls,
          xsheet,
          keyMode: 'none',
        });
      } else if (kind === 'genga') {
        const url = await uploadOne(files[0]);
        handleAddLayer('celSequence', {
          name: `Genga Sheet: ${files[0].name.slice(0, 20)}`,
          sheetSrc: url,
          cols: 2,
          rows: 2,
          keyMode: 'green',
          keyThreshold: 40,
          xsheet: [
            { celIndex: 0, hold: 8, label: 'K1: Anticipation' },
            { celIndex: 1, hold: 5, label: 'K2: Windup' },
            { celIndex: 2, hold: 5, label: 'K3: Smear / Peak' },
            { celIndex: 3, hold: 18, label: 'K4: Follow-Through' },
          ],
        });
      } else {
        const url = await uploadOne(files[0]);
        handleAddLayer('image', {
          name: `Plate: ${files[0].name.slice(0, 22)}`,
          src: url,
          fit: 'cover',
          position: 'bottom',
        });
      }
    } catch {
      // ignore
    }
  };

  const handleGenerateHandDrawnArt = async (opts: {
    prompt: string;
    artType: 'genga_sheet' | 'background' | 'impact_frame' | 'single_cel';
    provider: 'gemini' | 'openai';
    apiKey: string;
  }) => {
    try {
      const res = await fetch('/api/generate-art', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...opts, cols: 2, rows: 2, addToScene: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPromptHistory((prev) => [
          ...prev,
          {
            id: genId('prompt'),
            timestamp: new Date().toISOString(),
            prompt: opts.prompt,
            mode: 'llm',
            status: 'error',
            reply: data.error || 'Art generation failed',
            operationsCount: 0,
          },
        ]);
      } else if (Array.isArray(data.promptHistory)) {
        setPromptHistory(data.promptHistory);
      }
    } catch (err) {
      setPromptHistory((prev) => [
        ...prev,
        {
          id: genId('prompt'),
          timestamp: new Date().toISOString(),
          prompt: opts.prompt,
          mode: 'llm',
          status: 'error',
          reply: (err as Error).message,
          operationsCount: 0,
        },
      ]);
    }
  };

  const handlePoseCharacter = (layerId: string, pose: string) => {
    const t = Number(playbackRef.current.time.toFixed(3));
    commitProject(
      (prev) => applyOperation(prev, { op: 'pose_character', layerId, pose, time: t }).project as Project
    );
  };

  const handleAnimateAction = (layerId: string, action: string) => {
    const t = Number(playbackRef.current.time.toFixed(2));
    commitProject(
      (prev) =>
        applyOperation(prev, { op: 'animate_action', layerId, action, startTime: t, duration: 2.0 })
          .project as Project
    );
    setPlayback((p) => ({ ...p, time: t, playing: true }));
  };

  const handleAddCelStroke = (stroke: CelStroke) => {
    const fps = projectRef.current.composition.fps || 24;
    const frame = Math.floor(playbackRef.current.time * fps);
    commitProject((prev) => {
      let cur = prev;
      let celLayer = cur.layers.find((l) => l.id === selectedLayerId && l.type === 'cel');
      if (!celLayer) {
        celLayer = cur.layers.find((l) => l.type === 'cel');
      }
      if (!celLayer) {
        const added = applyOperation(cur, { op: 'add_layer', layerType: 'cel', name: 'Cel Ink Layer' });
        cur = added.project as Project;
        celLayer = cur.layers[0];
      }
      const res = applyOperation(cur, {
        op: 'add_cel_stroke',
        layerId: celLayer.id,
        frame,
        stroke,
      });
      return res.project as Project;
    });
  };

  const handleToggleStopwatch = (layerId: string, prop: string) => {
    const t = Number(playbackRef.current.time.toFixed(3));
    commitProject((prev) => {
      const next = cloneProject(prev);
      const target = next.layers.find((l) => l.id === layerId);
      if (!target) return next;
      const hasKfs = target.keyframes?.[prop] && target.keyframes[prop].length > 0;
      if (hasKfs) {
        target.props[prop] = evaluateProperty(target, prop, t);
        delete target.keyframes[prop];
      } else {
        target.keyframes[prop] = [
          { id: genId('kf'), time: t, value: target.props[prop], easing: 'easeInOutCubic' },
        ];
      }
      return next;
    });
  };

  const handleToggleKeyframe = (layerId: string, prop: string) => {
    const t = Number(playbackRef.current.time.toFixed(3));
    commitProject((prev) => {
      const next = cloneProject(prev);
      const target = next.layers.find((l) => l.id === layerId);
      if (!target) return next;
      if (!target.keyframes[prop]) target.keyframes[prop] = [];
      const arr = target.keyframes[prop];
      const idx = arr.findIndex((k) => Math.abs(k.time - t) < 0.015);
      if (idx >= 0) arr.splice(idx, 1);
      else {
        arr.push({
          id: genId('kf'),
          time: t,
          value: evaluateProperty(target, prop, t),
          easing: 'easeInOutCubic',
        });
        arr.sort((a, b) => a.time - b.time);
      }
      return next;
    });
  };

  const handleJumpKeyframe = (layerId: string, prop: string, dir: -1 | 1) => {
    const target = project.layers.find((l) => l.id === layerId);
    const arr = target?.keyframes?.[prop];
    if (!arr || arr.length === 0) return;
    const t = playback.time;
    if (dir < 0) {
      const prevKfs = arr.filter((k) => k.time < t - 0.01);
      if (prevKfs.length > 0) {
        setPlayback((p) => ({ ...p, playing: false, time: prevKfs[prevKfs.length - 1].time }));
      }
    } else {
      const nextKfs = arr.filter((k) => k.time > t + 0.01);
      if (nextKfs.length > 0) {
        setPlayback((p) => ({ ...p, playing: false, time: nextKfs[0].time }));
      }
    }
  };

  const handleMoveKeyframe = (layerId: string, prop: string, keyframeId: string, newTime: number) => {
    commitProject((prev) => {
      const next = cloneProject(prev);
      const target = next.layers.find((l) => l.id === layerId);
      const arr = target?.keyframes?.[prop];
      if (!arr) return next;
      const kf = arr.find((k) => k.id === keyframeId);
      if (kf) {
        kf.time = newTime;
        arr.sort((a, b) => a.time - b.time);
      }
      return next;
    }, false);
  };

  const handleApplyPreset = (layerId: string, preset: string) => {
    commitProject(
      (prev) =>
        applyOperation(prev, {
          op: 'apply_preset',
          layerId,
          preset,
          startTime: Number(playbackRef.current.time.toFixed(2)),
          duration: 0.65,
        }).project as Project
    );
  };

  const handleReorderLayer = (layerId: string, direction: 'up' | 'down') => {
    commitProject(
      (prev) => applyOperation(prev, { op: 'reorder_layer', layerId, direction }).project as Project
    );
  };

  const handlePlaybackAction = (
    action: 'play' | 'pause' | 'stop' | 'prevFrame' | 'nextFrame' | 'end' | 'toggleLoop'
  ) => {
    const fps = project.composition.fps || 24;
    const dur = project.composition.duration;
    setPlayback((prev) => {
      switch (action) {
        case 'play':
          return { ...prev, playing: true };
        case 'pause':
          return { ...prev, playing: false };
        case 'stop':
          return { ...prev, playing: false, time: 0 };
        case 'end':
          return { ...prev, playing: false, time: Math.max(0, dur - 1 / fps) };
        case 'prevFrame':
          return { ...prev, playing: false, time: Math.max(0, prev.time - 1 / fps) };
        case 'nextFrame':
          return { ...prev, playing: false, time: Math.min(dur, prev.time + 1 / fps) };
        case 'toggleLoop':
          return { ...prev, loop: !prev.loop };
        default:
          return prev;
      }
    });
  };

  const handleRunJsonOp = async (opJson: string): Promise<{ ok: boolean; message: string }> => {
    try {
      const parsed = JSON.parse(opJson);
      const res = await fetch('/api/op', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-aimator-source': 'console' },
        body: JSON.stringify(parsed),
      });
      const data = await res.json();
      if (!res.ok) return { ok: false, message: data.error || 'Operation failed' };
      return { ok: true, message: data.message || 'Executed successfully' };
    } catch (err) {
      return { ok: false, message: (err as Error).message };
    }
  };

  const handleSubmitPrompt = async (prompt: string, mode: PromptMode, llm: LlmConfig) => {
    try {
      const res = await fetch('/api/prompts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, mode, llm: mode === 'llm' ? llm : null }),
      });
      const data = await res.json();
      if (Array.isArray(data.promptHistory)) setPromptHistory(data.promptHistory);
    } catch (err) {
      setPromptHistory((prev) => [
        ...prev,
        {
          id: genId('prompt'),
          timestamp: new Date().toISOString(),
          prompt,
          mode,
          status: 'error',
          reply: `Could not reach Aimator server: ${(err as Error).message}`,
          operationsCount: 0,
        },
      ]);
    }
  };

  const handleClearPromptHistory = async () => {
    setPromptHistory([]);
    try {
      await fetch('/api/prompts', { method: 'DELETE' });
    } catch {
      // ignore
    }
  };

  const handleImportJsonFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        commitProject((prev) => applyOperation(prev, { op: 'load_project', project: parsed }).project as Project);
      } catch {
        // ignore
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const startResizeTimeline = (e: React.MouseEvent) => {
    e.preventDefault();
    const startY = e.clientY;
    const origH = timelineHeight;
    const onMove = (ev: MouseEvent) => {
      const dy = startY - ev.clientY;
      setTimelineHeight(Math.max(170, Math.min(window.innerHeight - 240, origH + dy)));
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const selectedLayer = project.layers.find((l) => l.id === selectedLayerId) || null;

  return (
    <div className="ae-app">
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,.aimator.json"
        style={{ display: 'none' }}
        onChange={handleImportJsonFile}
      />

      <TopBar
        projectName={project.name}
        aiMode={aiMode}
        onToggleAiMode={setAiMode}
        toolMode={toolMode}
        onToolModeChange={setToolMode}
        onionSkin={onionSkin}
        onToggleOnionSkin={() => setOnionSkin((v) => !v)}
        onAddLayer={handleAddLayer}
        onNewProject={() => handleLoadTemplate('blank')}
        onLoadTemplate={handleLoadTemplate}
        onImportJson={() => fileInputRef.current?.click()}
        onExportModal={() => setShowExportModal(true)}
        onAiModal={() => setShowAiModal(true)}
        onUndo={handleUndo}
        onRedo={handleRedo}
        canUndo={undoStack.length > 0}
        canRedo={redoStack.length > 0}
        wsConnected={wsConnected}
        showGrid={showGrid}
        onToggleGrid={() => setShowGrid((v) => !v)}
        showSafeGuides={showSafeGuides}
        onToggleSafeGuides={() => setShowSafeGuides((v) => !v)}
        showCheckerboard={showCheckerboard}
        onToggleCheckerboard={() => setShowCheckerboard((v) => !v)}
      />

      {aiMode ? (
        <AiModeWorkspace
          project={project}
          playback={playback}
          promptHistory={promptHistory}
          onSeek={(t) => setPlayback((p) => ({ ...p, playing: false, time: t }))}
          onPlaybackAction={(action) => handlePlaybackAction(action)}
          onSubmitPrompt={handleSubmitPrompt}
          onGenerateHandDrawnArt={handleGenerateHandDrawnArt}
          onClearHistory={handleClearPromptHistory}
          onOpenAiModal={() => setShowAiModal(true)}
        />
      ) : (
        <div className="ae-workspace">
          <div className="ae-top-row">
            <LeftPanel
              project={project}
              aiLog={aiLog}
              wsConnected={wsConnected}
              focused={focusedPanel === 'left'}
              onFocus={() => setFocusedPanel('left')}
              onLoadTemplate={handleLoadTemplate}
              onAddLayer={handleAddLayer}
              onImportHandDrawnFiles={handleImportHandDrawnFiles}
              onOpenAiModal={() => setShowAiModal(true)}
              onRunJsonOp={handleRunJsonOp}
            />

            <Viewport
              project={project}
              time={playback.time}
              selectedLayerId={selectedLayerId}
              toolMode={toolMode}
              onionSkin={onionSkin}
              showGrid={showGrid}
              showSafeGuides={showSafeGuides}
              showCheckerboard={showCheckerboard}
              focused={focusedPanel === 'viewport'}
              onFocus={() => setFocusedPanel('viewport')}
              onSelectLayer={setSelectedLayerId}
              onUpdateLayerPropAtTime={handleUpdateLayerPropAtTime}
              onAddCelStroke={handleAddCelStroke}
            />

            <RightPanel
              project={project}
              playback={playback}
              selectedLayer={selectedLayer}
              focused={focusedPanel === 'right'}
              onFocus={() => setFocusedPanel('right')}
              onPlaybackAction={handlePlaybackAction}
              onUpdateComposition={handleUpdateComposition}
              onUpdateCamera={handleUpdateCamera}
              onUpdateLayerMeta={handleUpdateLayerMeta}
              onUpdateLayerPropAtTime={handleUpdateLayerPropAtTime}
              onUpdateXSheet={handleUpdateXSheet}
              onToggleKeyframe={handleToggleKeyframe}
              onToggleStopwatch={handleToggleStopwatch}
              onJumpKeyframe={handleJumpKeyframe}
              onPoseCharacter={handlePoseCharacter}
              onAnimateAction={handleAnimateAction}
              onApplyPreset={handleApplyPreset}
              onDeleteLayer={handleDeleteLayer}
            />
          </div>

          <div className="ae-resizer-h" onMouseDown={startResizeTimeline} />

          <div className="ae-bottom-row" style={{ height: timelineHeight }}>
            <Timeline
              project={project}
              time={playback.time}
              onionSkin={onionSkin}
              onToggleOnionSkin={() => setOnionSkin((v) => !v)}
              onInsertKeyframeF6={handleInsertKeyframeF6}
              selectedLayerId={selectedLayerId}
              selectedKf={selectedKf}
              focused={focusedPanel === 'timeline'}
              onFocus={() => setFocusedPanel('timeline')}
              onSeek={(t) => setPlayback((p) => ({ ...p, playing: false, time: t }))}
              onSelectLayer={setSelectedLayerId}
              onSelectKf={setSelectedKf}
              onUpdateLayerMeta={handleUpdateLayerMeta}
              onUpdateLayerPropAtTime={handleUpdateLayerPropAtTime}
              onToggleStopwatch={handleToggleStopwatch}
              onToggleKeyframe={handleToggleKeyframe}
              onMoveKeyframe={handleMoveKeyframe}
              onSetKeyframeEasing={handleSetKeyframeEasing}
              onDeleteKeyframe={handleDeleteKeyframe}
              onReorderLayer={handleReorderLayer}
            />
          </div>
        </div>
      )}

      {showAiModal && (
        <AiConnectModal
          serverInfo={serverInfo}
          wsConnected={wsConnected}
          onClose={() => setShowAiModal(false)}
        />
      )}

      {showExportModal && (
        <ExportModal
          project={project}
          currentTime={playback.time}
          onClose={() => setShowExportModal(false)}
        />
      )}
    </div>
  );
};
