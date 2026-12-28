import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import { WebSocketServer } from 'ws';
import { EASING_NAMES } from '../shared/easings.js';
import {
  AE_LABEL_COLORS,
  ANIMATABLE_PROPS,
  genId,
  LAYER_TYPES,
  summarizeProject,
} from '../shared/engine.js';
import { applyOperation } from '../shared/operations.js';
import { PRESET_LIST } from '../shared/presets.js';
import { interpretPromptLocally } from '../shared/promptEngine.js';
import { renderProjectToSvg } from '../shared/svgRenderer.js';
import { buildTemplate, getTemplateList } from '../shared/templates.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const PROJECTS_DIR = path.join(ROOT_DIR, 'projects');
const ASSETS_DIR = path.join(ROOT_DIR, 'assets');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const CURRENT_PROJECT_FILE = path.join(PROJECTS_DIR, 'current.aimator.json');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const PORT = Number(process.env.AIMATOR_PORT || 4321);

if (!fs.existsSync(PROJECTS_DIR)) fs.mkdirSync(PROJECTS_DIR, { recursive: true });
if (!fs.existsSync(ASSETS_DIR)) fs.mkdirSync(ASSETS_DIR, { recursive: true });

function loadInitialProject() {
  try {
    if (fs.existsSync(CURRENT_PROJECT_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(CURRENT_PROJECT_FILE, 'utf8'));
      if (parsed && parsed.composition && Array.isArray(parsed.layers)) {
        return parsed;
      }
    }
  } catch (err) {
    console.warn('[aimator] Could not read saved current project, loading default template:', err.message);
  }
  const initial = buildTemplate('native-60fps-sakuga');
  saveCurrentProject(initial);
  return initial;
}

function saveCurrentProject(project) {
  try {
    fs.writeFileSync(CURRENT_PROJECT_FILE, JSON.stringify(project, null, 2), 'utf8');
  } catch (err) {
    console.error('[aimator] Failed to save current project:', err.message);
  }
}

let currentProject = loadInitialProject();
let playbackState = {
  time: 0.0,
  playing: true,
  loop: true,
};
const aiLog = [];
const promptHistory = [];
const pendingCaptures = new Map();

function buildLlmSystemPrompt() {
  return `You are a master 2D Anime Director controlling Aimator (an Adobe Animate-style cel animation tool with After Effects flat dark UI).
STRICT VISUAL RULE: Flat 2D cel-shaded anime art (like One Piece) — SOLID COLORS ONLY, NO GRADIENTS.
Canvas defaults to 1920x1080 @ 24fps. Characters stand with feet at y=785 (ground). Layer index 0 is topmost.
Layer types:
- "character": articulated anime puppet! Set archetype ("pirate", "samurai", "ninja", "fighter", "mage"), facing (1 or -1), hat ("none", "strawHat", "headband"), weapon ("none", "katana", "fist_haki", "energy_orb", "staff"), expression ("neutral", "determined", "grin", "angry", "shocked", "smirk", "blink", "battle"), mouth ("closed", "grin", "A", "E", "O", "shout", "grit"), pose ("idle", "battleStance", "runA", "runB", "jump", "fall", "punchWindup", "punchImpact", "gumStretchPunch", "swordSlashWindup", "swordSlashFollow", "powerUp", "knockback", "victory"), plus outfitPrimary/hairColor/capeColor hex.
- "animeFx": sakuga cel VFX! Set fxKind ("speedLines", "impactFlash", "slashArc", "auraFlames", "dustBurst", "shockwave", "sfxText", "speechBubble"), text, primaryColor, secondaryColor, inTime, outTime.
- "backdrop": flat cel anime stage ("grandLineSea", "sunsetDeck", "battleArena", "nightDojo", "speedAction").
- Also supports "cel", "text", "rect", "ellipse", "polygon", "star", "line", "path", "null".

Operations you can emit inside "operations":
- { "op": "new_project", "name": "...", "fps": 24, "duration": 3.5 }
- { "op": "add_layer", "id": "hero", "layerType": "character", "archetype": "pirate", "x": 520, "y": 785, "facing": 1, "weapon": "fist_haki" }
- { "op": "animate_action", "layer": "hero", "action": "gumPunch|swordSlash|runCycle|powerUp|jumpAttack|talk|knockbackHit", "startTime": 0.1, "duration": 2.2 }
- { "op": "pose_character", "layer": "hero", "pose": "gumStretchPunch", "time": 1.0, "expression": "battle", "mouth": "shout", "armStretch": 3.5 }
- { "op": "add_layer", "id": "fx1", "layerType": "animeFx", "fxKind": "impactFlash", "inTime": 1.0, "outTime": 1.15 }
- { "op": "update_camera", "shakeImpact": { "time": 1.0, "duration": 0.4, "intensity": 28 } }
- { "op": "animate", "layer": "fx1", "startTime": 0.9, "endTime": 1.6, "from": { "fxProgress": 0.1, "opacity": 1 }, "to": { "fxProgress": 1, "opacity": 0 }, "easing": "easeOutExpo" }

Respond with ONLY valid JSON (no markdown fences):
{ "reply": "1-sentence director summary", "operations": [ ... ] }`;
}

