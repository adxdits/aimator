import { ANIME_POSES, POSE_BONE_PROPS } from './animeData.js';
import {
  createEmptyProject,
  defaultLabelColorForType,
  defaultPropsForType,
  genId,
  LAYER_TYPES,
} from './engine.js';
import { applyPresetToLayer } from './presets.js';
import { buildTemplate } from './templates.js';

function cloneProject(project) {
  return JSON.parse(JSON.stringify(project));
}

export function findLayer(project, layerRef) {
  if (!layerRef) return null;
  const byId = project.layers.find((l) => l.id === layerRef);
  if (byId) return byId;
  const lower = String(layerRef).toLowerCase();
  return project.layers.find((l) => l.name.toLowerCase() === lower) || null;
}

function upsertKeyframeOnObj(kfsMap, prop, time, value, easing = 'easeInOutCubic') {
  if (!kfsMap[prop]) kfsMap[prop] = [];
  const arr = kfsMap[prop];
  const t = Number(Number(time).toFixed(4));
  const idx = arr.findIndex((k) => Math.abs(k.time - t) < 1e-3);
  const entry = {
    id: idx >= 0 ? arr[idx].id : genId('kf'),
    time: t,
    value,
    easing,
  };
  if (idx >= 0) arr[idx] = entry;
  else arr.push(entry);
  arr.sort((a, b) => a.time - b.time);
}

function keyframeCharacterPose(layer, poseName, time, easing = 'easeInOutCubic', extra = {}) {
  const pose = ANIME_POSES[poseName];
  if (!pose) {
    throw new Error(`Unknown anime pose "${poseName}". Available: ${Object.keys(ANIME_POSES).join(', ')}`);
  }
  if (!layer.keyframes) layer.keyframes = {};
  for (const prop of POSE_BONE_PROPS) {
    if (pose[prop] !== undefined) {
      const val = extra[prop] !== undefined ? extra[prop] : pose[prop];
      upsertKeyframeOnObj(layer.keyframes, prop, time, val, easing);
    }
  }
  if (extra.expression) {
    upsertKeyframeOnObj(layer.keyframes, 'expression', time, extra.expression, 'hold');
  }
  if (extra.mouth) {
    upsertKeyframeOnObj(layer.keyframes, 'mouth', time, extra.mouth, 'hold');
  }
  if (extra.x !== undefined) {
    upsertKeyframeOnObj(layer.keyframes, 'x', time, extra.x, easing);
  }
  if (extra.y !== undefined) {
    upsertKeyframeOnObj(layer.keyframes, 'y', time, extra.y, easing);
  }
}

