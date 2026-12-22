import { geoOrthographic, geoPath } from 'd3-geo';
import { shortCityName } from '../data/airports.js';
import { GLOBE_THEMES } from '../data/presets.js';
import {
  WORLD_BORDERS,
  WORLD_COUNTRIES,
  WORLD_GRATICULE,
  clamp,
  clampLat,
  computeTripStats,
  easeInOutCubic,
  easeOutCubic,
  easeOutQuart,
  formatDuration,
  formatMonth,
  kmToMiles,
  lerp,
  projectElevatedPoint,
  slerpCoord,
  wrapLng,
} from '../engine/geo.js';

const INTRO_DURATION = 1.85;
const FINALE_DURATION = 3.4;

const PACE_SECONDS = {
  fast: 1.75,
  balanced: 2.5,
  cinematic: 3.45,
};

// Deterministic starfield so stars never flicker across frames or exports
const STARS = (() => {
  const arr = [];
  let seed = 20260417;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 150; i++) {
    arr.push({
      x: rand(),
      y: rand(),
      r: 0.55 + rand() * 1.45,
      a: 0.22 + rand() * 0.72,
      twinkle: rand() * Math.PI * 2,
    });
  }
  return arr;
})();

export function getFlightTimeline(state) {
  const legsCount = Math.max(0, state.flights.length);
  const target = Number(state.targetDuration) || 0;
  const customSec = Number(state.secPerLeg) || 0;

  let introEnd = INTRO_DURATION;
  let finaleDur = FINALE_DURATION;
  let legDuration = PACE_SECONDS[state.pace] || PACE_SECONDS.balanced;

  if (legsCount > 0 && target > 0) {
    introEnd = clamp(target * 0.08, 0.9, INTRO_DURATION);
    finaleDur = clamp(target * 0.14, 1.8, FINALE_DURATION);
    legDuration = clamp((target - introEnd - finaleDur) / legsCount, 0.2, 5.0);
  } else if (customSec > 0) {
    legDuration = clamp(customSec, 0.2, 5.0);
    finaleDur = legDuration < 0.8 ? 2.2 : FINALE_DURATION;
  }

  const flightsEnd = introEnd + legsCount * legDuration;
  const total = legsCount === 0 ? 5 : flightsEnd + finaleDur;
  const ticks = [];
  for (let i = 0; i < legsCount; i++) {
    ticks.push((introEnd + i * legDuration) / total);
  }
  if (legsCount > 0) ticks.push(flightsEnd / total);
  return {
    introEnd,
    legDuration,
    finaleDur,
    flightsEnd,
    total,
    ticks,
  };
}

/**
 * Compute camera state (centerLng, centerLat, zoomMult) and animation phase at time t.
 */