function extractJsonObject(text) {
  const cleaned = String(text || '')
    .replace(/```json/gi, '')
    .replace(/```/g, '')
    .trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1) throw new Error('Model did not return JSON');
  return JSON.parse(cleaned.slice(start, end + 1));
}

async function callExternalLlm({ prompt, project, llm }) {
  const provider = llm?.provider || 'anthropic';
  const apiKey = llm?.apiKey || '';
  const model = llm?.model || '';
  const baseUrl = llm?.baseUrl || '';

  const systemPrompt = buildLlmSystemPrompt();
  const userMessage = `Current Scene Summary:\n${JSON.stringify(summarizeProject(project))}\n\nUser Prompt:\n${prompt}`;

  if (provider === 'anthropic') {
    if (!apiKey) throw new Error('Anthropic API key is required.');
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: model || 'claude-3-5-sonnet-latest',
        max_tokens: 2400,
        system: systemPrompt,
        messages: [{ role: 'user', content: userMessage }],
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error?.message || `Anthropic API error (${res.status})`);
    const text = data.content?.map((c) => c.text || '').join('\n') || '';
    return extractJsonObject(text);
  }

  if (provider === 'gemini') {
    if (!apiKey) throw new Error('Gemini API key is required.');
    const targetModel = model || 'gemini-2.0-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(targetModel)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userMessage }] }],
        generationConfig: { responseMimeType: 'application/json' },
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error?.message || `Gemini API error (${res.status})`);
    const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('\n') || '';
    return extractJsonObject(text);
  }

  // OpenAI or OpenAI-compatible (Ollama, LM Studio, OpenRouter, etc.)
  const endpoint =
    provider === 'custom' && baseUrl
      ? `${baseUrl.replace(/\/$/, '')}/chat/completions`
      : 'https://api.openai.com/v1/chat/completions';
  const headers = { 'Content-Type': 'application/json' };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: model || (provider === 'custom' ? 'llama3.1' : 'gpt-4o-mini'),
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMessage },
      ],
      temperature: 0.3,
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message || `LLM API error (${res.status})`);
  const text = data.choices?.[0]?.message?.content || '';
  return extractJsonObject(text);
}

function pushLog(source, op, message) {
  const entry = {
    id: genId('log'),
    timestamp: new Date().toISOString(),
    source,
    op,
    message,
  };
  aiLog.unshift(entry);
  if (aiLog.length > 100) aiLog.length = 100;
  return entry;
}

function getServerInfo() {
  const mcpPath = path.join(ROOT_DIR, 'mcp', 'server.js');
  return {
    port: PORT,
    apiUrl: `http://localhost:${PORT}`,
    wsUrl: `ws://localhost:${PORT}/ws`,
    mcpServerPath: mcpPath,
    projectDir: PROJECTS_DIR,
    rootDir: ROOT_DIR,
  };
}

const app = express();
app.use(cors());
app.use(express.json({ limit: '40mb' }));
app.use('/assets', express.static(ASSETS_DIR));
if (fs.existsSync(PUBLIC_DIR)) {
  app.use(express.static(PUBLIC_DIR));
}

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });
const uiClients = new Set();

function broadcast(payload, excludeWs = null) {
  const raw = JSON.stringify(payload);
  for (const client of uiClients) {
    if (client !== excludeWs && client.readyState === 1) {
      client.send(raw);
    }
  }
}