function applyAnimeActionToCharacter(layer, actionName, opts = {}) {
  const start = Number(opts.startTime ?? 0);
  const dur = Number(opts.duration ?? 2.2);
  const baseX = Number(layer.props.x ?? 640);
  const baseY = Number(layer.props.y ?? 780);
  const dir = Number(layer.props.facing ?? 1);

  switch (actionName) {
    case 'gumPunch': {
      keyframeCharacterPose(layer, 'battleStance', start, 'easeOutQuad', {
        x: baseX,
        expression: 'determined',
        mouth: 'grit',
      });
      keyframeCharacterPose(layer, 'punchWindup', start + dur * 0.22, 'easeInCubic', {
        x: baseX - dir * 55,
        expression: 'angry',
        mouth: 'grit',
      });
      keyframeCharacterPose(layer, 'gumStretchPunch', start + dur * 0.42, 'easeOutExpo', {
        x: baseX + dir * 70,
        armStretch: Number(opts.armStretch ?? 3.4),
        expression: 'battle',
        mouth: 'shout',
      });
      // Hold stretched impact briefly (classic anime hitstop!)
      keyframeCharacterPose(layer, 'gumStretchPunch', start + dur * 0.62, 'easeInOutCubic', {
        x: baseX + dir * 70,
        armStretch: Number(opts.armStretch ?? 3.4),
        expression: 'battle',
        mouth: 'shout',
      });
      keyframeCharacterPose(layer, 'battleStance', start + dur, 'linear', {
        x: baseX,
        armStretch: 0,
        expression: 'grin',
        mouth: 'grin',
      });
      break;
    }

    case 'swordSlash': {
      keyframeCharacterPose(layer, 'battleStance', start, 'easeOutQuad', {
        x: baseX,
        expression: 'determined',
        mouth: 'closed',
      });
      keyframeCharacterPose(layer, 'swordSlashWindup', start + dur * 0.25, 'easeInExpo', {
        x: baseX - dir * 90,
        expression: 'angry',
        mouth: 'grit',
      });
      keyframeCharacterPose(layer, 'swordSlashFollow', start + dur * 0.46, 'easeOutExpo', {
        x: baseX + dir * 320,
        expression: 'battle',
        mouth: 'shout',
      });
      keyframeCharacterPose(layer, 'swordSlashFollow', start + dur * 0.72, 'easeInOutCubic', {
        x: baseX + dir * 340,
        expression: 'determined',
        mouth: 'closed',
      });
      keyframeCharacterPose(layer, 'battleStance', start + dur, 'linear', {
        x: baseX + dir * 340,
        expression: 'smirk',
        mouth: 'closed',
      });
      break;
    }

    case 'runCycle': {
      const steps = Math.max(4, Math.round(dur / 0.22));
      const travel = Number(opts.distance ?? 560) * dir;
      for (let i = 0; i <= steps; i++) {
        const t = start + (dur * i) / steps;
        const poseName = i % 2 === 0 ? 'runA' : 'runB';
        const bob = i % 2 === 0 ? -18 : 6;
        keyframeCharacterPose(layer, poseName, t, 'easeInOutQuad', {
          x: baseX + (travel * i) / steps,
          y: baseY + bob,
          expression: 'determined',
          mouth: 'grit',
        });
      }
      break;
    }

    case 'powerUp': {
      keyframeCharacterPose(layer, 'battleStance', start, 'easeInOutQuad', {
        y: baseY,
        expression: 'determined',
        mouth: 'grit',
      });
      keyframeCharacterPose(layer, 'powerUp', start + dur * 0.3, 'easeOutBack', {
        y: baseY - 12,
        capeFlow: 90,
        expression: 'angry',
        mouth: 'shout',
      });
      keyframeCharacterPose(layer, 'powerUp', start + dur * 0.65, 'easeInOutQuad', {
        y: baseY - 22,
        capeFlow: 105,
        squashX: 1.12,
        squashY: 0.92,
        expression: 'battle',
        mouth: 'shout',
      });
      keyframeCharacterPose(layer, 'battleStance', start + dur, 'linear', {
        y: baseY,
        expression: 'grin',
        mouth: 'grin',
      });
      break;
    }

    case 'jumpAttack': {
      keyframeCharacterPose(layer, 'battleStance', start, 'easeInQuad', {
        x: baseX,
        y: baseY + 20,
        squashX: 1.15,
        squashY: 0.84,
      });
      keyframeCharacterPose(layer, 'jump', start + dur * 0.35, 'easeOutQuad', {
        x: baseX + dir * 180,
        y: baseY - 240,
        expression: 'angry',
        mouth: 'shout',
      });
      keyframeCharacterPose(layer, 'punchImpact', start + dur * 0.65, 'easeInExpo', {
        x: baseX + dir * 320,
        y: baseY - 20,
        expression: 'battle',
        mouth: 'shout',
      });
      keyframeCharacterPose(layer, 'battleStance', start + dur * 0.8, 'easeOutBack', {
        x: baseX + dir * 340,
        y: baseY + 14,
        squashX: 1.18,
        squashY: 0.84,
      });
      keyframeCharacterPose(layer, 'battleStance', start + dur, 'linear', {
        x: baseX + dir * 340,
        y: baseY,
        squashX: 1,
        squashY: 1,
        expression: 'grin',
      });
      break;
    }

    case 'talk': {
      const syllables = ['A', 'O', 'E', 'closed', 'A', 'grin', 'O', 'A', 'closed'];
      const count = Math.max(6, Math.round(dur / 0.16));
      for (let i = 0; i <= count; i++) {
        const t = start + (dur * i) / count;
        const mouth = syllables[i % syllables.length];
        const blink = i === Math.floor(count * 0.5) ? 'blink' : 'grin';
        upsertKeyframeOnObj(layer.keyframes, 'mouth', t, mouth, 'hold');
        upsertKeyframeOnObj(layer.keyframes, 'expression', t, blink, 'hold');
        upsertKeyframeOnObj(layer.keyframes, 'headTilt', t, i % 2 === 0 ? -4 : 3, 'easeInOutQuad');
      }
      break;
    }

    case 'knockbackHit': {
      keyframeCharacterPose(layer, 'battleStance', start, 'easeOutExpo', {
        x: baseX,
        expression: 'determined',
      });
      keyframeCharacterPose(layer, 'knockback', start + dur * 0.25, 'easeOutExpo', {
        x: baseX - dir * 190,
        y: baseY - 45,
        expression: 'shocked',
        mouth: 'shout',
      });
      keyframeCharacterPose(layer, 'knockback', start + dur * 0.65, 'easeInOutQuad', {
        x: baseX - dir * 230,
        y: baseY,
        expression: 'angry',
        mouth: 'grit',
      });
      keyframeCharacterPose(layer, 'battleStance', start + dur, 'linear', {
        x: baseX - dir * 220,
        y: baseY,
        expression: 'angry',
        mouth: 'grit',
      });
      break;
    }

    default:
      throw new Error(`Unknown anime action: ${actionName}`);
  }
}

