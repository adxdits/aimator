import type { LayerProps } from '../types';

// Deterministic pseudo-random helper for authentic 2s anime jitter
function seeded(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

// ============================================================================
// 1. CEL-SHADED ANIME BACKDROPS (STRICTLY FLAT SOLID COLORS, ZERO GRADIENTS)
// ============================================================================
export function drawAnimeBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  p: LayerProps,
  frame: number
) {
  const style = String(p.backdropStyle || 'grandLineSea');
  const ink = '#111216';
  ctx.save();

  if (style === 'grandLineSea') {
    // Crisp flat sky bands (no gradients)
    ctx.fillStyle = '#2d7ec9';
    ctx.fillRect(0, 0, w, h * 0.42);
    ctx.fillStyle = '#4e9be0';
    ctx.fillRect(0, h * 0.42, w, h * 0.16);
    ctx.fillStyle = '#8cc5f2';
    ctx.fillRect(0, h * 0.54, w, h * 0.08);

    // Bold anime cumulus clouds (flat white + flat blue-grey cel underside)
    const cloudDrift = (frame * 0.9) % (w + 400);
    const drawCloud = (cx: number, cy: number, s: number) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(s, s);
      ctx.fillStyle = '#c8dff2';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(-85, 22, 42, 0, Math.PI * 2);
      ctx.arc(-20, 8, 58, 0, Math.PI * 2);
      ctx.arc(55, 16, 48, 0, Math.PI * 2);
      ctx.arc(110, 26, 32, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f5f8fc';
      ctx.beginPath();
      ctx.arc(-82, 12, 38, 0, Math.PI * 2);
      ctx.arc(-18, -4, 54, 0, Math.PI * 2);
      ctx.arc(52, 6, 44, 0, Math.PI * 2);
      ctx.arc(106, 18, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    drawCloud(((280 + cloudDrift) % (w + 320)) - 160, 210, 1.45);
    drawCloud(((1240 + cloudDrift * 0.7) % (w + 320)) - 160, 165, 1.85);
    drawCloud(((1720 + cloudDrift * 0.5) % (w + 320)) - 160, 290, 1.1);

    // Flat Grand Line Ocean
    ctx.fillStyle = '#1b4f8a';
    ctx.fillRect(0, h * 0.6, w, h * 0.18);
    ctx.fillStyle = '#143c6b';
    ctx.fillRect(0, h * 0.69, w, h * 0.09);

    // Animated flat white seafoam streaks
    ctx.fillStyle = '#9fd0f5';
    const step2 = Math.floor(frame / 2);
    for (let i = 0; i < 14; i++) {
      const wx = ((i * 185 + step2 * 14) % (w + 160)) - 80;
      const wy = h * 0.625 + (i % 3) * 34;
      ctx.fillRect(wx, wy, 72 + (i % 4) * 18, 5);
    }

    // Pirate ship railing & wooden deck
    ctx.fillStyle = '#633c22';
    ctx.fillRect(0, h * 0.72, w, 24);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4;
    ctx.strokeRect(-4, h * 0.72, w + 8, 24);

    // Railing posts
    ctx.fillStyle = '#4a2b17';
    for (let x = 70; x < w; x += 210) {
      ctx.fillRect(x, h * 0.74, 22, 56);
      ctx.strokeRect(x, h * 0.74, 22, 56);
    }

    // Wooden ship deck planks
    ctx.fillStyle = '#915f38';
    ctx.fillRect(0, h * 0.78, w, h * 0.22);
    ctx.fillStyle = '#784c2b';
    ctx.fillRect(0, h * 0.89, w, h * 0.11);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.78);
    ctx.lineTo(w, h * 0.78);
    ctx.stroke();
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 9; i++) {
      const topX = (w / 8) * i;
      const botX = (topX - w / 2) * 1.65 + w / 2;
      ctx.beginPath();
      ctx.moveTo(topX, h * 0.78);
      ctx.lineTo(botX, h);
      ctx.stroke();
    }
  } else if (style === 'sunsetDeck') {
    ctx.fillStyle = '#8a3542';
    ctx.fillRect(0, 0, w, h * 0.28);
    ctx.fillStyle = '#c9533a';
    ctx.fillRect(0, h * 0.28, w, h * 0.2);
    ctx.fillStyle = '#e88b43';
    ctx.fillRect(0, h * 0.48, w, h * 0.15);

    // Big flat anime sun disc
    ctx.fillStyle = '#f7d86a';
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.55, 165, 0, Math.PI * 2);
    ctx.fill();

    // Dark sunset sea
    ctx.fillStyle = '#2d243b';
    ctx.fillRect(0, h * 0.62, w, h * 0.18);
    ctx.fillStyle = '#f2a44c';
    for (let i = 0; i < 7; i++) {
      const rw = 240 - i * 24;
      ctx.fillRect(w * 0.5 - rw / 2, h * 0.64 + i * 20, rw, 8);
    }

    // Wooden ship deck
    ctx.fillStyle = '#5e3824';
    ctx.fillRect(0, h * 0.78, w, h * 0.22);
    ctx.fillStyle = '#472819';
    ctx.fillRect(0, h * 0.89, w, h * 0.11);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.78);
    ctx.lineTo(w, h * 0.78);
    ctx.stroke();
  } else if (style === 'nightDojo') {
    ctx.fillStyle = '#111626';
    ctx.fillRect(0, 0, w, h * 0.68);
    ctx.fillStyle = '#1b243d';
    ctx.fillRect(0, h * 0.48, w, h * 0.2);

    // Giant flat anime full moon
    ctx.fillStyle = '#f2ebd2';
    ctx.beginPath();
    ctx.arc(w * 0.74, h * 0.28, 138, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ded5b6';
    ctx.beginPath();
    ctx.arc(w * 0.77, h * 0.26, 36, 0, Math.PI * 2);
    ctx.arc(w * 0.71, h * 0.33, 24, 0, Math.PI * 2);
    ctx.fill();

    // Distant samurai silhouette mountains & pagoda
    ctx.fillStyle = '#0c101c';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.72);
    ctx.lineTo(260, h * 0.52);
    ctx.lineTo(540, h * 0.64);
    ctx.lineTo(940, h * 0.49);
    ctx.lineTo(1380, h * 0.66);
    ctx.lineTo(1680, h * 0.54);
    ctx.lineTo(w, h * 0.68);
    ctx.lineTo(w, h * 0.78);
    ctx.lineTo(0, h * 0.78);
    ctx.closePath();
    ctx.fill();

    // Moonlit stone courtyard floor
    ctx.fillStyle = '#252c3d';
    ctx.fillRect(0, h * 0.76, w, h * 0.24);
    ctx.fillStyle = '#1b202e';
    ctx.fillRect(0, h * 0.88, w, h * 0.12);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.76);
    ctx.lineTo(w, h * 0.76);
    ctx.stroke();
  } else if (style === 'battleArena') {
    ctx.fillStyle = '#2c2f3b';
    ctx.fillRect(0, 0, w, h * 0.48);
    ctx.fillStyle = '#47434f';
    ctx.fillRect(0, h * 0.48, w, h * 0.22);

    // Jagged anime cliff peaks
    ctx.fillStyle = '#26242b';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.75);
    ctx.lineTo(180, h * 0.42);
    ctx.lineTo(390, h * 0.65);
    ctx.lineTo(680, h * 0.5);
    ctx.lineTo(1160, h * 0.68);
    ctx.lineTo(1540, h * 0.4);
    ctx.lineTo(w, h * 0.66);
    ctx.lineTo(w, h * 0.78);
    ctx.lineTo(0, h * 0.78);
    ctx.closePath();
    ctx.fill();

    // Cracked stone arena ground
    ctx.fillStyle = '#6c6870';
    ctx.fillRect(0, h * 0.75, w, h * 0.25);
    ctx.fillStyle = '#545059';
    ctx.fillRect(0, h * 0.87, w, h * 0.13);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.75);
    ctx.lineTo(w, h * 0.75);
    ctx.stroke();
    // Stylized anime floor cracks
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(960, h * 0.82);
    ctx.lineTo(830, h * 0.86);
    ctx.lineTo(740, h * 0.94);
    ctx.moveTo(960, h * 0.82);
    ctx.lineTo(1120, h * 0.85);
    ctx.lineTo(1230, h * 0.96);
    ctx.moveTo(960, h * 0.82);
    ctx.lineTo(940, h * 0.95);
    ctx.stroke();
  } else {
    ctx.fillStyle = String(p.accentColor || '#141518');
    ctx.fillRect(0, 0, w, h);
  }

  ctx.restore();
}

