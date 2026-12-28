// Instant Anime / One Piece-Style 2D Animation Prompt Interpreter (Zero API key required!)
// Generates flat cel-shaded anime characters, poses, actions, sakuga VFX, and camera shake.

const COLOR_MAP = {
  red: '#d93636',
  crimson: '#c92e2e',
  orange: '#e67e22',
  gold: '#f0b929',
  yellow: '#f0c438',
  green: '#38a156',
  emerald: '#2ecc71',
  cyan: '#4ad4ff',
  blue: '#2d8ceb',
  purple: '#8e4cb8',
  violet: '#7c52d9',
  pink: '#d96690',
  white: '#ffffff',
  black: '#111216',
};

function extractColor(text, fallback = null) {
  const hex = text.match(/#[0-9a-fA-F]{3,6}\b/);
  if (hex) return hex[0];
  const lower = text.toLowerCase();
  for (const [name, val] of Object.entries(COLOR_MAP)) {
    if (new RegExp(`\\b${name}\\b`).test(lower)) return val;
  }
  return fallback;
}

function extractQuotedText(text) {
  const m = text.match(/["'“”]([^"'“”]+)["'“”]/);
  if (m) return m[1].trim();
  const saying = text.match(/(?:saying|shout|shouting|yell|text|sfx)\s+([A-Za-z0-9!?,.\s'-]{2,46}?)(?:\s+(?:with|in|on|and)\b|$)/i);
  if (saying) return saying[1].trim();
  return null;
}

function detectArchetype(lower) {
  if (/\b(pirate|luffy|straw|captain|one piece)\b/.test(lower)) return 'pirate';
  if (/\b(samurai|zoro|sword|swordsman|katana)\b/.test(lower)) return 'samurai';
  if (/\b(ninja|shinobi|naruto)\b/.test(lower)) return 'ninja';
  if (/\b(mage|wizard|arcane|sorcerer|staff)\b/.test(lower)) return 'mage';
  if (/\b(fighter|brawler|goku|saiyan|hero|warrior)\b/.test(lower)) return 'fighter';
  return null;
}

export function interpretPromptLocally(prompt, project) {
  const raw = String(prompt || '').trim();
  const lower = raw.toLowerCase();
  const comp = project.composition || { width: 1920, height: 1080, duration: 3.5, fps: 24 };
  const cx = Math.round(comp.width / 2);
  const cy = Math.round(comp.height / 2);

  // 1. Clear / Reset
  if (/^(clear|reset|blank|empty|start over|new blank)/.test(lower)) {
    return {
      operations: [{ op: 'load_template', template: 'blank' }],
      reply: 'Cleared stage to a blank 24fps 1920x1080 anime canvas.',
    };
  }

  // 1a. Native 60fps 5-Cut Fluid Anime Sakuga
  if (/\b(60fps|5.?cut|storm|rain|ronin|smooth|fluid|sunset)\b/.test(lower)) {
    const col = extractColor(raw);
    const ops = [{ op: 'load_template', template: 'native-60fps-sakuga' }];
    if (col) {
      ops.push({ op: 'update_layer', layer: 'sakuga_main', props: { secondaryColor: col } });
    }
    return {
      operations: ops,
      reply: 'Directed a 100% original 60fps 5-cut stormy sunset ronin sakuga clash with rolling waves, rain, cloth physics, curved katana ribbon, and dual B&W impact frames!',
    };
  }

  // 1b. Real Hand-Drawn Toei / WIT Studio Sakuga Cut
  if (/\b(toei|wit|sakuga|hand.?drawn|genga|wano|egghead|studio quality)\b/.test(lower)) {
    const faster = /\b(fast|snappy|intense|hyper)\b/.test(lower);
    const ops = [{ op: 'load_template', template: 'toei-sakuga-slash' }];
    if (faster) {
      ops.push({
        op: 'set_xsheet',
        layer: 'cel_swordsman',
        xsheet: [
          { celIndex: 0, hold: 7, label: 'K1: Stance' },
          { celIndex: 1, hold: 3, label: 'K2: Dash' },
          { celIndex: 2, hold: 4, label: 'K3: Slash Smear!' },
          { celIndex: 3, hold: 24, label: 'K4: Follow-Through' },
        ],
      });
    }
    return {
      operations: ops,
      reply:
        'Loaded the real hand-drawn Toei/WIT Studio sakuga cut (4-frame Genga keyframe sheet with green-screen cel keying, Japanese X-Sheet timing, hand-painted sunset galleon deck, and sumi-ink B&W impact frame). To generate brand-new custom hand-drawn cuts, switch to "Hand-Drawn AI Art" or connect Antigravity/Claude via MCP!',
    };
  }

  // 2. Full One Piece / Stretch Punch Clash Scene
  if (/\b(one piece|gum|rubber|stretch punch|grand line|pirate.*punch|pirate.*fight)\b/.test(lower)) {
    const sfx = extractQuotedText(raw) || 'DON!!';
    const ops = [{ op: 'load_template', template: 'one-piece-punch' }];
    if (sfx !== 'DON!!') {
      ops.push({ op: 'update_layer', layer: 'fx_sfx', props: { text: sfx.toUpperCase() } });
    }
    return {
      operations: ops,
      reply: `Built a One Piece-style cel-shaded anime clash with Pirate Captain stretch punch, B&W impact frame, speed lines, camera shake, and "${sfx.toUpperCase()}" SFX!`,
    };
  }

  // 3. Samurai Katana Slash Scene
  if (/\b(samurai|katana|sword slash|slash scene|flash slash)\b/.test(lower) && !/\badd\b/.test(lower)) {
    const color = extractColor(raw, '#4ad4ff');
    const sfx = extractQuotedText(raw) || 'SLASH!!';
    return {
      operations: [
        { op: 'load_template', template: 'katana-slash' },
        { op: 'update_layer', layer: 'fx_slash', props: { primaryColor: color } },
        { op: 'update_layer', layer: 'fx_speed', props: { primaryColor: color } },
        { op: 'update_layer', layer: 'fx_sfx', props: { text: sfx.toUpperCase(), secondaryColor: color } },
      ],
      reply: `Created a moonlit samurai katana flash-slash anime scene with ${color} cel arc and "${sfx.toUpperCase()}" SFX!`,
    };
  }

  // 4. Shonen Power-Up Aura Scene
  if (/\b(power up|power-up|charge aura|aura charge|super|transform|ki)\b/.test(lower) && !/\badd\b/.test(lower)) {
    const color = extractColor(raw, '#f0b929');
    const arch = detectArchetype(lower);
    const ops = [
      { op: 'load_template', template: 'power-up-aura' },
      { op: 'update_layer', layer: 'fx_aura', props: { primaryColor: color } },
      { op: 'update_layer', layer: 'fx_speed', props: { primaryColor: color } },
    ];
    if (arch && arch !== 'fighter') {
      ops.push({ op: 'delete_layer', layer: 'char_hero' });
      ops.push({
        op: 'add_layer',
        id: 'char_hero',
        name: `${arch.charAt(0).toUpperCase() + arch.slice(1)} Hero`,
        layerType: 'character',
        archetype: arch,
        x: 960,
        y: 785,
        scaleX: 1.28,
        scaleY: 1.28,
      });
      ops.push({ op: 'animate_action', layer: 'char_hero', action: 'powerUp', startTime: 0.1, duration: 2.8 });
    }
    return {
      operations: ops,
      reply: `Built a shonen power-up scene with pulsing ${color} cel-shaded aura flames and camera shake!`,
    };
  }

  // 5. Anime Dialogue / Speech Bubble Scene
  if (/\b(talk|talking|dialogue|conversation|speech|say|shout)\b/.test(lower) && /\b(scene|ship|crew|two|character|pirate)\b/.test(lower)) {
    const line = extractQuotedText(raw) || "SET SAIL! WE'RE HEADED FOR THE GRAND LINE!";
    return {
      operations: [
        { op: 'load_template', template: 'anime-dialogue' },
        { op: 'update_layer', layer: 'fx_bubble', props: { text: line.toUpperCase() } },
      ],
      reply: `Built an anime dialogue scene with lip-syncing characters and manga speech bubble: "${line.toUpperCase()}".`,
    };
  }

  // 6. Anime Run Sprint Scene
  if (/\b(run|running|sprint|chase|dash)\b/.test(lower)) {
    const arch = detectArchetype(lower) || 'ninja';
    return {
      operations: [
        { op: 'new_project', name: 'Anime Sprint', fps: 24, duration: 3.0 },
        { op: 'add_layer', id: 'bg', name: 'Arena Backdrop', layerType: 'backdrop', backdropStyle: 'battleArena' },
        { op: 'add_layer', id: 'spd', name: 'Sprint Speed Lines', layerType: 'animeFx', fxKind: 'speedLines', primaryColor: '#ffffff', secondaryColor: '#141518' },
        {
          op: 'add_layer',
          id: 'runner',
          name: `${arch.charAt(0).toUpperCase() + arch.slice(1)} Runner`,
          layerType: 'character',
          archetype: arch,
          x: 280,
          y: 790,
          scaleX: 1.2,
          scaleY: 1.2,
          facing: 1,
        },
        { op: 'animate_action', layer: 'runner', action: 'runCycle', startTime: 0, duration: 2.6, distance: 1280 },
        { op: 'add_layer', id: 'dust', name: 'Footstep Dust', layerType: 'animeFx', fxKind: 'dustBurst', x: 420, y: 820 },
      ],
      reply: `Created an anime sprint animation with a ${arch} character, speed lines, and trailing dust!`,
    };
  }

  // 7. Add a Character
  const arch = detectArchetype(lower);
  if (arch && /\b(add|spawn|create|put|make|insert)\b/.test(lower)) {
    const id = `char_${arch}_${Date.now().toString(36).slice(-4)}`;
    const color = extractColor(raw);
    const ops = [
      {
        op: 'add_layer',
        id,
        name: `${arch.charAt(0).toUpperCase() + arch.slice(1)} Character`,
        layerType: 'character',
        archetype: arch,
        x: cx,
        y: 790,
        scaleX: 1.2,
        scaleY: 1.2,
        ...(color ? { outfitPrimary: color } : {}),
      },
    ];
    if (/\b(jump|leap)\b/.test(lower)) {
      ops.push({ op: 'animate_action', layer: id, action: 'jumpAttack', startTime: 0.1, duration: 2.0 });
    } else if (/\b(punch)\b/.test(lower)) {
      ops.push({ op: 'animate_action', layer: id, action: 'gumPunch', startTime: 0.1, duration: 2.0 });
    } else if (/\b(slash|sword)\b/.test(lower)) {
      ops.push({ op: 'animate_action', layer: id, action: 'swordSlash', startTime: 0.1, duration: 2.0 });
    } else {
      ops.push({ op: 'animate_action', layer: id, action: 'powerUp', startTime: 0.1, duration: 2.2 });
    }
    return {
      operations: ops,
      reply: `Added cel-shaded ${arch} character puppet and animated them on stage!`,
    };
  }

  // 8. Add Anime VFX to current scene (DON!!, speech bubble, aura, speed lines, impact frame, shockwave)
  if (/\b(don|boom|bam|wham|sfx|sound effect)\b/.test(lower)) {
    const text = extractQuotedText(raw) || (lower.includes('boom') ? 'BOOM!!' : lower.includes('bam') ? 'BAM!!' : 'DON!!');
    const col = extractColor(raw, '#d93636');
    const id = `sfx_${Date.now().toString(36).slice(-4)}`;
    return {
      operations: [
        { op: 'add_layer', id, name: `SFX: ${text}`, layerType: 'animeFx', fxKind: 'sfxText', x: cx, y: 260, text: text.toUpperCase(), secondaryColor: col, fontSize: 176 },
        { op: 'animate', layer: id, startTime: 0.1, endTime: 0.4, from: { scaleX: 2.1, scaleY: 2.1, opacity: 0 }, to: { scaleX: 1, scaleY: 1, opacity: 1 }, easing: 'easeOutBack' },
        { op: 'update_camera', shakeImpact: { time: 0.12, duration: 0.35, intensity: 24 } },
      ],
      reply: `Added manga SFX "${text.toUpperCase()}" with impact pop-in and camera shake!`,
    };
  }

  if (/\b(bubble|speech|quote)\b/.test(lower)) {
    const text = extractQuotedText(raw) || 'I WILL NEVER GIVE UP!';
    const id = `bub_${Date.now().toString(36).slice(-4)}`;
    return {
      operations: [
        { op: 'add_layer', id, name: 'Speech Bubble', layerType: 'animeFx', fxKind: 'speechBubble', x: cx, y: 240, width: 620, height: 150, text: text.toUpperCase(), bubbleStyle: 'shout' },
        { op: 'animate', layer: id, startTime: 0.1, endTime: 0.35, from: { scaleX: 0.2, scaleY: 0.2, opacity: 0 }, to: { scaleX: 1, scaleY: 1, opacity: 1 }, easing: 'easeOutBack' },
      ],
      reply: `Added manga speech bubble: "${text.toUpperCase()}".`,
    };
  }

  if (/\b(impact frame|impact flash|flash)\b/.test(lower)) {
    return {
      operations: [
        { op: 'add_layer', name: 'B&W Impact Frame', layerType: 'animeFx', fxKind: 'impactFlash', inTime: 0.8, outTime: 0.94, x: cx, y: cy },
        { op: 'update_camera', shakeImpact: { time: 0.8, duration: 0.4, intensity: 30 } },
      ],
      reply: 'Added a One Piece-style black-and-white Impact Frame with camera shake!',
    };
  }

  if (/\b(speed line|speedlines|action lines)\b/.test(lower)) {
    const col = extractColor(raw, '#ffffff');
    return {
      operations: [{ op: 'add_layer', name: 'Action Speed Lines', layerType: 'animeFx', fxKind: 'speedLines', primaryColor: col }],
      reply: 'Added radial shonen anime speed lines.',
    };
  }

  if (/\b(shake|earthquake|camera shake)\b/.test(lower)) {
    return {
      operations: [{ op: 'update_camera', shakeImpact: { time: 0.3, duration: 0.7, intensity: 28 } }],
      reply: 'Added anime impact camera shake!',
    };
  }

  // 9. Animate existing character (expression, jump, punch, slash, power up, talk)
  const existingChar = project.layers?.find((l) => l.type === 'character');
  if (existingChar) {
    if (/\b(jump|leap)\b/.test(lower)) {
      return {
        operations: [{ op: 'animate_action', layer: existingChar.id, action: 'jumpAttack', startTime: 0.1, duration: 2.2 }],
        reply: `Animated "${existingChar.name}" with an aerial leap attack!`,
      };
    }
    if (/\b(punch|hit)\b/.test(lower)) {
      return {
        operations: [{ op: 'animate_action', layer: existingChar.id, action: 'gumPunch', startTime: 0.1, duration: 2.2 }],
        reply: `Animated "${existingChar.name}" with a One Piece stretched rubber punch!`,
      };
    }
    if (/\b(slash|sword)\b/.test(lower)) {
      return {
        operations: [
          { op: 'update_layer', layer: existingChar.id, props: { weapon: 'katana' } },
          { op: 'animate_action', layer: existingChar.id, action: 'swordSlash', startTime: 0.1, duration: 2.2 },
        ],
        reply: `Equipped katana and animated "${existingChar.name}" with a flash sword slash!`,
      };
    }
    if (/\b(angry|mad|grin|happy|shocked|surprised|smirk|determined)\b/.test(lower)) {
      const expr = lower.includes('angry') || lower.includes('mad')
        ? 'angry'
        : lower.includes('shock') || lower.includes('surpris')
        ? 'shocked'
        : lower.includes('grin') || lower.includes('happy')
        ? 'grin'
        : lower.includes('smirk')
        ? 'smirk'
        : 'determined';
      const mouth = expr === 'angry' ? 'shout' : expr === 'grin' ? 'grin' : expr === 'shocked' ? 'O' : 'closed';
      return {
        operations: [{ op: 'update_layer', layer: existingChar.id, props: { expression: expr, mouth } }],
        reply: `Swapped "${existingChar.name}" facial expression to "${expr}".`,
      };
    }
  }

  // 10. Backdrop switch
  if (/\b(night|moon|dojo)\b/.test(lower)) {
    return {
      operations: [{ op: 'add_layer', name: 'Moonlit Night Stage', layerType: 'backdrop', backdropStyle: 'nightDojo', position: 'bottom' }],
      reply: 'Added a moonlit samurai night backdrop.',
    };
  }
  if (/\b(sunset|ship|deck)\b/.test(lower)) {
    return {
      operations: [{ op: 'add_layer', name: 'Sunset Ship Deck', layerType: 'backdrop', backdropStyle: 'sunsetDeck', position: 'bottom' }],
      reply: 'Added a flat cel-shaded sunset pirate ship deck backdrop.',
    };
  }

  // 11. Default fallback: Build an epic anime scene with the user's text as a manga shout!
  const shout = raw.slice(0, 44).toUpperCase();
  return {
    operations: [
      { op: 'load_template', template: 'one-piece-punch' },
      { op: 'update_layer', layer: 'fx_sfx', props: { text: shout.length <= 12 ? shout : 'DON!!' } },
      ...(shout.length > 12
        ? [
            {
              op: 'add_layer',
              name: 'Prompt Shout Bubble',
              layerType: 'animeFx',
              fxKind: 'speechBubble',
              inTime: 0.15,
              outTime: 3.4,
              x: 680,
              y: 230,
              width: 680,
              height: 150,
              text: shout,
              bubbleStyle: 'shout',
            },
          ]
        : []),
    ],
    reply: `Directed a flat cel-shaded anime clash for "${shout}". Switch to "AI API" or "MCP Queue" to direct custom multi-character anime episodes with Claude or Antigravity!`,
  };
}