export function applyOperation(project, op) {
  const next = cloneProject(project);
  if (!next.camera) {
    next.camera = { x: 0, y: 0, zoom: 1, rotation: 0, shake: 0, keyframes: {} };
  }
  const createdIds = [];
  let message = '';

  const type = op?.op || op?.type;
  switch (type) {
    case 'new_project': {
      const fresh = createEmptyProject(op);
      return { project: fresh, message: `Created new anime scene "${fresh.name}"`, createdIds };
    }

    case 'load_template': {
      const fresh = buildTemplate(op.template || op.id || 'one-piece-punch');
      return { project: fresh, message: `Loaded anime template "${fresh.name}"`, createdIds };
    }

    case 'load_project': {
      if (!op.project || !op.project.composition || !Array.isArray(op.project.layers)) {
        throw new Error('Invalid project object');
      }
      return {
        project: cloneProject(op.project),
        message: `Loaded project "${op.project.name || 'Untitled'}"`,
        createdIds,
      };
    }

    case 'update_composition': {
      const c = next.composition;
      if (op.projectName !== undefined) next.name = String(op.projectName);
      if (op.name !== undefined) c.name = String(op.name);
      if (op.width !== undefined) c.width = Math.max(16, Number(op.width));
      if (op.height !== undefined) c.height = Math.max(16, Number(op.height));
      if (op.fps !== undefined) c.fps = Math.max(1, Math.min(120, Number(op.fps)));
      if (op.duration !== undefined) c.duration = Math.max(0.2, Number(op.duration));
      if (op.backgroundColor !== undefined) c.backgroundColor = String(op.backgroundColor);
      message = `Updated scene (${c.width}x${c.height} @ ${c.fps}fps, ${c.duration}s)`;
      break;
    }

    case 'update_camera': {
      const cam = next.camera;
      if (op.x !== undefined) cam.x = Number(op.x);
      if (op.y !== undefined) cam.y = Number(op.y);
      if (op.zoom !== undefined) cam.zoom = Number(op.zoom);
      if (op.rotation !== undefined) cam.rotation = Number(op.rotation);
      if (op.shake !== undefined) cam.shake = Number(op.shake);
      if (op.keyframes && typeof op.keyframes === 'object') {
        if (!cam.keyframes) cam.keyframes = {};
        for (const [prop, arr] of Object.entries(op.keyframes)) {
          if (Array.isArray(arr)) {
            for (const kf of arr) {
              upsertKeyframeOnObj(cam.keyframes, prop, kf.time ?? 0, kf.value, kf.easing ?? 'easeOutCubic');
            }
          }
        }
      }
      if (op.shakeImpact) {
        const s = op.shakeImpact;
        const t = Number(s.time ?? 0);
        const dur = Number(s.duration ?? 0.35);
        const amount = Number(s.intensity ?? 26);
        upsertKeyframeOnObj(cam.keyframes, 'shake', Math.max(0, t - 0.04), 0, 'hold');
        upsertKeyframeOnObj(cam.keyframes, 'shake', t, amount, 'easeOutQuad');
        upsertKeyframeOnObj(cam.keyframes, 'shake', t + dur, 0, 'linear');
      }
      message = 'Updated 2D Anime Camera';
      break;
    }

    case 'add_layer': {
      const layerType = LAYER_TYPES.includes(op.layerType || op.shape || op.kind)
        ? op.layerType || op.shape || op.kind
        : 'rect';
      const subtype = op.archetype || op.fxKind || op.backdropStyle || null;
      const id = op.id || genId('layer');
      const defaults = defaultPropsForType(layerType, next.composition, subtype);

      const mergedProps = { ...defaults };
      if (op.pose && ANIME_POSES[op.pose]) {
        Object.assign(mergedProps, ANIME_POSES[op.pose]);
      }
      for (const k of Object.keys(defaults)) {
        if (op[k] !== undefined) mergedProps[k] = op[k];
      }
      if (op.props && typeof op.props === 'object') {
        Object.assign(mergedProps, op.props);
      }

      let parentId = null;
      if (op.parentId || op.parent) {
        const parentLayer = findLayer(next, op.parentId || op.parent);
        parentId = parentLayer ? parentLayer.id : op.parentId || null;
      }

      const layer = {
        id,
        name:
          op.name ||
          (layerType === 'celSequence'
            ? `Genga Cel Cut ${next.layers.length + 1}`
            : layerType === 'image'
            ? `Artwork Plate ${next.layers.length + 1}`
            : layerType === 'character'
            ? `${(subtype || 'pirate').charAt(0).toUpperCase() + (subtype || 'pirate').slice(1)} Character`
            : layerType === 'animeFx'
            ? `FX: ${subtype || 'speedLines'}`
            : layerType === 'backdrop'
            ? `Stage: ${subtype || 'grandLineSea'}`
            : layerType === 'cel'
            ? `Cel Ink Layer ${next.layers.length + 1}`
            : `${layerType.charAt(0).toUpperCase() + layerType.slice(1)} ${next.layers.length + 1}`),
        type: layerType,
        labelColor: op.labelColor || defaultLabelColorForType(layerType),
        visible: op.visible !== undefined ? Boolean(op.visible) : true,
        solo: Boolean(op.solo),
        locked: Boolean(op.locked),
        parentId,
        inTime: op.inTime !== undefined ? Number(op.inTime) : 0,
        outTime: op.outTime !== undefined ? Number(op.outTime) : next.composition.duration,
        props: mergedProps,
        keyframes: {},
        ...(layerType === 'cel' ? { celFrames: op.celFrames || { '0': [] } } : {}),
        ...(layerType === 'celSequence'
          ? {
              sheets: Array.isArray(op.sheets) ? op.sheets : [],
              celImages: Array.isArray(op.celImages) ? op.celImages : [],
              xsheet: Array.isArray(op.xsheet) ? op.xsheet : [],
            }
          : {}),
      };

      if (op.keyframes && typeof op.keyframes === 'object') {
        for (const [propName, arr] of Object.entries(op.keyframes)) {
          if (Array.isArray(arr)) {
            layer.keyframes[propName] = arr
              .map((kf) => ({
                id: kf.id || genId('kf'),
                time: Number(kf.time),
                value: kf.value,
                easing: kf.easing ?? 'easeInOutCubic',
              }))
              .sort((a, b) => a.time - b.time);
          }
        }
      }

      if (op.index !== undefined && Number.isInteger(op.index)) {
        const idx = Math.max(0, Math.min(next.layers.length, op.index));
        next.layers.splice(idx, 0, layer);
      } else if (op.position === 'bottom' || layerType === 'backdrop') {
        next.layers.push(layer);
      } else {
        next.layers.unshift(layer);
      }

      createdIds.push(id);
      message = `Added ${layerType} layer "${layer.name}" (${id})`;
      break;
    }

    case 'set_xsheet': {
      const target = findLayer(next, op.layerId || op.layer || op.id);
      if (!target || target.type !== 'celSequence') {
        throw new Error(`CelSequence layer not found: ${op.layerId || op.layer}`);
      }
      if (Array.isArray(op.xsheet)) {
        target.xsheet = op.xsheet.map((row) => ({
          celIndex: Math.max(0, Number(row.celIndex ?? 0)),
          hold: Math.max(1, Number(row.hold ?? 2)),
          ...(row.label ? { label: String(row.label) } : {}),
        }));
      }
      if (Array.isArray(op.celImages)) {
        target.celImages = op.celImages;
      }
      message = `Updated X-Sheet exposure timing on "${target.name}" (${target.xsheet?.length || 0} cuts)`;
      break;
    }

    case 'pose_character': {
      const target = findLayer(next, op.layerId || op.layer || op.id);
      if (!target || target.type !== 'character') {
        throw new Error(`Character layer not found: ${op.layerId || op.layer}`);
      }
      const fps = next.composition.fps || 24;
      const time = op.frame !== undefined ? Number(op.frame) / fps : Number(op.time ?? 0);
      const easing = op.easing ?? 'easeOutCubic';
      if (op.pose) {
        keyframeCharacterPose(target, op.pose, time, easing, op);
      } else {
        for (const prop of [...POSE_BONE_PROPS, 'x', 'y', 'expression', 'mouth', 'facing']) {
          if (op[prop] !== undefined) {
            upsertKeyframeOnObj(target.keyframes, prop, time, op[prop], easing);
          }
        }
      }
      message = `Posed "${target.name}" (${op.pose || 'custom'}) at t=${time.toFixed(2)}s`;
      break;
    }

    case 'animate_action': {
      const target = findLayer(next, op.layerId || op.layer || op.id);
      if (!target || target.type !== 'character') {
        throw new Error(`Character layer not found: ${op.layerId || op.layer}`);
      }
      applyAnimeActionToCharacter(target, op.action, op);
      message = `Animated "${target.name}" with anime action "${op.action}"`;
      break;
    }

    case 'add_cel_stroke': {
      const target = findLayer(next, op.layerId || op.layer || op.id);
      if (!target || target.type !== 'cel') {
        throw new Error(`Cel layer not found: ${op.layerId || op.layer}`);
      }
      const frameKey = String(Math.max(0, Math.round(Number(op.frame ?? 0))));
      if (!target.celFrames) target.celFrames = {};
      if (!target.celFrames[frameKey]) {
        // Inherit previous strokes unless blankFrame requested
        target.celFrames[frameKey] = [];
      }
      if (op.clear) {
        target.celFrames[frameKey] = [];
      }
      if (op.stroke) {
        target.celFrames[frameKey].push(op.stroke);
      }
      message = `Updated cel frame ${frameKey} on "${target.name}"`;
      break;
    }

    case 'update_layer': {
      const target = findLayer(next, op.layerId || op.layer || op.id || op.name);
      if (!target) throw new Error(`Layer not found: ${op.layerId || op.layer || op.id || op.name}`);

      if (op.newName !== undefined) target.name = String(op.newName);
      else if (op.name !== undefined && (op.layerId || op.layer || op.id)) target.name = String(op.name);

      if (op.labelColor !== undefined) target.labelColor = String(op.labelColor);
      if (op.visible !== undefined) target.visible = Boolean(op.visible);
      if (op.solo !== undefined) target.solo = Boolean(op.solo);
      if (op.locked !== undefined) target.locked = Boolean(op.locked);
      if (op.inTime !== undefined) target.inTime = Number(op.inTime);
      if (op.outTime !== undefined) target.outTime = Number(op.outTime);

      if (op.parentId !== undefined || op.parent !== undefined) {
        const ref = op.parentId !== undefined ? op.parentId : op.parent;
        if (ref === null || ref === '' || ref === 'none') {
          target.parentId = null;
        } else {
          const parentLayer = findLayer(next, ref);
          if (parentLayer && parentLayer.id !== target.id) {
            target.parentId = parentLayer.id;
          }
        }
      }

      for (const k of Object.keys(target.props)) {
        if (op[k] !== undefined) target.props[k] = op[k];
      }
      if (op.props && typeof op.props === 'object') {
        Object.assign(target.props, op.props);
      }
      message = `Updated layer "${target.name}"`;
      break;
    }

    case 'delete_layer': {
      const refs = Array.isArray(op.layerIds)
        ? op.layerIds
        : [op.layerId || op.layer || op.id || op.name];
      const removedNames = [];
      for (const ref of refs) {
        const target = findLayer(next, ref);
        if (target) {
          removedNames.push(target.name);
          next.layers = next.layers.filter((l) => l.id !== target.id);
          for (const l of next.layers) {
            if (l.parentId === target.id) l.parentId = null;
          }
        }
      }
      message = removedNames.length
        ? `Deleted layer(s): ${removedNames.join(', ')}`
        : 'No matching layers found to delete';
      break;
    }

    case 'reorder_layer': {
      const target = findLayer(next, op.layerId || op.layer || op.id);
      if (!target) throw new Error(`Layer not found: ${op.layerId || op.layer}`);
      const curIdx = next.layers.findIndex((l) => l.id === target.id);
      let newIdx = curIdx;
      if (typeof op.toIndex === 'number') {
        newIdx = Math.max(0, Math.min(next.layers.length - 1, op.toIndex));
      } else if (op.direction === 'up') {
        newIdx = Math.max(0, curIdx - 1);
      } else if (op.direction === 'down') {
        newIdx = Math.min(next.layers.length - 1, curIdx + 1);
      } else if (op.direction === 'top') {
        newIdx = 0;
      } else if (op.direction === 'bottom') {
        newIdx = next.layers.length - 1;
      }
      next.layers.splice(curIdx, 1);
      next.layers.splice(newIdx, 0, target);
      message = `Moved "${target.name}" to index ${newIdx + 1}`;
      break;
    }

    case 'set_keyframes': {
      const target = findLayer(next, op.layerId || op.layer || op.id);
      if (!target) throw new Error(`Layer not found: ${op.layerId || op.layer}`);
      if (!target.keyframes) target.keyframes = {};

      const prop = op.property || op.prop;
      const list = Array.isArray(op.keyframes)
        ? op.keyframes
        : [{ time: op.time ?? 0, value: op.value, easing: op.easing ?? 'easeInOutCubic' }];

      const fps = next.composition.fps || 24;
      for (const item of list) {
        const time = item.frame !== undefined ? Number(item.frame) / fps : Number(item.time ?? 0);
        upsertKeyframeOnObj(target.keyframes, prop, time, item.value, item.easing ?? 'easeInOutCubic');
      }
      message = `Set ${list.length} keyframe(s) on "${target.name}.${prop}"`;
      break;
    }

    case 'delete_keyframe': {
      const target = findLayer(next, op.layerId || op.layer || op.id);
      if (!target) throw new Error(`Layer not found: ${op.layerId || op.layer}`);
      const prop = op.property || op.prop;
      if (op.clearAll && prop) {
        delete target.keyframes[prop];
        message = `Cleared all keyframes on "${target.name}.${prop}"`;
      } else if (prop && target.keyframes?.[prop]) {
        target.keyframes[prop] = target.keyframes[prop].filter((k) => {
          if (op.keyframeId) return k.id !== op.keyframeId;
          if (op.time !== undefined) return Math.abs(k.time - Number(op.time)) > 1e-3;
          return true;
        });
        if (target.keyframes[prop].length === 0) delete target.keyframes[prop];
        message = `Deleted keyframe on "${target.name}.${prop}"`;
      }
      break;
    }

    case 'animate': {
      const target = findLayer(next, op.layerId || op.layer || op.id);
      if (!target) throw new Error(`Layer not found: ${op.layerId || op.layer}`);
      const fps = next.composition.fps || 24;
      const startTime =
        op.startFrame !== undefined ? Number(op.startFrame) / fps : Number(op.startTime ?? 0);
      const endTime =
        op.endFrame !== undefined
          ? Number(op.endFrame) / fps
          : Number(op.endTime ?? startTime + Number(op.duration ?? 0.6));
      const easing = op.easing ?? 'easeOutCubic';
      const from = op.from || {};
      const to = op.to || {};

      const propNames = new Set([...Object.keys(from), ...Object.keys(to)]);
      for (const prop of propNames) {
        const startVal = from[prop] !== undefined ? from[prop] : target.props[prop];
        const endVal = to[prop] !== undefined ? to[prop] : target.props[prop];
        upsertKeyframeOnObj(target.keyframes, prop, startTime, startVal, easing);
        upsertKeyframeOnObj(target.keyframes, prop, endTime, endVal, 'linear');
      }
      message = `Animated "${target.name}" (${[...propNames].join(', ')}) from ${startTime}s to ${endTime}s (${easing})`;
      break;
    }

    case 'apply_preset': {
      const target = findLayer(next, op.layerId || op.layer || op.id);
      if (!target) throw new Error(`Layer not found: ${op.layerId || op.layer}`);
      applyPresetToLayer(target, op.preset, op);
      message = `Applied preset "${op.preset}" to "${target.name}"`;
      break;
    }

    case 'batch': {
      let cur = next;
      const msgs = [];
      const ids = [];
      for (const sub of op.operations || []) {
        const r = applyOperation(cur, sub);
        cur = r.project;
        if (r.message) msgs.push(r.message);
        if (r.createdIds?.length) ids.push(...r.createdIds);
      }
      return {
        project: cur,
        message: msgs.join('; '),
        createdIds: ids,
      };
    }

    default:
      throw new Error(`Unknown operation: ${type}`);
  }

  return { project: next, message, createdIds };
}
