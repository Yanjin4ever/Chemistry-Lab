import { useEffect, useRef } from 'react';
import type { ReactionResult } from '../chemistry/engine';
import { getSpecies } from '../chemistry/species';

interface BeakerCanvasProps {
  contents: string[];
  heating: boolean;
  temperatureC: number;
  powerOn: boolean;
  voltage: number;
  activeReaction: ReactionResult | null;
  reactionProgress: number; // 0..1 while reacting
  isReacting: boolean;
  isDragOver: boolean;
  dropPulse: number;
}

type ParticleKind = 'bubble' | 'precipitate' | 'spark' | 'steam' | 'smoke' | 'gold_flake';

interface Particle {
  active: boolean;
  kind: ParticleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
  color: string;
  alpha: number;
  phase: number;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
    ];
  }
  const n = parseInt(clean, 16);
  if (Number.isNaN(n)) return [218, 236, 249];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function computeTargetLiquidColor(contents: string[], active: ReactionResult | null, isReacting: boolean): string {
  if (active && (isReacting || active.solutionColor)) {
    return active.solutionColor;
  }
  if (contents.length === 0) return '#e8f3fb';
  const colored = contents
    .map((f) => getSpecies(f))
    .filter((s): s is NonNullable<typeof s> => Boolean(s && (s.solutionColor || s.phase === 'aq')));
  if (colored.length === 0) return '#e4f0fa';
  const tinted = colored.find((s) => s.solutionColor);
  return tinted?.solutionColor ?? '#deeffa';
}

const MAX_PARTICLES = 220;

