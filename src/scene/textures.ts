import * as THREE from 'three';

function createCanvas(
  width: number,
  height: number,
): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to obtain 2D canvas context for procedural texture');
  }
  return [canvas, ctx];
}

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
  stroke?: string,
) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const ang = (i * Math.PI) / 4;
    const rad = i % 2 === 0 ? r : r * 0.34;
    const x = cx + Math.cos(ang) * rad;
    const y = cy + Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = Math.max(1.5, r * 0.1);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSunburst(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  rayCount = 24,
  colorA = '#ffe438',
  colorB = '#ffd000',
) {
  ctx.fillStyle = colorB;
  ctx.fillRect(0, 0, w, h);
  const maxR = Math.hypot(w, h) * 1.15;
  ctx.fillStyle = colorA;
  for (let i = 0; i < rayCount; i++) {
    if (i % 2 !== 0) continue;
    const a0 = (i / rayCount) * Math.PI * 2;
    const a1 = ((i + 1) / rayCount) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a0) * maxR, cy + Math.sin(a0) * maxR);
    ctx.lineTo(cx + Math.cos(a1) * maxR, cy + Math.sin(a1) * maxR);
    ctx.closePath();
    ctx.fill();
  }
}

function drawChibiMonkey(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  furColor = '#f59e0b',
  faceColor = '#fde68a',
  showFrogOnHead = false,
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Ears
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#451a03';
  ctx.fillStyle = furColor;
  [-34, 34].forEach((ex) => {
    ctx.beginPath();
    ctx.arc(ex, -8, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = faceColor;
    ctx.beginPath();
    ctx.arc(ex, -8, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = furColor;
  });

  // Body (if frog topper badge)
  if (showFrogOnHead) {
    ctx.fillStyle = furColor;
    ctx.beginPath();
    ctx.ellipse(0, 44, 30, 32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = faceColor;
    ctx.beginPath();
    ctx.ellipse(0, 46, 20, 22, 0, 0, Math.PI * 2);
    ctx.fill();

    // Feet
    ctx.fillStyle = faceColor;
    [-22, 22].forEach((fx) => {
      ctx.beginPath();
      ctx.ellipse(fx, 70, 14, 10, fx < 0 ? -0.25 : 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
    // Arms
    ctx.fillStyle = furColor;
    [-32, 32].forEach((ax) => {
      ctx.beginPath();
      ctx.ellipse(ax, 38, 10, 18, ax < 0 ? 0.55 : -0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
  }

  // Head
  ctx.fillStyle = furColor;
  ctx.beginPath();
  ctx.ellipse(0, -8, 34, 28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Inner face mask
  ctx.fillStyle = faceColor;
  ctx.beginPath();
  ctx.ellipse(0, -2, 25, 19, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-11, -12, 11, 0, Math.PI * 2);
  ctx.arc(11, -12, 11, 0, Math.PI * 2);
  ctx.fill();

  // Eyes
  ctx.fillStyle = '#1e1b18';
  [-11, 11].forEach((ex) => {
    ctx.beginPath();
    ctx.arc(ex, -10, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - 1.5, -11.5, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1e1b18';
  });

  // Cheeks + smile
  ctx.fillStyle = 'rgba(244, 114, 182, 0.55)';
  ctx.beginPath();
  ctx.ellipse(-18, -1, 5, 3, 0, 0, Math.PI * 2);
  ctx.ellipse(18, -1, 5, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#451a03';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, -1, 6, 0.1 * Math.PI, 0.9 * Math.PI);
  ctx.stroke();

  if (showFrogOnHead) {
    // Happy little green frog sitting on top of the monkey's head
    ctx.translate(0, -44);
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = 3.5;

    // Frog eyes bumps
    ctx.fillStyle = '#84cc16';
    [-16, 16].forEach((ex) => {
      ctx.beginPath();
      ctx.arc(ex, -12, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });

    // Frog body
    ctx.fillStyle = '#84cc16';
    ctx.beginPath();
    ctx.ellipse(0, 6, 26, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Belly
    ctx.fillStyle = '#d9f99d';
    ctx.beginPath();
    ctx.ellipse(0, 12, 16, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Frog pupils
    ctx.fillStyle = '#1e1b18';
    [-16, 16].forEach((ex) => {
      ctx.beginPath();
      ctx.arc(ex, -12, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - 1.2, -13.2, 1.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1e1b18';
    });

    // Smile
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 2, 7, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }

  ctx.restore();
}

function drawChibiFrog(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.strokeStyle = '#14532d';
  ctx.lineWidth = 4;

  // Feet
  ctx.fillStyle = '#84cc16';
  [-18, 18].forEach((fx) => {
    ctx.beginPath();
    ctx.ellipse(fx, 26, 10, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });

  // Eye bumps
  [-17, 17].forEach((ex) => {
    ctx.beginPath();
    ctx.arc(ex, -18, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });

  // Head/Body
  ctx.beginPath();
  ctx.ellipse(0, 2, 28, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#d9f99d';
  ctx.beginPath();
  ctx.ellipse(0, 12, 18, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Eyes
  ctx.fillStyle = '#1e1b18';
  [-17, 17].forEach((ex) => {
    ctx.beginPath();
    ctx.arc(ex, -18, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(ex - 1.4, -19.4, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1e1b18';
  });

  ctx.strokeStyle = '#14532d';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(0, -1, 8, 0.12 * Math.PI, 0.88 * Math.PI);
  ctx.stroke();
  ctx.restore();
}

function drawBlueGorillaMascot(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  pose: 'sitting' | 'arcade' | 'waving',
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  const navy = '#0f2557';
  const blueFur = '#1d4ed8';
  const lightBlue = '#60a5fa';
  const skin = '#fde2e4';
  const red = '#ef4444';

  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = navy;

  // Headphones (for sitting pose)
  if (pose === 'sitting') {
    ctx.strokeStyle = '#0ea5e9';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(0, -52, 54, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();

    ctx.strokeStyle = navy;
    ctx.lineWidth = 5;
    [-54, 54].forEach((hx) => {
      ctx.fillStyle = red;
      ctx.beginPath();
      ctx.ellipse(hx, -46, 12, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.ellipse(hx + (hx < 0 ? 4 : -4), -46, 5, 11, 0, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // Body
  ctx.fillStyle = blueFur;
  ctx.beginPath();
  ctx.ellipse(0, 32, 46, 48, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Belly patch
  ctx.fillStyle = '#e0e7ff';
  ctx.beginPath();
  ctx.ellipse(0, 36, 30, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#93c5fd';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Head
  ctx.strokeStyle = navy;
  ctx.lineWidth = 5;
  ctx.fillStyle = blueFur;
  ctx.beginPath();
  ctx.ellipse(0, -48, 48, 42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hair tuft
  ctx.beginPath();
  ctx.moveTo(-10, -88);
  ctx.quadraticCurveTo(0, -104, 12, -88);
  ctx.fill();
  ctx.stroke();

  // Blue crest on face
  ctx.fillStyle = lightBlue;
  ctx.beginPath();
  ctx.ellipse(0, -56, 30, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  // Face skin heart-ish mask
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.ellipse(-14, -52, 18, 17, 0, 0, Math.PI * 2);
  ctx.ellipse(14, -52, 18, 17, 0, 0, Math.PI * 2);
  ctx.ellipse(0, -34, 30, 20, 0, 0, Math.PI * 2);
  ctx.fill();

  // Eyes
  [-14, 14].forEach((ex) => {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(ex, -52, 9, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = navy;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.arc(ex + (pose === 'waving' ? 2 : 0), -51, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - 1.5, -53, 2, 0, Math.PI * 2);
    ctx.fill();
  });

  // Big cheerful mouth
  ctx.strokeStyle = navy;
  ctx.lineWidth = 3.5;
  ctx.fillStyle = '#e11d48';
  ctx.beginPath();
  ctx.arc(0, -34, 11, 0.1 * Math.PI, 0.9 * Math.PI);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Nose dots
  ctx.fillStyle = '#9f1239';
  ctx.beginPath();
  ctx.arc(-4, -40, 2, 0, Math.PI * 2);
  ctx.arc(4, -40, 2, 0, Math.PI * 2);
  ctx.fill();

  // Red bowtie
  ctx.strokeStyle = navy;
  ctx.lineWidth = 3.5;
  ctx.fillStyle = red;
  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.lineTo(-22, -16);
  ctx.lineTo(-22, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.lineTo(22, -16);
  ctx.lineTo(22, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fca5a5';
  ctx.beginPath();
  ctx.arc(0, -6, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Arms & legs by pose
  ctx.lineWidth = 5;
  ctx.strokeStyle = navy;
  if (pose === 'sitting') {
    // Left arm resting
    ctx.fillStyle = blueFur;
    ctx.beginPath();
    ctx.ellipse(-52, 22, 16, 30, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Right arm raised holding little toy/plane
    ctx.beginPath();
    ctx.ellipse(54, 8, 16, 28, -0.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Hands
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(-56, 46, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(68, -6, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Little yellow toy plane held in raised hand
    ctx.save();
    ctx.translate(78, -20);
    ctx.rotate(-0.3);
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = navy;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 22, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.ellipse(-4, -10, 10, 5, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Cute sitting feet facing forward
    [-36, 36].forEach((fx) => {
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.ellipse(fx, 68, 22, 18, fx < 0 ? -0.3 : 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fbcfe8';
      ctx.beginPath();
      ctx.ellipse(fx, 70, 12, 9, fx < 0 ? -0.3 : 0.3, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (pose === 'waving') {
    [-46, 46].forEach((ax) => {
      ctx.fillStyle = blueFur;
      ctx.beginPath();
      ctx.ellipse(ax, 12, 14, 24, ax < 0 ? 0.9 : -0.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.arc(ax < 0 ? -62 : 62, -2, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
  } else {
    // Arcade console stand pose
    [-48, 48].forEach((ax) => {
      ctx.fillStyle = blueFur;
      ctx.beginPath();
      ctx.ellipse(ax, 28, 15, 28, ax < 0 ? 0.45 : -0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });

    // Little yellow/orange claw machine console deck in front
    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath();
    ctx.roundRect(-62, 46, 124, 28, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.roundRect(-54, 66, 108, 42, 8);
    ctx.fill();
    ctx.stroke();

    // Console top buttons & joystick
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.ellipse(-28, 56, 8, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.ellipse(26, 56, 8, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Mini yellow joystick
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-28, 54);
    ctx.lineTo(-28, 36);
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = navy;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(-28, 34, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Hands resting on controls
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(-38, 46, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(38, 46, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

export function createMarqueeTexture(
  maxAnisotropy: number,
  title = 'STARLINE CRANE',
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(1024, 256);

  // Bright vivid yellow canopy background matching FEILOLI King Kong Jr.
  const bg = ctx.createLinearGradient(0, 0, 1024, 256);
  bg.addColorStop(0, '#ffe600');
  bg.addColorStop(0.55, '#ffd400');
  bg.addColorStop(1, '#ffcf00');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 256);

  // Left red + orange diagonal swoosh
  ctx.fillStyle = '#e11d24';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(295, 0);
  ctx.lineTo(185, 256);
  ctx.lineTo(0, 256);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.moveTo(185, 0);
  ctx.lineTo(360, 0);
  ctx.lineTo(240, 256);
  ctx.lineTo(140, 256);
  ctx.closePath();
  ctx.fill();

  // Green bottom-left dynamic accent ribbon
  ctx.fillStyle = '#65a30d';
  ctx.beginPath();
  ctx.moveTo(0, 175);
  ctx.lineTo(120, 256);
  ctx.lineTo(0, 256);
  ctx.closePath();
  ctx.fill();

  // Cute glossy sparkles
  drawFourPointStar(ctx, 412, 34, 15, '#ef4444');
  drawFourPointStar(ctx, 795, 42, 18, '#ef4444');
  drawFourPointStar(ctx, 838, 28, 12, '#f97316');
  drawFourPointStar(ctx, 56, 200, 14, '#fef08a');

  // Top row chibi mascots
  drawChibiMonkey(ctx, 210, 56, 0.46, '#d97706', '#fde68a');
  drawChibiMonkey(ctx, 286, 62, 0.42, '#f59e0b', '#fef3c7');
  drawChibiMonkey(ctx, 535, 58, 0.44, '#b45309', '#fde68a');
  drawChibiFrog(ctx, 640, 54, 0.56);
  drawBlueGorillaMascot(ctx, 916, 108, 0.72, 'waving');

  // Determine whether to show iconic "KING KONG Jr." or custom machine name
  const trimmed = title.trim();
  const useDefaultKingKong =
    !trimmed ||
    trimmed.toUpperCase() === 'STARLINE CRANE' ||
    trimmed.toUpperCase() === 'KING KONG JR.' ||
    trimmed.toUpperCase() === 'KING KONG JR';

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const displayText = useDefaultKingKong
    ? 'KING KONG Jr.'
    : trimmed.toUpperCase();
  const fontSize =
    displayText.length > 18 ? 78 : displayText.length > 13 ? 96 : 112;

  ctx.translate(480, 150);
  ctx.transform(1, -0.04, -0.08, 1, 0, 0); // Slight playful arcade slant

  ctx.font = `900 ${fontSize}px "Bricolage Grotesque", "Arial Black", sans-serif`;

  // Outer thick dark shadow
  ctx.lineJoin = 'round';
  ctx.lineWidth = 28;
  ctx.strokeStyle = '#0f172a';
  ctx.strokeText(displayText, 4, 8, 760);

  // Crisp white sticker border
  ctx.lineWidth = 20;
  ctx.strokeStyle = '#ffffff';
  ctx.strokeText(displayText, 0, 0, 760);

  // Rich glossy blue arcade fill gradient
  const textGrad = ctx.createLinearGradient(0, -60, 0, 56);
  textGrad.addColorStop(0, '#0284c7');
  textGrad.addColorStop(0.45, '#1d4ed8');
  textGrad.addColorStop(1, '#172554');
  ctx.fillStyle = textGrad;
  ctx.fillText(displayText, 0, 0, 760);

  // Tiny playful red monkey icon inside the "O" of "KONG"
  if (useDefaultKingKong) {
    drawChibiMonkey(ctx, 32, -2, 0.42, '#dc2626', '#fecaca');
  }

  ctx.restore();

  // "FEILOLI" signature corner mark
  ctx.save();
  ctx.font = 'italic 900 32px "Bricolage Grotesque", Arial, sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#ffffff';
  ctx.strokeText('FEILOLI', 990, 240);
  ctx.fillStyle = '#0f172a';
  ctx.fillText('FEILOLI', 990, 240);
  ctx.restore();

  // Crisp thin gold border
  ctx.strokeStyle = '#eab308';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 1018, 250);

  return finalizeColorTexture(canvas, maxAnisotropy);
}

export function createFrontLowerPanelTexture(
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(1024, 512);

  // Sunny yellow radial sunburst
  drawSunburst(ctx, 512, 270, 1024, 512, 28, '#ffea4a', '#ffd000');

  // Vibrant diagonal cyan & magenta-red ribbons behind the right mascot
  ctx.save();
  ctx.fillStyle = '#06b6d4';
  ctx.beginPath();
  ctx.moveTo(560, 0);
  ctx.lineTo(860, 0);
  ctx.lineTo(1024, 240);
  ctx.lineTo(1024, 420);
  ctx.lineTo(520, 140);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#e11d48';
  ctx.beginPath();
  ctx.moveTo(760, 0);
  ctx.lineTo(1024, 0);
  ctx.lineTo(1024, 240);
  ctx.lineTo(660, 512);
  ctx.lineTo(560, 512);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#06b6d4';
  ctx.beginPath();
  ctx.moveTo(960, 310);
  ctx.lineTo(1024, 250);
  ctx.lineTo(1024, 340);
  ctx.lineTo(840, 512);
  ctx.lineTo(750, 512);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Top-left cyan circle sticker with claw gripping a cute blue mascot
  ctx.save();
  ctx.fillStyle = '#22d3ee';
  ctx.beginPath();
  ctx.arc(178, 130, 82, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.stroke();

  // Cute mini mascot inside circle
  drawBlueGorillaMascot(ctx, 178, 146, 0.56, 'waving');

  // White/grey claw prongs grabbing sticker from top-left
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 6;
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.moveTo(108, 22);
  ctx.quadraticCurveTo(96, 86, 128, 118);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(156, 18);
  ctx.quadraticCurveTo(212, 56, 222, 108);
  ctx.stroke();
  ctx.fillRect(114, 0, 32, 34);
  ctx.strokeRect(114, 0, 32, 34);
  ctx.restore();

  // Playful floating sparkles
  drawFourPointStar(ctx, 56, 62, 16, '#ffffff');
  drawFourPointStar(ctx, 320, 62, 14, '#06b6d4');
  drawFourPointStar(ctx, 290, 176, 10, '#f43f5e');

  // Big hero sitting blue gorilla on the right side
  drawBlueGorillaMascot(ctx, 818, 252, 1.92, 'sitting');

  // Center-bottom orange circle emblem with smiling monkey + frog on head (centered under coin box)
  ctx.save();
  ctx.fillStyle = '#fed7aa';
  ctx.beginPath();
  ctx.arc(496, 404, 84, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f97316';
  ctx.lineWidth = 5;
  ctx.stroke();
  drawChibiMonkey(ctx, 496, 406, 0.9, '#ea580c', '#ffedd5', true);
  ctx.restore();

  // Small top-right warning badge circle
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(968, 72, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#e11d48';
  ctx.beginPath();
  ctx.moveTo(954, 86);
  ctx.lineTo(982, 58);
  ctx.lineTo(986, 62);
  ctx.lineTo(958, 90);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  return finalizeColorTexture(canvas, maxAnisotropy);
}

export function createPrizeOutDoorTexture(
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);

  // Yellow sunburst door panel
  drawSunburst(ctx, 256, 256, 512, 512, 18, '#ffec59', '#ffd000');

  // Crisp frame outline
  ctx.strokeStyle = '#eab308';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, 498, 498);

  // Blue gorilla behind mini arcade console
  drawBlueGorillaMascot(ctx, 256, 210, 1.95, 'arcade');

  // Chunky red "PRIZE OUT" lettering with crisp white outline & dark drop shadow
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 76px "Bricolage Grotesque", "Arial Black", sans-serif';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 18;
  ctx.strokeStyle = '#0f172a';
  ctx.strokeText('PRIZE OUT', 260, 418, 440);
  ctx.lineWidth = 12;
  ctx.strokeStyle = '#ffffff';
  ctx.strokeText('PRIZE OUT', 256, 414, 440);
  ctx.fillStyle = '#e11d24';
  ctx.fillText('PRIZE OUT', 256, 414, 440);
  ctx.restore();

  return finalizeColorTexture(canvas, maxAnisotropy);
}

export function createSideLowerPanelTexture(
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(1024, 512);

  // Yellow sunburst side panel
  drawSunburst(ctx, 480, 260, 1024, 512, 24, '#ffeb4d', '#ffd000');

  // Bold sweeping cyan + orange + white diagonal speed bands
  ctx.fillStyle = '#06b6d4';
  ctx.beginPath();
  ctx.moveTo(0, 430);
  ctx.lineTo(420, 0);
  ctx.lineTo(540, 0);
  ctx.lineTo(0, 512);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.moveTo(220, 512);
  ctx.quadraticCurveTo(460, 260, 740, 0);
  ctx.lineTo(860, 0);
  ctx.quadraticCurveTo(560, 290, 340, 512);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.moveTo(280, 512);
  ctx.quadraticCurveTo(520, 280, 810, 0);
  ctx.stroke();

  // Floating chibi pals
  drawBlueGorillaMascot(ctx, 210, 200, 0.9, 'waving');
  drawChibiMonkey(ctx, 360, 130, 0.65, '#3b82f6', '#dbeafe');
  drawChibiMonkey(ctx, 270, 360, 0.85, '#d97706', '#fde68a');
  drawChibiMonkey(ctx, 845, 135, 0.82, '#ea580c', '#fed7aa');
  drawChibiFrog(ctx, 810, 360, 0.92);

  // Center-right hero blue gorilla at claw console
  drawBlueGorillaMascot(ctx, 560, 270, 1.85, 'arcade');

  return finalizeColorTexture(canvas, maxAnisotropy);
}

export function createArcadeFloorTexture(
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);
  ctx.fillStyle = '#181d29';
  ctx.fillRect(0, 0, 512, 512);

  // Clean subtle architectural tile grid
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 128) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  for (let i = 0; i < 160; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 43758.5453) % 1;
    const px = Math.abs(x) * 512;
    const py = Math.abs(y) * 512;
    ctx.fillStyle =
      i % 3 === 0
        ? 'rgba(255,255,255,0.04)'
        : i % 3 === 1
          ? 'rgba(250,204,21,0.035)'
          : 'rgba(148,163,184,0.04)';
    ctx.fillRect(px, py, 3, 3);
  }

  return finalizeColorTexture(canvas, maxAnisotropy, 10, 10);
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 126);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.65)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.28)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function createChuteRimTexture(
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 64);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#facc15';
  for (let x = -64; x < 320; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 64);
    ctx.lineTo(x + 14, 64);
    ctx.lineTo(x + 38, 0);
    ctx.lineTo(x + 24, 0);
    ctx.closePath();
    ctx.fill();
  }
  return finalizeColorTexture(canvas, maxAnisotropy, 3, 1);
}

function drawBackpanelCanvas(presetId: string): HTMLCanvasElement {
  const [canvas, ctx] = createCanvas(512, 512);

  if (presetId === 'preset:tokyo-neon') {
    const grad = ctx.createLinearGradient(0, 0, 512, 512);
    grad.addColorStop(0, '#160b2e');
    grad.addColorStop(0.55, '#3b0764');
    grad.addColorStop(1, '#831843');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = 'rgba(244, 114, 182, 0.25)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 512; i += 48) {
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 6;
    ctx.strokeRect(36, 36, 440, 440);
    ctx.beginPath();
    ctx.arc(256, 220, 110, 0, Math.PI * 2);
    ctx.stroke();
    return canvas;
  }

  if (presetId === 'preset:pastel-cloud') {
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#bae6fd');
    grad.addColorStop(0.55, '#fbcfe8');
    grad.addColorStop(1, '#fde68a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    const clouds: [number, number, number][] = [
      [110, 140, 48],
      [155, 132, 58],
      [205, 145, 44],
      [330, 210, 52],
      [382, 200, 62],
      [430, 214, 42],
      [170, 350, 55],
      [228, 342, 66],
      [286, 355, 48],
    ];
    for (const [cx, cy, r] of clouds) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    return canvas;
  }

  if (presetId === 'preset:starfield-gold') {
    const grad = ctx.createRadialGradient(256, 220, 30, 256, 256, 360);
    grad.addColorStop(0, '#2e1f0f');
    grad.addColorStop(0.6, '#14121d');
    grad.addColorStop(1, '#090a10');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 95; i++) {
      const px = Math.abs((Math.sin(i * 19.13) * 43758.5453) % 1) * 512;
      const py = Math.abs((Math.sin(i * 71.77) * 28461.1234) % 1) * 512;
      const r = i % 7 === 0 ? 4.2 : i % 3 === 0 ? 2.4 : 1.4;
      ctx.fillStyle = i % 5 === 0 ? '#fbbf24' : 'rgba(254, 243, 199, 0.78)';
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
    return canvas;
  }

  if (presetId === 'preset:sunset-synth') {
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#1e1b4b');
    grad.addColorStop(0.48, '#7c3aed');
    grad.addColorStop(0.65, '#f43f5e');
    grad.addColorStop(1, '#111827');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    const sunGrad = ctx.createLinearGradient(0, 120, 0, 320);
    sunGrad.addColorStop(0, '#fde047');
    sunGrad.addColorStop(1, '#fb7185');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(256, 240, 108, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 315, 512, 197);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    for (let y = 330; y < 512; y += 26) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
    for (let x = -256; x <= 768; x += 64) {
      ctx.beginPath();
      ctx.moveTo(256, 315);
      ctx.lineTo(x, 512);
      ctx.stroke();
    }
    return canvas;
  }

  // Default: bright clean reflective pale ice-blue/white interior panel matching FEILOLI King Kong Jr.
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#dce7f5');
  grad.addColorStop(0.32, '#eaf1fa');
  grad.addColorStop(0.75, '#f4f7fc');
  grad.addColorStop(1, '#d3dfee');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle diagonal studio specular sheen across mirror-like back panel
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(180, 0);
  ctx.lineTo(60, 512);
  ctx.lineTo(0, 512);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(280, 0);
  ctx.lineTo(350, 0);
  ctx.lineTo(220, 512);
  ctx.lineTo(150, 512);
  ctx.closePath();
  ctx.fill();

  return canvas;
}

export function createInteriorBackpanelTexture(
  maxAnisotropy: number,
): THREE.CanvasTexture {
  return finalizeColorTexture(drawBackpanelCanvas(''), maxAnisotropy);
}

export function createPresetBackpanelTexture(
  maxAnisotropy: number,
  presetId: string,
): THREE.CanvasTexture {
  return finalizeColorTexture(drawBackpanelCanvas(presetId), maxAnisotropy);
}

export function renderPresetBackpanelToDataUrl(presetId: string): string {
  return drawBackpanelCanvas(presetId).toDataURL('image/png');
}

export function createDarumaFaceTexture(
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#1e1b18';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(46, 86);
  ctx.quadraticCurveTo(78, 56, 108, 80);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(210, 86);
  ctx.quadraticCurveTo(178, 56, 148, 80);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#1e1b18';
  ctx.lineWidth = 6;
  [80, 176].forEach((ex) => {
    ctx.beginPath();
    ctx.arc(ex, 128, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.arc(ex, 128, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
  });

  ctx.strokeStyle = '#1e1b18';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(86, 184);
  ctx.quadraticCurveTo(128, 166, 170, 184);
  ctx.stroke();

  return finalizeColorTexture(canvas, maxAnisotropy);
}

export function createRetroScreenTexture(
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#143227';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = '#34d399';
  ctx.fillRect(24, 192, 208, 28);
  ctx.fillStyle = '#a7f3d0';
  const blocks = [
    [104, 88, 48, 48],
    [88, 104, 80, 32],
    [96, 136, 16, 24],
    [144, 136, 16, 24],
    [104, 72, 12, 16],
    [140, 72, 12, 16],
  ];
  blocks.forEach(([x, y, w, h]) => ctx.fillRect(x, y, w, h));
  ctx.fillStyle = '#064e3b';
  ctx.fillRect(108, 106, 10, 12);
  ctx.fillRect(138, 106, 10, 12);

  ctx.fillStyle = '#6ee7b7';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('1UP 9800', 26, 42);

  return finalizeColorTexture(canvas, maxAnisotropy);
}

export function createStarFaceTexture(
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = '#fb7185';
  ctx.beginPath();
  ctx.ellipse(76, 146, 16, 10, 0, 0, Math.PI * 2);
  ctx.ellipse(180, 146, 16, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#1f2937';
  ctx.beginPath();
  ctx.arc(96, 122, 10, 0, Math.PI * 2);
  ctx.arc(160, 122, 10, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#1f2937';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(128, 136, 16, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  return finalizeColorTexture(canvas, maxAnisotropy);
}

export function createClawLogoTexture(
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 256);
  ctx.fillStyle = '#16171c';
  ctx.fillRect(0, 0, 512, 256);

  // Subtle horizontal metallic machined grooves
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.lineWidth = 1;
  for (let y = 18; y < 256; y += 22) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Subtle small yellow decal stripe matching the King Kong Jr. claw housing
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 122, 512, 14);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FEILOLI', 256, 129);

  return finalizeColorTexture(canvas, maxAnisotropy);
}

export function createCubeFaceTexture(
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);

  // Clean modern yellow-and-slate geometric cube panel default artwork
  const grad = ctx.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, '#ffe033');
  grad.addColorStop(1, '#f5b800');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.12)';
  ctx.lineWidth = 10;
  ctx.strokeRect(24, 24, 464, 464);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 4;
  ctx.strokeRect(44, 44, 424, 424);

  // Isometric cube icon centerpiece
  ctx.save();
  ctx.translate(256, 236);
  ctx.lineJoin = 'round';
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#0f172a';

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, -76);
  ctx.lineTo(68, -36);
  ctx.lineTo(0, 4);
  ctx.lineTo(-68, -36);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.moveTo(-68, -36);
  ctx.lineTo(0, 4);
  ctx.lineTo(0, 82);
  ctx.lineTo(-68, 42);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#1d4ed8';
  ctx.beginPath();
  ctx.moveTo(68, -36);
  ctx.lineTo(0, 4);
  ctx.lineTo(0, 82);
  ctx.lineTo(68, 42);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 34px "Bricolage Grotesque", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CUBE EDITION', 256, 384);

  return finalizeColorTexture(canvas, maxAnisotropy);
}

