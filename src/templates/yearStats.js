import { GLOBE_THEMES } from '../data/presets.js';
import { clamp, easeInOutCubic, easeOutCubic, easeOutQuart } from '../engine/geo.js';

const INTRO_DUR = 1.6;
const FINALE_DUR = 2.6;
const PACE_MAP = { fast: 1.5, balanced: 2.0, cinematic: 2.6 };

export function getStatsTimeline(state) {
  const count = Math.max(0, state.items.length);
  const perCard = PACE_MAP[state.pace] || PACE_MAP.balanced;
  const total = INTRO_DUR + count * perCard + FINALE_DUR;
  const ticks = [];
  for (let i = 0; i < count; i++) ticks.push((INTRO_DUR + i * perCard) / total);
  ticks.push((INTRO_DUR + count * perCard) / total);
  return { introEnd: INTRO_DUR, perCard, cardsEnd: INTRO_DUR + count * perCard, total, ticks };
}

function drawRounded(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.closePath();
}

export function renderYearStatsFrame(ctx, width, height, t, state) {
  const theme = GLOBE_THEMES[state.theme] || GLOBE_THEMES.midnight;
  const s = Math.min(width, height) / 1080;
  const tl = getStatsTimeline(state);

  // Background
  const bg = ctx.createLinearGradient(0, 0, width * 0.4, height);
  bg.addColorStop(0, theme.bgTop);
  bg.addColorStop(1, theme.bgBottom);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural kinetic rings rotating gently
  ctx.save();
  ctx.translate(width / 2, height * 0.48);
  ctx.strokeStyle = theme.isDark ? 'rgba(255,255,255,0.045)' : 'rgba(28,31,36,0.06)';
  ctx.lineWidth = 1.5 * s;
  for (let i = 0; i < 4; i++) {
    const r = (240 + i * 115 + Math.sin(t * 0.7 + i) * 14) * s;
    ctx.beginPath();
    ctx.arc(0, 0, r, t * (i % 2 === 0 ? 0.14 : -0.1) + i, t * (i % 2 === 0 ? 0.14 : -0.1) + i + Math.PI * 1.45);
    ctx.stroke();
  }
  ctx.restore();

  // Ambient soft center glow
  const glow = ctx.createRadialGradient(width / 2, height * 0.48, 30 * s, width / 2, height * 0.48, 560 * s);
  glow.addColorStop(0, theme.atmosphere);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  ctx.textAlign = 'center';

  // Phase 1: Intro
  if (t < tl.introEnd) {
    const p = clamp(t / tl.introEnd, 0, 1);
    const enter = easeOutCubic(clamp(p / 0.35, 0, 1));
    const exit = p > 0.75 ? 1 - easeInOutCubic((p - 0.75) / 0.25) : 1;
    const alpha = enter * exit;
    const lift = (1 - enter) * 40 * s;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `600 ${Math.round(24 * s)}px "JetBrains Mono", monospace`;
    ctx.fillStyle = theme.accent;
    ctx.fillText(state.kicker || 'YEAR IN REVIEW', width / 2, height * 0.42 + lift);

    ctx.font = `700 ${Math.round(180 * s)}px "Space Grotesk", sans-serif`;
    ctx.fillStyle = theme.inkPrimary;
    ctx.fillText(state.title || '2026', width / 2, height * 0.53 + lift);

    ctx.font = `500 ${Math.round(22 * s)}px "Inter", sans-serif`;
    ctx.fillStyle = theme.inkMuted;
    ctx.fillText(state.subtitle || 'EVERY NUMBER THAT COUNTED', width / 2, height * 0.585 + lift);
    ctx.restore();

    return { duration: tl.total, statusText: 'Year Intro', activeIndex: -1, cueKey: -1, cueType: null };
  }

  // Phase 2: Rolling Stat Cards
  if (t < tl.cardsEnd && state.items.length > 0) {
    const elapsed = t - tl.introEnd;
    const idx = clamp(Math.floor(elapsed / tl.perCard), 0, state.items.length - 1);
    const lp = clamp((elapsed - idx * tl.perCard) / tl.perCard, 0, 1);
    const item = state.items[idx];

    const enter = easeOutQuart(clamp(lp / 0.28, 0, 1));
    const exit = lp > 0.8 ? 1 - easeInOutCubic((lp - 0.8) / 0.2) : 1;
    const countP = easeOutQuart(clamp(lp / 0.62, 0, 1));

    const numVal = parseFloat(String(item.value).replace(/,/g, ''));
    const isNumeric = Number.isFinite(numVal);
    const shownVal = isNumeric
      ? Math.round(numVal * countP).toLocaleString()
      : item.value;

    // Top tiny index indicator
    ctx.save();
    ctx.font = `600 ${Math.round(28 * s)}px "JetBrains Mono", monospace`;
    ctx.fillStyle = theme.isDark ? 'rgba(244,243,239,0.72)' : 'rgba(28,31,36,0.7)';
    ctx.fillText(`${state.title || '2026'}  ·  0${idx + 1} / 0${state.items.length}`, width / 2, height * 0.14);

    // Thin progress segments at top
    const segGap = 10 * s;
    const totalW = Math.min(width - 140 * s, 600 * s);
    const segW = (totalW - segGap * (state.items.length - 1)) / state.items.length;
    const startX = (width - totalW) / 2;
    for (let i = 0; i < state.items.length; i++) {
      const sx = startX + i * (segW + segGap);
      ctx.fillStyle = theme.isDark ? 'rgba(255,255,255,0.14)' : 'rgba(28,31,36,0.14)';
      drawRounded(ctx, sx, height * 0.165, segW, 6 * s, 99);
      ctx.fill();
      if (i < idx || i === idx) {
        ctx.fillStyle = theme.accent;
        const fw = i < idx ? segW : segW * lp;
        drawRounded(ctx, sx, height * 0.165, fw, 6 * s, 99);
        ctx.fill();
      }
    }
    ctx.restore();

    // Big kinetic number + label
    ctx.save();
    ctx.globalAlpha = enter * exit;
    const shiftY = (1 - enter) * 46 * s;

    ctx.font = `600 ${Math.round(32 * s)}px "JetBrains Mono", monospace`;
    ctx.fillStyle = theme.accent;
    ctx.fillText((item.label || '').toUpperCase(), width / 2, height * 0.41 + shiftY);

    ctx.font = `700 ${Math.round(Math.min(184, shownVal.length > 6 ? 128 : 178) * s)}px "Space Grotesk", sans-serif`;
    ctx.fillStyle = theme.inkPrimary;
    ctx.fillText(shownVal, width / 2, height * 0.53 + shiftY);

    if (item.unit) {
      ctx.font = `600 ${Math.round(36 * s)}px "JetBrains Mono", monospace`;
      ctx.fillStyle = theme.inkMuted;
      ctx.fillText(item.unit.toUpperCase(), width / 2, height * 0.588 + shiftY);
    }
    ctx.restore();

    if (state.handle) {
      ctx.font = `500 ${Math.round(28 * s)}px "JetBrains Mono", monospace`;
      ctx.fillStyle = theme.isDark ? 'rgba(244,243,239,0.68)' : 'rgba(28,31,36,0.68)';
      ctx.fillText(state.handle, width / 2, height * 0.785);
    }

    return {
      duration: tl.total,
      statusText: `Stat ${idx + 1}/${state.items.length} · ${item.label}`,
      activeIndex: idx,
      cueKey: idx,
      cueType: 'takeoff',
    };
  }

  // Phase 3: Summary Grid Poster
  const fp = clamp((t - tl.cardsEnd) / FINALE_DUR, 0, 1);
  const a = easeOutCubic(clamp(fp / 0.35, 0, 1));
  ctx.save();
  ctx.globalAlpha = a;

  ctx.font = `600 ${Math.round(20 * s)}px "JetBrains Mono", monospace`;
  ctx.fillStyle = theme.accent;
  ctx.fillText(state.kicker || 'YEAR IN REVIEW', width / 2, height * 0.16);

  ctx.font = `700 ${Math.round(74 * s)}px "Space Grotesk", sans-serif`;
  ctx.fillStyle = theme.inkPrimary;
  ctx.fillText(`${state.title || '2026'} WRAPPED`, width / 2, height * 0.225);

  const cardW = Math.min(width - 110 * s, 860 * s);
  const rowH = 122 * s;
  const startY = height * 0.295;
  const cardX = (width - cardW) / 2;

  state.items.slice(0, 6).forEach((item, idx) => {
    const ry = startY + idx * (rowH + 14 * s);
    drawRounded(ctx, cardX, ry, cardW, rowH, 20 * s);
    ctx.fillStyle = theme.cardBg;
    ctx.fill();
    ctx.lineWidth = 1.4 * s;
    ctx.strokeStyle = theme.cardBorder;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.font = `500 ${Math.round(25 * s)}px "Inter", sans-serif`;
    ctx.fillStyle = theme.inkMuted;
    ctx.fillText(item.label || '', cardX + 36 * s, ry + rowH / 2 + 8 * s);

    ctx.textAlign = 'right';
    const numVal = parseFloat(String(item.value).replace(/,/g, ''));
    const formatted = Number.isFinite(numVal) ? Math.round(numVal).toLocaleString() : item.value;
    ctx.font = `700 ${Math.round(44 * s)}px "JetBrains Mono", monospace`;
    ctx.fillStyle = idx === 0 ? theme.accent : theme.inkPrimary;
    ctx.fillText(`${formatted}${item.unit ? ' ' + item.unit : ''}`, cardX + cardW - 36 * s, ry + rowH / 2 + 14 * s);
  });

  if (state.handle) {
    ctx.textAlign = 'center';
    ctx.font = `500 ${Math.round(21 * s)}px "JetBrains Mono", monospace`;
    ctx.fillStyle = theme.inkMuted;
    ctx.fillText(state.handle, width / 2, height * 0.905);
  }
  ctx.restore();

  return { duration: tl.total, statusText: 'Summary Poster', activeIndex: -1, cueKey: 9999, cueType: 'finale' };
}