export function BeakerCanvas({
  contents,
  heating,
  temperatureC,
  powerOn,
  voltage,
  activeReaction,
  reactionProgress,
  isReacting,
  isDragOver,
  dropPulse,
}: BeakerCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({
    contents,
    heating,
    temperatureC,
    powerOn,
    voltage,
    activeReaction,
    reactionProgress,
    isReacting,
    isDragOver,
    dropPulse,
  });

  useEffect(() => {
    propsRef.current = {
      contents,
      heating,
      temperatureC,
      powerOn,
      voltage,
      activeReaction,
      reactionProgress,
      isReacting,
      isDragOver,
      dropPulse,
    };
  }, [contents, heating, temperatureC, powerOn, voltage, activeReaction, reactionProgress, isReacting, isDragOver, dropPulse]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Pre-allocated zero-GC particle pool
    const pool: Particle[] = Array.from({ length: MAX_PARTICLES }, () => ({
      active: false,
      kind: 'bubble',
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      r: 3,
      life: 0,
      maxLife: 1,
      color: '#ffffff',
      alpha: 1,
      phase: 0,
    }));
    let cursor = 0;

    function spawn(p: Omit<Particle, 'active'>) {
      const slot = pool[cursor];
      cursor = (cursor + 1) % MAX_PARTICLES;
      slot.active = true;
      slot.kind = p.kind;
      slot.x = p.x;
      slot.y = p.y;
      slot.vx = p.vx;
      slot.vy = p.vy;
      slot.r = p.r;
      slot.life = p.life;
      slot.maxLife = p.maxLife;
      slot.color = p.color;
      slot.alpha = p.alpha;
      slot.phase = p.phase;
    }

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let waveAmp = 1.5;
    let lastDropPulse = propsRef.current.dropPulse;
    let currRgb: [number, number, number] = [226, 240, 250];
    let sedimentLevel = 0;
    let sedimentColor = '#dfe8f0';
    let spawnAccum = 0;

    let width = 520;
    let height = 460;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      width = Math.max(260, Math.floor(rect.width));
      height = Math.max(280, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);
    resize();

    const drawRoundedBottomBeaker = (
      bx: number,
      by: number,
      bw: number,
      bh: number,
      rad: number
    ) => {
      ctx.beginPath();
      ctx.moveTo(bx - 10, by - 2);
      ctx.quadraticCurveTo(bx - 2, by + 2, bx, by + 12);
      ctx.lineTo(bx, by + bh - rad);
      ctx.quadraticCurveTo(bx, by + bh, bx + rad, by + bh);
      ctx.lineTo(bx + bw - rad, by + bh);
      ctx.quadraticCurveTo(bx + bw, by + bh, bx + bw, by + bh - rad);
      ctx.lineTo(bx + bw, by + 12);
      ctx.quadraticCurveTo(bx + bw + 2, by + 2, bx + bw + 10, by - 2);
    };

    const render = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));
      elapsed += dt;

      const s = propsRef.current;

      if (s.dropPulse !== lastDropPulse) {
        lastDropPulse = s.dropPulse;
        waveAmp = Math.min(9.5, waveAmp + 5.2);
      }

      // Compute beaker geometry centered inside canvas
      const bw = Math.min(250, Math.max(176, width * 0.56));
      const bh = Math.min(264, Math.min(bw * 1.12, Math.max(196, height * 0.56)));
      const bx = (width - bw) / 2;
      const by = Math.max(44, (height - bh) / 2 - (s.heating ? 26 : 6));
      const rad = 26;
      const hasLiquid =
        s.contents.length > 0 &&
        s.contents.some((f) => {
          const sp = getSpecies(f);
          return sp?.phase === 'aq' || sp?.phase === 'l' || sp?.category === 'water';
        });
      const fillFrac = s.contents.length === 0 ? 0.08 : hasLiquid ? Math.min(0.76, 0.36 + s.contents.length * 0.09) : 0.24;
      const liquidTopY = by + bh - bh * fillFrac;
      const floorY = by + bh - 8;

      // Reaction kinetic multiplier drives particle intensity
      const rate = s.isReacting && s.activeReaction ? s.activeReaction.rate : 0;
      const targetWave = s.isReacting
        ? 2.2 + Math.min(6.5, rate * 0.9)
        : s.heating
          ? 2.0
          : s.powerOn
            ? 1.6
            : 0.9;
      waveAmp = lerp(waveAmp, targetWave, dt * 3.0);

      // Liquid color transition
      const targetHex = computeTargetLiquidColor(s.contents, s.activeReaction, s.isReacting);
      const tRgb = hexToRgb(targetHex);
      currRgb[0] = lerp(currRgb[0], tRgb[0], dt * 2.4);
      currRgb[1] = lerp(currRgb[1], tRgb[1], dt * 2.4);
      currRgb[2] = lerp(currRgb[2], tRgb[2], dt * 2.4);

      // Sediment accumulation during precipitate reaction
      const hasPrecip = Boolean(s.activeReaction?.effects.includes('precipitate') || s.activeReaction?.effects.includes('golden_rain'));
      if (s.isReacting && hasPrecip) {
        sedimentLevel = lerp(sedimentLevel, Math.min(34, 14 + s.reactionProgress * 22), dt * 2.2);
        sedimentColor = s.activeReaction?.precipitateColor ?? '#f0f4f8';
      } else if (s.contents.length === 0) {
        sedimentLevel = lerp(sedimentLevel, 0, dt * 4);
      } else if (s.activeReaction && hasPrecip) {
        sedimentLevel = lerp(sedimentLevel, 20, dt * 1.4);
        sedimentColor = s.activeReaction?.precipitateColor ?? '#f0f4f8';
      } else {
        // Show small solid lump bed if insoluble solids are sitting in beaker
        const solidItem = s.contents
          .map((f) => getSpecies(f))
          .find((sp) => sp && sp.phase === 's');
        if (solidItem) {
          sedimentLevel = lerp(sedimentLevel, 10, dt * 2);
          sedimentColor = solidItem.color;
        } else {
          sedimentLevel = lerp(sedimentLevel, 0, dt * 2.5);
        }
      }

      // Clear canvas
      ctx.clearRect(0, 0, width, height);

      // Subtle desk horizon glow
      const halo = ctx.createRadialGradient(
        width / 2,
        by + bh * 0.6,
        bw * 0.2,
        width / 2,
        by + bh * 0.6,
        bw * 1.45
      );
      if (s.isDragOver) {
        halo.addColorStop(0, 'rgba(12, 111, 214, 0.22)');
        halo.addColorStop(0.6, 'rgba(12, 111, 214, 0.06)');
        halo.addColorStop(1, 'rgba(12, 111, 214, 0)');
      } else if (s.heating) {
        halo.addColorStop(0, 'rgba(245, 165, 92, 0.20)');
        halo.addColorStop(0.55, 'rgba(120, 175, 232, 0.08)');
        halo.addColorStop(1, 'rgba(255, 255, 255, 0)');
      } else {
        halo.addColorStop(0, 'rgba(255, 255, 255, 0.58)');
        halo.addColorStop(0.55, `rgba(${Math.round(currRgb[0])}, ${Math.round(currRgb[1])}, ${Math.round(currRgb[2])}, 0.22)`);
        halo.addColorStop(1, 'rgba(255, 255, 255, 0)');
      }
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, width, height);

      // Ground contact shadow / caustic glow
      const standY = by + bh + (s.heating ? 10 : 6);
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(width / 2, standY + 12, bw * 0.54, 14, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(22, 48, 82, 0.11)';
      ctx.fill();
      if (hasLiquid && s.contents.length > 0) {
        const caustic = ctx.createRadialGradient(width / 2, standY + 10, 6, width / 2, standY + 10, bw * 0.42);
        caustic.addColorStop(0, `rgba(${Math.round(currRgb[0])}, ${Math.round(currRgb[1])}, ${Math.round(currRgb[2])}, 0.52)`);
        caustic.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = caustic;
        ctx.fill();
      }
      ctx.restore();

      // -------------------------------------------------------------
      // ALCOHOL LAMP + TRIPOD STAND (when heating ON)
      // -------------------------------------------------------------
      if (s.heating) {
        const lampBaseY = Math.min(height - 12, by + bh + 92);
        const gauzeY = by + bh + 6;

        // Tripod legs
        ctx.strokeStyle = 'rgba(65, 82, 102, 0.65)';
        ctx.lineWidth = 3.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(bx - 12, gauzeY + 2);
        ctx.lineTo(bx - 30, lampBaseY);
        ctx.moveTo(bx + bw + 12, gauzeY + 2);
        ctx.lineTo(bx + bw + 30, lampBaseY);
        ctx.stroke();

        // Ceramic wire gauze bar
        ctx.fillStyle = 'rgba(130, 145, 162, 0.5)';
        ctx.fillRect(bx - 16, gauzeY, bw + 32, 5);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
        ctx.lineWidth = 1;
        ctx.strokeRect(bx - 16, gauzeY, bw + 32, 5);

        // Glass alcohol lamp body
        const lW = 74;
        const lH = 38;
        const lX = width / 2 - lW / 2;
        const lY = lampBaseY - lH;
        const lGrad = ctx.createLinearGradient(lX, lY, lX + lW, lY + lH);
        lGrad.addColorStop(0, 'rgba(255,255,255,0.78)');
        lGrad.addColorStop(0.5, 'rgba(218,236,252,0.52)');
        lGrad.addColorStop(1, 'rgba(255,255,255,0.7)');
        ctx.fillStyle = lGrad;
        ctx.beginPath();
        ctx.moveTo(lX + 16, lY);
        ctx.lineTo(lX + lW - 16, lY);
        ctx.quadraticCurveTo(lX + lW, lY + lH * 0.45, lX + lW - 6, lY + lH);
        ctx.lineTo(lX + 6, lY + lH);
        ctx.quadraticCurveTo(lX, lY + lH * 0.45, lX + 16, lY);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(130, 160, 194, 0.55)';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // Brass collar
        ctx.fillStyle = '#c8a66a';
        ctx.fillRect(width / 2 - 10, lY - 9, 20, 10);

        // Animated alcohol lamp flame
        const sway = Math.sin(elapsed * 14) * 3 + Math.cos(elapsed * 23) * 1.5;
        const flameH = 36 + Math.sin(elapsed * 19) * 3;
        const fx = width / 2;
        const fy = lY - 9;

        const glowGrad = ctx.createRadialGradient(fx, fy - flameH * 0.5, 4, fx, fy - flameH * 0.5, 48);
        glowGrad.addColorStop(0, 'rgba(255, 168, 66, 0.42)');
        glowGrad.addColorStop(1, 'rgba(255, 140, 40, 0)');
        ctx.fillStyle = glowGrad;
        ctx.beginPath();
        ctx.arc(fx, fy - flameH * 0.5, 48, 0, Math.PI * 2);
        ctx.fill();

        // Outer amber flame
        ctx.beginPath();
        ctx.moveTo(fx - 11, fy);
        ctx.quadraticCurveTo(fx - 14, fy - flameH * 0.45, fx + sway, fy - flameH);
        ctx.quadraticCurveTo(fx + 14, fy - flameH * 0.45, fx + 11, fy);
        ctx.closePath();
        const fGrad = ctx.createLinearGradient(fx, fy, fx, fy - flameH);
        fGrad.addColorStop(0, 'rgba(56, 132, 245, 0.9)');
        fGrad.addColorStop(0.32, 'rgba(255, 178, 64, 0.92)');
        fGrad.addColorStop(1, 'rgba(255, 232, 140, 0.7)');
        ctx.fillStyle = fGrad;
        ctx.fill();

        // Inner blue core
        ctx.beginPath();
        ctx.moveTo(fx - 5, fy);
        ctx.quadraticCurveTo(fx - 6, fy - flameH * 0.3, fx + sway * 0.4, fy - flameH * 0.52);
        ctx.quadraticCurveTo(fx + 6, fy - flameH * 0.3, fx + 5, fy);
        ctx.closePath();
        ctx.fillStyle = 'rgba(130, 198, 255, 0.85)';
        ctx.fill();
      }

      // -------------------------------------------------------------
      // SPAWN PARTICLES (scaled by reactionRate, heat, voltage)
      // -------------------------------------------------------------
      spawnAccum += dt * (s.isReacting ? 18 + rate * 14 : s.powerOn ? 14 + s.voltage * 2.2 : s.heating && s.contents.length > 0 ? 10 : 0);
      while (spawnAccum >= 1) {
        spawnAccum -= 1;
        const effects = s.activeReaction?.effects ?? [];
        const speedMult = s.isReacting ? 0.7 + rate * 0.25 : 1;

        if (s.powerOn && (!s.isReacting || effects.includes('electrolysis'))) {
          // Cathode (left, -) emits denser H2 stream (2:1 stoichiometry); Anode (right, +) emits O2 / Cl2
          const isCathode = Math.random() < 0.65;
          const ex = isCathode ? bx + bw * 0.32 : bx + bw * 0.68;
          spawn({
            kind: 'bubble',
            x: ex + (Math.random() - 0.5) * 14,
            y: liquidTopY + 18 + Math.random() * (floorY - liquidTopY - 30),
            vx: (Math.random() - 0.5) * 14,
            vy: -(48 + Math.random() * 54) * (0.7 + s.voltage * 0.08),
            r: 1.8 + Math.random() * 3.1,
            life: 0,
            maxLife: 1.4,
            color: isCathode ? '#ffffff' : (s.activeReaction?.gasColor ?? '#eef8ff'),
            alpha: 0.78,
            phase: Math.random() * Math.PI * 2,
          });
        } else if (s.isReacting && effects.includes('bubbles')) {
          spawn({
            kind: 'bubble',
            x: bx + 20 + Math.random() * (bw - 40),
            y: floorY - 8 - Math.random() * 26,
            vx: (Math.random() - 0.5) * 18,
            vy: -(52 + Math.random() * 75) * speedMult,
            r: 2.0 + Math.random() * 4.4,
            life: 0,
            maxLife: 1.8,
            color: s.activeReaction?.gasColor ?? '#f7fbff',
            alpha: 0.82,
            phase: Math.random() * Math.PI * 2,
          });
        }

        if (s.isReacting && (effects.includes('precipitate') || effects.includes('golden_rain'))) {
          const isGold = effects.includes('golden_rain');
          spawn({
            kind: isGold ? 'gold_flake' : 'precipitate',
            x: bx + 18 + Math.random() * (bw - 36),
            y: liquidTopY + 10 + Math.random() * (bh * 0.25),
            vx: (Math.random() - 0.5) * (isGold ? 24 : 18),
            vy: (isGold ? 26 : 34) + Math.random() * 28 * speedMult,
            r: isGold ? 2.4 + Math.random() * 2.2 : 1.9 + Math.random() * 3.0,
            life: 0,
            maxLife: 2.8,
            color: isGold ? '#f5c31e' : (s.activeReaction?.precipitateColor ?? '#eef2f6'),
            alpha: 0.92,
            phase: Math.random() * Math.PI * 2,
          });
        }

        if (s.isReacting && (effects.includes('spark') || effects.includes('flame'))) {
          spawn({
            kind: 'spark',
            x: bx + bw * 0.25 + Math.random() * bw * 0.5,
            y: liquidTopY + 6 + Math.random() * 14,
            vx: (Math.random() - 0.5) * 95,
            vy: -(55 + Math.random() * 110) * speedMult,
            r: 1.8 + Math.random() * 2.4,
            life: 0,
            maxLife: 0.65 + Math.random() * 0.35,
            color: Math.random() > 0.35 ? '#ffb03a' : '#ff6832',
            alpha: 1,
            phase: Math.random() * Math.PI * 2,
          });
        }

        if (
          (s.isReacting && (effects.includes('steam') || effects.includes('smoke'))) ||
          (s.heating && s.temperatureC >= 78 && s.contents.length > 0 && Math.random() < 0.45)
        ) {
          const isSmoke = Boolean(s.isReacting && effects.includes('smoke'));
          spawn({
            kind: isSmoke ? 'smoke' : 'steam',
            x: bx + 26 + Math.random() * (bw - 52),
            y: liquidTopY - 4,
            vx: (Math.random() - 0.5) * 16,
            vy: -(24 + Math.random() * 26) * (s.isReacting ? 1.15 : 0.8),
            r: 9 + Math.random() * 14,
            life: 0,
            maxLife: 1.9 + Math.random() * 0.8,
            color: isSmoke ? (s.activeReaction?.gasColor ?? '#eef2f6') : '#ffffff',
            alpha: isSmoke ? 0.42 : 0.26,
            phase: Math.random() * Math.PI * 2,
          });
        }

        if (s.heating && s.temperatureC >= 85 && s.contents.length > 0 && Math.random() < 0.4) {
          spawn({
            kind: 'bubble',
            x: bx + 22 + Math.random() * (bw - 44),
            y: floorY - 4,
            vx: (Math.random() - 0.5) * 12,
            vy: -(38 + Math.random() * 44),
            r: 1.8 + Math.random() * 2.8,
            life: 0,
            maxLife: 1.5,
            color: '#ffffff',
            alpha: 0.58,
            phase: Math.random() * Math.PI * 2,
          });
        }
      }

      // -------------------------------------------------------------
      // BACK GLASS WALL
      // -------------------------------------------------------------
      drawRoundedBottomBeaker(bx, by, bw, bh, rad);
      const bgGrad = ctx.createLinearGradient(bx, by, bx + bw, by);
      bgGrad.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
      bgGrad.addColorStop(0.22, 'rgba(232, 243, 252, 0.22)');
      bgGrad.addColorStop(0.78, 'rgba(224, 238, 250, 0.22)');
      bgGrad.addColorStop(1, 'rgba(255, 255, 255, 0.58)');
      ctx.fillStyle = bgGrad;
      ctx.fill();

      // -------------------------------------------------------------
      // CLIPPED LIQUID VOLUME + SEDIMENT + IN-LIQUID PARTICLES
      // -------------------------------------------------------------
      ctx.save();
      drawRoundedBottomBeaker(bx + 2, by + 2, bw - 4, bh - 4, rad - 2);
      ctx.clip();

      if (s.contents.length > 0 || s.powerOn) {
        // Liquid wave path
        ctx.beginPath();
        const steps = 28;
        ctx.moveTo(bx, by + bh + 4);
        ctx.lineTo(bx, liquidTopY);
        for (let i = 0; i <= steps; i++) {
          const px = bx + (bw * i) / steps;
          const wave =
            Math.sin(elapsed * (3.2 + rate * 1.4) + i * 0.45) * waveAmp +
            Math.cos(elapsed * 2.1 - i * 0.3) * (waveAmp * 0.35);
          ctx.lineTo(px, liquidTopY + wave);
        }
        ctx.lineTo(bx + bw, by + bh + 4);
        ctx.closePath();

        const r = Math.round(currRgb[0]);
        const g = Math.round(currRgb[1]);
        const b = Math.round(currRgb[2]);
        const liqGrad = ctx.createLinearGradient(bx, liquidTopY, bx, by + bh);
        liqGrad.addColorStop(0, `rgba(${Math.min(255, r + 18)}, ${Math.min(255, g + 18)}, ${Math.min(255, b + 16)}, 0.56)`);
        liqGrad.addColorStop(0.6, `rgba(${r}, ${g}, ${b}, 0.66)`);
        liqGrad.addColorStop(1, `rgba(${Math.max(0, r - 24)}, ${Math.max(0, g - 22)}, ${Math.max(0, b - 18)}, 0.78)`);
        ctx.fillStyle = liqGrad;
        ctx.fill();

        // Top specular meniscus band
        ctx.beginPath();
        for (let i = 0; i <= steps; i++) {
          const px = bx + (bw * i) / steps;
          const wave =
            Math.sin(elapsed * (3.2 + rate * 1.4) + i * 0.45) * waveAmp +
            Math.cos(elapsed * 2.1 - i * 0.3) * (waveAmp * 0.35);
          if (i === 0) ctx.moveTo(px, liquidTopY + wave);
          else ctx.lineTo(px, liquidTopY + wave);
        }
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.lineWidth = 2.2;
        ctx.stroke();

        // Precipitate sediment bed
        if (sedimentLevel > 0.6) {
          ctx.beginPath();
          ctx.moveTo(bx, by + bh);
          ctx.lineTo(bx, by + bh - sedimentLevel * 0.6);
          ctx.quadraticCurveTo(width / 2, by + bh - sedimentLevel * 1.25, bx + bw, by + bh - sedimentLevel * 0.55);
          ctx.lineTo(bx + bw, by + bh);
          ctx.closePath();
          ctx.fillStyle = sedimentColor;
          ctx.globalAlpha = 0.86;
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      }

      // Draw liquid flame glow inside beaker for combustion/alkali
      if (s.isReacting && s.activeReaction?.effects.includes('flame')) {
        const fx = width / 2 + Math.sin(elapsed * 18) * 5;
        const fy = liquidTopY + 2;
        const fh = 42 + Math.sin(elapsed * 24) * 8;
        const fl = ctx.createRadialGradient(fx, fy - 10, 4, fx, fy - 12, fh);
        fl.addColorStop(0, 'rgba(255, 232, 148, 0.92)');
        fl.addColorStop(0.45, 'rgba(255, 136, 46, 0.65)');
        fl.addColorStop(1, 'rgba(255, 100, 30, 0)');
        ctx.fillStyle = fl;
        ctx.beginPath();
        ctx.arc(fx, fy - 10, fh, 0, Math.PI * 2);
        ctx.fill();
      }

      // Electrodes lowered into beaker when DC Power ON (drawn cleanly outside clip later for polarity caps)
      if (s.powerOn) {
        const cX = bx + bw * 0.32;
        const aX = bx + bw * 0.68;
        const eTop = by - 22;
        const eBot = Math.min(floorY - 18, liquidTopY + 95);

        ctx.fillStyle = '#334252';
        ctx.fillRect(cX - 4, eTop + 14, 8, eBot - eTop - 14);
        ctx.fillRect(aX - 4, eTop + 14, 8, eBot - eTop - 14);
      }

      // Update & draw in-liquid particles
      for (let i = 0; i < MAX_PARTICLES; i++) {
        const p = pool[i];
        if (!p.active) continue;
        if (p.kind !== 'bubble' && p.kind !== 'precipitate' && p.kind !== 'gold_flake') continue;

        p.life += dt;
        if (p.life >= p.maxLife) {
          p.active = false;
          continue;
        }
        p.x += p.vx * dt + (p.kind === 'bubble' ? Math.sin(elapsed * 5 + p.phase) * 14 * dt : Math.sin(elapsed * 2 + p.phase) * 8 * dt);
        p.y += p.vy * dt;

        if (p.kind === 'bubble' && p.y <= liquidTopY + 2) {
          p.active = false;
          continue;
        }
        if ((p.kind === 'precipitate' || p.kind === 'gold_flake') && p.y >= floorY - 4) {
          p.vy = 0;
          p.vx *= 0.85;
          p.y = floorY - 4;
        }

        const fade = Math.min(1, (1 - p.life / p.maxLife) * 2.2);
        ctx.globalAlpha = p.alpha * fade;
        if (p.kind === 'bubble') {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fillStyle = p.color;
          ctx.globalAlpha = p.alpha * fade * 0.45;
          ctx.fill();
          ctx.globalAlpha = p.alpha * fade * 0.9;
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
          ctx.lineWidth = 1;
          ctx.stroke();
        } else if (p.kind === 'gold_flake') {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(elapsed * 2 + p.phase);
          ctx.fillStyle = Math.sin(elapsed * 8 + p.phase) > 0.2 ? '#ffe566' : '#dfa812';
          ctx.fillRect(-p.r, -p.r * 0.5, p.r * 2, p.r);
          ctx.restore();
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fillStyle = p.color;
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      ctx.restore();

      // Update & draw above-liquid particles (steam, smoke, spark)
      for (let i = 0; i < MAX_PARTICLES; i++) {
        const p = pool[i];
        if (!p.active) continue;
        if (p.kind !== 'steam' && p.kind !== 'smoke' && p.kind !== 'spark') continue;

        p.life += dt;
        if (p.life >= p.maxLife) {
          p.active = false;
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.kind === 'spark') p.vy += 180 * dt;
        else p.r += 11 * dt;

        const fade = Math.max(0, 1 - p.life / p.maxLife);
        ctx.globalAlpha = p.alpha * fade;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // -------------------------------------------------------------
      // FRONT GLASS HIGHLIGHTS, GRADUATIONS & BEAKER OUTLINE
      // -------------------------------------------------------------
      // Left specular streak
      const leftHighlight = ctx.createLinearGradient(bx + 12, by, bx + 28, by);
      leftHighlight.addColorStop(0, 'rgba(255,255,255,0)');
      leftHighlight.addColorStop(0.5, 'rgba(255,255,255,0.72)');
      leftHighlight.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = leftHighlight;
      ctx.fillRect(bx + 12, by + 20, 16, bh - 48);

      // Right soft rim highlight
      const rightHighlight = ctx.createLinearGradient(bx + bw - 20, by, bx + bw - 8, by);
      rightHighlight.addColorStop(0, 'rgba(255,255,255,0)');
      rightHighlight.addColorStop(0.5, 'rgba(255,255,255,0.48)');
      rightHighlight.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = rightHighlight;
      ctx.fillRect(bx + bw - 20, by + 22, 12, bh - 54);

      // Graduation marks (mL)
      ctx.font = '500 10px "IBM Plex Mono", monospace';
      ctx.fillStyle = 'rgba(42, 68, 96, 0.5)';
      ctx.textAlign = 'left';
      [50, 100, 150, 200, 250].forEach((ml, idx) => {
        const my = by + bh - 34 - idx * ((bh - 74) / 4);
        ctx.beginPath();
        ctx.moveTo(bx + bw - 28, my);
        ctx.lineTo(bx + bw - 14, my);
        ctx.strokeStyle = 'rgba(56, 86, 118, 0.38)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillText(String(ml), bx + bw - 54, my + 3);
      });

      // Outer glass stroke
      drawRoundedBottomBeaker(bx, by, bw, bh, rad);
      ctx.strokeStyle = s.isDragOver ? 'rgba(12, 111, 214, 0.85)' : 'rgba(165, 192, 222, 0.88)';
      ctx.lineWidth = s.isDragOver ? 2.6 : 2;
      ctx.stroke();

      // Inner white rim highlight
      drawRoundedBottomBeaker(bx + 2, by + 2, bw - 4, bh - 4, rad - 2);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Top rim ellipse
      ctx.beginPath();
      ctx.moveTo(bx - 10, by - 2);
      ctx.quadraticCurveTo(width / 2, by + 6, bx + bw + 10, by - 2);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Lead wires & polarity caps above beaker rim when powerOn
      if (s.powerOn) {
        const cX = bx + bw * 0.32;
        const aX = bx + bw * 0.68;
        const capY = by - 22;

        // Exposed upper electrode stems
        ctx.fillStyle = '#334252';
        ctx.fillRect(cX - 4, capY + 12, 8, 22);
        ctx.fillRect(aX - 4, capY + 12, 8, 22);

        // Leads
        ctx.strokeStyle = '#0c6fd6';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(cX, capY + 4);
        ctx.bezierCurveTo(cX, capY - 26, 28, by - 38, 0, by - 28);
        ctx.stroke();

        ctx.strokeStyle = '#d9483b';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(aX, capY + 4);
        ctx.bezierCurveTo(aX, capY - 26, width - 28, by - 38, width, by - 28);
        ctx.stroke();

        // Rounded polarity caps (-) and (+)
        ctx.fillStyle = '#0c6fd6';
        ctx.beginPath();
        ctx.roundRect(cX - 9, capY - 2, 18, 16, 5);
        ctx.fill();

        ctx.fillStyle = '#d9483b';
        ctx.beginPath();
        ctx.roundRect(aX - 9, capY - 2, 18, 16, 5);
        ctx.fill();

        ctx.font = '600 12px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffffff';
        ctx.fillText('−', cX, capY + 6.5);
        ctx.fillText('+', aX, capY + 6.5);
        ctx.textBaseline = 'alphabetic';
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      data-testid="beaker-canvas"
      className="block h-full w-full select-none"
      aria-label="实验烧杯反应视图"
    />
  );
}