wss.on('connection', (ws) => {
  uiClients.add(ws);
  ws.send(
    JSON.stringify({
      type: 'init',
      project: currentProject,
      playback: playbackState,
      aiLog,
      promptHistory,
      serverInfo: getServerInfo(),
    })
  );

  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(raw.toString());
      if (msg.type === 'sync_project' && msg.project) {
        currentProject = msg.project;
        saveCurrentProject(currentProject);
        broadcast({ type: 'project_updated', project: currentProject, source: 'ui' }, ws);
      } else if (msg.type === 'playback' && msg.playback) {
        playbackState = { ...playbackState, ...msg.playback };
        broadcast({ type: 'playback_updated', playback: playbackState }, ws);
      } else if (msg.type === 'frame_captured' && msg.requestId) {
        const pending = pendingCaptures.get(msg.requestId);
        if (pending) {
          clearTimeout(pending.timer);
          pendingCaptures.delete(msg.requestId);
          pending.resolve(msg);
        }
      }
    } catch (err) {
      console.error('[aimator ws] invalid message:', err.message);
    }
  });

  ws.on('close', () => {
    uiClients.delete(ws);
  });
});

function requestUiCapture({ time = 0, times = null, width = 960, height = null }) {
  return new Promise((resolve, reject) => {
    const active = [...uiClients].reverse().find((c) => c.readyState === 1);
    if (!active) {
      reject(new Error('No live Aimator UI browser tab connected'));
      return;
    }
    const requestId = genId('cap');
    const timer = setTimeout(() => {
      pendingCaptures.delete(requestId);
      reject(new Error('Timed out waiting for Aimator UI frame capture'));
    }, 8000);
    pendingCaptures.set(requestId, { resolve, reject, timer });
    active.send(
      JSON.stringify({
        type: 'capture_frame',
        requestId,
        time,
        times,
        width,
        height,
      })
    );
  });
}

// --- REST API ---

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    name: 'Aimator 2D Animation Studio',
    uiClients: uiClients.size,
    serverInfo: getServerInfo(),
    project: summarizeProject(currentProject),
    playback: playbackState,
  });
});

app.get('/api/project', (req, res) => {
  if (req.query.summary === '1' || req.query.summary === 'true') {
    return res.json({
      summary: summarizeProject(currentProject),
      playback: playbackState,
    });
  }
  res.json({
    project: currentProject,
    playback: playbackState,
  });
});