// ============================================================================
// 2. ARTICULATED CEL-SHADED ANIME CHARACTER RIG (ZERO GRADIENTS)
// ============================================================================
function drawLimbSegment(
  ctx: CanvasRenderingContext2D,
  len: number,
  wTop: number,
  wBot: number,
  fill: string,
  ink: string
) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4.5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-wTop / 2, 0);
  ctx.lineTo(wTop / 2, 0);
  ctx.lineTo(wBot / 2, len);
  ctx.lineTo(-wBot / 2, len);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawWeapon(ctx: CanvasRenderingContext2D, weapon: string, ink: string, frame: number) {
  if (weapon === 'katana') {
    ctx.save();
    ctx.rotate(-0.25);
    // Hilt
    ctx.fillStyle = '#242730';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4;
    ctx.fillRect(-7, -26, 14, 48);
    ctx.strokeRect(-7, -26, 14, 48);
    // Tsuba guard
    ctx.fillStyle = '#d9b536';
    ctx.fillRect(-16, 18, 32, 9);
    ctx.strokeRect(-16, 18, 32, 9);
    // Curved Anime Blade
    ctx.fillStyle = '#dce5f0';
    ctx.beginPath();
    ctx.moveTo(-6, 27);
    ctx.lineTo(6, 27);
    ctx.quadraticCurveTo(14, 140, 2, 235);
    ctx.lineTo(-8, 212);
    ctx.quadraticCurveTo(2, 130, -6, 27);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Crisp flat blade edge highlight
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(2, 32);
    ctx.quadraticCurveTo(10, 135, 1, 224);
    ctx.lineTo(-2, 214);
    ctx.quadraticCurveTo(5, 135, -1, 32);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (weapon === 'energy_orb') {
    const pulse = 1 + Math.sin(frame * 0.7) * 0.14;
    ctx.save();
    ctx.scale(pulse, pulse);
    ctx.fillStyle = '#3fa9f5';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 18, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-6, 12, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (weapon === 'staff') {
    ctx.save();
    ctx.fillStyle = '#6e472b';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4;
    ctx.fillRect(-6, -110, 12, 290);
    ctx.strokeRect(-6, -110, 12, 290);
    ctx.fillStyle = '#4aa8f5';
    ctx.beginPath();
    ctx.arc(0, 185, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

export function drawAnimeCharacter(
  ctx: CanvasRenderingContext2D,
  p: LayerProps,
  frame: number
) {
  const facing = Number(p.facing ?? 1) < 0 ? -1 : 1;
  const squashX = Number(p.squashX ?? 1);
  const squashY = Number(p.squashY ?? 1);
  const ink = String(p.inkColor || '#111216');

  const skin = String(p.skinColor || '#f3c4a0');
  const skinShadow = String(p.skinShadow || '#d99e77');
  const hair = String(p.hairColor || '#1b1d24');
  const primary = String(p.outfitPrimary || '#c93333');
  const secondary = String(p.outfitSecondary || '#244b8a');
  const belt = String(p.beltColor || '#e6be3a');
  const cape = String(p.capeColor || 'none');
  const shoe = String(p.shoeColor || '#8a5a36');
  const eyeColor = String(p.eyeColor || '#16161c');
  const weapon = String(p.weapon || 'none');
  const hat = String(p.hat || 'none');
  const hairStyle = String(p.hairStyle || 'spiky');
  const scar = String(p.scar || 'none');
  const expression = String(p.expression || 'determined');
  const mouth = String(p.mouth || 'closed');

  const torsoTilt = (Number(p.torsoTilt ?? 0) * Math.PI) / 180;
  const headTilt = (Number(p.headTilt ?? 0) * Math.PI) / 180;
  const lUA = (Number(p.leftUpperArm ?? 20) * Math.PI) / 180;
  const lFA = (Number(p.leftForearm ?? -20) * Math.PI) / 180;
  const rUA = (Number(p.rightUpperArm ?? -20) * Math.PI) / 180;
  const rFA = (Number(p.rightForearm ?? -25) * Math.PI) / 180;
  const lThigh = (Number(p.leftThigh ?? 12) * Math.PI) / 180;
  const lShin = (Number(p.leftShin ?? 8) * Math.PI) / 180;
  const rThigh = (Number(p.rightThigh ?? -14) * Math.PI) / 180;
  const rShin = (Number(p.rightShin ?? 10) * Math.PI) / 180;
  const armStretch = Math.max(0, Number(p.armStretch ?? 0));
  const capeFlow = Number(p.capeFlow ?? 12);

  ctx.save();
  ctx.scale(facing * squashX, squashY);

  // Ground contact shadow (flat dark oval)
  ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
  ctx.beginPath();
  ctx.ellipse(0, 6, 72, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  const hipY = -132;

  // --- 1. BILLOWING ANIME CAPE / PIRATE COAT (behind character) ---
  if (cape && cape !== 'none') {
    const wave = Math.sin(Math.floor(frame / 2) * 0.9) * 14;
    ctx.save();
    ctx.translate(0, hipY - 94);
    ctx.rotate(torsoTilt * 0.7);
    ctx.fillStyle = cape;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4.5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-26, -6);
    ctx.quadraticCurveTo(-85 - capeFlow * 1.1, 55 + wave, -108 - capeFlow * 1.7, 152 + wave);
    ctx.lineTo(-56 - capeFlow * 1.1, 134 - wave * 0.4);
    ctx.lineTo(-22 - capeFlow * 0.5, 162 + wave * 0.5);
    ctx.lineTo(18, 95);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // --- 2. BACK LEG ---
  ctx.save();
  ctx.translate(-14, hipY);
  ctx.rotate(lThigh);
  drawLimbSegment(ctx, 68, 30, 24, secondary, ink);
  ctx.translate(0, 66);
  ctx.rotate(lShin);
  drawLimbSegment(ctx, 64, 22, 17, skinShadow, ink);
  // Shoe / Sandal
  ctx.fillStyle = shoe;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(-12, 54, 42, 16, 4);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // --- 3. BACK ARM ---
  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate(torsoTilt);
  ctx.translate(-22, -88);
  ctx.rotate(lUA);
  drawLimbSegment(ctx, 56, 22, 18, primary, ink);
  ctx.translate(0, 54);
  ctx.rotate(lFA);
  drawLimbSegment(ctx, 52, 17, 14, skinShadow, ink);
  // Clenched fist
  ctx.fillStyle = skinShadow;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 56, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // --- 4. FRONT LEG ---
  ctx.save();
  ctx.translate(14, hipY);
  ctx.rotate(rThigh);
  drawLimbSegment(ctx, 68, 32, 25, secondary, ink);
  ctx.translate(0, 66);
  ctx.rotate(rShin);
  drawLimbSegment(ctx, 64, 23, 18, skin, ink);
  ctx.fillStyle = shoe;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(-12, 54, 44, 17, 4);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // --- 5. TORSO + HEAD + FRONT ARM ---
  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate(torsoTilt);

  // Pelvis / Shorts band
  ctx.fillStyle = secondary;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.roundRect(-30, -18, 60, 32, 6);
  ctx.fill();
  ctx.stroke();

  // Torso vest / jacket (athletic shonen taper)
  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.moveTo(-36, -104);
  ctx.lineTo(36, -104);
  ctx.lineTo(28, -10);
  ctx.lineTo(-28, -10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Open chest cel V-detail for pirate/fighter vibe
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.moveTo(-12, -104);
  ctx.lineTo(14, -104);
  ctx.lineTo(8, -22);
  ctx.lineTo(-6, -22);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Flat cel shadow on left side of jacket
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.beginPath();
  ctx.moveTo(-36, -104);
  ctx.lineTo(-14, -104);
  ctx.lineTo(-10, -10);
  ctx.lineTo(-28, -10);
  ctx.closePath();
  ctx.fill();

  // Waist Sash / Belt
  ctx.fillStyle = belt;
  ctx.fillRect(-31, -24, 62, 18);
  ctx.strokeRect(-31, -24, 62, 18);

  // Neck
  ctx.fillStyle = skinShadow;
  ctx.fillRect(-11, -124, 22, 24);
  ctx.strokeRect(-11, -124, 22, 24);

  // --- 6. ANIME HEAD & EXPRESSIONS ---
  ctx.save();
  ctx.translate(2, -126);
  ctx.rotate(headTilt);

  // Back hair silhouette for long hair
  if (hairStyle === 'long') {
    ctx.fillStyle = hair;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(-42, -55);
    ctx.lineTo(-56, 35);
    ctx.lineTo(-10, 26);
    ctx.lineTo(26, 20);
    ctx.lineTo(38, -45);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Sharp anime jawline face shape
  ctx.fillStyle = skin;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4.5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-34, -64);
  ctx.lineTo(38, -64);
  ctx.lineTo(42, -26);
  ctx.lineTo(26, -2);
  ctx.lineTo(6, 8); // sharp anime chin
  ctx.lineTo(-22, -4);
  ctx.lineTo(-36, -30);
  ctx.closePath();
  ctx.fill();

  // Flat cel cheek shadow
  ctx.fillStyle = skinShadow;
  ctx.beginPath();
  ctx.moveTo(-34, -64);
  ctx.lineTo(-14, -64);
  ctx.lineTo(-16, -8);
  ctx.lineTo(4, 5);
  ctx.lineTo(-22, -4);
  ctx.lineTo(-36, -30);
  ctx.closePath();
  ctx.fill();

  // Re-stroke face outline crisp
  ctx.beginPath();
  ctx.moveTo(-34, -64);
  ctx.lineTo(38, -64);
  ctx.lineTo(42, -26);
  ctx.lineTo(26, -2);
  ctx.lineTo(6, 8);
  ctx.lineTo(-22, -4);
  ctx.lineTo(-36, -30);
  ctx.closePath();
  ctx.stroke();

  // Ear
  ctx.fillStyle = skinShadow;
  ctx.beginPath();
  ctx.arc(-36, -34, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Classic Anime Scars
  if (scar === 'cheek') {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(4, -22);
    ctx.quadraticCurveTo(14, -18, 22, -22);
    ctx.moveTo(9, -24);
    ctx.lineTo(9, -17);
    ctx.moveTo(16, -24);
    ctx.lineTo(16, -17);
    ctx.stroke();
  } else if (scar === 'eye') {
    ctx.strokeStyle = '#8c2d2d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-10, -52);
    ctx.lineTo(-14, -18);
    ctx.stroke();
  }

  // --- ANIME EYES (Symbol-swappable expressions!) ---
  const drawEye = (ex: number, ey: number, wEye: number, hEye: number, isRight: boolean) => {
    if (expression === 'blink') {
      ctx.strokeStyle = ink;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(ex - wEye / 2, ey);
      ctx.quadraticCurveTo(ex, ey + 5, ex + wEye / 2, ey);
      ctx.stroke();
      return;
    }
    const shocked = expression === 'shocked';
    const angry = expression === 'angry' || expression === 'battle' || expression === 'determined';
    const eh = shocked ? hEye * 1.45 : angry ? hEye * 0.85 : hEye;

    // Sclera
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.roundRect(ex - wEye / 2, ey - eh / 2, wEye, eh, 3);
    ctx.fill();
    ctx.stroke();

    // Thick anime upper lash
    ctx.fillStyle = ink;
    ctx.fillRect(ex - wEye / 2 - 1, ey - eh / 2 - 2, wEye + 2, 4.5);

    // Iris + Pupil
    const pupilR = shocked ? 3.2 : 5.2;
    ctx.fillStyle = eyeColor;
    ctx.beginPath();
    ctx.arc(ex + (isRight ? 2 : 1), ey + 1, pupilR, 0, Math.PI * 2);
    ctx.fill();

    // Crisp anime catchlight
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex + (isRight ? 4 : 3), ey - 1.5, 2, 0, Math.PI * 2);
    ctx.fill();

    // Eyebrows
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4;
    ctx.beginPath();
    if (angry) {
      if (isRight) {
        ctx.moveTo(ex - wEye / 2 - 2, ey - eh / 2 - 3);
        ctx.lineTo(ex + wEye / 2 + 4, ey - eh / 2 - 11);
      } else {
        ctx.moveTo(ex - wEye / 2 - 4, ey - eh / 2 - 11);
        ctx.lineTo(ex + wEye / 2 + 2, ey - eh / 2 - 3);
      }
    } else if (shocked) {
      ctx.moveTo(ex - wEye / 2, ey - eh / 2 - 11);
      ctx.quadraticCurveTo(ex, ey - eh / 2 - 17, ex + wEye / 2, ey - eh / 2 - 11);
    } else {
      ctx.moveTo(ex - wEye / 2 - 1, ey - eh / 2 - 7);
      ctx.lineTo(ex + wEye / 2 + 1, ey - eh / 2 - 8);
    }
    ctx.stroke();
  };

  drawEye(-4, -36, 15, 13, false);
  drawEye(24, -36, 16, 13, true);

  // Sharp anime nose tick
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(14, -27);
  ctx.lineTo(18, -21);
  ctx.lineTo(13, -19);
  ctx.stroke();

  // --- ANIME LIP-SYNC MOUTHS ---
  ctx.save();
  ctx.translate(10, -8);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3.2;
  if (mouth === 'grin') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(-16, -2);
    ctx.quadraticCurveTo(2, 2, 18, -4);
    ctx.quadraticCurveTo(14, 13, -10, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (mouth === 'shout') {
    ctx.fillStyle = '#6e1925';
    ctx.beginPath();
    ctx.moveTo(-14, -5);
    ctx.lineTo(16, -6);
    ctx.lineTo(14, 14);
    ctx.lineTo(-11, 13);
    ctx.closePath();
    ctx.fill();
    // Top teeth bar
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-12, -5, 26, 5);
    ctx.stroke();
  } else if (mouth === 'grit') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(-14, -4, 28, 10, 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-14, 1);
    ctx.lineTo(14, 1);
    ctx.stroke();
  } else if (mouth === 'A') {
    ctx.fillStyle = '#6e1925';
    ctx.beginPath();
    ctx.ellipse(0, 2, 10, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (mouth === 'O') {
    ctx.fillStyle = '#6e1925';
    ctx.beginPath();
    ctx.ellipse(0, 2, 7, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (mouth === 'E') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(-12, -2, 24, 7, 2);
    ctx.fill();
    ctx.stroke();
  } else {
    // closed / smirk
    ctx.beginPath();
    if (expression === 'smirk') {
      ctx.moveTo(-8, 1);
      ctx.quadraticCurveTo(6, 2, 15, -4);
    } else {
      ctx.moveTo(-9, 0);
      ctx.lineTo(11, -1);
    }
    ctx.stroke();
  }
  ctx.restore();

  // --- BOLD ANIME HAIR ---
  ctx.fillStyle = hair;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4.2;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  if (hairStyle === 'tallSpiky') {
    ctx.moveTo(-42, -32);
    ctx.lineTo(-56, -72);
    ctx.lineTo(-26, -74);
    ctx.lineTo(-34, -124);
    ctx.lineTo(-2, -92);
    ctx.lineTo(18, -134);
    ctx.lineTo(28, -90);
    ctx.lineTo(62, -104);
    ctx.lineTo(44, -64);
    ctx.lineTo(54, -44);
    ctx.lineTo(26, -54);
    ctx.lineTo(10, -44);
    ctx.lineTo(-10, -56);
    ctx.lineTo(-28, -36);
    ctx.closePath();
  } else if (hairStyle === 'swept') {
    ctx.moveTo(-42, -30);
    ctx.lineTo(-48, -68);
    ctx.lineTo(-16, -92);
    ctx.lineTo(24, -92);
    ctx.lineTo(50, -68);
    ctx.lineTo(42, -46);
    ctx.lineTo(18, -56);
    ctx.lineTo(0, -48);
    ctx.lineTo(-22, -56);
    ctx.lineTo(-34, -36);
    ctx.closePath();
  } else {
    // Classic shonen spiky bangs
    ctx.moveTo(-42, -28);
    ctx.lineTo(-52, -62);
    ctx.lineTo(-30, -88);
    ctx.lineTo(-12, -98);
    ctx.lineTo(14, -96);
    ctx.lineTo(46, -80);
    ctx.lineTo(52, -54);
    ctx.lineTo(34, -48);
    ctx.lineTo(22, -60);
    ctx.lineTo(10, -44);
    ctx.lineTo(-4, -58);
    ctx.lineTo(-18, -42);
    ctx.lineTo(-32, -54);
    ctx.closePath();
  }
  ctx.fill();
  ctx.stroke();

  // --- ICONIC HEADGEAR (Straw Hat / Shinobi Headband) ---
  if (hat === 'strawHat') {
    ctx.save();
    ctx.translate(-2, -74);
    ctx.rotate(-0.08);
    // Dome
    ctx.fillStyle = '#e8c44a';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(0, 2, 46, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Flat cel shadow on dome
    ctx.fillStyle = '#cca231';
    ctx.beginPath();
    ctx.arc(-8, 2, 38, Math.PI, Math.PI * 1.45);
    ctx.lineTo(-8, 2);
    ctx.closePath();
    ctx.fill();
    // Red ribbon band
    ctx.fillStyle = '#c92e2e';
    ctx.fillRect(-45, -13, 90, 14);
    ctx.strokeRect(-45, -13, 90, 14);
    // Wide Straw Hat Brim
    ctx.fillStyle = '#f2d05c';
    ctx.beginPath();
    ctx.ellipse(0, 4, 78, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (hat === 'headband') {
    ctx.fillStyle = '#222b40';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3.5;
    ctx.fillRect(-38, -68, 80, 16);
    ctx.strokeRect(-38, -68, 80, 16);
    ctx.fillStyle = '#bfc8d6';
    ctx.fillRect(-10, -66, 36, 12);
    ctx.strokeRect(-10, -66, 36, 12);
  }

  ctx.restore(); // end head

  // --- 7. FRONT ARM (with One Piece Rubber Arm Stretch + Haki Fist / Weapon!) ---
  ctx.save();
  ctx.translate(22, -88);
  ctx.rotate(rUA);
  drawLimbSegment(ctx, 56, 23, 19, primary, ink);
  ctx.translate(0, 54);
  ctx.rotate(rFA);

  const extraLen = armStretch * 135;
  const forearmLen = 54 + extraLen;
  const isHaki = weapon === 'fist_haki';

  if (armStretch > 0.25) {
    // Stretched rubber anime smear lines alongside forearm!
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-16, 10);
    ctx.lineTo(-14, forearmLen - 20);
    ctx.moveTo(16, 18);
    ctx.lineTo(14, forearmLen - 10);
    ctx.stroke();
  }

  drawLimbSegment(ctx, forearmLen, 18, armStretch > 0.4 ? 13 : 15, skin, ink);

  // Hand / Giant Impact Fist / Weapon
  ctx.translate(0, forearmLen);
  if (weapon !== 'none' && !isHaki) {
    drawWeapon(ctx, weapon, ink, frame);
  }

  const fistR = armStretch > 0.4 ? 26 + Math.min(20, armStretch * 4.5) : 14;
  ctx.fillStyle = isHaki ? '#1b1621' : skin;
  ctx.strokeStyle = isHaki ? '#a62639' : ink;
  ctx.lineWidth = isHaki ? 5 : 4;
  ctx.beginPath();
  ctx.arc(0, fistR * 0.45, fistR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (isHaki) {
    // Iconic flat crimson/white Haki specular gleam on fist
    ctx.fillStyle = '#f2f5fa';
    ctx.beginPath();
    ctx.ellipse(-fistR * 0.3, fistR * 0.15, fistR * 0.26, fistR * 0.12, -0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore(); // end front arm
  ctx.restore(); // end torso
  ctx.restore(); // end character
}

// ============================================================================
// 3. ANIME SAKUGA VFX LAYERS (STRICTLY FLAT CEL ART — ZERO GRADIENTS)
// ============================================================================
export function drawAnimeFx(
  ctx: CanvasRenderingContext2D,
  p: LayerProps,
  compW: number,
  compH: number,
  frame: number
) {
  const kind = String(p.fxKind || 'speedLines');
  const primary = String(p.primaryColor || '#ffffff');
  const secondary = String(p.secondaryColor || '#111216');
  const progress = Math.max(0, Math.min(1, Number(p.fxProgress ?? 0.5)));
  const intensity = Math.max(0.1, Number(p.fxIntensity ?? 1));
  const step2 = Math.floor(frame / 2); // Animate on 2s for authentic TV anime cadence!

  ctx.save();

  if (kind === 'speedLines') {
    const count = Math.round(48 * intensity);
    const outerR = Math.hypot(compW, compH) * 0.65;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + seeded(i + step2 * 31) * 0.08;
      const innerR = Math.min(compW, compH) * (0.29 + seeded(i * 7 + step2 * 13) * 0.22);
      const spread = 0.008 + seeded(i * 11 + step2) * 0.014;
      ctx.fillStyle = i % 3 === 0 ? secondary : primary;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * innerR, Math.sin(a) * innerR);
      ctx.lineTo(Math.cos(a - spread) * outerR, Math.sin(a - spread) * outerR);
      ctx.lineTo(Math.cos(a + spread) * outerR, Math.sin(a + spread) * outerR);
      ctx.closePath();
      ctx.fill();
    }
  } else if (kind === 'impactFlash') {
    // Classic One Piece Stark B&W Impact Frame!
    const invert = frame % 2 === 1;
    const bg = invert ? '#ffffff' : '#0b0c10';
    const fg = invert ? '#0b0c10' : '#ffffff';
    ctx.fillStyle = bg;
    ctx.fillRect(-compW, -compH, compW * 2, compH * 2);

    const rays = 34;
    const outerR = Math.hypot(compW, compH);
    ctx.fillStyle = fg;
    for (let i = 0; i < rays; i++) {
      const a = (i / rays) * Math.PI * 2 + seeded(i + frame * 17) * 0.1;
      const innerR = 35 + seeded(i * 5 + frame) * 140;
      const spread = 0.025 + seeded(i * 3 + frame) * 0.035;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * innerR, Math.sin(a) * innerR);
      ctx.lineTo(Math.cos(a - spread) * outerR, Math.sin(a - spread) * outerR);
      ctx.lineTo(Math.cos(a + spread) * outerR, Math.sin(a + spread) * outerR);
      ctx.closePath();
      ctx.fill();
    }

    // Center jagged impact starburst
    ctx.fillStyle = invert ? '#0b0c10' : '#ffffff';
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const r = i % 2 === 0 ? 190 : 75;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'slashArc') {
    const w = Number(p.width ?? 760);
    const h = Number(p.height ?? 340);
    const s = 0.4 + progress * 0.75;
    ctx.scale(s, s);
    // Outer crescent smear
    ctx.fillStyle = primary;
    ctx.strokeStyle = '#111216';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-w * 0.5, h * 0.32);
    ctx.quadraticCurveTo(0, -h * 0.75, w * 0.5, -h * 0.08);
    ctx.quadraticCurveTo(0, -h * 0.25, -w * 0.5, h * 0.32);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner bright core crescent
    ctx.fillStyle = secondary;
    ctx.beginPath();
    ctx.moveTo(-w * 0.38, h * 0.18);
    ctx.quadraticCurveTo(0, -h * 0.56, w * 0.42, -h * 0.1);
    ctx.quadraticCurveTo(0, -h * 0.34, -w * 0.38, h * 0.18);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'auraFlames') {
    const w = Number(p.width ?? 360);
    const h = Number(p.height ?? 460);
    const spikes = 13;
    // Outer flat cel aura flame
    ctx.fillStyle = primary;
    ctx.strokeStyle = '#111216';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-w * 0.45, 10);
    for (let i = 0; i <= spikes; i++) {
      const t = i / spikes;
      const x = -w * 0.48 + w * 0.96 * t;
      const arch = Math.sin(t * Math.PI);
      const jitter = seeded(i * 19 + step2 * 7) * 95;
      const y = i % 2 === 0 ? -h * (0.4 + arch * 0.55) - jitter : -h * (0.2 + arch * 0.35);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w * 0.45, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner bright core flame
    ctx.fillStyle = secondary;
    ctx.beginPath();
    ctx.moveTo(-w * 0.3, 4);
    for (let i = 0; i <= 9; i++) {
      const t = i / 9;
      const x = -w * 0.32 + w * 0.64 * t;
      const arch = Math.sin(t * Math.PI);
      const jitter = seeded(i * 23 + step2 * 11) * 60;
      const y = i % 2 === 0 ? -h * (0.25 + arch * 0.42) - jitter : -h * (0.12 + arch * 0.25);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w * 0.3, 4);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'dustBurst') {
    const w = Number(p.width ?? 380);
    const spread = 0.35 + progress * 0.85;
    const puffs = [
      { x: -120, y: -15, r: 58 },
      { x: -55, y: -48, r: 72 },
      { x: 25, y: -32, r: 64 },
      { x: 105, y: -10, r: 52 },
      { x: -160, y: 12, r: 38 },
      { x: 155, y: 16, r: 40 },
    ];
    ctx.strokeStyle = '#111216';
    ctx.lineWidth = 4;
    for (const pf of puffs) {
      const px = pf.x * (w / 380) * spread;
      const py = pf.y * spread - progress * 24;
      const r = pf.r * (0.65 + progress * 0.55);
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.arc(px, py + 6, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.arc(px - 4, py - 3, r * 0.84, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'shockwave') {
    const r = Number(p.width ?? 420) * (0.18 + progress * 0.65);
    // Jagged outer hit burst
    ctx.fillStyle = secondary;
    ctx.strokeStyle = '#111216';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const rad = i % 2 === 0 ? r * 1.15 : r * 0.72;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner white crisp ring
    ctx.strokeStyle = primary;
    ctx.lineWidth = Math.max(4, 24 * (1 - progress));
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
    ctx.stroke();
  } else if (kind === 'sfxText') {
    const txt = String(p.text || 'DON!!');
    const fs = Number(p.fontSize ?? 168);
    ctx.font = `900 italic ${fs}px Impact, "Arial Black", "Segoe UI", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Thick solid manga drop shadow block
    ctx.fillStyle = '#0e0f12';
    ctx.fillText(txt, 14, 14);
    ctx.fillStyle = secondary;
    ctx.fillText(txt, 7, 7);

    // Thick ink outline + bright flat core
    ctx.strokeStyle = '#0e0f12';
    ctx.lineWidth = Math.max(8, fs * 0.085);
    ctx.lineJoin = 'round';
    ctx.strokeText(txt, 0, 0);
    ctx.fillStyle = primary;
    ctx.fillText(txt, 0, 0);
  } else if (kind === 'sakugaEmbers') {
    // Live 24fps secondary anime motion: wind-swept embers, ink dust flecks & wind streaks
    const count = Math.round(34 * intensity);
    for (let i = 0; i < count; i++) {
      const speed = 18 + seeded(i * 13) * 34;
      const px = ((seeded(i * 7) * compW + frame * speed) % (compW + 240)) - compW / 2 - 120;
      const py =
        ((seeded(i * 19) * compH - frame * (4 + seeded(i * 29) * 10) + compH * 4) % compH) -
        compH / 2;
      const isStreak = i % 4 === 0;
      if (isStreak) {
        ctx.fillStyle = primary;
        ctx.globalAlpha = 0.25 + seeded(i * 3) * 0.35;
        const len = 70 + seeded(i * 11) * 140;
        ctx.fillRect(px, py, len, 2.5);
      } else {
        const r = 2.5 + seeded(i * 5) * 4.5;
        ctx.fillStyle = i % 2 === 0 ? primary : secondary;
        ctx.globalAlpha = 0.55 + seeded(i * 17) * 0.4;
        ctx.beginPath();
        ctx.moveTo(px - r * 1.8, py);
        ctx.lineTo(px, py - r * 0.8);
        ctx.lineTo(px + r * 1.8, py);
        ctx.lineTo(px, py + r * 0.8);
        ctx.closePath();
        ctx.fill();
      }
    }
  } else if (kind === 'speechBubble') {
    const w = Number(p.width ?? 520);
    const h = Number(p.height ?? 150);
    const shout = p.bubbleStyle === 'shout';
    const tailLeft = p.tailDir !== 'right';

    ctx.fillStyle = primary;
    ctx.strokeStyle = secondary;
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';

    if (shout) {
      const spikes = 22;
      ctx.beginPath();
      for (let i = 0; i < spikes; i++) {
        const a = (i / spikes) * Math.PI * 2;
        const mult = i % 2 === 0 ? 1.12 : 0.88;
        const x = Math.cos(a) * (w / 2) * mult;
        const y = Math.sin(a) * (h / 2) * mult;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.roundRect(-w / 2, -h / 2, w, h, 36);
      ctx.fill();
      ctx.stroke();
    }

    // Speech bubble pointer tail
    ctx.beginPath();
    const tx = tailLeft ? -w * 0.24 : w * 0.24;
    ctx.moveTo(tx - 18, h * 0.42);
    ctx.lineTo(tx + (tailLeft ? -48 : 48), h * 0.42 + 56);
    ctx.lineTo(tx + 18, h * 0.42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Manga dialogue lettering
    const fs = Number(p.fontSize ?? 30);
    ctx.fillStyle = secondary;
    ctx.font = `800 ${fs}px "Segoe UI", Impact, Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const words = String(p.text || '').split(' ');
    const lines: string[] = [];
    let cur = '';
    for (const word of words) {
      const test = cur ? `${cur} ${word}` : word;
      if (ctx.measureText(test).width > w * 0.78 && cur) {
        lines.push(cur);
        cur = word;
      } else {
        cur = test;
      }
    }
    if (cur) lines.push(cur);
    const lh = fs * 1.2;
    const startY = -((lines.length - 1) * lh) / 2;
    lines.forEach((ln, idx) => ctx.fillText(ln, 0, startY + idx * lh));
  }

  ctx.restore();
}