function sampleChoreography(t, stats, timeline, userOverride) {
  const { legs } = stats;
  const { introEnd, legDuration, flightsEnd } = timeline;

  if (legs.length === 0) {
    return {
      phase: 'empty',
      centerLng: userOverride ? userOverride.lng : 40 + t * 18,
      centerLat: userOverride ? userOverride.lat : 20,
      zoom: 1,
      activeIndex: -1,
      legProgress: 0,
      completedCount: 0,
      introAlpha: 1,
      finaleAlpha: 0,
      cueKey: -1,
      cueType: null,
    };
  }

  const firstFrom = [legs[0].from.lng, legs[0].from.lat];
  const lastTo = [legs[legs.length - 1].to.lng, legs[legs.length - 1].to.lat];

  // Dynamic base zoom based on flight length so long routes breathe inside 9:16
  const zoomForKm = (km) => clamp(1.38 - (km / 14500) * 0.5, 0.88, 1.38);

  if (t < introEnd) {
    const p = clamp(t / introEnd, 0, 1);
    const e = easeInOutCubic(p);
    const startLng = wrapLng(firstFrom[0] - 42);
    const startLat = clampLat(firstFrom[1] * 0.45 + 14);
    const center = slerpCoord([startLng, startLat], firstFrom, e);
    return {
      phase: 'intro',
      centerLng: userOverride ? userOverride.lng : center[0],
      centerLat: userOverride ? userOverride.lat : clampLat(center[1]),
      zoom: lerp(0.84, zoomForKm(legs[0].km) * 0.96, e),
      activeIndex: -1,
      legProgress: 0,
      completedCount: 0,
      introAlpha: p < 0.72 ? easeOutCubic(clamp(p / 0.25, 0, 1)) : 1 - easeInOutCubic((p - 0.72) / 0.28),
      finaleAlpha: 0,
      cueKey: -1,
      cueType: null,
    };
  }

  if (t < flightsEnd) {
    const elapsed = t - introEnd;
    const rawIdx = Math.floor(elapsed / legDuration);
    const idx = clamp(rawIdx, 0, legs.length - 1);
    const localP = clamp((elapsed - idx * legDuration) / legDuration, 0, 1);

    // Split leg into short takeoff pause, smooth flight, and crisp landing settle
    const flyP = clamp((localP - 0.06) / 0.8, 0, 1);
    const easedFly = easeInOutCubic(flyP);

    const leg = legs[idx];
    const fromCoord = [leg.from.lng, leg.from.lat];
    const toCoord = [leg.to.lng, leg.to.lat];

    // If next leg starts somewhere else (open-jaw / ground transfer), smoothly transition camera
    let camCoord;
    if (localP < 0.06 && idx > 0) {
      const prevTo = [legs[idx - 1].to.lng, legs[idx - 1].to.lat];
      camCoord = slerpCoord(prevTo, fromCoord, easeOutCubic(localP / 0.06));
    } else {
      camCoord = slerpCoord(fromCoord, toCoord, easedFly);
    }

    // Subtle arc pullback at midpoint of long-haul flights
    const targetZoom = zoomForKm(leg.km);
    const midPullback = Math.sin(easedFly * Math.PI) * clamp(leg.km / 18000, 0.02, 0.22);
    const zoom = targetZoom - midPullback;

    // Gentle latitude framing tilt
    const biasLat = clampLat(camCoord[1] * 0.92 + 3);

    return {
      phase: 'flight',
      centerLng: userOverride ? userOverride.lng : camCoord[0],
      centerLat: userOverride ? userOverride.lat : biasLat,
      zoom,
      activeIndex: idx,
      legProgress: easedFly,
      localProgress: localP,
      completedCount: flyP >= 1 ? idx + 1 : idx,
      introAlpha: 0,
      finaleAlpha: 0,
      cueKey: idx,
      cueType: 'takeoff',
    };
  }

  // Finale pullback showing ALL flights around the spinning globe
  const fp = clamp((t - flightsEnd) / timeline.finaleDur, 0, 1);
  const fe = easeOutCubic(clamp(fp / 0.48, 0, 1));
  const avgCoord = computeBalancedCentroid(legs);
  const destCoord = slerpCoord(lastTo, [wrapLng(avgCoord[0] + fp * 22), clampLat(avgCoord[1] * 0.65 + 16)], fe);

  return {
    phase: 'finale',
    centerLng: userOverride ? userOverride.lng : destCoord[0],
    centerLat: userOverride ? userOverride.lat : clampLat(destCoord[1]),
    zoom: lerp(zoomForKm(legs[legs.length - 1].km), 0.92, fe),
    activeIndex: -1,
    legProgress: 1,
    completedCount: legs.length,
    introAlpha: 0,
    finaleAlpha: easeOutQuart(clamp((fp - 0.14) / 0.36, 0, 1)),
    cueKey: 9999,
    cueType: 'finale',
  };
}

/**
 * Circular mean longitude/latitude so the finale frames the user's primary travel region.
 */
