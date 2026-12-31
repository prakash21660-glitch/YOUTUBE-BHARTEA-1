import type { BharteaAnimationPreset } from './bharteaStore';
import type { AnimationPalette } from './animationPack';

export interface AnimationParticle {
  x: number;
  y: number;
  size: number;
  speed: number;
  phase: number;
}

export interface AnimationRenderParams {
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  t: number;
  duration: number;
  preset: BharteaAnimationPreset;
  palette: AnimationPalette;
  particles: AnimationParticle[];
  categoryLabel: string;
  shortTitle: string;
  subtitle: string;
  scenes: [string, string, string, string];
  quote: string;
  bgImg?: HTMLImageElement | null;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${Math.min(1, Math.max(0, alpha)).toFixed(3)})`;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const k = Math.min(1, Math.max(0, (x - edge0) / Math.max(0.0001, edge1 - edge0)));
  return k * k * (3 - 2 * k);
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 2
): void {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = words[i];
      if (lines.length === maxLines - 1) {
        const rest = words.slice(i).join(' ');
        lines.push(rest);
        line = '';
        break;
      }
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);

  const visible = lines.slice(0, maxLines);
  const totalH = (visible.length - 1) * lineHeight;
  for (let i = 0; i < visible.length; i++) {
    let content = visible[i];
    if (i === visible.length - 1 && ctx.measureText(content).width > maxWidth) {
      while (content.length > 3 && ctx.measureText(`${content}...`).width > maxWidth) {
        content = content.slice(0, -1);
      }
      content = `${content}...`;
    }
    ctx.fillText(content, x, y - totalH * 0.5 + i * lineHeight);
  }
}

export function createAnimationParticles(count = 42): AnimationParticle[] {
  return Array.from({ length: count }, (_, i) => {
    const seed = (i * 9301 + 49297) % 233280;
    const r1 = seed / 233280;
    const r2 = ((seed * 7 + 131) % 233280) / 233280;
    const r3 = ((seed * 13 + 73) % 233280) / 233280;
    return {
      x: r1,
      y: r2,
      size: 1.4 + r3 * 3.6,
      speed: 0.025 + r2 * 0.065,
      phase: r1 * Math.PI * 2,
    };
  });
}

function drawSceneArt(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  cycle: number,
  preset: BharteaAnimationPreset,
  p: AnimationPalette
): void {
  const cx = w * 0.5;
  const cy = h * 0.45;
  const unit = Math.min(w, h);
  const angle = t * 0.55;
  const slowWave = Math.sin(cycle * Math.PI * 2);

  switch (preset) {
    case 'summit-dawn': {
      // Rising golden sun with god rays + layered mountain peaks
      const sunProgress = smoothstep(0.05, 0.85, cycle);
      const sunY = h * (0.64 - sunProgress * 0.34);
      const sunR = unit * (0.1 + 0.03 * sunProgress);

      // Sweeping rays
      ctx.save();
      ctx.translate(cx, sunY);
      ctx.rotate(t * 0.08);
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI * 2) / 12;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, Math.max(w, h) * 0.85, a - 0.05, a + 0.05);
        ctx.closePath();
        ctx.fillStyle = hexToRgba(p.primary, 0.045 + 0.025 * Math.sin(t + i));
        ctx.fill();
      }
      ctx.restore();

      const sunGlow = ctx.createRadialGradient(cx, sunY, sunR * 0.2, cx, sunY, sunR * 3.4);
      sunGlow.addColorStop(0, hexToRgba(p.accent, 0.92));
      sunGlow.addColorStop(0.28, hexToRgba(p.primary, 0.58));
      sunGlow.addColorStop(1, hexToRgba(p.primary, 0));
      ctx.fillStyle = sunGlow;
      ctx.beginPath();
      ctx.arc(cx, sunY, sunR * 3.4, 0, Math.PI * 2);
      ctx.fill();

      // Far mountain layer
      ctx.fillStyle = hexToRgba(p.bgTop, 0.88);
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, h * 0.68);
      ctx.lineTo(w * 0.22, h * 0.48);
      ctx.lineTo(w * 0.42, h * 0.62);
      ctx.lineTo(w * 0.5, h * 0.41);
      ctx.lineTo(w * 0.66, h * 0.6);
      ctx.lineTo(w * 0.84, h * 0.47);
      ctx.lineTo(w, h * 0.66);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      // Near summit ridge with glowing edge
      ctx.fillStyle = hexToRgba(p.bgBottom, 0.95);
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(w * 0.16, h * 0.72);
      ctx.lineTo(w * 0.5, h * 0.44);
      ctx.lineTo(w * 0.82, h * 0.72);
      ctx.lineTo(w, h * 0.84);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = hexToRgba(p.primary, 0.65);
      ctx.lineWidth = Math.max(2, unit * 0.005);
      ctx.beginPath();
      ctx.moveTo(w * 0.16, h * 0.72);
      ctx.lineTo(w * 0.5, h * 0.44);
      ctx.lineTo(w * 0.82, h * 0.72);
      ctx.stroke();

      // Climbing beacon dot up the left slope
      const climbP = smoothstep(0.08, 0.82, cycle);
      const bx = w * (0.19 + climbP * 0.31);
      const by = h * (0.7 - climbP * 0.26);
      ctx.beginPath();
      ctx.arc(bx, by, unit * 0.018 * (1 + 0.2 * Math.sin(t * 6)), 0, Math.PI * 2);
      ctx.fillStyle = p.accent;
      ctx.fill();

      // Summit flag
      const flagX = w * 0.5;
      const flagY = h * 0.44;
      ctx.strokeStyle = p.accent;
      ctx.lineWidth = Math.max(2, unit * 0.005);
      ctx.beginPath();
      ctx.moveTo(flagX, flagY);
      ctx.lineTo(flagX, flagY - unit * 0.11);
      ctx.stroke();
      ctx.fillStyle = p.primary;
      ctx.beginPath();
      ctx.moveTo(flagX, flagY - unit * 0.11);
      ctx.lineTo(flagX + unit * 0.085, flagY - unit * 0.085 + Math.sin(t * 5) * unit * 0.009);
      ctx.lineTo(flagX, flagY - unit * 0.06);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'habit-stairs': {
      const steps = 7;
      const startX = w * 0.14;
      const stepW = (w * 0.72) / steps;
      const baseLine = h * 0.74;
      const climb = cycle * steps;

      for (let i = 0; i < steps; i++) {
        const lit = smoothstep(i - 0.5, i + 0.5, climb);
        const sx = startX + i * stepW;
        const sh = unit * (0.075 + i * 0.068);
        const sy = baseLine - sh;

        ctx.fillStyle = hexToRgba(i >= steps - 2 ? p.primary : p.secondary, 0.18 + lit * 0.62);
        ctx.fillRect(sx + 4, sy, stepW - 8, sh);
        ctx.fillStyle = hexToRgba(p.accent, 0.15 + lit * 0.8);
        ctx.fillRect(sx + 4, sy, stepW - 8, Math.max(3, unit * 0.01));
      }

      // Bouncing glowing climber orb
      const idxFloat = Math.min(steps - 0.05, climb);
      const stepIdx = Math.floor(idxFloat);
      const local = idxFloat - stepIdx;
      const ox = startX + (stepIdx + local) * stepW + stepW * 0.2;
      const currH = unit * (0.075 + stepIdx * 0.068);
      const jump = Math.sin(local * Math.PI) * unit * 0.12;
      const oy = baseLine - currH - unit * 0.032 - jump;

      const orbGlow = ctx.createRadialGradient(ox, oy, 0, ox, oy, unit * 0.09);
      orbGlow.addColorStop(0, p.accent);
      orbGlow.addColorStop(0.4, hexToRgba(p.primary, 0.7));
      orbGlow.addColorStop(1, hexToRgba(p.primary, 0));
      ctx.fillStyle = orbGlow;
      ctx.beginPath();
      ctx.arc(ox, oy, unit * 0.09, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(ox, oy, unit * 0.026, 0, Math.PI * 2);
      ctx.fillStyle = p.accent;
      ctx.fill();
      break;
    }

    case 'hourglass-flow': {
      const hgH = unit * 0.58;
      const hgW = unit * 0.34;
      const topY = cy - hgH * 0.48;
      const botY = cy + hgH * 0.48;
      const drain = 0.1 + cycle * 0.85;

      // Surrounding time ring
      ctx.strokeStyle = hexToRgba(p.primary, 0.18);
      ctx.lineWidth = Math.max(2, unit * 0.006);
      ctx.beginPath();
      ctx.arc(cx, cy, unit * 0.38, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = p.primary;
      ctx.lineWidth = Math.max(4, unit * 0.012);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx, cy, unit * 0.38, -Math.PI * 0.5, -Math.PI * 0.5 + cycle * Math.PI * 2);
      ctx.stroke();

      // Top sand triangle draining down
      const topFill = Math.max(0.04, 1 - drain);
      ctx.fillStyle = hexToRgba(p.primary, 0.82);
      ctx.beginPath();
      ctx.moveTo(cx - hgW * 0.42 * topFill, cy - hgH * 0.44 * topFill);
      ctx.lineTo(cx + hgW * 0.42 * topFill, cy - hgH * 0.44 * topFill);
      ctx.lineTo(cx, cy - unit * 0.015);
      ctx.closePath();
      ctx.fill();

      // Bottom sand mound filling up
      const botFill = Math.min(0.95, drain);
      ctx.fillStyle = hexToRgba(p.secondary, 0.86);
      ctx.beginPath();
      ctx.moveTo(cx - hgW * 0.44, botY - unit * 0.01);
      ctx.lineTo(cx + hgW * 0.44, botY - unit * 0.01);
      ctx.lineTo(cx, botY - hgH * 0.42 * botFill);
      ctx.closePath();
      ctx.fill();

      // Falling sand stream
      ctx.strokeStyle = hexToRgba(p.accent, 0.85);
      ctx.lineWidth = Math.max(2, unit * 0.007);
      ctx.setLineDash([unit * 0.015, unit * 0.02]);
      ctx.lineDashOffset = -t * unit * 0.42;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx, botY - hgH * 0.42 * botFill);
      ctx.stroke();
      ctx.setLineDash([]);

      // Glass outline
      ctx.strokeStyle = p.accent;
      ctx.lineWidth = Math.max(3, unit * 0.009);
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - hgW * 0.5, topY);
      ctx.lineTo(cx + hgW * 0.5, topY);
      ctx.lineTo(cx + unit * 0.025, cy);
      ctx.lineTo(cx + hgW * 0.5, botY);
      ctx.lineTo(cx - hgW * 0.5, botY);
      ctx.lineTo(cx - unit * 0.025, cy);
      ctx.closePath();
      ctx.stroke();
      break;
    }

    case 'tunnel-vision': {
      const rings = 9;
      for (let i = 0; i < rings; i++) {
        const depth = (i / rings + t * 0.34) % 1;
        const scale = Math.pow(depth, 1.85);
        const rw = w * 1.15 * scale;
        const rh = h * 1.15 * scale;
        const radius = unit * 0.04 * scale;
        ctx.strokeStyle = hexToRgba(i % 2 === 0 ? p.primary : p.secondary, (1 - depth * 0.25) * depth * 0.9);
        ctx.lineWidth = Math.max(1.5, unit * 0.012 * scale);
        ctx.beginPath();
        ctx.roundRect(cx - rw * 0.5, cy - rh * 0.5, rw, rh, radius);
        ctx.stroke();
      }
      // Locked bullseye target
      const pulse = 1 + 0.14 * Math.sin(t * 4);
      ctx.strokeStyle = p.accent;
      ctx.lineWidth = Math.max(2, unit * 0.006);
      ctx.beginPath();
      ctx.arc(cx, cy, unit * 0.08 * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, unit * 0.022, 0, Math.PI * 2);
      ctx.fillStyle = p.accent;
      ctx.fill();
      break;
    }

    case 'rain-to-sun': {
      const dawn = smoothstep(0.28, 0.92, cycle);
      // Breaking sunbeam wash
      const beam = ctx.createRadialGradient(w * 0.72, h * 0.2, 0, w * 0.72, h * 0.2, Math.max(w, h) * 0.8);
      beam.addColorStop(0, hexToRgba(p.primary, 0.14 + dawn * 0.6));
      beam.addColorStop(0.45, hexToRgba(p.secondary, dawn * 0.2));
      beam.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = beam;
      ctx.fillRect(0, 0, w, h);

      // Sun orb emerging
      ctx.beginPath();
      ctx.arc(w * 0.72, h * (0.36 - dawn * 0.16), unit * (0.06 + dawn * 0.08), 0, Math.PI * 2);
      ctx.fillStyle = hexToRgba(p.accent, 0.25 + dawn * 0.7);
      ctx.fill();

      // Diagonal rain tapering off smoothly as dawn arrives
      const rainOpacity = Math.max(0.06, 0.62 * (1 - dawn * 0.85));
      ctx.strokeStyle = hexToRgba(p.secondary, rainOpacity);
      ctx.lineWidth = Math.max(1.2, unit * 0.004);
      ctx.lineCap = 'round';
      for (let i = 0; i < 36; i++) {
        const rx = ((i * 73.1 + t * 180) % (w + 120)) - 60;
        const ry = ((i * 119.3 + t * 520) % (h + 120)) - 60;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - unit * 0.055, ry + unit * 0.11);
        ctx.stroke();
      }
      break;
    }

    case 'constellation': {
      const nodes = [
        [0.18, 0.56],
        [0.3, 0.3],
        [0.44, 0.48],
        [0.54, 0.25],
        [0.68, 0.46],
        [0.82, 0.3],
        [0.74, 0.66],
        [0.36, 0.68],
      ].map(([nx, ny], i) => ({
        x: w * nx + Math.sin(t * 0.9 + i) * unit * 0.018,
        y: h * ny + Math.cos(t * 0.8 + i * 1.3) * unit * 0.016,
      }));
      const edges = [
        [0, 1],
        [1, 2],
        [2, 3],
        [3, 4],
        [4, 5],
        [4, 6],
        [2, 7],
        [7, 6],
        [0, 7],
      ];
      ctx.lineWidth = Math.max(1.8, unit * 0.005);
      for (let e = 0; e < edges.length; e++) {
        const [a, b] = edges[e];
        const glowEdge = 0.28 + 0.52 * smoothstep(e / edges.length - 0.12, e / edges.length + 0.08, cycle);
        ctx.strokeStyle = hexToRgba(p.primary, glowEdge);
        ctx.beginPath();
        ctx.moveTo(nodes[a].x, nodes[a].y);
        ctx.lineTo(nodes[b].x, nodes[b].y);
        ctx.stroke();

        // Traveling signal dot
        const sigP = (t * 0.55 + e * 0.27) % 1;
        const sx = nodes[a].x + (nodes[b].x - nodes[a].x) * sigP;
        const sy = nodes[a].y + (nodes[b].y - nodes[a].y) * sigP;
        ctx.beginPath();
        ctx.arc(sx, sy, unit * 0.009, 0, Math.PI * 2);
        ctx.fillStyle = p.accent;
        ctx.fill();
      }
      for (let i = 0; i < nodes.length; i++) {
        const pulse = 1 + 0.24 * Math.sin(t * 3.2 + i);
        ctx.beginPath();
        ctx.arc(nodes[i].x, nodes[i].y, unit * 0.022 * pulse, 0, Math.PI * 2);
        ctx.fillStyle = hexToRgba(p.primary, 0.25);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(nodes[i].x, nodes[i].y, unit * 0.012, 0, Math.PI * 2);
        ctx.fillStyle = i % 2 === 0 ? p.accent : p.secondary;
        ctx.fill();
      }
      break;
    }

    case 'ember-forge': {
      // Swirling upward embers around luminous diamond forge
      const diamondR = unit * (0.21 + 0.025 * Math.sin(t * 3.2));
      const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, diamondR * 2.1);
      glow.addColorStop(0, hexToRgba(p.accent, 0.72));
      glow.addColorStop(0.35, hexToRgba(p.primary, 0.38));
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, diamondR * 2.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.sin(t * 0.9) * 0.08);
      ctx.beginPath();
      ctx.moveTo(0, -diamondR);
      ctx.lineTo(diamondR * 0.72, 0);
      ctx.lineTo(0, diamondR * 0.92);
      ctx.lineTo(-diamondR * 0.72, 0);
      ctx.closePath();
      const fg = ctx.createLinearGradient(0, -diamondR, 0, diamondR);
      fg.addColorStop(0, p.accent);
      fg.addColorStop(0.45, p.primary);
      fg.addColorStop(1, p.secondary);
      ctx.fillStyle = fg;
      ctx.fill();
      ctx.strokeStyle = hexToRgba(p.accent, 0.85);
      ctx.lineWidth = Math.max(2, unit * 0.006);
      ctx.stroke();
      ctx.restore();

      for (let i = 0; i < 18; i++) {
        const lift = (t * (0.35 + (i % 5) * 0.08) + i * 0.13) % 1;
        const ex = cx + Math.sin(t * 2 + i * 1.4) * unit * (0.14 + lift * 0.35);
        const ey = h * 0.82 - lift * h * 0.76;
        ctx.beginPath();
        ctx.arc(ex, ey, unit * (0.008 + (1 - lift) * 0.012), 0, Math.PI * 2);
        ctx.fillStyle = hexToRgba(i % 2 === 0 ? p.primary : p.accent, (1 - lift) * 0.9);
        ctx.fill();
      }
      break;
    }

    case 'compass-path': {
      const r = unit * 0.31;
      ctx.strokeStyle = hexToRgba(p.primary, 0.48);
      ctx.lineWidth = Math.max(2.5, unit * 0.007);
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();

      // Cardinal ticks
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI * 2) / 12;
        const inner = i % 3 === 0 ? r * 0.76 : r * 0.88;
        ctx.strokeStyle = hexToRgba(i % 3 === 0 ? p.accent : p.secondary, 0.65);
        ctx.lineWidth = Math.max(1.5, unit * (i % 3 === 0 ? 0.007 : 0.004));
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
        ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        ctx.stroke();
      }

      // Needle settling steadily onto true north
      const settle = Math.sin(t * 3.5) * Math.max(0.03, (1 - smoothstep(0, 0.5, cycle)) * 0.9);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(settle);
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.78);
      ctx.lineTo(r * 0.14, 0);
      ctx.lineTo(-r * 0.14, 0);
      ctx.closePath();
      ctx.fillStyle = p.accent;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(0, r * 0.78);
      ctx.lineTo(r * 0.14, 0);
      ctx.lineTo(-r * 0.14, 0);
      ctx.closePath();
      ctx.fillStyle = hexToRgba(p.secondary, 0.7);
      ctx.fill();
      ctx.restore();

      ctx.beginPath();
      ctx.arc(cx, cy, unit * 0.025, 0, Math.PI * 2);
      ctx.fillStyle = p.primary;
      ctx.fill();
      break;
    }

    case 'lotus-calm': {
      // Serene water ripples + breathing layered petals
      const breathe = 0.92 + 0.1 * Math.sin(t * 1.4);
      for (let i = 0; i < 3; i++) {
        const rp = (t * 0.25 + i / 3) % 1;
        ctx.strokeStyle = hexToRgba(p.primary, (1 - rp) * 0.35);
        ctx.lineWidth = Math.max(1.5, unit * 0.005);
        ctx.beginPath();
        ctx.ellipse(cx, cy + unit * 0.14, unit * (0.14 + rp * 0.42), unit * (0.04 + rp * 0.11), 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      const petalCount = 7;
      for (let i = 0; i < petalCount; i++) {
        const spread = (i - (petalCount - 1) * 0.5) * 0.36 * breathe;
        ctx.save();
        ctx.translate(cx, cy + unit * 0.1);
        ctx.rotate(spread);
        ctx.beginPath();
        ctx.ellipse(0, -unit * 0.12 * breathe, unit * 0.055, unit * 0.14 * breathe, 0, 0, Math.PI * 2);
        ctx.fillStyle = hexToRgba(i === 3 ? p.accent : i % 2 === 0 ? p.secondary : p.primary, i === 3 ? 0.85 : 0.56);
        ctx.fill();
        ctx.restore();
      }
      break;
    }

    case 'wave-momentum': {
      for (let layer = 0; layer < 4; layer++) {
        ctx.beginPath();
        const baseH = cy + unit * (layer * 0.06 - 0.06);
        const amp = unit * (0.08 + layer * 0.018);
        for (let x = 0; x <= w; x += Math.max(8, w / 64)) {
          const y = baseH + Math.sin(x * 0.0085 - t * (1.8 + layer * 0.35) + layer * 1.1) * amp;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = hexToRgba(layer % 2 === 0 ? p.primary : p.secondary, 0.82 - layer * 0.16);
        ctx.lineWidth = Math.max(2.5, unit * (0.014 - layer * 0.002));
        ctx.lineCap = 'round';
        ctx.stroke();
      }
      break;
    }

    case 'lightning-break': {
      // Rhythmic electric breakthrough bolt
      const flash = Math.pow(Math.max(0, Math.sin(t * 2.4)), 6);
      const aura = ctx.createRadialGradient(cx, cy, 0, cx, cy, unit * 0.48);
      aura.addColorStop(0, hexToRgba(p.primary, 0.28 + flash * 0.45));
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(cx, cy, unit * 0.48, 0, Math.PI * 2);
      ctx.fill();

      const scale = 1 + flash * 0.08;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);
      ctx.beginPath();
      ctx.moveTo(unit * 0.08, -unit * 0.3);
      ctx.lineTo(-unit * 0.14, unit * 0.03);
      ctx.lineTo(0, unit * 0.03);
      ctx.lineTo(-unit * 0.08, unit * 0.31);
      ctx.lineTo(unit * 0.17, -unit * 0.04);
      ctx.lineTo(unit * 0.02, -unit * 0.04);
      ctx.closePath();
      ctx.fillStyle = p.primary;
      ctx.fill();
      ctx.strokeStyle = p.accent;
      ctx.lineWidth = Math.max(2.5, unit * 0.008);
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'orbit-mastery': {
      const r1 = unit * 0.34;
      const r2 = unit * 0.23;
      ctx.strokeStyle = hexToRgba(p.primary, 0.26);
      ctx.lineWidth = Math.max(1.8, unit * 0.005);
      ctx.beginPath();
      ctx.arc(cx, cy, r1, 0, Math.PI * 2);
      ctx.stroke();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-angle * 1.15);
      ctx.setLineDash([unit * 0.025, unit * 0.025]);
      ctx.strokeStyle = hexToRgba(p.secondary, 0.56);
      ctx.lineWidth = Math.max(2, unit * 0.006);
      ctx.beginPath();
      ctx.arc(0, 0, r2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      for (let i = 0; i < 3; i++) {
        const orbR = i === 0 ? r1 : i === 1 ? r2 : unit * 0.13;
        const a = angle * (i === 1 ? -1.4 : 1) + (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * orbR, cy + Math.sin(a) * orbR, unit * (i === 0 ? 0.024 : 0.017), 0, Math.PI * 2);
        ctx.fillStyle = i === 0 ? p.accent : i === 1 ? p.primary : p.secondary;
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(cx, cy, unit * (0.068 + 0.01 * slowWave), 0, Math.PI * 2);
      ctx.fillStyle = p.primary;
      ctx.fill();
      break;
    }

    case 'domino-chain': {
      const count = 9;
      const span = w * 0.72;
      const startX = w * 0.14;
      const baseY = h * 0.72;
      for (let i = 0; i < count; i++) {
        const phase = i / count;
        const wave = smoothstep(phase - 0.1, phase + 0.12, (cycle * 1.25) % 1.25);
        const tilt = wave * 0.42;
        const bh = unit * (0.12 + i * 0.032);
        const bw = Math.max(10, unit * 0.042);
        const bx = startX + (i / (count - 1)) * span;
        ctx.save();
        ctx.translate(bx, baseY);
        ctx.rotate(tilt);
        ctx.fillStyle = hexToRgba(i > count - 3 ? p.accent : i % 2 === 0 ? p.primary : p.secondary, 0.35 + wave * 0.6);
        ctx.beginPath();
        ctx.roundRect(-bw * 0.5, -bh, bw, bh, 5);
        ctx.fill();
        ctx.restore();
      }
      break;
    }

    case 'distraction-shield': {
      for (let i = 0; i < 3; i++) {
        const rp = (t * 0.28 + i / 3) % 1;
        ctx.beginPath();
        ctx.arc(cx, cy, unit * (0.12 + rp * 0.39), 0, Math.PI * 2);
        ctx.strokeStyle = hexToRgba(p.primary, (1 - rp) * 0.48);
        ctx.lineWidth = Math.max(2, unit * 0.008 * (1 - rp * 0.4));
        ctx.stroke();
      }
      // Protective rotating hexagon barrier
      const hexR = unit * (0.19 + 0.012 * Math.sin(t * 3));
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-angle * 0.45);
      ctx.beginPath();
      for (let s = 0; s < 6; s++) {
        const a = (s * Math.PI) / 3 - Math.PI / 2;
        const hx = Math.cos(a) * hexR;
        const hy = Math.sin(a) * hexR;
        if (s === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
      ctx.fillStyle = hexToRgba(p.primary, 0.24);
      ctx.fill();
      ctx.strokeStyle = p.accent;
      ctx.lineWidth = Math.max(3, unit * 0.009);
      ctx.stroke();
      ctx.restore();

      ctx.beginPath();
      ctx.arc(cx, cy, unit * 0.04, 0, Math.PI * 2);
      ctx.fillStyle = p.accent;
      ctx.fill();
      break;
    }

    case 'focus-loop':
    default: {
      const rOuter = unit * 0.33;
      const rMid = unit * 0.24;
      ctx.strokeStyle = hexToRgba(p.primary, 0.2);
      ctx.lineWidth = Math.max(2, unit * 0.005);
      ctx.beginPath();
      ctx.arc(cx, cy, rOuter, 0, Math.PI * 2);
      ctx.stroke();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-angle);
      ctx.setLineDash([unit * 0.025, unit * 0.025]);
      ctx.strokeStyle = hexToRgba(p.secondary, 0.45);
      ctx.lineWidth = Math.max(2, unit * 0.005);
      ctx.beginPath();
      ctx.arc(0, 0, rMid, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      const arcStart = -Math.PI * 0.5 + angle * 0.4;
      const arcSweep = Math.PI * 2 * (0.2 + 0.72 * cycle);
      const grad = ctx.createLinearGradient(cx - rOuter, cy - rOuter, cx + rOuter, cy + rOuter);
      grad.addColorStop(0, p.accent);
      grad.addColorStop(0.5, p.primary);
      grad.addColorStop(1, p.secondary);
      ctx.strokeStyle = grad;
      ctx.lineWidth = Math.max(4, unit * 0.016);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx, cy, rOuter, arcStart, arcStart + arcSweep);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, unit * (0.068 + 0.012 * Math.sin(t * 4)), 0, Math.PI * 2);
      ctx.fillStyle = p.accent;
      ctx.fill();
      break;
    }
  }
}

export function drawProceduralAnimationFrame(params: AnimationRenderParams): void {
  const {
    ctx,
    w,
    h,
    t,
    duration,
    preset,
    palette: p,
    particles,
    categoryLabel,
    shortTitle,
    subtitle,
    scenes,
    quote,
    bgImg,
  } = params;

  const cx = w * 0.5;
  const unit = Math.min(w, h);
  const safeDuration = Math.max(20, duration);
  const cycle = ((t % safeDuration) + safeDuration) % safeDuration / safeDuration;

  // Dynamic atmospheric backdrop
  const bg = ctx.createRadialGradient(
    cx + Math.cos(t * 0.32) * w * 0.09,
    h * 0.4 + Math.sin(t * 0.25) * h * 0.07,
    unit * 0.04,
    cx,
    h * 0.5,
    Math.max(w, h) * 0.78
  );
  bg.addColorStop(0, p.bgTop);
  bg.addColorStop(0.58, hexToRgba(p.bgBottom, 0.96));
  bg.addColorStop(1, '#040507');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle Ken Burns texture behind scene art for non-SVG images
  if (bgImg && bgImg.complete && bgImg.naturalWidth > 0 && !bgImg.src.startsWith('data:image/svg+xml')) {
    const zoom = 1.06 + 0.04 * Math.sin(t * 0.4);
    const imgAspect = bgImg.naturalWidth / bgImg.naturalHeight;
    const canvasAspect = w / h;
    let dw = w * zoom;
    let dh = h * zoom;
    if (imgAspect > canvasAspect) dw = dh * imgAspect;
    else dh = dw / imgAspect;
    ctx.save();
    ctx.globalAlpha = 0.2;
    ctx.drawImage(bgImg, cx - dw * 0.5, h * 0.5 - dh * 0.5, dw, dh);
    ctx.restore();
  }

  // Ambient diagonal cinematic light sweep (soft, ultra-fast GPU-friendly gradient)
  const sweepX = ((t * 0.085) % 1.8 - 0.4) * w;
  const sweepGrad = ctx.createLinearGradient(sweepX - w * 0.16, 0, sweepX + w * 0.16, h);
  sweepGrad.addColorStop(0, 'rgba(255,255,255,0)');
  sweepGrad.addColorStop(0.5, hexToRgba(p.accent, 0.045));
  sweepGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sweepGrad;
  ctx.fillRect(0, 0, w, h);

  // Dual-layer parallax depth particles (far twinkling stars + near warm bokeh)
  const halfCount = particles.length >> 1;
  for (let i = 0; i < particles.length; i++) {
    const pt = particles[i];
    const isNear = i >= halfCount;
    const speedMul = isNear ? 1.35 : 0.48;
    const driftAmp = isNear ? 0.045 : 0.015;
    const px = ((pt.x + Math.sin(t * (isNear ? 0.55 : 0.25) + pt.phase) * driftAmp + 1) % 1) * w;
    const py = ((pt.y - t * pt.speed * speedMul + 20) % 1) * h;
    const twinkle = 0.5 + 0.5 * Math.sin(t * (isNear ? 1.8 : 2.6) + pt.phase);
    const alpha = isNear ? 0.12 + 0.24 * twinkle : 0.14 + 0.34 * twinkle;
    const radius = pt.size * (unit / (isNear ? 280 : 540));
    ctx.beginPath();
    ctx.arc(px, py, radius, 0, Math.PI * 2);
    ctx.fillStyle = hexToRgba(i % 3 === 0 ? p.accent : isNear ? p.secondary : p.primary, alpha);
    ctx.fill();
  }

  // Primary 60fps procedural visual engine (scaled slightly upward for zero overlap with caption band)
  ctx.save();
  ctx.translate(cx, h * 0.43);
  const breatheScale = 1 + 0.018 * Math.sin(t * 1.15);
  ctx.scale(breatheScale, breatheScale);
  ctx.translate(-cx, -h * 0.45);
  drawSceneArt(ctx, w, h, t, cycle, preset, p);
  ctx.restore();

  // Soft climax aura lift during closing punchline (72%..96%)
  const climax = smoothstep(0.68, 0.84, cycle) * (1 - smoothstep(0.95, 1.0, cycle));
  if (climax > 0.01) {
    const cg = ctx.createRadialGradient(cx, h * 0.42, unit * 0.05, cx, h * 0.42, unit * 0.62);
    cg.addColorStop(0, hexToRgba(p.accent, 0.12 * climax));
    cg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = cg;
    ctx.fillRect(0, 0, w, h);
  }

  // Cinematic bottom gradient scrim for razor-sharp typography
  const scrim = ctx.createLinearGradient(0, h * 0.48, 0, h);
  scrim.addColorStop(0, 'rgba(0,0,0,0)');
  scrim.addColorStop(0.55, 'rgba(0,0,0,0.42)');
  scrim.addColorStop(1, 'rgba(0,0,0,0.82)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, h * 0.48, w, h * 0.52);

  // Subtle top-left category pill
  if (categoryLabel) {
    const badge = categoryLabel.toUpperCase();
    const badgeFs = Math.max(10, Math.round(unit * 0.032));
    ctx.font = `800 ${badgeFs}px system-ui, -apple-system, sans-serif`;
    const bw = ctx.measureText(badge).width + badgeFs * 1.9;
    const bh = badgeFs * 2.05;
    const bx = w * 0.038;
    const by = h * 0.055;
    ctx.fillStyle = 'rgba(0,0,0,0.52)';
    ctx.strokeStyle = hexToRgba(p.primary, 0.72);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, bh * 0.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = p.accent;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(badge, bx + badgeFs * 0.95, by + bh * 0.5 + 0.5);
  }

  // 4-chapter storyboard kinetic captions mapped across the 20–40s runtime
  let mainText = '';
  let subText = '';
  let alpha = 1;
  let lift = 0;

  const segFade = (start: number, end: number) => {
    const inA = smoothstep(start, start + 0.05, cycle);
    const outA = 1 - smoothstep(end - 0.05, end, cycle);
    return Math.min(inA, outA);
  };

  if (cycle < 0.22) {
    mainText = shortTitle;
    subText = subtitle;
    alpha = segFade(0.0, 0.22);
    lift = (1 - smoothstep(0, 0.065, cycle)) * unit * 0.04;
  } else if (cycle < 0.5) {
    mainText = scenes[1];
    subText = scenes[0];
    alpha = segFade(0.22, 0.5);
    lift = (1 - smoothstep(0.22, 0.285, cycle)) * unit * 0.04;
  } else if (cycle < 0.76) {
    mainText = scenes[2];
    subText = scenes[3];
    alpha = segFade(0.5, 0.76);
    lift = (1 - smoothstep(0.5, 0.565, cycle)) * unit * 0.04;
  } else {
    mainText = quote;
    subText = scenes[3];
    alpha = segFade(0.76, 1.0);
    lift = (1 - smoothstep(0.76, 0.825, cycle)) * unit * 0.04;
  }

  // Smooth loop start/end cross-fade so looping looks seamless
  const loopFade = smoothstep(0.0, 0.025, cycle) * (1 - smoothstep(0.975, 1.0, cycle));

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha * loopFade));
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const isQuotePhase = cycle >= 0.76;
  const mainFs = Math.max(15, Math.round(unit * (isQuotePhase ? 0.052 : 0.076)));
  const subFs = Math.max(11, Math.round(unit * 0.036));
  const textY = h * (isQuotePhase ? 0.79 : 0.79) + lift;

  // Crisp glowing accent bar above caption (expands smoothly with alpha)
  const barW = unit * 0.16 * (0.3 + 0.7 * alpha);
  const barH = Math.max(2.5, unit * 0.0075);
  const barGrad = ctx.createLinearGradient(cx - barW * 0.5, 0, cx + barW * 0.5, 0);
  barGrad.addColorStop(0, p.secondary);
  barGrad.addColorStop(0.5, p.accent);
  barGrad.addColorStop(1, p.primary);
  ctx.fillStyle = barGrad;
  ctx.beginPath();
  ctx.roundRect(cx - barW * 0.5, textY - mainFs * (isQuotePhase ? 1.48 : 1.04), barW, barH, barH * 0.5);
  ctx.fill();

  // Fast, razor-sharp layered shadow instead of heavy shadowBlur (huge mobile FPS boost!)
  const off = Math.max(1.5, unit * 0.0045);
  ctx.font = `800 ${mainFs}px system-ui, -apple-system, sans-serif`;
  ctx.fillStyle = 'rgba(0,0,0,0.72)';
  drawWrappedText(ctx, mainText, cx, textY + off, w * 0.84, mainFs * 1.24, isQuotePhase ? 2 : 1);
  ctx.fillStyle = '#ffffff';
  drawWrappedText(ctx, mainText, cx, textY, w * 0.84, mainFs * 1.24, isQuotePhase ? 2 : 1);

  if (subText) {
    ctx.font = `600 ${subFs}px system-ui, -apple-system, sans-serif`;
    ctx.fillStyle = 'rgba(0,0,0,0.68)';
    drawWrappedText(ctx, subText, cx, textY + mainFs * (isQuotePhase ? 1.54 : 0.94) + off * 0.7, w * 0.82, subFs * 1.2, 1);
    ctx.fillStyle = hexToRgba(p.accent, 0.92);
    drawWrappedText(ctx, subText, cx, textY + mainFs * (isQuotePhase ? 1.54 : 0.94), w * 0.82, subFs * 1.2, 1);
  }
  ctx.restore();

  // Slim bottom accent progress line
  const lineH = Math.max(3, unit * 0.0085);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(0, h - lineH, w, lineH);
  const progGrad = ctx.createLinearGradient(0, 0, Math.max(1, w * cycle), 0);
  progGrad.addColorStop(0, p.secondary);
  progGrad.addColorStop(1, p.primary);
  ctx.fillStyle = progGrad;
  ctx.fillRect(0, h - lineH, w * cycle, lineH);
}
