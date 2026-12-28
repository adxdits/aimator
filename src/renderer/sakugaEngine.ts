// Aimator Native 60fps 2D Anime Sakuga Engine (100% Original, Zero External Clips)
// Clean flat cel-shaded anime cinematography inspired by Samurai Jack / Mob Psycho / Toei Wano / HERO:
// - 5 choreographed camera cuts across 10.5s with true continuous motion on EVERY pixel:
//   Cut 1 (0.0-2.1s): Wide stormy sunset ship prow — rolling 3-layer ocean waves, rushing clouds, rain, wind-whipped cape & hair
//   Cut 2 (2.1-3.9s): Dramatic close-up — windswept eyes narrowing + katana unsheathe glint + sky lightning flash
//   Cut 3 (3.9-6.2s): High-speed tracking aerial leap — squash coil, dust explosion, leaping flip across rain sky
//   Cut 4 (6.2-8.4s): Peak sakuga slash clash — curved 60fps katana energy ribbon, dual B&W sumi impact frames, shockwave & debris
//   Cut 5 (8.4-10.5s): Slow-motion skid landing — billowing anime smoke clouds, settling coat physics, rising glowing embers

import type { LayerProps } from '../types';

function clamp(v: number, lo = 0, hi = 1): number {
  return Math.max(lo, Math.min(hi, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function easeOutCubic(t: number): number {
  const x = clamp(t);
  return 1 - Math.pow(1 - x, 3);
}

function easeInOutCubic(t: number): number {
  const x = clamp(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function easeOutExpo(t: number): number {
  const x = clamp(t);
  return x >= 1 ? 1 : 1 - Math.pow(2, -10 * x);
}

function easeInQuad(t: number): number {
  const x = clamp(t);
  return x * x;
}

function hash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

// Flat cel-shaded layered sunset/storm sky + moving anime clouds + rolling 3-layer ocean waves
function drawAnimatedStormSea(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  horizonY: number,
  panX: number,
  lightningFlash: number,
  palette: { skyTop: string; skyMid: string; skyLow: string; seaFar: string; seaMid: string; seaNear: string; rim: string }
) {
  // Crisp flat cel sky bands (zero gradients!)
  ctx.fillStyle = lightningFlash > 0.4 ? '#dceeff' : palette.skyTop;
  ctx.fillRect(-100, -100, w + 200, horizonY * 0.48 + 100);
  ctx.fillStyle = lightningFlash > 0.4 ? '#b7d6f2' : palette.skyMid;
  ctx.fillRect(-100, horizonY * 0.48, w + 200, horizonY * 0.28);
  ctx.fillStyle = lightningFlash > 0.4 ? '#e8f4ff' : palette.skyLow;
  ctx.fillRect(-100, horizonY * 0.74, w + 200, horizonY * 0.34);

  // Giant flat anime sunset disc behind clouds
  const sunX = w * 0.62 - panX * 0.08;
  const sunY = horizonY - 45;
  ctx.fillStyle = '#fae08c';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 165, 0, Math.PI * 2);
  ctx.fill();

  // Animated parallax anime storm clouds (drifting continuously every single frame!)
  const drawCloudBank = (speed: number, baseY: number, scale: number, fill: string, rimCol: string) => {
    for (let i = 0; i < 9; i++) {
      const cx = ((i * 340 - t * speed - panX * (speed / 90)) % (w + 680) + (w + 680)) % (w + 680) - 340;
      const cy = baseY + Math.sin(i * 2.1 + t * 0.35) * 18;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);
      // Rim-lit top cloud puff
      ctx.fillStyle = rimCol;
      ctx.beginPath();
      ctx.arc(-95, -6, 52, 0, Math.PI * 2);
      ctx.arc(-20, -24, 72, 0, Math.PI * 2);
      ctx.arc(68, -10, 58, 0, Math.PI * 2);
      ctx.arc(130, 8, 40, 0, Math.PI * 2);
      ctx.fill();
      // Cel-shaded cloud body
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.arc(-92, 6, 48, 0, Math.PI * 2);
      ctx.arc(-16, -10, 66, 0, Math.PI * 2);
      ctx.arc(70, 4, 54, 0, Math.PI * 2);
      ctx.arc(132, 18, 36, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  };

  drawCloudBank(28, horizonY - 210, 1.3, '#3c2d47', '#f09459');
  drawCloudBank(62, horizonY - 120, 1.05, '#251e33', '#f7b267');

  // Animated 3-layer rolling ocean waves (true continuous wave motion!)
  const drawWaveLayer = (yBase: number, amp: number, freq: number, speed: number, col: string, foamCol: string) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(-100, h + 150);
    for (let x = -100; x <= w + 120; x += 28) {
      const wx = (x + panX * (speed / 3.5)) * freq + t * speed;
      const crest = Math.sin(wx) * amp + Math.sin(wx * 2.1 - t * speed * 0.7) * (amp * 0.38);
      ctx.lineTo(x, yBase + crest);
    }
    ctx.lineTo(w + 150, h + 150);
    ctx.closePath();
    ctx.fill();

    // Crisp cel foam edge on wave crest
    ctx.strokeStyle = foamCol;
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let x = -100; x <= w + 120; x += 28) {
      const wx = (x + panX * (speed / 3.5)) * freq + t * speed;
      const crest = Math.sin(wx) * amp + Math.sin(wx * 2.1 - t * speed * 0.7) * (amp * 0.38);
      if (x === -100) ctx.moveTo(x, yBase + crest);
      else ctx.lineTo(x, yBase + crest);
    }
    ctx.stroke();
  };

  drawWaveLayer(horizonY + 6, 12, 0.006, 2.2, palette.seaFar, '#5c8ab8');
  drawWaveLayer(horizonY + 62, 22, 0.0052, 3.6, palette.seaMid, '#8cc4e8');
  drawWaveLayer(horizonY + 135, 34, 0.0044, 5.1, palette.seaNear, '#d4eefc');
}

// Animated diagonal anime rain + wind streaks + glowing embers
function drawAnimeWeather(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  rainIntensity: number,
  emberIntensity: number,
  accentCol: string
) {
  ctx.save();
  if (rainIntensity > 0.01) {
    const count = Math.round(95 * rainIntensity);
    ctx.strokeStyle = 'rgba(210, 232, 255, 0.42)';
    for (let i = 0; i < count; i++) {
      const depth = 0.5 + hash(i * 17) * 1.1;
      const vx = -580 * depth;
      const vy = 1520 * depth;
      const rx = ((hash(i * 7) * (w + 600) + t * vx) % (w + 600) + (w + 600)) % (w + 600) - 300;
      const ry = ((hash(i * 13) * (h + 400) + t * vy) % (h + 400)) - 200;
      const len = 48 * depth;
      ctx.lineWidth = 1.6 * depth;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - len * 0.36, ry + len);
      ctx.stroke();
    }
  }

  if (emberIntensity > 0.01) {
    const count = Math.round(45 * emberIntensity);
    for (let i = 0; i < count; i++) {
      const depth = 0.4 + hash(i * 23) * 1.4;
      const vx = (220 + hash(i * 11) * 320) * depth;
      const vy = -(70 + hash(i * 19) * 150) * depth;
      const ex = ((hash(i * 3) * (w + 300) + t * vx) % (w + 300)) - 150;
      const ey = ((hash(i * 29) * (h + 200) + t * vy) % (h + 200) + (h + 200)) % (h + 200) - 100;
      const r = 3.2 * depth;
      ctx.fillStyle = i % 3 === 0 ? accentCol : i % 2 === 0 ? '#ffd87a' : '#ff7b47';
      ctx.beginPath();
      ctx.moveTo(ex - r * 2.2, ey);
      ctx.lineTo(ex, ey - r * 0.85);
      ctx.lineTo(ex + r * 2.2, ey);
      ctx.lineTo(ex, ey + r * 0.85);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

// Branching hand-drawn anime lightning bolt
function drawSkyLightning(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  seed: number,
  col: string
) {
  ctx.save();
  const pts: { x: number; y: number }[] = [{ x: x1, y: y1 }];
  const segs = 9;
  for (let i = 1; i < segs; i++) {
    const u = i / segs;
    const jx = (hash(seed + i * 19) - 0.5) * 140;
    const jy = (hash(seed + i * 31) - 0.5) * 60;
    pts.push({ x: lerp(x1, x2, u) + jx, y: lerp(y1, y2, u) + jy });
  }
  pts.push({ x: x2, y: y2 });

  // Outer flat cel glow stroke
  ctx.strokeStyle = col;
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'miter';
  ctx.beginPath();
  pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.stroke();

  // Crisp pure-white inner bolt
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.restore();
}

// Sculpted Samurai Jack / HERO / Toei Silhouette-Cel Anime Ronin with LIVE 60fps Cloth & Hair Physics!
interface RoninPose {
  x: number;
  y: number;
  scale: number;
  facing: 1 | -1;
  bodyLean: number; // deg
  crouch: number; // 0..1
  headTilt: number; // deg
  swordAngle: number; // deg (-180..180, world-relative to shoulder)
  swordDrawn: number; // 0 = sheathed, 1 = fully drawn
  windForce: number; // cloth & hair whip
  squashX: number;
  squashY: number;
  velX: number;
  velY: number;
  stridePhase: number; // continuous leg phase
  coatColor: string;
  bladeAccent: string;
  rimColor: string;
}

function getSwordTipWorld(p: RoninPose): { hilt: { x: number; y: number }; tip: { x: number; y: number } } {
  const s = p.scale;
  const f = p.facing;
  const crouchPx = p.crouch * 52;
  const leanRad = (p.bodyLean * Math.PI) / 180;
  const hipX = p.x;
  const hipY = p.y - (168 - crouchPx) * s * p.squashY;
  const shX = hipX + Math.sin(leanRad) * 95 * s * f + 24 * s * f;
  const shY = hipY - Math.cos(leanRad) * 95 * s;

  const armRad = (p.swordAngle * Math.PI) / 180;
  const handX = shX + Math.cos(armRad) * 112 * s * f;
  const handY = shY + Math.sin(armRad) * 112 * s;

  const bladeLen = 235 * s * p.swordDrawn;
  const bladeRad = armRad - 0.12;
  const tipX = handX + Math.cos(bladeRad) * bladeLen * f;
  const tipY = handY + Math.sin(bladeRad) * bladeLen;

  return { hilt: { x: handX, y: handY }, tip: { x: tipX, y: tipY } };
}

function drawSculptedRonin(ctx: CanvasRenderingContext2D, p: RoninPose, t: number) {
  const ink = '#0c0e14';
  const darkBody = '#171b26';
  const skin = '#ebb995';
  const skinShadow = '#b87b58';
  const s = p.scale;
  const crouchPx = p.crouch * 52;
  const leanRad = (p.bodyLean * Math.PI) / 180;

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(p.facing * s * p.squashX, s * p.squashY);

  // Crisp ground shadow when near ground
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 6, 92, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  const hipY = -(168 - crouchPx);

  // --- 1. REAL-TIME WAVE-SIMULATED BILLOWING CRIMSON HAORI COAT (Back Cloth Layer) ---
  const wf = p.windForce;
  const w1 = Math.sin(t * 14.5) * 18;
  const w2 = Math.cos(t * 19.2 + 1.2) * 24;
  const w3 = Math.sin(t * 11.8 + 2.5) * 20;
  const lagX = clamp(-p.velX * 0.14, -130, 90) - wf * 1.4;
  const lagY = clamp(-p.velY * 0.08, -70, 70);

  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate(leanRad);

  // Flowing tattered haori tail (multi-point organic curved cloth!)
  ctx.fillStyle = '#731922'; // deep inner coat shadow
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4.5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-26, -104);
  ctx.bezierCurveTo(
    -75 + lagX * 0.45, -40 + w1 * 0.5 + lagY * 0.4,
    -135 + lagX * 0.85, 35 + w2 + lagY * 0.7,
    -168 + lagX * 1.15, 118 + w3 + lagY
  );
  ctx.lineTo(-108 + lagX * 0.8, 92 + w1 * 0.7 + lagY * 0.6);
  ctx.lineTo(-76 + lagX * 0.65, 134 + w2 * 0.8 + lagY * 0.8);
  ctx.lineTo(-28 + lagX * 0.3, 86 + w3 * 0.4);
  ctx.lineTo(18, 45);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Outer crimson haori main cape with crisp sunset rim-light highlight!
  ctx.fillStyle = p.coatColor;
  ctx.beginPath();
  ctx.moveTo(-28, -106);
  ctx.bezierCurveTo(
    -82 + lagX * 0.55, -62 + w1 * 0.6 + lagY * 0.4,
    -155 + lagX * 0.95, 4 + w2 + lagY * 0.7,
    -205 + lagX * 1.3, 62 + w3 + lagY
  );
  ctx.lineTo(-142 + lagX * 0.9, 68 + w1 * 0.8);
  ctx.lineTo(-105 + lagX * 0.75, 106 + w2 * 0.7);
  ctx.lineTo(-42 + lagX * 0.4, 52 + w3 * 0.3);
  ctx.lineTo(24, -18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Rim-light edge band along top of billowing coat
  ctx.strokeStyle = p.rimColor;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-28, -104);
  ctx.bezierCurveTo(
    -82 + lagX * 0.55, -60 + w1 * 0.6 + lagY * 0.4,
    -155 + lagX * 0.95, 6 + w2 + lagY * 0.7,
    -200 + lagX * 1.25, 60 + w3 + lagY
  );
  ctx.stroke();
  ctx.restore();

  // --- 2. SCULPTED ANIME HAKAMA LEGS (Dynamic Stride & Crouch!) ---
  const sp = p.stridePhase;
  const drawHakamaLeg = (side: -1 | 1, phaseOffset: number, col: string) => {
    const stride = Math.sin(sp + phaseOffset);
    const kneeX = side * 26 + stride * 46 + p.crouch * 28;
    const kneeY = hipY + (78 - crouchPx * 0.45) - Math.max(0, stride) * 18;
    const footX = side * 38 + stride * 78 + p.crouch * (side > 0 ? 48 : -44);
    const footY = -4 - Math.max(0, -stride * 22) * (Math.abs(p.velX) > 20 ? 1 : 0);

    // Wide tapered samurai hakama trouser silhouette
    ctx.fillStyle = col;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(side * 12 - 22, hipY - 12);
    ctx.lineTo(side * 12 + 24, hipY - 12);
    ctx.lineTo(kneeX + 30, kneeY);
    ctx.lineTo(footX + 16, footY - 14);
    ctx.lineTo(footX - 18, footY - 14);
    ctx.lineTo(kneeX - 28, kneeY + 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crisp samurai sandal/tabi boot
    ctx.fillStyle = '#2c2523';
    ctx.beginPath();
    ctx.moveTo(footX - 18, footY - 14);
    ctx.lineTo(footX + 26, footY - 12);
    ctx.lineTo(footX + 34, footY);
    ctx.lineTo(footX - 20, footY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };

  drawHakamaLeg(-1, Math.PI, '#12151f');
  drawHakamaLeg(1, 0, darkBody);

  // --- 3. TORSO, SASH & SCABBARD ---
  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate(leanRad);

  // Athletic V-taper kimono torso
  ctx.fillStyle = darkBody;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(-34, -108);
  ctx.lineTo(38, -108);
  ctx.lineTo(26, -6);
  ctx.lineTo(-26, -6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Crimson haori draped front lapel with cel shadow fold
  ctx.fillStyle = p.coatColor;
  ctx.beginPath();
  ctx.moveTo(-36, -108);
  ctx.lineTo(-8, -108);
  ctx.lineTo(-4, -16);
  ctx.lineTo(-32, -8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(16, -108);
  ctx.lineTo(40, -108);
  ctx.lineTo(34, -10);
  ctx.lineTo(14, -18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Flowing white/gold waist sash ribbon (animated trailing ends!)
  ctx.fillStyle = '#dde3ec';
  ctx.fillRect(-30, -24, 62, 18);
  ctx.strokeRect(-30, -24, 62, 18);
  ctx.beginPath();
  ctx.moveTo(-26, -14);
  ctx.quadraticCurveTo(-78 + lagX * 0.4, 8 + w1, -118 + lagX * 0.7, 36 + w2 * 0.7);
  ctx.lineTo(-104 + lagX * 0.65, 50 + w2 * 0.7);
  ctx.quadraticCurveTo(-66 + lagX * 0.35, 20 + w1, -18, -4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Black curved scabbard (saya) at hip
  ctx.save();
  ctx.translate(-8, -12);
  ctx.rotate(-0.28);
  ctx.fillStyle = '#14171f';
  ctx.fillRect(-135, -6, 175, 11);
  ctx.strokeRect(-135, -6, 175, 11);
  ctx.restore();

  // --- 4. SLEEK RONIN HEAD + CONICAL BAMBOO KASA HAT + GLOWING ANIME EYES ---
  ctx.save();
  ctx.translate(4, -116);
  ctx.rotate((p.headTilt * Math.PI) / 180);

  // Flowing windswept ponytail & dual crimson scarf tails streaming in real-time wind!
  ctx.fillStyle = '#0d1017';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-14, -44);
  ctx.quadraticCurveTo(-78 + lagX * 0.48, -50 + w1 * 0.75, -138 + lagX * 0.85, -16 + w2 * 0.8);
  ctx.lineTo(-92 + lagX * 0.55, -12 + w1 * 0.5);
  ctx.lineTo(-124 + lagX * 0.75, 18 + w3 * 0.7);
  ctx.quadraticCurveTo(-55 + lagX * 0.3, 4, -12, -16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Flowing red scarf tail whipping past neck
  ctx.fillStyle = p.coatColor;
  ctx.beginPath();
  ctx.moveTo(-12, -14);
  ctx.quadraticCurveTo(-88 + lagX * 0.6, -24 + w2 * 0.9, -168 + lagX * 1.1, -4 + w3 * 1.0);
  ctx.lineTo(-152 + lagX * 1.0, 12 + w3 * 0.9);
  ctx.quadraticCurveTo(-78 + lagX * 0.5, -4 + w2 * 0.7, -8, 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Sleek shadowed ink silhouette head & scarf wrap (Samurai Jack / Wano Silhouette style — ZERO blocky face!)
  ctx.fillStyle = '#11141d';
  ctx.beginPath();
  ctx.moveTo(-22, -48);
  ctx.lineTo(24, -46);
  ctx.quadraticCurveTo(32, -20, 16, 4);
  ctx.lineTo(-16, -2);
  ctx.quadraticCurveTo(-28, -24, -22, -48);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Crisp glowing anime slit eye gleaming from beneath the Kasa shadow!
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(8, -29);
  ctx.lineTo(26, -32);
  ctx.lineTo(21, -24);
  ctx.lineTo(10, -25);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = p.bladeAccent;
  ctx.beginPath();
  ctx.moveTo(11, -29);
  ctx.lineTo(25, -31);
  ctx.lineTo(22, -26);
  ctx.closePath();
  ctx.fill();

  // High crimson collar / neck scarf wrap
  ctx.fillStyle = p.coatColor;
  ctx.beginPath();
  ctx.moveTo(-24, -14);
  ctx.lineTo(26, -12);
  ctx.lineTo(22, 6);
  ctx.lineTo(-22, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // ICONIC WIDE CONICAL RONIN STRAW KASA HAT (tilted aggressively forward + golden sunset rim!)
  ctx.save();
  ctx.translate(2, -46);
  ctx.rotate(0.14);
  // Hat underside shadow
  ctx.fillStyle = '#141720';
  ctx.beginPath();
  ctx.ellipse(0, 6, 86, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Hat main conical dome (warm flat bamboo-straw cel + deep shadow side)
  ctx.fillStyle = '#b58d4c';
  ctx.beginPath();
  ctx.moveTo(-88, 6);
  ctx.quadraticCurveTo(-24, -26, 2, -40);
  ctx.quadraticCurveTo(28, -26, 88, 6);
  ctx.quadraticCurveTo(0, -4, -88, 6);
  ctx.closePath();
  ctx.fill();
  // Deep cel shadow on left side of Kasa
  ctx.fillStyle = '#5e4326';
  ctx.beginPath();
  ctx.moveTo(-88, 6);
  ctx.quadraticCurveTo(-24, -26, 2, -40);
  ctx.lineTo(-10, -2);
  ctx.quadraticCurveTo(-48, 0, -88, 6);
  ctx.closePath();
  ctx.fill();
  // Crisp outer ink stroke + razor sunset rim highlight on sunlit slope!
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(-88, 6);
  ctx.quadraticCurveTo(-24, -26, 2, -40);
  ctx.quadraticCurveTo(28, -26, 88, 6);
  ctx.quadraticCurveTo(0, -4, -88, 6);
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = p.rimColor;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(4, -39);
  ctx.quadraticCurveTo(30, -25, 85, 5);
  ctx.stroke();
  ctx.restore();

  ctx.restore(); // end head

  // --- 5. FRONT SWORD ARM + CURVED RAZOR KATANA ---
  const armRad = (p.swordAngle * Math.PI) / 180 - leanRad;
  ctx.save();
  ctx.translate(22, -94);
  ctx.rotate(armRad);

  // Flowing crimson sleeve
  ctx.fillStyle = p.coatColor;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(-12, -16);
  ctx.lineTo(74, -14);
  ctx.lineTo(76, 22);
  ctx.lineTo(-10, 14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Wrapped forearm & fist gripping hilt
  ctx.fillStyle = '#d4dbe6';
  ctx.fillRect(66, -10, 44, 19);
  ctx.strokeRect(66, -10, 44, 19);
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(112, 0, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Curved Anime Katana
  if (p.swordDrawn > 0.05) {
    ctx.save();
    ctx.translate(112, 0);
    ctx.rotate(-0.12);
    // Wrapped hilt
    ctx.fillStyle = '#181c24';
    ctx.fillRect(-44, -6, 48, 12);
    ctx.strokeRect(-44, -6, 48, 12);
    // Golden tsuba guard
    ctx.fillStyle = '#e5be45';
    ctx.fillRect(2, -17, 10, 34);
    ctx.strokeRect(2, -17, 10, 34);

    // Sweeping razor steel blade
    const bl = 235 * p.swordDrawn;
    ctx.fillStyle = '#dce8f5';
    ctx.beginPath();
    ctx.moveTo(12, -6);
    ctx.quadraticCurveTo(12 + bl * 0.55, -13, 12 + bl, -3);
    ctx.lineTo(12 + bl - 18, 6);
    ctx.quadraticCurveTo(12 + bl * 0.5, 0, 12, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Hot white blade edge sheen
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(16, -4);
    ctx.quadraticCurveTo(12 + bl * 0.55, -10, 12 + bl - 4, -2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore(); // end sword arm
  ctx.restore(); // end torso
  ctx.restore(); // end ronin
}

// Hand-drawn-style anime dust puff cluster expanding with physics
function drawAnimeDustBurst(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  age: number,
  spread: number,
  colLight: string,
  colShadow: string
) {
  if (age <= 0 || age >= 1) return;
  const p = easeOutCubic(age);
  const alpha = clamp(1 - Math.max(0, (age - 0.45) / 0.55));
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = '#101218';
  ctx.lineWidth = 4;

  for (let i = 0; i < 11; i++) {
    const a = -Math.PI + (i / 10) * Math.PI;
    const dist = (30 + hash(i * 19) * spread) * p;
    const px = ox + Math.cos(a) * dist * 1.45;
    const py = oy + Math.sin(a) * dist * 0.55 - p * 38;
    const r = (24 + hash(i * 11) * 44) * (0.55 + p * 0.65);

    ctx.fillStyle = colShadow;
    ctx.beginPath();
    ctx.arc(px, py + 7, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = colLight;
    ctx.beginPath();
    ctx.arc(px - 3, py - 4, r * 0.82, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Stark Toei Animation B&W Sumi-Ink Impact Frame
function drawSumiImpactFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cx: number,
  cy: number,
  invert: boolean,
  seed: number
) {
  const bg = invert ? '#ffffff' : '#090a0e';
  const fg = invert ? '#090a0e' : '#ffffff';
  ctx.save();
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Explosive jagged radial sumi-ink rays
  const rays = 42;
  const outerR = Math.hypot(w, h) * 1.1;
  ctx.fillStyle = fg;
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2 + hash(seed + i * 7) * 0.08;
    const innerR = 40 + hash(seed + i * 17) * 170;
    const sp = 0.018 + hash(seed + i * 29) * 0.038;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * innerR, cy + Math.sin(a) * innerR);
    ctx.lineTo(cx + Math.cos(a - sp) * outerR, cy + Math.sin(a - sp) * outerR);
    ctx.lineTo(cx + Math.cos(a + sp) * outerR, cy + Math.sin(a + sp) * outerR);
    ctx.closePath();
    ctx.fill();
  }

  // Massive diagonal slash tear across the entire screen
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.moveTo(-60, h * 0.85);
  ctx.lineTo(w + 60, h * 0.14);
  ctx.lineTo(w + 60, h * 0.28);
  ctx.lineTo(-60, h * 0.96);
  ctx.closePath();
  ctx.fill();

  // Sharp flying black/white impact debris polygons
  ctx.fillStyle = bg;
  for (let i = 0; i < 18; i++) {
    const a = hash(seed + i * 41) * Math.PI * 2;
    const d = 140 + hash(seed + i * 53) * 520;
    const dx = cx + Math.cos(a) * d;
    const dy = cy + Math.sin(a) * d;
    const sz = 16 + hash(seed + i * 61) * 42;
    ctx.beginPath();
    ctx.moveTo(dx - sz, dy - sz * 0.4);
    ctx.lineTo(dx + sz * 0.8, dy - sz * 0.7);
    ctx.lineTo(dx + sz * 0.4, dy + sz * 0.6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

// Dramatic Wooden Ship Prow & Deck (with animated wave rocking + rushing perspective!)
function drawAnimatedShipDeck(ctx: CanvasRenderingContext2D, w: number, h: number, yDeck: number, panX: number) {
  const ink = '#0c0e14';
  ctx.save();
  // Railing top bar
  ctx.fillStyle = '#47281a';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4.5;
  ctx.fillRect(-200, yDeck - 78, w + 400, 22);
  ctx.strokeRect(-200, yDeck - 78, w + 400, 22);

  // Railing posts sliding smoothly with camera panX
  ctx.fillStyle = '#331b11';
  const spacing = 220;
  const offset = ((-panX * 1.15) % spacing + spacing) % spacing;
  for (let x = -220 + offset; x < w + 260; x += spacing) {
    ctx.fillRect(x, yDeck - 56, 22, 62);
    ctx.strokeRect(x, yDeck - 56, 22, 62);
  }

  // Deck surface (2 flat cel tones)
  ctx.fillStyle = '#693d26';
  ctx.fillRect(-200, yDeck, w + 400, h - yDeck + 200);
  ctx.fillStyle = '#4d2b1a';
  ctx.fillRect(-200, yDeck + 125, w + 400, h - yDeck + 200);

  // Sunset rim glow line on top deck edge
  ctx.fillStyle = '#e89854';
  ctx.fillRect(-200, yDeck - 2, w + 400, 6);

  // Perspective wooden planks tracking smoothly with camera
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-200, yDeck);
  ctx.lineTo(w + 200, yDeck);
  ctx.stroke();

  ctx.lineWidth = 2.5;
  for (let i = -3; i <= 11; i++) {
    const topX = i * 210 + offset;
    const botX = (topX - w * 0.5) * 1.9 + w * 0.5;
    ctx.beginPath();
    ctx.moveTo(topX, yDeck);
    ctx.lineTo(botX, h + 120);
    ctx.stroke();
  }
  ctx.restore();
}

// ============================================================================
// MAIN ENTRYPOINT: RENDER ANY TIMESTAMP `time` OF THE 5-CUT 60FPS SAKUGA SCENE
// ============================================================================
export function renderSakugaCut(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  time: number,
  p: LayerProps
) {
  const coatColor = String(p.primaryColor || '#b8252f');
  const bladeAccent = String(p.secondaryColor || '#48d6ff');
  const rimColor = '#f7ba63';
  const palette = {
    skyTop: '#161729',
    skyMid: '#4f283e',
    skyLow: '#c96242',
    seaFar: '#1b3054',
    seaMid: '#132645',
    seaNear: '#0d1a33',
    rim: rimColor,
  };

  ctx.save();

  // ------------------------------------------------------------------------
  // CUT 1 (0.0s -> 2.1s): WIDE STORMY SUNSET SHIP PROW ESTABLISHING SHOT
  // Camera pushes smoothly in, ship gently rocks, 3-layer waves roll, rain falls,
  // cape & hair whip continuously at 60fps, ronin shifts weight into crouch!
  // ------------------------------------------------------------------------
  if (time < 2.1) {
    const u = time / 2.1;
    const camZ = lerp(1.0, 1.14, easeInOutCubic(u));
    const rock = Math.sin(time * 2.1) * 0.014;
    const panX = lerp(0, 110, easeInOutCubic(u));
    const lightning = time > 1.35 && time < 1.52 ? 1 : 0;

    ctx.translate(w * 0.5, h * 0.5);
    ctx.rotate(rock);
    ctx.scale(camZ, camZ);
    ctx.translate(-w * 0.5, -h * 0.5);

    drawAnimatedStormSea(ctx, w, h, time, h * 0.62, panX, lightning, palette);
    if (lightning > 0) {
      drawSkyLightning(ctx, w * 0.78, -20, w * 0.64, h * 0.58, Math.floor(time * 24), bladeAccent);
    }
    drawAnimatedShipDeck(ctx, w, h, h * 0.79, panX);

    const crouch = easeInOutCubic(clamp((time - 1.1) / 0.95)) * 0.55;
    drawSculptedRonin(
      ctx,
      {
        x: w * 0.36 - panX * 0.3,
        y: h * 0.85,
        scale: 1.32,
        facing: 1,
        bodyLean: lerp(4, 18, crouch),
        crouch,
        headTilt: lerp(-2, -10, crouch),
        swordAngle: lerp(155, 142, crouch),
        swordDrawn: 0.0,
        windForce: 55 + Math.sin(time * 4) * 14,
        squashX: 1 + crouch * 0.08,
        squashY: 1 - crouch * 0.06,
        velX: 0,
        velY: 0,
        stridePhase: crouch * 0.35,
        coatColor,
        bladeAccent,
        rimColor,
      },
      time
    );

    drawAnimeWeather(ctx, w, h, time, 0.85, 0.7, bladeAccent);
  }

  // ------------------------------------------------------------------------
  // CUT 2 (2.1s -> 3.9s): DRAMATIC ANIME EYE & KATANA UNSHEATHE CLOSE-UP
  // Tight widescreen framing: windswept hair locks streaming across face,
  // fierce eye narrowing, curved katana rising across frame with racing glint!
  // ------------------------------------------------------------------------
  else if (time < 3.9) {
    const lt = time - 2.1;
    const u = lt / 1.8;
    const flash = lt > 0.72 && lt < 0.86 ? 1 : 0;

    // Dramatic crimson/indigo storm sky backdrop with speeding wind streaks
    ctx.fillStyle = flash ? '#e3f4ff' : '#181424';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = flash ? '#a6d8ff' : '#5e2336';
    ctx.fillRect(0, h * 0.56, w, h * 0.44);

    if (flash) {
      drawSkyLightning(ctx, w * 0.82, 0, w * 0.62, h, Math.floor(time * 30), bladeAccent);
    }

    // Camera tight push-in with subtle tension tremble at blade click
    const shake = lt > 0.7 && lt < 1.05 ? (1 - (lt - 0.7) / 0.35) * 14 : 0;
    const z = lerp(1.0, 1.12, easeOutCubic(u));
    ctx.translate(w * 0.5 + Math.sin(time * 75) * shake, h * 0.5 + Math.cos(time * 68) * shake);
    ctx.scale(z, z);
    ctx.translate(-w * 0.5, -h * 0.5);

    // Sculpted close-up: Shadowed Ronin beneath tilted conical Kasa Hat + glowing anime eyes!
    const ink = '#090b10';
    const faceX = w * 0.48;
    const faceY = h * 0.50;

    // Dramatic dark collar & billowing scarf silhouette
    ctx.fillStyle = coatColor;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(faceX - 580, h + 40);
    ctx.lineTo(faceX - 380, faceY + 185);
    ctx.lineTo(faceX + 410, faceY + 185);
    ctx.lineTo(faceX + 600, h + 40);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Deep ink-shadowed face silhouette under Kasa brim (razor sleek, zero blocky nose!)
    ctx.fillStyle = '#121520';
    ctx.beginPath();
    ctx.moveTo(faceX - 280, faceY - 220);
    ctx.lineTo(faceX + 290, faceY - 220);
    ctx.quadraticCurveTo(faceX + 270, faceY + 120, faceX + 12, faceY + 260);
    ctx.quadraticCurveTo(faceX - 240, faceY + 120, faceX - 280, faceY - 220);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Rim-light golden highlight edge along right cheek silhouette
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(faceX + 275, faceY - 80);
    ctx.quadraticCurveTo(faceX + 235, faceY + 115, faceX + 16, faceY + 256);
    ctx.stroke();

    // Razor-sharp glowing cyan-white anime eyes flashing open beneath hat shadow!
    const eyeOpen = easeOutExpo(clamp((u - 0.08) / 0.35));
    const squint = easeInOutCubic(clamp((u - 0.55) / 0.35));
    const drawGlowingSlitEye = (ex: number, ey: number, dir: -1 | 1) => {
      const eh = lerp(6, 36, eyeOpen) * lerp(1.0, 0.72, squint);
      ctx.fillStyle = bladeAccent;
      ctx.beginPath();
      ctx.moveTo(ex - 92, ey - (dir < 0 ? 18 : 2));
      ctx.lineTo(ex + 92, ey - (dir > 0 ? 18 : 2));
      ctx.lineTo(ex + 74, ey + eh);
      ctx.lineTo(ex - 74, ey + eh * 0.8);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(ex - 76, ey - (dir < 0 ? 12 : 0));
      ctx.lineTo(ex + 76, ey - (dir > 0 ? 12 : 0));
      ctx.lineTo(ex + 58, ey + eh * 0.65);
      ctx.lineTo(ex - 58, ey + eh * 0.55);
      ctx.closePath();
      ctx.fill();
    };
    drawGlowingSlitEye(faceX - 132, faceY - 12, -1);
    drawGlowingSlitEye(faceX + 132, faceY - 12, 1);

    // Animated windswept foreground hair strands whipping smoothly across the face!
    ctx.fillStyle = '#0a0c12';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 5;
    for (let i = 0; i < 9; i++) {
      const bx = faceX - 360 + i * 94;
      const sway = Math.sin(time * 14 + i * 1.1) * 42 + 34;
      ctx.beginPath();
      ctx.moveTo(bx - 36, faceY - 250);
      ctx.quadraticCurveTo(bx + sway * 0.5, faceY - 80, bx + sway, faceY + 55 + (i % 3) * 44);
      ctx.quadraticCurveTo(bx + 20 + sway * 0.4, faceY - 70, bx + 42, faceY - 250);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Dramatic Conical Straw Kasa Hat Brim looming across top of close-up frame!
    ctx.fillStyle = '#75562c';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(-120, faceY - 140);
    ctx.quadraticCurveTo(faceX, faceY - 360, w + 120, faceY - 110);
    ctx.lineTo(w + 120, -100);
    ctx.lineTo(-120, -100);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-100, faceY - 145);
    ctx.quadraticCurveTo(faceX, faceY - 355, w + 100, faceY - 115);
    ctx.stroke();

    // Sweeping razor katana rising smoothly diagonally across foreground!
    const drawP = easeOutExpo(clamp((lt - 0.55) / 0.75));
    const slideX = lerp(-620, 40, drawP);
    const slideY = lerp(240, -10, drawP);
    ctx.save();
    ctx.translate(slideX, slideY);
    ctx.fillStyle = '#dce8f5';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-120, h * 0.56);
    ctx.lineTo(w + 80, h * 0.88);
    ctx.lineTo(w + 80, h * 0.96);
    ctx.lineTo(-120, h * 0.67);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Glowing steel reflection sweep traveling smoothly along the blade!
    const gPos = easeInOutCubic(clamp((lt - 0.7) / 0.85));
    const gx = lerp(120, w - 160, gPos);
    const gy = lerp(h * 0.62, h * 0.91, gPos);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(gx - 110, gy - 28);
    ctx.lineTo(gx + 110, gy + 28);
    ctx.lineTo(gx + 60, gy + 44);
    ctx.lineTo(gx - 140, gy - 10);
    ctx.closePath();
    ctx.fill();
    // Star glint cross
    const gs = Math.sin(gPos * Math.PI) * 95;
    if (gs > 5) {
      ctx.strokeStyle = bladeAccent;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(gx - gs * 2.2, gy);
      ctx.lineTo(gx + gs * 2.2, gy);
      ctx.moveTo(gx, gy - gs * 1.1);
      ctx.lineTo(gx, gy + gs * 1.1);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.restore();

    drawAnimeWeather(ctx, w, h, time, 0.7, 1.0, bladeAccent);
  }

  // ------------------------------------------------------------------------
  // CUT 3 (3.9s -> 6.2s): HIGH-SPEED CAMERA-TRACKING AERIAL LEAP & SPRINT
  // Deep squash anticipation -> explosive jump off deck -> dust cloud burst ->
  // fluid mid-air acrobatic arc through rushing clouds & pouring rain!
  // ------------------------------------------------------------------------
  else if (time < 6.2) {
    const lt = time - 3.9;
    const u = lt / 2.3;
    const panX = lerp(0, 1450, easeInQuad(u));
    const camTilt = lerp(0, -0.065, easeInOutCubic(u));

    ctx.translate(w * 0.5, h * 0.5);
    ctx.rotate(camTilt);
    ctx.translate(-w * 0.5, -h * 0.5);

    const horizonY = lerp(h * 0.62, h * 0.84, easeOutCubic(clamp((lt - 0.55) / 1.2)));
    drawAnimatedStormSea(ctx, w, h, time, horizonY, panX, 0, palette);
    drawAnimatedShipDeck(ctx, w, h, horizonY + 175, panX);

    // Explosive dust cloud right at launch moment (lt = 0.55s)
    drawAnimeDustBurst(ctx, w * 0.28 - (panX - 120) * 0.65, horizonY + 185, (lt - 0.52) / 0.95, 290, '#e8eef5', '#8795a8');

    // Compute true ballistic parabolic leap trajectory (Anticipation -> Launch -> Apex -> Dive!)
    let rx = w * 0.32;
    let ry = horizonY + 210;
    let crouch = 0;
    let lean = 15;
    let sqX = 1;
    let sqY = 1;
    let swAng = 140;
    let vx = 0;
    let vy = 0;

    if (lt < 0.55) {
      // Deep squash coil (Anticipation!)
      const p1 = easeInOutCubic(lt / 0.55);
      crouch = lerp(0.25, 1.0, p1);
      lean = lerp(14, 34, p1);
      sqX = lerp(1.0, 1.16, p1);
      sqY = lerp(1.0, 0.84, p1);
      swAng = lerp(145, 165, p1);
    } else {
      // Parabolic aerial leap & dive-in!
      const p2 = clamp((lt - 0.55) / 1.75);
      rx = lerp(w * 0.30, w * 0.64, easeOutCubic(p2));
      const arcH = Math.sin(p2 * Math.PI * 0.92) * 390;
      ry = horizonY + 195 - arcH;
      crouch = 0.35;
      lean = lerp(38, 56, p2);
      sqX = p2 < 0.2 ? 0.86 : 1.04;
      sqY = p2 < 0.2 ? 1.18 : 0.96;
      swAng = lerp(165, -135, easeInOutCubic(p2));
      vx = 780;
      vy = (0.45 - p2) * 520;
    }

    // Subtle 2-frame velocity ghost afterimage during aerial dash
    if (lt > 0.6) {
      ctx.save();
      ctx.globalAlpha = 0.24;
      drawSculptedRonin(
        ctx,
        {
          x: rx - 58,
          y: ry + 18,
          scale: 1.24,
          facing: 1,
          bodyLean: lean - 5,
          crouch,
          headTilt: -14,
          swordAngle: swAng + 12,
          swordDrawn: 1,
          windForce: 110,
          squashX: sqX,
          squashY: sqY,
          velX: vx,
          velY: vy,
          stridePhase: lt * 12,
          coatColor: bladeAccent,
          bladeAccent,
          rimColor,
        },
        time - 0.05
      );
      ctx.restore();
    }

    drawSculptedRonin(
      ctx,
      {
        x: rx,
        y: ry,
        scale: 1.26,
        facing: 1,
        bodyLean: lean,
        crouch,
        headTilt: -14,
        swordAngle: swAng,
        swordDrawn: 1,
        windForce: 115,
        squashX: sqX,
        squashY: sqY,
        velX: vx,
        velY: vy,
        stridePhase: lt * 12,
        coatColor,
        bladeAccent,
        rimColor,
      },
      time
    );

    drawAnimeWeather(ctx, w, h, time, 1.0, 0.9, bladeAccent);
  }

  // ------------------------------------------------------------------------
  // CUT 4 (6.2s -> 8.4s): PEAK SAKUGA SLASH CLASH + 60FPS CURVED BLADE RIBBON
  // + DUAL INVERTED B&W SUMI-INK IMPACT FRAMES + SHOCKWAVE & DEBRIS!
  // ------------------------------------------------------------------------
  else if (time < 8.4) {
    const lt = time - 6.2;

    // Dual crisp 2-frame Toei B&W Sumi-Ink Impact Frames at peak hit (lt = 0.72..0.86s)!
    if (lt >= 0.72 && lt < 0.79) {
      drawSumiImpactFrame(ctx, w, h, w * 0.56, h * 0.48, false, 17);
      ctx.restore();
      return;
    }
    if (lt >= 0.79 && lt < 0.86) {
      drawSumiImpactFrame(ctx, w, h, w * 0.56, h * 0.48, true, 31);
      ctx.restore();
      return;
    }

    const postHit = lt >= 0.86;
    const shakeAmt = postHit ? Math.max(0, 1 - (lt - 0.86) / 0.75) * 34 : 0;
    const camZ = postHit ? lerp(1.24, 1.08, easeOutExpo((lt - 0.86) / 1.3)) : lerp(1.06, 1.20, easeInQuad(lt / 0.72));
    ctx.translate(w * 0.5 + Math.sin(time * 95) * shakeAmt, h * 0.5 + Math.cos(time * 88) * shakeAmt);
    ctx.scale(camZ, camZ);
    ctx.translate(-w * 0.5, -h * 0.5);

    drawAnimatedStormSea(ctx, w, h, time, h * 0.64, 1500 + lt * 420, postHit && lt < 0.96 ? 1 : 0, palette);
    drawAnimatedShipDeck(ctx, w, h, h * 0.80, 1500 + lt * 420);

    // Helper to evaluate ronin pose at any sub-timestamp inside Cut 4 (for true curved blade trail!)
    const evalSlashPose = (subLt: number): RoninPose => {
      const sp = easeOutExpo(clamp((subLt - 0.12) / 0.95));
      return {
        x: lerp(w * 0.24, w * 0.66, sp),
        y: h * 0.82 - Math.sin(clamp(subLt / 1.2) * Math.PI) * 140,
        scale: 1.38,
        facing: 1,
        bodyLean: lerp(-22, 42, sp),
        crouch: lerp(0.6, 0.25, sp),
        headTilt: lerp(12, -16, sp),
        swordAngle: lerp(-148, 42, sp),
        swordDrawn: 1,
        windForce: 135,
        squashX: subLt > 0.35 && subLt < 0.9 ? 1.14 : 1.0,
        squashY: subLt > 0.35 && subLt < 0.9 ? 0.9 : 1.0,
        velX: 920 * (1 - sp),
        velY: 0,
        stridePhase: sp * 3.5,
        coatColor,
        bladeAccent,
        rimColor,
      };
    };

    // TRUE 60FPS CONTINUOUS CURVED SWORD-TIP ENERGY RIBBON (computed across 16 historical sub-frames!)
    if (lt > 0.16 && lt < 1.85) {
      const samples = 16;
      const trailWindow = 0.42;
      const tips: { x: number; y: number }[] = [];
      const hilts: { x: number; y: number }[] = [];
      for (let k = 0; k < samples; k++) {
        const st = Math.max(0.12, lt - (k / (samples - 1)) * trailWindow);
        const pt = getSwordTipWorld(evalSlashPose(st));
        tips.push(pt.tip);
        hilts.push(pt.hilt);
      }

      const fade = lt > 1.05 ? clamp(1 - (lt - 1.05) / 0.8) : 1;
      ctx.save();
      ctx.globalAlpha = fade;

      // Outer razor cyan-gold energy ribbon with ink outline
      ctx.fillStyle = bladeAccent;
      ctx.strokeStyle = '#0c0e14';
      ctx.lineWidth = 5;
      ctx.beginPath();
      tips.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      for (let k = samples - 1; k >= 0; k--) {
        const innerX = lerp(tips[k].x, hilts[k].x, 0.72 * (1 - k / samples));
        const innerY = lerp(tips[k].y, hilts[k].y, 0.72 * (1 - k / samples));
        ctx.lineTo(innerX, innerY);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Blazing pure white inner core streak
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      tips.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      for (let k = samples - 1; k >= 0; k--) {
        const innerX = lerp(tips[k].x, hilts[k].x, 0.34 * (1 - k / samples));
        const innerY = lerp(tips[k].y, hilts[k].y, 0.34 * (1 - k / samples));
        ctx.lineTo(innerX, innerY);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    drawSculptedRonin(ctx, evalSlashPose(lt), time);

    // Expanding jagged shockwave ring & flying wooden deck splinters post-hit!
    if (postHit) {
      const sp = clamp((lt - 0.86) / 0.95);
      const r = 80 + easeOutExpo(sp) * 680;
      ctx.save();
      ctx.globalAlpha = clamp(1 - sp);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(3, 28 * (1 - sp));
      ctx.beginPath();
      ctx.arc(w * 0.58, h * 0.52, r, 0, Math.PI * 2);
      ctx.stroke();

      // Flying angular wood splinters & ink sparks with real gravity parabola!
      ctx.fillStyle = '#5c3420';
      ctx.strokeStyle = '#0c0e14';
      ctx.lineWidth = 3;
      for (let i = 0; i < 16; i++) {
        const ang = -Math.PI * 0.9 + (i / 15) * Math.PI * 0.85;
        const spd = 480 + hash(i * 23) * 760;
        const dt = lt - 0.86;
        const dx = w * 0.56 + Math.cos(ang) * spd * dt;
        const dy = h * 0.72 + Math.sin(ang) * spd * dt + 640 * dt * dt;
        ctx.save();
        ctx.translate(dx, dy);
        ctx.rotate(dt * (6 + i));
        ctx.fillRect(-20, -6, 40, 12);
        ctx.strokeRect(-20, -6, 40, 12);
        ctx.restore();
      }
      ctx.restore();

      if (lt < 1.35) {
        drawSkyLightning(ctx, w * 0.25, h * 0.25, w * 0.78, h * 0.68, Math.floor(time * 24), bladeAccent);
      }
    }

    // Radial action speed lines around screen border during peak slash!
    if (lt > 0.3 && lt < 1.45) {
      ctx.save();
      const step = Math.floor(time * 16);
      const outer = Math.hypot(w, h) * 0.68;
      for (let i = 0; i < 40; i++) {
        const a = (i / 40) * Math.PI * 2 + hash(i + step * 11) * 0.07;
        const inner = Math.min(w, h) * (0.34 + hash(i * 7 + step) * 0.22);
        const spread = 0.008 + hash(i * 5 + step) * 0.014;
        ctx.fillStyle = i % 3 === 0 ? '#0c0e14' : '#ffffff';
        ctx.beginPath();
        ctx.moveTo(w * 0.5 + Math.cos(a) * inner, h * 0.5 + Math.sin(a) * inner);
        ctx.lineTo(w * 0.5 + Math.cos(a - spread) * outer, h * 0.5 + Math.sin(a - spread) * outer);
        ctx.lineTo(w * 0.5 + Math.cos(a + spread) * outer, h * 0.5 + Math.sin(a + spread) * outer);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    drawAnimeWeather(ctx, w, h, time, 0.9, 1.4, bladeAccent);
  }

  // ------------------------------------------------------------------------
  // CUT 5 (8.4s -> 10.5s): SLOW-MOTION SKID LANDING & CALM WIND SETTLE
  // Smooth camera pull-out, billowing dust clouds, coat & hair settling softly
  // in the sunset ocean breeze as glowing embers drift skyward!
  // ------------------------------------------------------------------------
  else {
    const lt = time - 8.4;
    const u = clamp(lt / 2.1);
    const camZ = lerp(1.16, 1.0, easeOutCubic(u));
    const panX = 2400 + easeOutCubic(u) * 180;

    ctx.translate(w * 0.5, h * 0.5);
    ctx.scale(camZ, camZ);
    ctx.translate(-w * 0.5, -h * 0.5);

    drawAnimatedStormSea(ctx, w, h, time, h * 0.62, panX, 0, palette);
    drawAnimatedShipDeck(ctx, w, h, h * 0.79, panX);

    // Billowing anime skid dust settling smoothly
    drawAnimeDustBurst(ctx, w * 0.56, h * 0.85, clamp(lt / 1.45), 340, '#e5ebf2', '#7e8b9c');

    const skid = easeOutExpo(u);
    const rise = easeInOutCubic(clamp((u - 0.15) / 0.75));
    drawSculptedRonin(
      ctx,
      {
        x: lerp(w * 0.44, w * 0.56, skid),
        y: h * 0.85,
        scale: 1.32,
        facing: 1,
        bodyLean: lerp(34, 4, rise),
        crouch: lerp(0.75, 0.08, rise),
        headTilt: lerp(-12, -2, rise),
        swordAngle: lerp(42, 18, rise),
        swordDrawn: 1,
        windForce: lerp(105, 42, rise),
        squashX: lerp(1.12, 1.0, rise),
        squashY: lerp(0.88, 1.0, rise),
        velX: (1 - skid) * 420,
        velY: 0,
        stridePhase: lerp(0.8, 0.15, rise),
        coatColor,
        bladeAccent,
        rimColor,
      },
      time
    );

    drawAnimeWeather(ctx, w, h, time, lerp(0.7, 0.25, u), 1.3, bladeAccent);
  }

  // Subtle 2.39:1 cinema letterbox framing for theatrical anime feel
  const barH = Math.round(h * 0.095);
  ctx.fillStyle = '#090a0d';
  ctx.fillRect(0, 0, w, barH);
  ctx.fillRect(0, h - barH, w, barH);

  ctx.restore();
}