function computeBalancedCentroid(legs) {
  let sx = 0;
  let sy = 0;
  let latSum = 0;
  let n = 0;
  for (const l of legs) {
    for (const p of [l.from, l.to]) {
      const r = (p.lng * Math.PI) / 180;
      sx += Math.cos(r);
      sy += Math.sin(r);
      latSum += p.lat;
      n++;
    }
  }
  if (!n) return [20, 18];
  const lng = (Math.atan2(sy, sx) * 180) / Math.PI;
  return [lng, latSum / n];
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

/**
 * Crisp vector jet plane icon pointing along +X (rotated to flight tangent).
 */
function drawJetIcon(ctx, x, y, angle, size, color, glowColor) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // Soft engine halo
  const halo = ctx.createRadialGradient(-size * 0.15, 0, 1, -size * 0.15, 0, size * 1.45);
  halo.addColorStop(0, glowColor);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(-size * 0.15, 0, size * 1.45, 0, Math.PI * 2);
  ctx.fill();

  const k = size / 16;
  ctx.scale(k, k);
  ctx.fillStyle = color;
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 8;

  ctx.beginPath();
  // Nose -> fuselage -> swept wings -> tailplane
  ctx.moveTo(15, 0);
  ctx.quadraticCurveTo(10, -2.1, 4, -2.1);
  ctx.lineTo(-4.5, -13.5);
  ctx.lineTo(-7.2, -13.5);
  ctx.lineTo(-2.2, -2.1);
  ctx.lineTo(-10, -1.7);
  ctx.lineTo(-13.2, -6.2);
  ctx.lineTo(-15.2, -6.2);
  ctx.lineTo(-13.4, 0);
  ctx.lineTo(-15.2, 6.2);
  ctx.lineTo(-13.2, 6.2);
  ctx.lineTo(-10, 1.7);
  ctx.lineTo(-2.2, 2.1);
  ctx.lineTo(-7.2, 13.5);
  ctx.lineTo(-4.5, 13.5);
  ctx.lineTo(4, 2.1);
  ctx.quadraticCurveTo(10, 2.1, 15, 0);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

/**
 * Draw a 3D elevated great-circle arc from u=0 to u=endProgress with true horizon occlusion.
 */
function drawArcSegment(ctx, leg, endProgress, cam, radius, cx, cy, style) {
  const steps = 64;
  const maxStep = Math.max(1, Math.round(steps * endProgress));
  const pts = [];

  for (let i = 0; i <= maxStep; i++) {
    const u = (i / steps);
    const coord = leg.interp(Math.min(u, endProgress));
    const alt = Math.sin(Math.min(u, endProgress) * Math.PI) * leg.arcHeight;
    pts.push(projectElevatedPoint(coord[0], coord[1], alt, cam.centerLng, cam.centerLat, radius, cx, cy));
  }

  // Also ensure exact tip at endProgress
  if (endProgress < 1 && endProgress > 0) {
    const tipCoord = leg.interp(endProgress);
    const tipAlt = Math.sin(endProgress * Math.PI) * leg.arcHeight;
    pts.push(projectElevatedPoint(tipCoord[0], tipCoord[1], tipAlt, cam.centerLng, cam.centerLat, radius, cx, cy));
  }

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (style.dash) ctx.setLineDash(style.dash);

  // Soft glow pass
  if (style.glowColor && style.glowWidth > 0) {
    ctx.beginPath();
    let drawing = false;
    for (const p of pts) {
      if (p.visible) {
        if (!drawing) {
          ctx.moveTo(p.x, p.y);
          drawing = true;
        } else {
          ctx.lineTo(p.x, p.y);
        }
      } else {
        drawing = false;
      }
    }
    ctx.strokeStyle = style.glowColor;
    ctx.lineWidth = style.glowWidth;
    ctx.stroke();
  }

  // Main stroke pass
  ctx.beginPath();
  let drawing = false;
  for (const p of pts) {
    if (p.visible) {
      if (!drawing) {
        ctx.moveTo(p.x, p.y);
        drawing = true;
      } else {
        ctx.lineTo(p.x, p.y);
      }
    } else {
      drawing = false;
    }
  }
  ctx.strokeStyle = style.color;
  ctx.lineWidth = style.width;
  ctx.stroke();
  ctx.restore();

  // Compute screen tangent at the tip for rotating the plane icon
  if (pts.length >= 2) {
    const last = pts[pts.length - 1];
    const prev = pts[Math.max(0, pts.length - 3)];
    return {
      tip: last,
      angle: Math.atan2(last.y - prev.y, last.x - prev.x),
    };
  }
  return null;
}

function drawCityLabel(ctx, pt, code, city, theme, s, alpha = 1, align = 'above') {
  if (!pt.visible || alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = clamp(alpha * pt.limbAlpha, 0, 1);

  const fontSizeCode = Math.round(24 * s);
  const fontSizeCity = Math.round(19 * s);
  const padX = 14 * s;
  const h = 39 * s;
  const gap = 8 * s;

  ctx.font = `700 ${fontSizeCode}px "JetBrains Mono", monospace`;
  const wCode = ctx.measureText(code).width;
  ctx.font = `600 ${fontSizeCity}px "Inter", sans-serif`;
  const wCity = city ? ctx.measureText(city).width : 0;
  const w = padX * 2 + wCode + (city ? gap + wCity : 0);

  const offsetY = align === 'below' ? 30 * s : -(h + 28 * s);
  let lx = pt.x - w / 2;
  let ly = pt.y + offsetY;

  // Keep label safely inside frame horizontally
  const cw = ctx.canvas.width;
  lx = clamp(lx, 26 * s, cw - w - 26 * s);

  // Subtle shadow for crisp separation on light (Polar Editorial) and dark globes
  ctx.save();
  ctx.shadowColor = theme.isDark ? 'rgba(0,0,0,0.55)' : 'rgba(20,28,38,0.22)';
  ctx.shadowBlur = 12 * s;
  ctx.shadowOffsetY = 3 * s;
  drawRoundedRect(ctx, lx, ly, w, h, 999);
  ctx.fillStyle = theme.cityLabelBg;
  ctx.fill();
  ctx.restore();

  drawRoundedRect(ctx, lx, ly, w, h, 999);
  ctx.lineWidth = (theme.isDark ? 1.6 : 2.0) * s;
  ctx.strokeStyle = theme.cityLabelBorder;
  ctx.stroke();

  ctx.textBaseline = 'middle';
  ctx.font = `700 ${fontSizeCode}px "JetBrains Mono", monospace`;
  ctx.fillStyle = theme.accent;
  ctx.fillText(code, lx + padX, ly + h / 2 + 0.5 * s);

  if (city) {
    ctx.font = `600 ${fontSizeCity}px "Inter", sans-serif`;
    ctx.fillStyle = theme.cityLabelText;
    ctx.fillText(city, lx + padX + wCode + gap, ly + h / 2 + 0.5 * s);
  }

  ctx.restore();
}

function drawAirportPulse(ctx, pt, color, s, phase = 0, big = false) {
  if (!pt.visible) return;
  ctx.save();
  ctx.globalAlpha = pt.limbAlpha;
  const baseR = (big ? 7.5 : 4.5) * s;

  if (big) {
    const pulse = (phase % 1);
    const pr = baseR + pulse * 26 * s;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pr, 0, Math.PI * 2);
    ctx.strokeStyle = color;
    ctx.globalAlpha = pt.limbAlpha * (1 - pulse) * 0.72;
    ctx.lineWidth = 2.4 * s;
    ctx.stroke();
  }

  ctx.globalAlpha = pt.limbAlpha;
  ctx.beginPath();
  ctx.arc(pt.x, pt.y, baseR, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();

  if (big) {
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, baseR * 0.45, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Main render function called for BOTH live preview and high-res video export.
 */
export function renderFlightGlobeFrame(ctx, width, height, t, state, userOverride = null) {
  const theme = GLOBE_THEMES[state.theme] || GLOBE_THEMES.midnight;
  const s = Math.min(width, height) / 1080;
  const isVertical = height > width * 1.2;
  const isWide = width > height * 1.2;

  const stats = computeTripStats(state.flights);
  const timeline = getFlightTimeline(state);
  const cam = sampleChoreography(t, stats, timeline, userOverride);

  // ── 1. Backdrop Gradient ──
  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, theme.bgTop);
  bgGrad.addColorStop(1, theme.bgBottom);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle ambient vignette / glow behind globe
  const globeCx = width / 2;
  const globeCy = isVertical ? height * 0.425 : isWide ? height * 0.51 : height * 0.47;
  const baseRadius = isVertical ? width * 0.385 : isWide ? height * 0.36 : width * 0.34;
  const radius = baseRadius * cam.zoom;

  // Starfield (dark themes only)
  if (theme.stars) {
    ctx.save();
    for (const st of STARS) {
      const tw = 0.72 + 0.28 * Math.sin(t * 2.1 + st.twinkle);
      ctx.globalAlpha = st.a * tw;
      ctx.fillStyle = theme.starColor;
      ctx.beginPath();
      ctx.arc(st.x * width, st.y * height, st.r * s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Editorial subtle radial sheen on light themes
  const ambientGrad = ctx.createRadialGradient(globeCx, globeCy, radius * 0.55, globeCx, globeCy, radius * 1.9);
  ambientGrad.addColorStop(0, theme.atmosphere);
  ambientGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = ambientGrad;
  ctx.fillRect(0, 0, width, height);

  // ── 2. Globe Sphere & Atmosphere ──
  // Soft horizon rim glow
  ctx.save();
  ctx.beginPath();
  ctx.arc(globeCx, globeCy, radius * 1.032, 0, Math.PI * 2);
  ctx.strokeStyle = theme.atmosphere;
  ctx.lineWidth = 14 * s;
  ctx.stroke();
  ctx.restore();

  // Ocean sphere radial gradient (lit from upper-left)
  const oceanGrad = ctx.createRadialGradient(
    globeCx - radius * 0.34,
    globeCy - radius * 0.34,
    radius * 0.08,
    globeCx,
    globeCy,
    radius
  );
  oceanGrad.addColorStop(0, theme.oceanCenter);
  oceanGrad.addColorStop(0.62, theme.oceanMid);
  oceanGrad.addColorStop(1, theme.oceanEdge);

  ctx.beginPath();
  ctx.arc(globeCx, globeCy, radius, 0, Math.PI * 2);
  ctx.fillStyle = oceanGrad;
  ctx.fill();

  // Clip map layers cleanly to the globe disk
  ctx.save();
  ctx.beginPath();
  ctx.arc(globeCx, globeCy, radius, 0, Math.PI * 2);
  ctx.clip();

  const projection = geoOrthographic()
    .scale(radius)
    .translate([globeCx, globeCy])
    .rotate([-cam.centerLng, -cam.centerLat, 0])
    .clipAngle(90);

  const path = geoPath(projection, ctx);

  // Graticule grid
  ctx.beginPath();
  path(WORLD_GRATICULE);
  ctx.strokeStyle = theme.graticule;
  ctx.lineWidth = 1.1 * s;
  ctx.stroke();

  // Determine visited country IDs up to current moment
  const visitedCountryIds = new Set();
  for (let i = 0; i < stats.legs.length; i++) {
    const leg = stats.legs[i];
    if (i < cam.completedCount) {
      if (leg.fromCountryId) visitedCountryIds.add(leg.fromCountryId);
      if (leg.toCountryId) visitedCountryIds.add(leg.toCountryId);
    } else if (i === cam.activeIndex) {
      if (leg.fromCountryId) visitedCountryIds.add(leg.fromCountryId);
      if (cam.legProgress > 0.92 && leg.toCountryId) visitedCountryIds.add(leg.toCountryId);
    }
  }

  // Countries fill
  for (const feature of WORLD_COUNTRIES.features) {
    const isVisited = state.highlightCountries && visitedCountryIds.has(feature.id);
    ctx.beginPath();
    path(feature);
    ctx.fillStyle = isVisited ? theme.landVisited : theme.land;
    ctx.fill();
  }

  // Country borders
  ctx.beginPath();
  path(WORLD_BORDERS);
  ctx.strokeStyle = theme.landStroke;
  ctx.lineWidth = 0.9 * s;
  ctx.stroke();

  // Crisp highlight border on visited countries
  if (state.highlightCountries && visitedCountryIds.size > 0) {
    ctx.beginPath();
    for (const feature of WORLD_COUNTRIES.features) {
      if (visitedCountryIds.has(feature.id)) path(feature);
    }
    ctx.strokeStyle = theme.landStrokeVisited;
    ctx.lineWidth = 1.25 * s;
    ctx.stroke();
  }

  // Subtle limb darkening inner shadow
  const limbShadow = ctx.createRadialGradient(globeCx, globeCy, radius * 0.72, globeCx, globeCy, radius * 1.02);
  limbShadow.addColorStop(0, 'rgba(0,0,0,0)');
  limbShadow.addColorStop(1, theme.isDark ? 'rgba(0,0,0,0.48)' : 'rgba(28,44,58,0.22)');
  ctx.fillStyle = limbShadow;
  ctx.fillRect(globeCx - radius, globeCy - radius, radius * 2, radius * 2);

  ctx.restore();

  // Crisp outer globe rim edge
  ctx.beginPath();
  ctx.arc(globeCx, globeCy, radius, 0, Math.PI * 2);
  ctx.strokeStyle = theme.isDark ? 'rgba(255,255,255,0.12)' : 'rgba(30,45,60,0.16)';
  ctx.lineWidth = 1.4 * s;
  ctx.stroke();

  // ── 3. Flight Arcs & Aircraft ──
  const completedArcCount = cam.phase === 'finale' ? stats.legs.length : Math.max(0, cam.activeIndex);
  const visitedCities = new Map();

  for (let i = 0; i < completedArcCount; i++) {
    const leg = stats.legs[i];
    drawArcSegment(ctx, leg, 1, cam, radius, globeCx, globeCy, {
      color: cam.phase === 'finale' ? theme.arcActive : theme.arcDone,
      width: (cam.phase === 'finale' ? 3.2 : 2.3) * s,
      glowColor: cam.phase === 'finale' ? theme.arcGlow : null,
      glowWidth: cam.phase === 'finale' ? 9 * s : 0,
      dash: cam.phase === 'finale' ? null : [6 * s, 6 * s],
    });
    visitedCities.set(leg.from.code, leg.from);
    visitedCities.set(leg.to.code, leg.to);
  }

  // Draw dots for already-visited airports
  for (const airport of visitedCities.values()) {
    const pt = projectElevatedPoint(airport.lng, airport.lat, 0, cam.centerLng, cam.centerLat, radius, globeCx, globeCy);
    drawAirportPulse(ctx, pt, theme.cityDot, s, 0, false);
  }

  // Draw active flight arc + jet icon + labels
  let activeLeg = null;
  if (cam.phase === 'flight' && cam.activeIndex >= 0) {
    activeLeg = stats.legs[cam.activeIndex];
    const fromPt = projectElevatedPoint(
      activeLeg.from.lng,
      activeLeg.from.lat,
      0,
      cam.centerLng,
      cam.centerLat,
      radius,
      globeCx,
      globeCy
    );
    const toPt = projectElevatedPoint(
      activeLeg.to.lng,
      activeLeg.to.lat,
      0,
      cam.centerLng,
      cam.centerLat,
      radius,
      globeCx,
      globeCy
    );

    // Subtle preview ghost path for the current leg
    drawArcSegment(ctx, activeLeg, 1, cam, radius, globeCx, globeCy, {
      color: theme.isDark ? 'rgba(255,255,255,0.12)' : 'rgba(28,31,36,0.14)',
      width: 1.5 * s,
      dash: [4 * s, 6 * s],
    });

    // Illuminated active progress trail
    const trail = drawArcSegment(ctx, activeLeg, Math.max(0.005, cam.legProgress), cam, radius, globeCx, globeCy, {
      color: theme.arcActive,
      width: 4.2 * s,
      glowColor: theme.arcGlow,
      glowWidth: 14 * s,
    });

    drawAirportPulse(ctx, fromPt, theme.cityDot, s, t * 1.4, true);
    drawAirportPulse(ctx, toPt, theme.cityDot, s, t * 1.4 + 0.5, cam.legProgress > 0.7);

    // Aircraft or glowing dot at nose of arc
    if (trail && trail.tip.visible) {
      if (state.vehicleStyle === 'dot') {
        ctx.save();
        ctx.beginPath();
        ctx.arc(trail.tip.x, trail.tip.y, 8 * s, 0, Math.PI * 2);
        ctx.fillStyle = theme.arcGlow;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(trail.tip.x, trail.tip.y, 4.5 * s, 0, Math.PI * 2);
        ctx.fillStyle = theme.plane;
        ctx.fill();
        ctx.restore();
      } else {
        drawJetIcon(ctx, trail.tip.x, trail.tip.y, trail.angle, 22 * s, theme.plane, theme.arcGlow);
      }
    }

    // Dynamic city pill labels (positioned cleanly to avoid overlap)
    if (state.showLabels) {
      const swap = fromPt.y > toPt.y;
      const fromAlpha = cam.legProgress < 0.85 ? 1 : lerp(1, 0.55, (cam.legProgress - 0.85) / 0.15);
      const toAlpha = easeOutCubic(clamp((cam.legProgress - 0.12) / 0.25, 0, 1));
      drawCityLabel(ctx, fromPt, activeLeg.from.code, shortCityName(activeLeg.from), theme, s, fromAlpha, swap ? 'below' : 'above');
      drawCityLabel(ctx, toPt, activeLeg.to.code, shortCityName(activeLeg.to), theme, s, toAlpha, swap ? 'above' : 'below');
    }
  }

  // ── 4. Top Editorial Header (Inside IG Safe Zone) ──
  const topY = isVertical ? 236 * s : isWide ? 54 * s : 72 * s;
  if (cam.phase === 'flight' || cam.phase === 'finale') {
    const headerAlpha = cam.phase === 'finale' ? 1 : 0.94;
    ctx.save();
    ctx.globalAlpha = headerAlpha;
    ctx.textAlign = 'center';

    ctx.font = `600 ${Math.round(24 * s)}px "JetBrains Mono", monospace`;
    ctx.fillStyle = theme.accent;
    ctx.fillText(state.subtitle || 'MY YEAR IN THE AIR', width / 2, topY);

    ctx.font = `700 ${Math.round(58 * s)}px "Space Grotesk", sans-serif`;
    ctx.fillStyle = theme.inkPrimary;
    ctx.fillText(state.title || '2026 WRAPPED', width / 2, topY + 58 * s);
    ctx.restore();
  }

  // ── 5. Intro Hero Title Overlay ──
  if (cam.introAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = cam.introAlpha;
    ctx.textAlign = 'center';

    // Subtle readability scrim behind text
    const scrim = ctx.createRadialGradient(globeCx, globeCy, 20 * s, globeCx, globeCy, 420 * s);
    scrim.addColorStop(0, theme.isDark ? 'rgba(6,8,12,0.58)' : 'rgba(241,237,228,0.68)');
    scrim.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, width, height);

    ctx.font = `600 ${Math.round(26 * s)}px "JetBrains Mono", monospace`;
    ctx.fillStyle = theme.accent;
    ctx.fillText(state.subtitle || 'MY YEAR IN THE AIR', width / 2, globeCy - 48 * s);

    ctx.font = `700 ${Math.round(88 * s)}px "Space Grotesk", sans-serif`;
    ctx.fillStyle = theme.inkPrimary;
    ctx.fillText(state.title || '2026 WRAPPED', width / 2, globeCy + 34 * s);

    if (state.handle) {
      ctx.font = `500 ${Math.round(28 * s)}px "JetBrains Mono", monospace`;
      ctx.fillStyle = theme.inkMuted;
      ctx.fillText(state.handle, width / 2, globeCy + 86 * s);
    }
    ctx.restore();
  }

  // ── 6. Active Leg Caption & Rolling Odometer Telemetry ──
  const useMiles = state.units === 'mi';
  const distUnit = useMiles ? 'MI' : 'KM';

  // Compute live rolling odometer totals
  let rollingKm = 0;
  let rollingHours = 0;
  let rollingFlights = 0;
  const rollingCountries = new Set();

  for (let i = 0; i < stats.legs.length; i++) {
    const leg = stats.legs[i];
    if (i < cam.completedCount) {
      rollingKm += leg.km;
      rollingHours += leg.hours;
      rollingFlights += 1;
      if (leg.from.country) rollingCountries.add(leg.from.country);
      if (leg.to.country) rollingCountries.add(leg.to.country);
    } else if (i === cam.activeIndex) {
      rollingKm += leg.km * cam.legProgress;
      rollingHours += leg.hours * cam.legProgress;
      if (leg.from.country) rollingCountries.add(leg.from.country);
      if (cam.legProgress > 0.85 && leg.to.country) rollingCountries.add(leg.to.country);
      if (cam.legProgress > 0.15) rollingFlights += 1;
    }
  }

  const displayDist = Math.round(useMiles ? kmToMiles(rollingKm) : rollingKm);

  if (cam.phase === 'flight' && activeLeg) {
    const badgeY = isVertical ? height * 0.692 : isWide ? height * 0.785 : height * 0.745;
    ctx.save();
    ctx.textAlign = 'center';

    const routeText = `${activeLeg.from.code}  →  ${activeLeg.to.code}`;
    const metaParts = [];
    if (activeLeg.date) metaParts.push(formatMonth(activeLeg.date));
    metaParts.push(`${Math.round(useMiles ? kmToMiles(activeLeg.km) : activeLeg.km).toLocaleString()} ${distUnit}`);
    if (activeLeg.note) metaParts.push(activeLeg.note);

    ctx.font = `700 ${Math.round(38 * s)}px "JetBrains Mono", monospace`;
    ctx.fillStyle = theme.inkPrimary;
    ctx.fillText(routeText, width / 2, badgeY);

    ctx.font = `500 ${Math.round(24 * s)}px "Inter", sans-serif`;
    ctx.fillStyle = theme.inkMuted;
    ctx.fillText(metaParts.join('  ·  '), width / 2, badgeY + 38 * s);

    ctx.restore();
  }

  // Odometer bar (shown during flights cleanly inside IG safe zone)
  if (cam.phase === 'flight' && state.showStats) {
    const barW = Math.min(width - 88 * s, 916 * s);
    const barH = 118 * s;
    const barX = (width - barW) / 2;
    const barY = isVertical ? height * 0.742 : height - barH - 42 * s;

    ctx.save();
    drawRoundedRect(ctx, barX, barY, barW, barH, 22 * s);
    ctx.fillStyle = theme.cardBg;
    ctx.fill();
    ctx.lineWidth = 1.6 * s;
    ctx.strokeStyle = theme.cardBorder;
    ctx.stroke();

    const cols = [
      { label: `DIST (${distUnit})`, val: displayDist.toLocaleString() },
      { label: 'FLIGHTS', val: String(rollingFlights) },
      { label: 'COUNTRIES', val: String(rollingCountries.size) },
      { label: 'AIR TIME', val: formatDuration(rollingHours) },
    ];
    const colW = barW / cols.length;
    ctx.textAlign = 'center';

    cols.forEach((c, idx) => {
      const x = barX + colW * (idx + 0.5);
      if (idx > 0) {
        ctx.strokeStyle = theme.cardBorder;
        ctx.lineWidth = 1 * s;
        ctx.beginPath();
        ctx.moveTo(barX + colW * idx, barY + 24 * s);
        ctx.lineTo(barX + colW * idx, barY + barH - 24 * s);
        ctx.stroke();
      }
      ctx.font = `700 ${Math.round(37 * s)}px "JetBrains Mono", monospace`;
      ctx.fillStyle = idx === 0 ? theme.accent : theme.inkPrimary;
      ctx.fillText(c.val, x, barY + 54 * s);

      ctx.font = `600 ${Math.round(17 * s)}px "Inter", sans-serif`;
      ctx.fillStyle = theme.isDark ? 'rgba(244,243,239,0.68)' : 'rgba(28,31,36,0.68)';
      ctx.fillText(c.label, x, barY + 89 * s);
    });

    ctx.restore();
  }

  // ── 7. Finale Shareable Summary Card (bottom stays above 0.81 IG safe zone) ──
  if (cam.phase === 'finale' && cam.finaleAlpha > 0.01) {
    const a = cam.finaleAlpha;
    const cardW = Math.min(width - 88 * s, 916 * s);
    const cardH = isWide ? 204 * s : 292 * s;
    const cardX = (width - cardW) / 2;
    const cardY = isVertical
      ? height * 0.648 + (1 - a) * 28 * s
      : height - cardH - 42 * s + (1 - a) * 24 * s;

    ctx.save();
    ctx.globalAlpha = a;

    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 26 * s);
    ctx.fillStyle = theme.cardBg;
    ctx.fill();
    ctx.lineWidth = 1.6 * s;
    ctx.strokeStyle = theme.cardBorder;
    ctx.stroke();

    const totalDisp = Math.round(useMiles ? kmToMiles(stats.totalKm) : stats.totalKm);
    ctx.textAlign = 'center';

    // Top big hero stat
    ctx.font = `600 ${Math.round(19 * s)}px "JetBrains Mono", monospace`;
    ctx.fillStyle = theme.accent;
    ctx.fillText(
      `${stats.earthLaps.toFixed(2)}× AROUND EARTH`,
      width / 2,
      cardY + 42 * s
    );

    ctx.font = `700 ${Math.round(72 * s)}px "Space Grotesk", sans-serif`;
    ctx.fillStyle = theme.inkPrimary;
    ctx.fillText(`${totalDisp.toLocaleString()} ${distUnit}`, width / 2, cardY + 114 * s);

    // Hairline divider
    ctx.strokeStyle = theme.cardBorder;
    ctx.lineWidth = 1 * s;
    ctx.beginPath();
    ctx.moveTo(cardX + 38 * s, cardY + 140 * s);
    ctx.lineTo(cardX + cardW - 38 * s, cardY + 140 * s);
    ctx.stroke();

    const subStats = [
      { k: 'FLIGHTS', v: String(stats.flightsCount) },
      { k: 'COUNTRIES', v: String(stats.countriesCount) },
      { k: 'AIR TIME', v: formatDuration(stats.totalHours) },
      {
        k: 'LONGEST',
        v: stats.longest ? `${stats.longest.from}–${stats.longest.to}` : '—',
      },
    ];
    const subW = cardW / subStats.length;
    subStats.forEach((item, idx) => {
      const sx = cardX + subW * (idx + 0.5);
      ctx.font = `700 ${Math.round(32 * s)}px "JetBrains Mono", monospace`;
      ctx.fillStyle = theme.inkPrimary;
      ctx.fillText(item.v, sx, cardY + (isWide ? 172 : 196) * s);

      ctx.font = `600 ${Math.round(17 * s)}px "Inter", sans-serif`;
      ctx.fillStyle = theme.isDark ? 'rgba(244,243,239,0.7)' : 'rgba(28,31,36,0.68)';
      ctx.fillText(item.k, sx, cardY + (isWide ? 194 : 228) * s);
    });

    if (!isWide && state.handle) {
      ctx.font = `500 ${Math.round(21 * s)}px "JetBrains Mono", monospace`;
      ctx.fillStyle = theme.inkMuted;
      ctx.fillText(state.handle, width / 2, cardY + 266 * s);
    }

    ctx.restore();
  }

  // Empty state guidance right on canvas
  if (cam.phase === 'empty') {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = `600 ${Math.round(32 * s)}px "Space Grotesk", sans-serif`;
    ctx.fillStyle = theme.inkPrimary;
    ctx.fillText('Add your first flight leg', width / 2, globeCy);
    ctx.font = `500 ${Math.round(22 * s)}px "Inter", sans-serif`;
    ctx.fillStyle = theme.inkMuted;
    ctx.fillText('Use the Routes panel to build your 2026 wrap', width / 2, globeCy + 42 * s);
    ctx.restore();
  }

  // Subtle watermark-free footer handle on flight frames
  if (cam.phase === 'flight' && state.handle) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = `500 ${Math.round(24 * s)}px "JetBrains Mono", monospace`;
    ctx.fillStyle = theme.isDark ? 'rgba(244,243,239,0.72)' : 'rgba(28,31,36,0.72)';
    const fy = isVertical ? height * 0.865 : height - 16 * s;
    ctx.fillText(state.handle, width / 2, fy);
    ctx.restore();
  }

  // Return status metadata for transport readout & audio cues
  let statusText = '2026 Intro';
  if (cam.phase === 'flight' && activeLeg) {
    statusText = `Leg ${cam.activeIndex + 1}/${stats.legs.length} · ${activeLeg.from.code} → ${activeLeg.to.code}`;
  } else if (cam.phase === 'finale') {
    statusText = 'Finale Summary Card';
  } else if (cam.phase === 'empty') {
    statusText = 'No flights yet';
  }

  return {
    duration: timeline.total,
    statusText,
    activeIndex: cam.activeIndex,
    cueKey: cam.cueKey,
    cueType: cam.cueType,
    phase: cam.phase,
  };
}
