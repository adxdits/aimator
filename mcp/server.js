#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import {
  ANIME_ACTIONS,
  ANIME_FX_KINDS,
  ANIME_POSES,
  BACKDROP_STYLES,
  CHARACTER_ARCHETYPES,
  EXPRESSIONS,
  MOUTH_SHAPES,
} from '../shared/animeData.js';
import { EASING_NAMES } from '../shared/easings.js';
import {
  AE_LABEL_COLORS,
  ANIMATABLE_PROPS,
  LAYER_TYPES,
  summarizeProject,
} from '../shared/engine.js';
import { applyOperation } from '../shared/operations.js';
import { PRESET_LIST } from '../shared/presets.js';
import { renderProjectToSvg } from '../shared/svgRenderer.js';
import { buildTemplate, getTemplateList } from '../shared/templates.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const PROJECTS_DIR = path.join(ROOT_DIR, 'projects');
const CURRENT_PROJECT_FILE = path.join(PROJECTS_DIR, 'current.aimator.json');
const AIMATOR_URL = (process.env.AIMATOR_URL || 'http://localhost:4321').replace(/\/$/, '');

// Helper to talk to live Aimator sync server, with offline file fallback
async function apiFetch(endpoint, options = {}) {
  const res = await fetch(`${AIMATOR_URL}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'x-aimator-source': 'mcp',
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = { raw: text };
  }
  if (!res.ok) {
    throw new Error(data?.error || `Aimator API error (${res.status}): ${text}`);
  }
  return data;
}

function loadOfflineProject() {
  if (!fs.existsSync(PROJECTS_DIR)) fs.mkdirSync(PROJECTS_DIR, { recursive: true });
  if (fs.existsSync(CURRENT_PROJECT_FILE)) {
    return JSON.parse(fs.readFileSync(CURRENT_PROJECT_FILE, 'utf8'));
  }
  const initial = buildTemplate('toei-sakuga-slash');
  fs.writeFileSync(CURRENT_PROJECT_FILE, JSON.stringify(initial, null, 2), 'utf8');
  return initial;
}

function saveOfflineProject(project) {
  if (!fs.existsSync(PROJECTS_DIR)) fs.mkdirSync(PROJECTS_DIR, { recursive: true });
  fs.writeFileSync(CURRENT_PROJECT_FILE, JSON.stringify(project, null, 2), 'utf8');
}

async function runOp(op) {
  try {
    return await apiFetch('/api/op', {
      method: 'POST',
      body: JSON.stringify(op),
    });
  } catch (err) {
    // If live server is unreachable, apply directly to project file so AI is never blocked
    if (err.cause?.code === 'ECONNREFUSED' || String(err.message).includes('fetch failed')) {
      const proj = loadOfflineProject();
      const result = applyOperation(proj, op);
      saveOfflineProject(result.project);
      return {
        ok: true,
        offlineMode: true,
        note: 'Aimator live server was not running; saved directly to projects/current.aimator.json. Start Aimator with "npm start" or "npm run dev" to preview live.',
        message: result.message,
        createdIds: result.createdIds,
        summary: summarizeProject(result.project),
      };
    }
    throw err;
  }
}

async function getProjectState(summaryOnly = true) {
  try {
    return await apiFetch(`/api/project?summary=${summaryOnly ? '1' : '0'}`);
  } catch (err) {
    if (err.cause?.code === 'ECONNREFUSED' || String(err.message).includes('fetch failed')) {
      const proj = loadOfflineProject();
      return summaryOnly
        ? { offlineMode: true, summary: summarizeProject(proj) }
        : { offlineMode: true, project: proj };
    }
    throw err;
  }
}

function jsonText(obj) {
  return { content: [{ type: 'text', text: JSON.stringify(obj, null, 2) }] };
}

const server = new McpServer({
  name: 'aimator',
  version: '1.0.0',
});

server.tool(
  'aimator_list_capabilities',
  'List all supported 2D layer types, animatable properties, easing curves, motion presets, built-in templates, After Effects label colors, and coordinate conventions.',
  {},
  async () => {
    return jsonText({
      layerTypes: LAYER_TYPES,
      characterArchetypes: Object.keys(CHARACTER_ARCHETYPES),
      animePoses: Object.keys(ANIME_POSES),
      animeActions: ANIME_ACTIONS,
      animeExpressions: EXPRESSIONS,
      mouthLipSyncShapes: MOUTH_SHAPES,
      animeFxKinds: ANIME_FX_KINDS,
      backdrops: BACKDROP_STYLES,
      animatableProperties: ANIMATABLE_PROPS,
      easings: EASING_NAMES,
      presets: PRESET_LIST,
      templates: getTemplateList(),
      labelColors: Object.keys(AE_LABEL_COLORS),
      coordinateSystem: {
        origin: 'Top-left is (0, 0). Canvas default 1920x1080 @ 24fps.',
        characterFeet: 'Character layers are anchored at their feet (y=785 stands cleanly on stage ground).',
        stackOrder: 'Index 0 is topmost layer.',
        designRule: 'Strictly flat 2D cel-shaded anime style (One Piece / shonen TV cel art) — ZERO gradients.',
      },
    });
  }
);

server.tool(
  'aimator_get_scene',
  'Inspect the current Aimator 2D animation project, composition settings, layers, and keyframes.',
  {
    full: z.boolean().optional().describe('Set true to return complete keyframe arrays and all layer props; false (default) returns a concise summary.'),
  },
  async ({ full }) => {
    const data = await getProjectState(!full);
    return jsonText(data);
  }
);

server.tool(
  'aimator_new_project',
  'Create a fresh blank 2D animation project and composition.',
  {
    name: z.string().optional().describe('Project name'),
    compName: z.string().optional().describe('Composition name, e.g. Main_1080p'),
    width: z.number().optional().describe('Canvas width in px (default 1920)'),
    height: z.number().optional().describe('Canvas height in px (default 1080)'),
    fps: z.number().optional().describe('Frame rate (default 30)'),
    duration: z.number().optional().describe('Duration in seconds (default 5)'),
    backgroundColor: z.string().optional().describe('Solid hex background color (default #121214)'),
  },
  async (params) => {
    const res = await runOp({ op: 'new_project', ...params });
    return jsonText(res);
  }
);

server.tool(
  'aimator_update_composition',
  'Update composition dimensions, frame rate, duration, name, or solid background color.',
  {
    projectName: z.string().optional(),
    name: z.string().optional(),
    width: z.number().optional(),
    height: z.number().optional(),
    fps: z.number().optional(),
    duration: z.number().optional(),
    backgroundColor: z.string().optional(),
  },
  async (params) => {
    const res = await runOp({ op: 'update_composition', ...params });
    return jsonText(res);
  }
);

server.tool(
  'aimator_add_layer',
  'Add a 2D layer (rect, ellipse, polygon, star, line, path, text, or null controller) to the current composition. Flat solid colors only.',
  {
    layerType: z.enum(['rect', 'ellipse', 'polygon', 'star', 'line', 'path', 'text', 'null']).describe('Type of 2D layer'),
    name: z.string().optional().describe('Display name in the timeline'),
    id: z.string().optional().describe('Optional custom layer ID for easy referencing'),
    labelColor: z.string().optional().describe('After Effects timeline label color (red, yellow, aqua, pink, lavender, peach, seafoam, blue, green, purple, orange, cyan)'),
    parentId: z.string().optional().describe('Parent layer ID or name for After Effects transform parenting'),
    inTime: z.number().optional().describe('Layer start time in seconds'),
    outTime: z.number().optional().describe('Layer end time in seconds'),
    position: z.enum(['top', 'bottom']).optional().describe('Insert at top (default, in front) or bottom (behind)'),
    x: z.number().optional().describe('X coordinate (center of 1920x1080 is 960)'),
    y: z.number().optional().describe('Y coordinate (center of 1920x1080 is 540)'),
    width: z.number().optional(),
    height: z.number().optional(),
    scaleX: z.number().optional().describe('Horizontal scale (1 = 100%)'),
    scaleY: z.number().optional().describe('Vertical scale (1 = 100%)'),
    rotation: z.number().optional().describe('Rotation in degrees'),
    opacity: z.number().optional().describe('Opacity 0..1'),
    fill: z.string().optional().describe('Solid hex color or "none"'),
    stroke: z.string().optional().describe('Solid hex stroke color or "none"'),
    strokeWidth: z.number().optional(),
    cornerRadius: z.number().optional().describe('Corner radius for rect'),
    points: z.number().optional().describe('Vertex count for polygon or star'),
    innerRadius: z.number().optional().describe('Inner radius ratio 0..1 for star'),
    x2: z.number().optional().describe('End X offset for line layer'),
    y2: z.number().optional().describe('End Y offset for line layer'),
    d: z.string().optional().describe('SVG path string for path layer'),
    trimStart: z.number().optional().describe('Stroke trim start 0..1'),
    trimEnd: z.number().optional().describe('Stroke trim end 0..1'),
    text: z.string().optional().describe('Text string for text layer'),
    fontSize: z.number().optional(),
    fontFamily: z.string().optional(),
    fontWeight: z.string().optional(),
    textAlign: z.enum(['left', 'center', 'right']).optional(),
    letterSpacing: z.number().optional(),
  },
  async (params) => {
    const res = await runOp({ op: 'add_layer', ...params });
    return jsonText(res);
  }
);

server.tool(
  'aimator_update_layer',
  'Modify properties, timing, parenting, visibility, lock state, or name of an existing layer (matched by ID or name).',
  {
    layer: z.string().describe('Layer ID or exact layer name'),
    newName: z.string().optional(),
    labelColor: z.string().optional(),
    visible: z.boolean().optional(),
    solo: z.boolean().optional(),
    locked: z.boolean().optional(),
    parentId: z.string().nullable().optional().describe('Parent layer ID/name, or null to unparent'),
    inTime: z.number().optional(),
    outTime: z.number().optional(),
    props: z.record(z.any()).optional().describe('Object of layer properties to update (x, y, fill, stroke, text, fontSize, width, height, rotation, opacity, scaleX, scaleY, etc.)'),
  },
  async (params) => {
    const res = await runOp({ op: 'update_layer', ...params });
    return jsonText(res);
  }
);

server.tool(
  'aimator_delete_layer',
  'Delete one or more layers by ID or name.',
  {
    layer: z.string().optional().describe('Single layer ID or name'),
    layerIds: z.array(z.string()).optional().describe('Multiple layer IDs or names'),
  },
  async (params) => {
    const res = await runOp({ op: 'delete_layer', ...params });
    return jsonText(res);
  }
);

server.tool(
  'aimator_reorder_layer',
  'Move a layer up, down, to top (front), to bottom (back), or to an exact 0-based index.',
  {
    layer: z.string().describe('Layer ID or name'),
    direction: z.enum(['up', 'down', 'top', 'bottom']).optional(),
    toIndex: z.number().int().optional(),
  },
  async (params) => {
    const res = await runOp({ op: 'reorder_layer', ...params });
    return jsonText(res);
  }
);

server.tool(
  'aimator_set_keyframes',
  'Set one or more keyframes on any animatable property of a layer (e.g. x, y, scaleX, scaleY, rotation, opacity, fill, stroke, trimEnd, textReveal, cornerRadius).',
  {
    layer: z.string().describe('Layer ID or name'),
    property: z.string().describe('Property name, e.g. x, y, scaleX, scaleY, rotation, opacity, fill, trimEnd, textReveal'),
    keyframes: z.array(
      z.object({
        time: z.number().optional().describe('Time in seconds'),
        frame: z.number().optional().describe('Alternative: time in frames'),
        value: z.union([z.number(), z.string()]).describe('Target value (number, or hex color for fill/stroke)'),
        easing: z.union([z.string(), z.array(z.number()).length(4)]).optional().describe('Easing preset name (e.g. easeOutExpo, easeOutBack, easeInOutCubic, linear, hold) or [x1,y1,x2,y2] cubic bezier'),
      })
    ),
  },
  async (params) => {
    const res = await runOp({ op: 'set_keyframes', ...params });
    return jsonText(res);
  }
);

server.tool(
  'aimator_animate',
  'High-level AI shorthand: animate one or more properties on a layer from starting values to ending values between startTime and endTime with an easing curve.',
  {
    layer: z.string().describe('Layer ID or name'),
    startTime: z.number().describe('Start time in seconds'),
    endTime: z.number().describe('End time in seconds'),
    from: z.record(z.union([z.number(), z.string()])).optional().describe('Starting property values (defaults to current static values if omitted)'),
    to: z.record(z.union([z.number(), z.string()])).describe('Ending property values'),
    easing: z.union([z.string(), z.array(z.number()).length(4)]).optional().describe('Easing curve (default easeOutCubic)'),
  },
  async (params) => {
    const res = await runOp({ op: 'animate', ...params });
    return jsonText(res);
  }
);

server.tool(
  'aimator_apply_preset',
  'Apply a ready-made After Effects motion preset (fadeIn, fadeOut, slideInLeft, slideInRight, slideInUp, slideInDown, popIn, bounceIn, drawStroke, spin, pulse, float, typewriter, shake) to a layer.',
  {
    layer: z.string().describe('Layer ID or name'),
    preset: z.string().describe('Preset ID'),
    startTime: z.number().optional().describe('Start time in seconds'),
    duration: z.number().optional().describe('Duration in seconds (default 0.65)'),
    distance: z.number().optional().describe('Slide/bounce travel distance in px'),
    degrees: z.number().optional().describe('Spin rotation degrees'),
    amplitude: z.number().optional().describe('Float or shake amplitude in px'),
  },
  async (params) => {
    const res = await runOp({ op: 'apply_preset', ...params });
    return jsonText(res);
  }
);

server.tool(
  'aimator_batch',
  'Execute multiple Aimator operations atomically in a single call — fastest way for AI to create a full multi-layer 2D animation.',
  {
    operations: z.array(z.record(z.any())).describe('Array of operation objects, each with an "op" field (new_project, update_composition, add_layer, update_layer, delete_layer, reorder_layer, set_keyframes, animate, apply_preset, load_template).'),
  },
  async ({ operations }) => {
    const res = await runOp({ op: 'batch', operations });
    return jsonText(res);
  }
);

server.tool(
  'aimator_playback',
  'Control the live Aimator editor timeline playhead (play, pause, stop, seek to time or frame, toggle loop).',
  {
    action: z.enum(['play', 'pause', 'stop', 'seek']).optional(),
    time: z.number().optional().describe('Seek time in seconds'),
    frame: z.number().optional().describe('Seek frame number'),
    loop: z.boolean().optional(),
  },
  async (params) => {
    try {
      const res = await apiFetch('/api/playback', {
        method: 'POST',
        body: JSON.stringify(params),
      });
      return jsonText(res);
    } catch (err) {
      return jsonText({ ok: false, error: err.message });
    }
  }
);

server.tool(
  'aimator_add_character',
  'Add a ready-to-animate cel-shaded 2D anime character puppet (pirate, samurai, ninja, fighter, mage) with articulated bones, facial expressions, lip-sync mouth, hats (strawHat, headband), weapons (katana, fist_haki, energy_orb, staff), and One Piece rubber arm stretch. Zero drawing required!',
  {
    archetype: z.enum(['pirate', 'samurai', 'ninja', 'fighter', 'mage']).default('pirate'),
    name: z.string().optional(),
    id: z.string().optional(),
    x: z.number().optional().describe('Horizontal position (e.g. 520 left, 960 center, 1380 right)'),
    y: z.number().optional().describe('Foot ground position (785 stands on deck/floor)'),
    scaleX: z.number().optional(),
    scaleY: z.number().optional(),
    facing: z.union([z.literal(1), z.literal(-1)]).optional().describe('1 = facing right, -1 = facing left'),
    pose: z.string().optional().describe('Starting pose preset (idle, battleStance, runA, jump, punchWindup, gumStretchPunch, swordSlashWindup, powerUp, victory)'),
    expression: z.string().optional().describe('neutral, determined, grin, angry, shocked, smirk, blink, battle'),
    mouth: z.string().optional().describe('closed, grin, A, E, O, shout, grit'),
    hat: z.enum(['none', 'strawHat', 'headband', 'bandana']).optional(),
    weapon: z.enum(['none', 'katana', 'fist_haki', 'energy_orb', 'staff']).optional(),
    outfitPrimary: z.string().optional(),
    hairColor: z.string().optional(),
    capeColor: z.string().optional(),
  },
  async (params) => {
    const res = await runOp({ op: 'add_layer', layerType: 'character', ...params });
    return jsonText(res);
  }
);

server.tool(
  'aimator_pose_character',
  'Keyframe an anime character pose at a specific time or frame (using a pose preset and/or individual bone angles, armStretch, capeFlow, expression, mouth lip-sync).',
  {
    layer: z.string().describe('Character layer ID or name'),
    time: z.number().optional().describe('Time in seconds'),
    frame: z.number().optional().describe('Frame number (at 24fps)'),
    pose: z.string().optional().describe('Pose preset name (idle, battleStance, runA, runB, jump, fall, punchWindup, punchImpact, gumStretchPunch, swordSlashWindup, swordSlashFollow, powerUp, knockback, victory)'),
    easing: z.string().optional(),
    expression: z.string().optional(),
    mouth: z.string().optional(),
    x: z.number().optional(),
    y: z.number().optional(),
    armStretch: z.number().optional().describe('One Piece rubber arm extension multiplier (0 = normal, 3.5 = huge stretched punch!)'),
    capeFlow: z.number().optional(),
    torsoTilt: z.number().optional(),
    headTilt: z.number().optional(),
  },
  async (params) => {
    const res = await runOp({ op: 'pose_character', ...params });
    return jsonText(res);
  }
);

server.tool(
  'aimator_animate_action',
  'Apply a complete multi-frame 2D anime action sequence to a character (gumPunch, swordSlash, runCycle, powerUp, jumpAttack, talk, knockbackHit).',
  {
    layer: z.string().describe('Character layer ID or name'),
    action: z.enum(['gumPunch', 'swordSlash', 'runCycle', 'powerUp', 'jumpAttack', 'talk', 'knockbackHit']),
    startTime: z.number().optional(),
    duration: z.number().optional(),
    distance: z.number().optional().describe('Travel distance for runCycle'),
    armStretch: z.number().optional().describe('Stretch amount for gumPunch'),
  },
  async (params) => {
    const res = await runOp({ op: 'animate_action', ...params });
    return jsonText(res);
  }
);

server.tool(
  'aimator_add_anime_fx',
  'Add a flat cel-shaded anime sakuga VFX layer (speedLines, impactFlash B&W impact frame, slashArc, auraFlames, dustBurst, shockwave, sfxText like DON!!, or speechBubble).',
  {
    fxKind: z.enum(['speedLines', 'impactFlash', 'slashArc', 'auraFlames', 'dustBurst', 'shockwave', 'sfxText', 'speechBubble']),
    name: z.string().optional(),
    id: z.string().optional(),
    x: z.number().optional(),
    y: z.number().optional(),
    width: z.number().optional(),
    height: z.number().optional(),
    rotation: z.number().optional(),
    inTime: z.number().optional(),
    outTime: z.number().optional(),
    primaryColor: z.string().optional(),
    secondaryColor: z.string().optional(),
    text: z.string().optional().describe('Text for sfxText (e.g. DON!!, SLASH!!) or speechBubble'),
    fontSize: z.number().optional(),
    bubbleStyle: z.enum(['shout', 'talk']).optional(),
  },
  async (params) => {
    const res = await runOp({ op: 'add_layer', layerType: 'animeFx', ...params });
    return jsonText(res);
  }
);

server.tool(
  'aimator_set_backdrop',
  'Add a flat cel-shaded anime stage backdrop (grandLineSea, sunsetDeck, battleArena, nightDojo, speedAction).',
  {
    backdropStyle: z.enum(['grandLineSea', 'sunsetDeck', 'battleArena', 'nightDojo', 'speedAction']),
    name: z.string().optional(),
  },
  async (params) => {
    const res = await runOp({ op: 'add_layer', layerType: 'backdrop', position: 'bottom', ...params });
    return jsonText(res);
  }
);

server.tool(
  'aimator_camera',
  'Control the 2D anime camera: zoom, pan, tilt, or trigger a crisp anime impact camera shake.',
  {
    x: z.number().optional(),
    y: z.number().optional(),
    zoom: z.number().optional(),
    rotation: z.number().optional(),
    shakeImpact: z
      .object({
        time: z.number(),
        duration: z.number().optional(),
        intensity: z.number().optional(),
      })
      .optional()
      .describe('Trigger a per-frame anime impact camera shake at a timestamp'),
  },
  async (params) => {
    const res = await runOp({ op: 'update_camera', ...params });
    return jsonText(res);
  }
);

async function importLocalAssetToServer(filePath, filename) {
  const res = await apiFetch('/api/assets/upload', {
    method: 'POST',
    body: JSON.stringify({ filePath, filename }),
  });
  return res.url;
}

server.tool(
  'aimator_import_asset',
  'Import a local hand-drawn image file (.png, .jpg, .webp — e.g. generated by Nano Banana / ComfyUI / Midjourney) into Aimator assets/ and return its /assets/... URL.',
  {
    filePath: z.string().describe('Absolute local path to the image file'),
    filename: z.string().optional().describe('Optional friendly asset name'),
  },
  async ({ filePath, filename }) => {
    try {
      const res = await apiFetch('/api/assets/upload', {
        method: 'POST',
        body: JSON.stringify({ filePath, filename }),
      });
      return jsonText(res);
    } catch (err) {
      return jsonText({ ok: false, error: err.message });
    }
  }
);

server.tool(
  'aimator_add_genga_sheet',
  'Add a REAL hand-drawn anime keyframe Genga sprite sheet (2x2, 3x2, 4x2 grid) to Aimator! Automatically slices cells, keys out green-screen (#00FF00) or white paper into transparent anime cels, and applies Japanese anime X-Sheet exposure timing (hold frames for anticipation, smear, hitstop, follow-through).',
  {
    filePath: z.string().optional().describe('Local absolute path to the generated Genga sheet image (auto-imported into Aimator)'),
    sheetSrc: z.string().optional().describe('Or existing /assets/... or /sakuga-demo/... URL'),
    name: z.string().optional(),
    id: z.string().optional(),
    cols: z.number().int().default(2).describe('Columns in the sheet grid (e.g. 2 for 2x2, 3 for 3x2)'),
    rows: z.number().int().default(2).describe('Rows in the sheet grid (e.g. 2 for 2x2)'),
    keyMode: z.enum(['green', 'white', 'black', 'none']).default('green').describe('Auto transparency keyer: green (#00FF00 chroma key + ink despill), white (paper genga), black (VFX), or none (already transparent PNG)'),
    keyThreshold: z.number().optional().describe('Keyer sensitivity (default 40)'),
    x: z.number().optional(),
    y: z.number().optional(),
    width: z.number().optional(),
    height: z.number().optional(),
    inTime: z.number().optional(),
    outTime: z.number().optional(),
    loopSequence: z.boolean().optional(),
    xsheet: z
      .array(
        z.object({
          celIndex: z.number().int().describe('0-based cell index in reading order (left-to-right, top-to-bottom)'),
          hold: z.number().int().describe('Number of frames to hold this cel (e.g. 2 for anime 2s, 1 for smear, 10 for dramatic hold)'),
          label: z.string().optional(),
        })
      )
      .optional(),
  },
  async (params) => {
    try {
      let src = params.sheetSrc || '';
      if (params.filePath) {
        src = await importLocalAssetToServer(params.filePath, params.name || 'genga_sheet');
      }
      const res = await runOp({
        op: 'add_layer',
        layerType: 'celSequence',
        ...params,
        sheetSrc: src,
        loopSequence: params.loopSequence !== undefined ? (params.loopSequence ? 1 : 0) : 1,
      });
      return jsonText(res);
    } catch (err) {
      return jsonText({ ok: false, error: err.message });
    }
  }
);

server.tool(
  'aimator_add_cel_sequence',
  'Add a frame-by-frame sequence of individual hand-drawn anime frame images (with Japanese X-Sheet hold frames per drawing).',
  {
    name: z.string().optional(),
    id: z.string().optional(),
    frames: z.array(
      z.object({
        filePath: z.string().optional().describe('Local path to frame PNG/JPG'),
        src: z.string().optional().describe('Or existing /assets/... URL'),
        hold: z.number().int().default(2).describe('Hold frames on X-Sheet (1s, 2s, 3s, hitstop)'),
        label: z.string().optional(),
      })
    ),
    keyMode: z.enum(['none', 'green', 'white', 'black']).default('none'),
    x: z.number().optional(),
    y: z.number().optional(),
    width: z.number().optional(),
    height: z.number().optional(),
  },
  async (params) => {
    try {
      const celImages = [];
      const xsheet = [];
      for (let i = 0; i < params.frames.length; i++) {
        const f = params.frames[i];
        const url = f.filePath ? await importLocalAssetToServer(f.filePath, `cel_${i + 1}`) : f.src || '';
        celImages.push({ src: url, label: f.label || `Cel ${i + 1}` });
        xsheet.push({ celIndex: i, hold: f.hold ?? 2, label: f.label || `Cel ${i + 1}` });
      }
      const res = await runOp({
        op: 'add_layer',
        layerType: 'celSequence',
        name: params.name || 'Hand-Drawn Cel Sequence',
        id: params.id,
        celImages,
        xsheet,
        keyMode: params.keyMode,
        x: params.x,
        y: params.y,
        width: params.width,
        height: params.height,
      });
      return jsonText(res);
    } catch (err) {
      return jsonText({ ok: false, error: err.message });
    }
  }
);

server.tool(
  'aimator_add_image_layer',
  'Add a hand-painted anime background plate, transparent prop cel, or hand-drawn B&W sakuga impact frame to the stage.',
  {
    filePath: z.string().optional().describe('Local absolute path to the image file (auto-imported)'),
    src: z.string().optional().describe('Or existing /assets/... URL'),
    name: z.string().optional(),
    id: z.string().optional(),
    fit: z.enum(['cover', 'contain', 'native']).default('cover'),
    blendMode: z.enum(['source-over', 'multiply', 'screen', 'lighter', 'overlay']).default('source-over'),
    keyMode: z.enum(['none', 'green', 'white', 'black']).default('none'),
    position: z.enum(['top', 'bottom']).optional(),
    inTime: z.number().optional(),
    outTime: z.number().optional(),
    x: z.number().optional(),
    y: z.number().optional(),
  },
  async (params) => {
    try {
      let src = params.src || '';
      if (params.filePath) {
        src = await importLocalAssetToServer(params.filePath, params.name || 'plate');
      }
      const res = await runOp({ op: 'add_layer', layerType: 'image', ...params, src });
      return jsonText(res);
    } catch (err) {
      return jsonText({ ok: false, error: err.message });
    }
  }
);

server.tool(
  'aimator_add_video_layer',
  'Import an AI-generated or hand-drawn anime video clip (.mp4 / .webm — e.g. from Kling, Veo, Wan 2.1, Runway) onto the Aimator stage with authentic Anime-on-2s (12fps) or full 24fps cadence so you can layer impact frames, camera shake, and sakuga FX on top!',
  {
    filePath: z.string().optional().describe('Local absolute path to .mp4 / .webm video file'),
    src: z.string().optional().describe('Or existing /assets/... URL'),
    name: z.string().optional(),
    id: z.string().optional(),
    animeStep: z.number().int().default(2).describe('Frame quantization: 1 = smooth 24fps, 2 = classic Toei 12fps on 2s, 3 = dramatic 8fps'),
    speed: z.number().optional().describe('Playback speed multiplier (default 1)'),
    fit: z.enum(['cover', 'contain', 'native']).default('cover'),
    inTime: z.number().optional(),
    outTime: z.number().optional(),
  },
  async (params) => {
    try {
      let src = params.src || '';
      if (params.filePath) {
        src = await importLocalAssetToServer(params.filePath, params.name || 'anime_clip');
      }
      const res = await runOp({ op: 'add_layer', layerType: 'video', ...params, src });
      return jsonText(res);
    } catch (err) {
      return jsonText({ ok: false, error: err.message });
    }
  }
);

server.tool(
  'aimator_set_xsheet',
  'Edit the Japanese anime Exposure Sheet (X-Sheet / Timesheet) hold timing on any celSequence layer for crisp sakuga timing (anticipation, 1s smears, hitstop, dramatic holds).',
  {
    layer: z.string().describe('CelSequence layer ID or name'),
    xsheet: z.array(
      z.object({
        celIndex: z.number().int(),
        hold: z.number().int(),
        label: z.string().optional(),
      })
    ),
  },
  async (params) => {
    const res = await runOp({ op: 'set_xsheet', ...params });
    return jsonText(res);
  }
);

server.tool(
  'aimator_load_template',
  'Load a built-in anime scene (native-60fps-sakuga, toei-sakuga-slash, one-piece-punch, katana-slash, power-up-aura, anime-dialogue, blank).',
  {
    template: z.enum(['native-60fps-sakuga', 'toei-sakuga-slash', 'one-piece-punch', 'katana-slash', 'power-up-aura', 'anime-dialogue', 'blank']),
  },
  async ({ template }) => {
    const res = await runOp({ op: 'load_template', template });
    return jsonText(res);
  }
);

server.tool(
  'aimator_capture_frame',
  'Render and return a visual PNG frame (or multi-frame storyboard strip via times array) from the live Aimator viewport so you can visually inspect your animation. Falls back to lossless SVG if UI is closed.',
  {
    time: z.number().optional().describe('Single timestamp in seconds to render'),
    times: z.array(z.number()).optional().describe('Optional array of timestamps (e.g. [0, 0.5, 1.0, 2.0]) to render as a horizontal contact sheet strip'),
    width: z.number().optional().describe('Output image width in px (default 960)'),
  },
  async ({ time, times, width }) => {
    try {
      const res = await apiFetch('/api/capture', {
        method: 'POST',
        body: JSON.stringify({ time, times, width: width ?? 960 }),
      });
      if (res.format === 'png' && typeof res.dataUrl === 'string') {
        const base64 = res.dataUrl.replace(/^data:image\/png;base64,/, '');
        return {
          content: [
            { type: 'image', data: base64, mimeType: 'image/png' },
            {
              type: 'text',
              text: `Captured PNG (${res.width}x${res.height}) at time=${JSON.stringify(times ?? res.time)}`,
            },
          ],
        };
      }
      return {
        content: [
          {
            type: 'text',
            text: `Live UI tab not open (${res.fallbackReason || 'headless'}). Rendered deterministic SVG at t=${res.time}s:\n\n${res.svg}`,
          },
        ],
      };
    } catch {
      const proj = loadOfflineProject();
      const svg = renderProjectToSvg(proj, Number(time ?? 0));
      return {
        content: [
          {
            type: 'text',
            text: `Offline SVG snapshot at t=${Number(time ?? 0)}s:\n\n${svg}`,
          },
        ],
      };
    }
  }
);

server.tool(
  'aimator_get_pending_prompts',
  'Read prompts the user typed into Aimator AI Mode that are waiting for an MCP-connected AI (Claude, Antigravity, Cursor) to fulfill.',
  {
    includeCompleted: z.boolean().optional().describe('Set true to return full prompt history instead of only pending prompts.'),
  },
  async ({ includeCompleted }) => {
    try {
      const res = await apiFetch(`/api/prompts?pending=${includeCompleted ? '0' : '1'}`);
      return jsonText(res);
    } catch (err) {
      return jsonText({ ok: false, error: err.message });
    }
  }
);

server.tool(
  'aimator_reply_prompt',
  'Post a reply back into Aimator AI Mode chat for a prompt ID after executing animation operations.',
  {
    promptId: z.string().describe('Prompt ID from aimator_get_pending_prompts'),
    reply: z.string().describe('Short confirmation message shown to the user inside Aimator AI Mode'),
  },
  async ({ promptId, reply }) => {
    try {
      const res = await apiFetch(`/api/prompts/${encodeURIComponent(promptId)}/reply`, {
        method: 'POST',
        body: JSON.stringify({ reply, status: 'done' }),
      });
      return jsonText(res);
    } catch (err) {
      return jsonText({ ok: false, error: err.message });
    }
  }
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error('[aimator-mcp] Fatal error:', err);
  process.exit(1);
});
