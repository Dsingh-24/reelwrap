import { GLOBE_THEMES } from '../data/presets.js';
import { clamp, easeOutCubic } from '../engine/geo.js';

export function getMontageTimeline(state) {
  const bpm = clamp(Number(state.bpm) || 120, 60, 180);
  const beatDur = 60 / bpm; // seconds per beat
  const photoCount = state.photos.length;
  const introDur = 1.4;
  const outroDur = 1.8;
  const bodyDur = photoCount > 0 ? photoCount * beatDur * 1.5 : 4.5;
  const total = introDur + bodyDur + outroDur;
  const ticks = [];
  for (let i = 0; i < photoCount; i++) {
    ticks.push((introDur + i * beatDur * 1.5) / total);
  }
  return {
    introEnd: introDur,
    cutDur: beatDur * 1.5,
    bodyEnd: introDur + bodyDur,
    total,
    ticks,
  };
}

function drawCoverImage(ctx, img, w, h, zoom = 1.0, panX = 0, panY = 0) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;
  const scale = Math.max(w / iw, h / ih) * zoom;
  const dw = iw * scale;
  const dh = ih * scale;
  const dx = (w - dw) / 2 + panX;
  const dy = (h - dh) / 2 + panY;
  ctx.drawImage(img, dx, dy, dw, dh);
}

export function renderBeatMontageFrame(ctx, width, height, t, state) {
  const theme = GLOBE_THEMES[state.theme] || GLOBE_THEMES.midnight;
  const s = Math.min(width, height) / 1080;
  const tl = getMontageTimeline(state);

  ctx.fillStyle = theme.bgTop;
  ctx.fillRect(0, 0, width, height);

  // Intro title
  if (t < tl.introEnd) {
    const p = clamp(t / tl.introEnd, 0, 1);
    const a = easeOutCubic(clamp(p / 0.35, 0, 1));
    ctx.save();
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.font = `600 ${Math.round(22 * s)}px "JetBrains Mono", monospace`;
    ctx.fillStyle = theme.accent;
    ctx.fillText(state.subtitle || 'CORE MEMORIES REEL', width / 2, height * 0.45);
    ctx.font = `700 ${Math.round(78 * s)}px "Space Grotesk", sans-serif`;
    ctx.fillStyle = theme.inkPrimary;
    ctx.fillText(state.title || '2026 MOMENTS', width / 2, height * 0.525);
    ctx.restore();
    return { duration: tl.total, statusText: 'Montage Intro', activeIndex: -1, cueKey: -1, cueType: null };
  }

  // Empty photos state
  if (state.photos.length === 0) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = `600 ${Math.round(32 * s)}px "Space Grotesk", sans-serif`;
    ctx.fillStyle = theme.inkPrimary;
    ctx.fillText('Drop local photos to start', width / 2, height * 0.47);
    ctx.font = `500 ${Math.round(21 * s)}px "Inter", sans-serif`;
    ctx.fillStyle = theme.inkMuted;
    ctx.fillText('All images stay 100% private in your browser', width / 2, height * 0.515);
    ctx.restore();
    return { duration: tl.total, statusText: 'Waiting for photos', activeIndex: -1, cueKey: -1, cueType: null };
  }

  // Body beat-cut slideshow
  if (t < tl.bodyEnd) {
    const elapsed = t - tl.introEnd;
    const idx = clamp(Math.floor(elapsed / tl.cutDur), 0, state.photos.length - 1);
    const lp = clamp((elapsed - idx * tl.cutDur) / tl.cutDur, 0, 1);
    const photo = state.photos[idx];

    if (photo?.img) {
      // Alternating Ken Burns zoom in / subtle drift
      const dir = idx % 2 === 0 ? 1 : -1;
      const zoom = dir > 0 ? 1.03 + lp * 0.08 : 1.11 - lp * 0.08;
      drawCoverImage(ctx, photo.img, width, height, zoom, dir * (lp - 0.5) * 18 * s, 0);
    }

    // Subtle film vignette for rich editorial contrast
    const vig = ctx.createRadialGradient(width / 2, height / 2, width * 0.25, width / 2, height / 2, height * 0.72);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.48)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);

    // Optional flash cut on beat
    if (state.flashCuts && lp < 0.14) {
      const fa = (1 - lp / 0.14) * 0.36;
      ctx.fillStyle = `rgba(255, 250, 240, ${fa})`;
      ctx.fillRect(0, 0, width, height);
    }

    // Subtle minimal film grain lines
    if (state.filmGrain) {
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.035)';
      const seed = Math.floor(t * 24);
      for (let i = 0; i < 65; i++) {
        const gx = ((seed * 9301 + i * 49297) % 1000) / 1000 * width;
        const gy = ((seed * 2333 + i * 19231) % 1000) / 1000 * height;
        ctx.fillRect(gx, gy, 2 * s, 2 * s);
      }
      ctx.restore();
    }

    // Crisp minimal frame counter badge
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = `600 ${Math.round(20 * s)}px "JetBrains Mono", monospace`;
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.fillText(
      `${String(idx + 1).padStart(2, '0')} / ${String(state.photos.length).padStart(2, '0')}`,
      width / 2,
      height * 0.13
    );
    ctx.restore();

    return {
      duration: tl.total,
      statusText: `Shot ${idx + 1}/${state.photos.length} · ${state.bpm} BPM`,
      activeIndex: idx,
      cueKey: idx,
      cueType: 'beat',
    };
  }

  // Outro card
  const op = clamp((t - tl.bodyEnd) / (tl.total - tl.bodyEnd), 0, 1);
  const a = easeOutCubic(clamp(op / 0.4, 0, 1));
  ctx.save();
  ctx.globalAlpha = a;
  ctx.textAlign = 'center';
  ctx.font = `600 ${Math.round(22 * s)}px "JetBrains Mono", monospace`;
  ctx.fillStyle = theme.accent;
  ctx.fillText(`${state.photos.length} FRAMES`, width / 2, height * 0.44);
  ctx.font = `700 ${Math.round(68 * s)}px "Space Grotesk", sans-serif`;
  ctx.fillStyle = theme.inkPrimary;
  ctx.fillText(state.title || '2026 MOMENTS', width / 2, height * 0.515);
  if (state.handle) {
    ctx.font = `500 ${Math.round(24 * s)}px "JetBrains Mono", monospace`;
    ctx.fillStyle = theme.inkMuted;
    ctx.fillText(state.handle, width / 2, height * 0.57);
  }
  ctx.restore();

  return { duration: tl.total, statusText: 'Outro Card', activeIndex: -1, cueKey: 9999, cueType: 'finale' };
}