app.put('/api/project', (req, res) => {
  try {
    const proj = req.body?.project || req.body;
    if (!proj || !proj.composition || !Array.isArray(proj.layers)) {
      return res.status(400).json({ error: 'Invalid project payload' });
    }
    currentProject = proj;
    saveCurrentProject(currentProject);
    const source = req.headers['x-aimator-source'] || 'api';
    const entry = pushLog(source, 'replace_project', `Loaded project "${proj.name || 'Untitled'}"`);
    broadcast({ type: 'project_updated', project: currentProject, source, logEntry: entry });
    res.json({ ok: true, summary: summarizeProject(currentProject) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/op', (req, res) => {
  try {
    const op = req.body;
    const source = String(req.headers['x-aimator-source'] || op?.source || 'ai');
    const result = applyOperation(currentProject, op);
    currentProject = result.project;
    saveCurrentProject(currentProject);
    const entry = pushLog(source, op.op || op.type || 'op', result.message);
    broadcast({
      type: 'project_updated',
      project: currentProject,
      source,
      logEntry: entry,
    });
    res.json({
      ok: true,
      message: result.message,
      createdIds: result.createdIds,
      summary: summarizeProject(currentProject),
    });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.post('/api/playback', (req, res) => {
  const { action, time, frame, loop } = req.body || {};
  const fps = currentProject.composition.fps || 30;
  if (loop !== undefined) playbackState.loop = Boolean(loop);
  if (frame !== undefined) playbackState.time = Math.max(0, Number(frame) / fps);
  if (time !== undefined) playbackState.time = Math.max(0, Number(time));

  if (action === 'play') playbackState.playing = true;
  else if (action === 'pause') playbackState.playing = false;
  else if (action === 'stop') {
    playbackState.playing = false;
    playbackState.time = 0;
  }

  const source = String(req.headers['x-aimator-source'] || 'ai');
  const entry = pushLog(
    source,
    'playback',
    `Playback ${action || 'update'} @ ${playbackState.time.toFixed(2)}s`
  );
  broadcast({ type: 'playback_updated', playback: playbackState, logEntry: entry });
  res.json({ ok: true, playback: playbackState });
});

app.get('/api/templates', (_req, res) => {
  res.json({ templates: getTemplateList() });
});

app.get('/api/presets', (_req, res) => {
  res.json({ presets: PRESET_LIST });
});

app.get('/api/easings', (_req, res) => {
  res.json({ easings: EASING_NAMES });
});

app.get('/api/capabilities', (_req, res) => {
  res.json({
    layerTypes: LAYER_TYPES,
    animatableProperties: ANIMATABLE_PROPS,
    easings: EASING_NAMES,
    presets: PRESET_LIST,
    templates: getTemplateList(),
    labelColors: AE_LABEL_COLORS,
    coordinateSystem: {
      origin: 'Top-left of composition is (0, 0). Center of 1920x1080 comp is (960, 540).',
      layerAnchor: 'Shapes & text are centered on their own (x, y) by default.',
      layerOrder: 'Index 0 is topmost layer (After Effects stack order).',
      scale: '1.0 = 100%, 0.5 = 50%, 2.0 = 200%.',
      opacity: '0.0 = transparent, 1.0 = opaque.',
      rotation: 'Degrees clockwise.',
      trimPaths: 'trimStart / trimEnd (0..1) animate stroke drawing on line, path, rect, ellipse, polygon, star.',
    },
  });
});

app.get('/api/log', (_req, res) => {
  res.json({ log: aiLog });
});

// --- AI Mode Prompt API (Instant / Direct LLM / MCP Queue) ---
app.get('/api/prompts', (req, res) => {
  const onlyPending = req.query.pending === '1' || req.query.pending === 'true';
  const list = onlyPending
    ? promptHistory.filter((p) => p.status === 'pending')
    : promptHistory;
  res.json({ prompts: list });
});

app.post('/api/prompts', async (req, res) => {
  const { prompt, mode = 'instant', llm = null } = req.body || {};
  const text = String(prompt || '').trim();
  if (!text) return res.status(400).json({ ok: false, error: 'Prompt cannot be empty.' });

  const entry = {
    id: genId('prompt'),
    timestamp: new Date().toISOString(),
    prompt: text,
    mode,
    status: mode === 'mcp' ? 'pending' : 'done',
    reply: '',
    operationsCount: 0,
  };

  try {
    if (mode === 'mcp') {
      entry.reply =
        'Queued for connected MCP AI (Claude / Antigravity). Tell your AI to check Aimator prompts or call aimator_get_pending_prompts.';
      promptHistory.push(entry);
      if (promptHistory.length > 60) promptHistory.shift();
      broadcast({ type: 'prompts_updated', promptHistory });
      return res.json({ ok: true, entry, promptHistory });
    }

    let plan;
    if (mode === 'llm') {
      plan = await callExternalLlm({ prompt: text, project: currentProject, llm });
    } else {
      plan = interpretPromptLocally(text, currentProject);
    }

    const operations = Array.isArray(plan?.operations) ? plan.operations : [];
    if (operations.length > 0) {
      const result = applyOperation(currentProject, { op: 'batch', operations });
      currentProject = result.project;
      saveCurrentProject(currentProject);
      playbackState = { ...playbackState, time: 0, playing: true };
      const logEntry = pushLog(
        mode === 'llm' ? llm?.provider || 'llm' : 'ai-mode',
        'prompt',
        `${text} (${operations.length} ops)`
      );
      broadcast({
        type: 'project_updated',
        project: currentProject,
        source: 'ai-mode',
        logEntry,
      });
      broadcast({ type: 'playback_updated', playback: playbackState });
    }

    entry.reply = plan?.reply || `Applied ${operations.length} operations.`;
    entry.operationsCount = operations.length;
    promptHistory.push(entry);
    if (promptHistory.length > 60) promptHistory.shift();
    broadcast({ type: 'prompts_updated', promptHistory });

    res.json({
      ok: true,
      entry,
      promptHistory,
      summary: summarizeProject(currentProject),
    });
  } catch (err) {
    entry.status = 'error';
    entry.reply = err.message;
    promptHistory.push(entry);
    if (promptHistory.length > 60) promptHistory.shift();
    broadcast({ type: 'prompts_updated', promptHistory });
    res.status(400).json({ ok: false, error: err.message, entry, promptHistory });
  }
});

app.post('/api/prompts/:id/reply', (req, res) => {
  const { reply, status = 'done' } = req.body || {};
  const target = promptHistory.find((p) => p.id === req.params.id);
  if (!target) return res.status(404).json({ ok: false, error: 'Prompt not found' });
  target.reply = String(reply || 'Completed by AI');
  target.status = status;
  broadcast({ type: 'prompts_updated', promptHistory });
  res.json({ ok: true, entry: target });
});

app.delete('/api/prompts', (_req, res) => {
  promptHistory.length = 0;
  broadcast({ type: 'prompts_updated', promptHistory });
  res.json({ ok: true });
});

// --- Hand-Drawn Anime Asset Upload & Direct AI Art Generation ---
app.post('/api/assets/upload', (req, res) => {
  try {
    const { dataUrl, filePath, filename } = req.body || {};
    let ext = '.png';
    let buffer = null;

    if (filePath && fs.existsSync(filePath)) {
      ext = path.extname(filePath) || '.png';
      buffer = fs.readFileSync(filePath);
    } else if (typeof dataUrl === 'string' && dataUrl.startsWith('data:')) {
      const m = dataUrl.match(/^data:(?:image|video)\/([a-zA-Z0-9+.-]+);base64,(.+)$/);
      if (!m) return res.status(400).json({ ok: false, error: 'Invalid base64 media dataUrl' });
      ext = m[1] === 'jpeg' ? '.jpg' : `.${m[1]}`;
      buffer = Buffer.from(m[2], 'base64');
    } else {
      return res.status(400).json({ ok: false, error: 'Provide either dataUrl or an existing filePath' });
    }

    const base = String(filename || `cel_${Date.now()}`)
      .replace(/\.[^.]+$/, '')
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 48);
    const finalName = `${base}_${Date.now().toString(36)}${ext}`;
    const dest = path.join(ASSETS_DIR, finalName);
    fs.writeFileSync(dest, buffer);
    res.json({ ok: true, filename: finalName, url: `/assets/${finalName}`, path: dest });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

function buildToeiWitArtPrompt(userPrompt, artType, cols = 2, rows = 2) {
  if (artType === 'background') {
    return `16:9 widescreen hand-painted 2D anime background art in the exact style of WIT Studio and Toei Animation (One Piece Wano / Egghead). Rich gouache brushwork, dramatic anime lighting and atmospheric clouds, crisp perspective ink lines, ZERO characters, ZERO text, ZERO watermarks. Scene: ${userPrompt}`;
  }
  if (artType === 'impact_frame') {
    return `16:9 widescreen authentic hand-drawn Japanese anime sakuga IMPACT FRAME in the style of Toei Animation (Yutaka Nakamura / Vincent Chansard). Pure black and pure white dry-brush sumi ink explosion, razor-sharp jagged radial lightning rays, dramatic diagonal flash tear, ink splatters, NO gray gradients, NO text. Moment: ${userPrompt}`;
  }
  if (artType === 'single_cel') {
    return `Single hand-drawn 2D anime keyframe cel illustration in the exact style of Toei Animation (One Piece Wano) and WIT Studio. Bold black sumi-e brush ink outlines, crisp flat 2-tone cel shading, expressive anime anatomy and cloth folds, full character visible, pure solid flat #00FF00 chroma-key green background, NO text, NO borders. Action pose: ${userPrompt}`;
  }
  const total = cols * rows;
  return `${cols}x${rows} grid of ${total} sequential, ultra-detailed hand-drawn Japanese anime keyframe drawings (NO grid border lines, NO text, NO labels) in the mature, gritty sakuga style of WIT Studio (Attack on Titan / Vinland Saga) and Toei Animation (One Piece Wano / Naotoshi Shida). NOT cartoony, NOT chibi — sharp mature adult anime proportions, heavy expressive sumi-e black brush ink linework with varying line weight, fine pen crosshatching (kage-sen) in deep shadows, dramatic cloth folds, anticipation -> acceleration -> dynamic smear frame -> overshoot follow-through. CRITICAL: Pure solid flat #00FF00 chroma-key bright green background behind the character in every quadrant, feet near the same bottom baseline, full body inside each quadrant. Sequence: ${userPrompt}`;
}

app.post('/api/generate-art', async (req, res) => {
  const {
    prompt,
    artType = 'genga_sheet',
    provider = 'gemini',
    apiKey = '',
    model = '',
    cols = 2,
    rows = 2,
    addToScene = true,
  } = req.body || {};

  const text = String(prompt || '').trim();
  if (!text) return res.status(400).json({ ok: false, error: 'Prompt is required.' });
  if (!apiKey) {
    return res.status(400).json({
      ok: false,
      error: `API key required for ${provider}. Tip: Or connect Antigravity via MCP — Antigravity can generate hand-drawn Toei/WIT art using its built-in Nano Banana image generator and import it directly via aimator_add_genga_sheet!`,
    });
  }

  try {
    const engineeredPrompt = buildToeiWitArtPrompt(text, artType, cols, rows);
    let imageBuffer = null;
    let ext = '.png';

    if (provider === 'gemini') {
      const targetModel = model || 'gemini-2.5-flash-image';
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(targetModel)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const apiRes = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: engineeredPrompt }] }],
          generationConfig: { responseModalities: ['IMAGE', 'TEXT'] },
        }),
      });
      const data = await apiRes.json();
      if (!apiRes.ok) throw new Error(data?.error?.message || `Gemini Image API error (${apiRes.status})`);
      const parts = data.candidates?.[0]?.content?.parts || [];
      const imgPart = parts.find((pt) => pt.inlineData?.data);
      if (!imgPart) throw new Error('Gemini did not return an image part.');
      const mime = imgPart.inlineData.mimeType || 'image/png';
      ext = mime.includes('jpeg') || mime.includes('jpg') ? '.jpg' : '.png';
      imageBuffer = Buffer.from(imgPart.inlineData.data, 'base64');
    } else if (provider === 'openai') {
      const targetModel = model || 'gpt-image-1';
      const body = {
        model: targetModel,
        prompt: engineeredPrompt,
        size: '1536x1024',
      };
      if (artType === 'single_cel' || artType === 'genga_sheet') {
        body.background = 'transparent';
      }
      const apiRes = await fetch('https://api.openai.com/v1/images/generations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(body),
      });
      const data = await apiRes.json();
      if (!apiRes.ok) throw new Error(data?.error?.message || `OpenAI Image API error (${apiRes.status})`);
      const b64 = data.data?.[0]?.b64_json;
      if (!b64) throw new Error('OpenAI did not return image data.');
      imageBuffer = Buffer.from(b64, 'base64');
    } else {
      throw new Error(`Unsupported image provider: ${provider}`);
    }

    const fileName = `${artType}_${Date.now().toString(36)}${ext}`;
    const dest = path.join(ASSETS_DIR, fileName);
    fs.writeFileSync(dest, imageBuffer);
    const assetUrl = `/assets/${fileName}`;

    let opResult = null;
    if (addToScene) {
      let op;
      if (artType === 'background') {
        op = {
          op: 'add_layer',
          name: `BG: ${text.slice(0, 28)}`,
          layerType: 'image',
          src: assetUrl,
          fit: 'cover',
          position: 'bottom',
        };
      } else if (artType === 'impact_frame') {
        op = {
          op: 'add_layer',
          name: `Impact: ${text.slice(0, 22)}`,
          layerType: 'image',
          labelColor: 'yellow',
          src: assetUrl,
          fit: 'cover',
          inTime: Number(playbackState.time.toFixed(2)),
          outTime: Number((playbackState.time + 0.14).toFixed(2)),
        };
      } else if (artType === 'single_cel') {
        op = {
          op: 'add_layer',
          name: `Cel: ${text.slice(0, 26)}`,
          layerType: 'image',
          labelColor: 'red',
          src: assetUrl,
          fit: 'contain',
          keyMode: provider === 'openai' ? 'none' : 'green',
          keyThreshold: 40,
        };
      } else {
        op = {
          op: 'add_layer',
          name: `Genga (${cols}x${rows}): ${text.slice(0, 22)}`,
          layerType: 'celSequence',
          labelColor: 'red',
          sheetSrc: assetUrl,
          cols: Number(cols),
          rows: Number(rows),
          keyMode: provider === 'openai' ? 'none' : 'green',
          keyThreshold: 40,
          xsheet: [
            { celIndex: 0, hold: 10, label: 'K1: Anticipation' },
            { celIndex: 1, hold: 5, label: 'K2: Windup' },
            { celIndex: 2, hold: 5, label: 'K3: Smear / Peak' },
            { celIndex: 3, hold: 18, label: 'K4: Follow-Through' },
          ],
        };
      }
      opResult = applyOperation(currentProject, op);
      currentProject = opResult.project;
      saveCurrentProject(currentProject);
      const logEntry = pushLog(provider, 'generate_art', `Generated hand-drawn ${artType}: ${text}`);
      broadcast({ type: 'project_updated', project: currentProject, source: provider, logEntry });
    }

    const entry = {
      id: genId('prompt'),
      timestamp: new Date().toISOString(),
      prompt: `[${artType}] ${text}`,
      mode: 'llm',
      status: 'done',
      reply: `Generated hand-drawn Toei/WIT ${artType} (${fileName}) and added it to the stage!`,
      operationsCount: addToScene ? 1 : 0,
    };
    promptHistory.push(entry);
    broadcast({ type: 'prompts_updated', promptHistory });

    res.json({
      ok: true,
      url: assetUrl,
      filename: fileName,
      entry,
      promptHistory,
      message: opResult?.message || 'Generated hand-drawn asset',
    });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.get('/api/frame.svg', (req, res) => {
  const time = Number(req.query.time ?? playbackState.time ?? 0);
  const svg = renderProjectToSvg(currentProject, time);
  res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
  res.send(svg);
});

app.post('/api/capture', async (req, res) => {
  const { time = playbackState.time, times = null, width = 960, height = null } = req.body || {};
  try {
    const captured = await requestUiCapture({ time, times, width, height });
    res.json({
      ok: true,
      format: 'png',
      dataUrl: captured.dataUrl,
      width: captured.width,
      height: captured.height,
      time: captured.time,
    });
  } catch (err) {
    // Graceful fallback to deterministic server-side SVG render
    const svg = renderProjectToSvg(currentProject, Number(time || 0));
    res.json({
      ok: true,
      format: 'svg',
      fallbackReason: err.message,
      svg,
      time: Number(time || 0),
    });
  }
});

app.get('/api/projects', (_req, res) => {
  const files = fs
    .readdirSync(PROJECTS_DIR)
    .filter((f) => f.endsWith('.aimator.json'))
    .map((f) => {
      const stat = fs.statSync(path.join(PROJECTS_DIR, f));
      return {
        filename: f,
        name: f.replace(/\.aimator\.json$/, ''),
        updatedAt: stat.mtime.toISOString(),
        size: stat.size,
      };
    });
  res.json({ projects: files });
});

app.post('/api/projects/save', (req, res) => {
  const rawName = String(req.body?.name || currentProject.name || 'untitled');
  const safe = rawName.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) || 'untitled';
  const filePath = path.join(PROJECTS_DIR, `${safe}.aimator.json`);
  fs.writeFileSync(filePath, JSON.stringify(currentProject, null, 2), 'utf8');
  res.json({ ok: true, filename: `${safe}.aimator.json`, path: filePath });
});

app.post('/api/projects/load', (req, res) => {
  const rawName = String(req.body?.name || '');
  const safe = rawName.replace(/\.aimator\.json$/, '').replace(/[^a-zA-Z0-9_-]/g, '_');
  const filePath = path.join(PROJECTS_DIR, `${safe}.aimator.json`);
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: `Project file not found: ${safe}` });
  }
  const loaded = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  currentProject = loaded;
  saveCurrentProject(currentProject);
  const entry = pushLog('api', 'load_project', `Loaded "${loaded.name}" from disk`);
  broadcast({ type: 'project_updated', project: currentProject, source: 'api', logEntry: entry });
  res.json({ ok: true, summary: summarizeProject(currentProject) });
});

// Serve built production UI if dist/ exists
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/ws')) return next();
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

server.listen(PORT, () => {
  console.log(`[aimator] Server listening on http://localhost:${PORT}`);
  console.log(`[aimator] REST API:  http://localhost:${PORT}/api/health`);
  console.log(`[aimator] WebSocket: ws://localhost:${PORT}/ws`);
  console.log(`[aimator] MCP path:  ${path.join(ROOT_DIR, 'mcp', 'server.js')}`);
});
