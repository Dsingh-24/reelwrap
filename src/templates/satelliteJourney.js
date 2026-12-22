import { ROUTE_COLORS } from '../data/destinations.js';
import { drawFlag, isoFromCountry } from '../engine/flags.js';
import { clamp, distanceKm, easeInOutCubic, easeOutCubic, easeOutQuart, kmToMiles, lerp } from '../engine/geo.js';
import {
  getCountryFeatureAt,
  getLegPathCoords,
  latToWorldY,
  lngToWorldX,
  samplePolyline,
  satelliteTiles,
} from '../engine/tiles.js';

const INTRO_HOOK_DUR = 1.6;
const FINALE_DUR = 3.2;
const PACE_LEG_SEC = {
  fast: 2.1,
  balanced: 2.9,
  cinematic: 3.9,
};

export function getJourneyTimeline(state) {
  const count = Math.max(0, state.legs.length);
  const target = Number(state.targetDuration) || 0;
  const customSec = Number(state.secPerLeg) || 0;

  let introEnd = state.introPhoto?.img ? INTRO_HOOK_DUR : 0.7;
  let finaleDur = FINALE_DUR;
  let legDur = PACE_LEG_SEC[state.pace] || PACE_LEG_SEC.balanced;

  if (count > 0 && target > 0) {
    // Automatically scale intro/finale neatly on compact 15s–30s reels so the map gets most screen time
    introEnd = state.introPhoto?.img ? Math.min(INTRO_HOOK_DUR, target * 0.1) : Math.min(0.7, target * 0.04);
    finaleDur = clamp(target * 0.14, 1.6, FINALE_DUR);
    legDur = clamp((target - introEnd - finaleDur) / count, 0.18, 5.0);
  } else if (customSec > 0) {
    legDur = clamp(customSec, 0.18, 5.0);
    finaleDur = legDur < 0.8 ? 2.0 : FINALE_DUR;
  }

  const legsEnd = introEnd + count * legDur;
  const total = count === 0 ? 4.5 : legsEnd + finaleDur;
  const ticks = [];
  for (let i = 0; i < count; i++) ticks.push((introEnd + i * legDur) / total);
  if (count > 0) ticks.push(legsEnd / total);
  return { introEnd, legDur, finaleDur, legsEnd, total, ticks };
}

/**
 * Compute ideal Web Mercator zoom so a leg spans ~58% of the vertical/horizontal viewport cleanly.
 */
function zoomForLeg(from, to, mode, width, height) {
  const dist = distanceKm(from, to);
  // Short island/road hops stay close & dramatic like the viral reel; flights pull out gracefully
  if (dist < 120) return clamp(mode === 'plane' ? 8.2 : 8.7, 4, 9.8);
  if (dist < 320) return clamp(mode === 'plane' ? 7.3 : 7.6, 4, 9.2);
  if (dist < 700) return 6.6;
  if (dist < 1500) return 5.7;
  if (dist < 3000) return 4.9;
  const aspectBias = height > width ? 0 : 0.4;
  return clamp(4.1 + aspectBias, 2.8, 5.2);
}

/**
 * Compute bounding camera framing that fits ALL stops in the finale pullback.
 */
function computeFinaleCamera(legs, width, height) {
  let minLng = Infinity, maxLng = -Infinity, minLat = Infinity, maxLat = -Infinity;
  for (const l of legs) {
    for (const p of [l.from, l.to]) {
      minLng = Math.min(minLng, p.lng);
      maxLng = Math.max(maxLng, p.lng);
      minLat = Math.min(minLat, p.lat);
      maxLat = Math.max(maxLat, p.lat);
    }
  }
  const cLng = (minLng + maxLng) / 2;
  const cLat = (minLat + maxLat) / 2;

  // Estimate Web Mercator zoom to fit box inside 78% of viewport
  let z = 6.5;
  while (z > 2.0) {
    const wxSpan = Math.abs(lngToWorldX(maxLng, z) - lngToWorldX(minLng, z));
    const wySpan = Math.abs(latToWorldY(minLat, z) - latToWorldY(maxLat, z));
    if (wxSpan < width * 0.78 && wySpan < height * 0.56) break;
    z -= 0.15;
  }
  return { lng: cLng, lat: cLat, zoom: z };
}

/**
 * Project a [lng, lat] point to canvas screen coords under Web Mercator camera.
 */
function projectPoint(lng, lat, camLng, camLat, zoom, width, height) {
  const cx = lngToWorldX(camLng, zoom);
  const cy = latToWorldY(camLat, zoom);
  const px = lngToWorldX(lng, zoom);
  const py = latToWorldY(lat, zoom);
  return {
    x: width / 2 + (px - cx),
    y: height / 2 + (py - cy),
  };
}

/**
 * Draw crisp Esri World Imagery satellite tiles across the viewport with subtle cinematic grading.
 */
function drawSatelliteBackdrop(ctx, camLng, camLat, zoom, width, height) {
  // Deep ocean fallback before first tile arrives
  ctx.fillStyle = '#0d1a26';
  ctx.fillRect(0, 0, width, height);

  const iz = Math.max(2, Math.min(10, Math.round(zoom)));
  const scale = Math.pow(2, zoom - iz);
  const tilePx = 256 * scale;

  const camWx = lngToWorldX(camLng, iz);
  const camWy = latToWorldY(camLat, iz);
  const halfW = width / (2 * scale);
  const halfH = height / (2 * scale);

  const x0 = Math.floor((camWx - halfW) / 256) - 1;
  const x1 = Math.floor((camWx + halfW) / 256) + 1;
  const y0 = Math.floor((camWy - halfH) / 256) - 1;
  const y1 = Math.floor((camWy + halfH) / 256) + 1;

  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const dx = width / 2 + (tx * 256 - camWx) * scale;
      const dy = height / 2 + (ty * 256 - camWy) * scale;
      satelliteTiles.drawTile(ctx, iz, tx, ty, dx, dy, tilePx + 0.8, tilePx + 0.8);
    }
  }

  // Subtle moody contrast & dark vignette matching viral TravelBoast / Mapbox reels
  ctx.fillStyle = 'rgba(6, 12, 18, 0.22)';
  ctx.fillRect(0, 0, width, height);

  const vig = ctx.createRadialGradient(
    width / 2,
    height * 0.48,
    Math.min(width, height) * 0.22,
    width / 2,
    height * 0.5,
    Math.max(width, height) * 0.72
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(4, 8, 14, 0.52)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);
}

/**
 * Draw crisp glowing white country border + translucent tint (matches the viral Laos highlight look!).
 */
function drawCountryHighlight(ctx, feature, camLng, camLat, zoom, width, height, active = true) {
  if (!feature?.geometry) return;
  const { type, coordinates } = feature.geometry;
  const polygons = type === 'Polygon' ? [coordinates] : type === 'MultiPolygon' ? coordinates : [];

  ctx.save();
  ctx.beginPath();
  for (const poly of polygons) {
    for (const ring of poly) {
      let started = false;
      for (const coord of ring) {
        const pt = projectPoint(coord[0], coord[1], camLng, camLat, zoom, width, height);
        if (!started) {
          ctx.moveTo(pt.x, pt.y);
          started = true;
        } else {
          ctx.lineTo(pt.x, pt.y);
        }
      }
      ctx.closePath();
    }
  }
  ctx.fillStyle = active ? 'rgba(175, 190, 224, 0.22)' : 'rgba(175, 190, 224, 0.08)';
  ctx.fill('evenodd');

  ctx.strokeStyle = active ? 'rgba(255, 255, 255, 0.92)' : 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = active ? Math.max(1.8, width / 420) : 1.1;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();
}

function drawPolyline(ctx, coords, camLng, camLat, zoom, width, height, color, glow, lineW) {
  if (!coords || coords.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const trace = () => {
    ctx.beginPath();
    coords.forEach((c, i) => {
      const p = projectPoint(c[0], c[1], camLng, camLat, zoom, width, height);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
  };

  if (glow) {
    trace();
    ctx.strokeStyle = glow;
    ctx.lineWidth = lineW * 2.5;
    ctx.stroke();
  }

  // Crisp subtle white core-halo edge for legibility over forests & oceans
  trace();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.lineWidth = lineW * 1.45;
  ctx.stroke();

  trace();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineW;
  ctx.stroke();
  ctx.restore();
}

/**
 * Draw crisp 3D top-down directional transport markers rotating smoothly along route heading
 * (+X forward) with ground shadows, tinted glass, headlight cones, and boat wake.
 */
function drawVehicleMarker(ctx, mode, x, y, angle, s, routeColor) {
  ctx.save();
  ctx.translate(x, y);

  // Offset ground/altitude shadow drawn in world space so lighting stays consistent
  ctx.save();
  const shadowOffset = mode === 'plane' ? 16 * s : 5 * s;
  ctx.translate(shadowOffset * 0.65, shadowOffset);
  ctx.rotate(angle);
  ctx.fillStyle = mode === 'plane' ? 'rgba(0, 0, 0, 0.34)' : 'rgba(0, 0, 0, 0.44)';
  if (mode === 'plane') {
    const k = (29 * s) / 16;
    ctx.scale(k, k);
    ctx.beginPath();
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
  } else if (mode === 'car') {
    ctx.beginPath();
    ctx.roundRect(-24 * s, -12 * s, 48 * s, 24 * s, 8 * s);
    ctx.fill();
  } else if (mode === 'bus') {
    ctx.beginPath();
    ctx.roundRect(-34 * s, -13 * s, 68 * s, 26 * s, 7 * s);
    ctx.fill();
  } else if (mode === 'train') {
    ctx.beginPath();
    ctx.roundRect(-42 * s, -10.5 * s, 84 * s, 21 * s, 10 * s);
    ctx.fill();
  } else if (mode === 'boat') {
    ctx.beginPath();
    ctx.moveTo(30 * s, 0);
    ctx.quadraticCurveTo(14 * s, -12 * s, -22 * s, -10 * s);
    ctx.lineTo(-26 * s, 0);
    ctx.lineTo(-22 * s, 10 * s);
    ctx.quadraticCurveTo(14 * s, 12 * s, 30 * s, 0);
    ctx.fill();
  }
  ctx.restore();

  ctx.rotate(angle);

  if (mode === 'plane') {
    const k = (30 * s) / 16;
    ctx.scale(k, k);

    // Subtle shaded wings & fuselage
    const wingGrad = ctx.createLinearGradient(0, -14, 0, 14);
    wingGrad.addColorStop(0, '#dbe3ef');
    wingGrad.addColorStop(0.5, '#ffffff');
    wingGrad.addColorStop(1, '#c7d2e2');
    ctx.fillStyle = wingGrad;
    ctx.beginPath();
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

    // Twin engine pods
    ctx.fillStyle = '#9aa6b8';
    ctx.beginPath(); ctx.roundRect(-1.2, -6.4, 4.4, 2.2, 1); ctx.fill();
    ctx.beginPath(); ctx.roundRect(-1.2, 4.2, 4.4, 2.2, 1); ctx.fill();

    // Accent tailfin stripe + dark cockpit glass
    ctx.fillStyle = routeColor;
    ctx.beginPath();
    ctx.moveTo(-9.5, 0);
    ctx.lineTo(-14.6, -1.1);
    ctx.lineTo(-14.6, 1.1);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(11.6, 0);
    ctx.quadraticCurveTo(9.4, -1.35, 8.2, -1.25);
    ctx.lineTo(8.2, 1.25);
    ctx.quadraticCurveTo(9.4, 1.35, 11.6, 0);
    ctx.fill();
  } else if (mode === 'car') {
    const k = s;
    ctx.scale(k, k);

    // Subtle warm headlight beams
    const beam = ctx.createLinearGradient(20, 0, 56, 0);
    beam.addColorStop(0, 'rgba(255, 248, 205, 0.42)');
    beam.addColorStop(1, 'rgba(255, 248, 205, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(20, -10); ctx.lineTo(56, -20); ctx.lineTo(56, 20); ctx.lineTo(20, 10);
    ctx.closePath();
    ctx.fill();

    // Side wheels
    ctx.fillStyle = '#0b0f17';
    ctx.fillRect(-16, -13.5, 10, 3);
    ctx.fillRect(6, -13.5, 10, 3);
    ctx.fillRect(-16, 10.5, 10, 3);
    ctx.fillRect(6, 10.5, 10, 3);

    // Side mirrors
    ctx.fillStyle = '#e5e7eb';
    ctx.beginPath(); ctx.roundRect(4, -14.5, 4, 3, 1); ctx.fill();
    ctx.beginPath(); ctx.roundRect(4, 11.5, 4, 3, 1); ctx.fill();

    // Sculpted 3D top-down body
    const bodyGrad = ctx.createLinearGradient(0, -12, 0, 12);
    bodyGrad.addColorStop(0, '#f9fafb');
    bodyGrad.addColorStop(0.5, '#ffffff');
    bodyGrad.addColorStop(1, '#cbd5e1');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.roundRect(-24, -12, 48, 24, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Windshield & rear glass
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(10, -9.2); ctx.quadraticCurveTo(13, 0, 10, 9.2);
    ctx.lineTo(2, 8.2); ctx.lineTo(2, -8.2);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(-12, -8); ctx.lineTo(-12, 8);
    ctx.lineTo(-18, 8.5); ctx.quadraticCurveTo(-20, 0, -18, -8.5);
    ctx.closePath();
    ctx.fill();

    // Roof panel with subtle center sheen + route color racing stripe
    ctx.fillStyle = '#f1f5f9';
    ctx.beginPath();
    ctx.roundRect(-12.5, -7.8, 15, 15.6, 3);
    ctx.fill();
    ctx.fillStyle = routeColor;
    ctx.fillRect(-23.5, -1.5, 47, 3);

    // Headlights & brake lights
    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(21.5, -9.5, 2.5, 4.5);
    ctx.fillRect(21.5, 5, 2.5, 4.5);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-24, -9.2, 2, 4.5);
    ctx.fillRect(-24, 4.7, 2, 4.5);
  } else if (mode === 'bus') {
    const k = s;
    ctx.scale(k, k);

    // Headlight glow
    const beam = ctx.createLinearGradient(32, 0, 66, 0);
    beam.addColorStop(0, 'rgba(255, 248, 205, 0.36)');
    beam.addColorStop(1, 'rgba(255, 248, 205, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(32, -11); ctx.lineTo(66, -22); ctx.lineTo(66, 22); ctx.lineTo(32, 11);
    ctx.closePath();
    ctx.fill();

    // Coach body
    const busGrad = ctx.createLinearGradient(0, -13, 0, 13);
    busGrad.addColorStop(0, '#f8fafc');
    busGrad.addColorStop(0.55, '#ffffff');
    busGrad.addColorStop(1, '#cbd5e1');
    ctx.fillStyle = busGrad;
    ctx.beginPath();
    ctx.roundRect(-34, -13, 68, 26, 6.5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Route-color accent stripe down the roof edges
    ctx.fillStyle = routeColor;
    ctx.fillRect(-31, -11.5, 60, 2.6);
    ctx.fillRect(-31, 8.9, 60, 2.6);

    // Panoramic front windshield
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(23, -10.5, 8.5, 21, 3);
    ctx.fill();

    // Top-down AC units & roof hatch
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath(); ctx.roundRect(-16, -6.5, 16, 13, 2.5); ctx.fill();
    ctx.beginPath(); ctx.roundRect(6, -5.5, 11, 11, 2); ctx.fill();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1;
    ctx.strokeRect(-13, -4, 10, 8);

    // Lights
    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(32, -10, 2, 4);
    ctx.fillRect(32, 6, 2, 4);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-34, -10, 2, 4.5);
    ctx.fillRect(-34, 5.5, 2, 4.5);
  } else if (mode === 'train') {
    const k = s;
    ctx.scale(k, k);

    // High-speed sleek bullet nose body
    const trGrad = ctx.createLinearGradient(0, -10.5, 0, 10.5);
    trGrad.addColorStop(0, '#e2e8f0');
    trGrad.addColorStop(0.5, '#ffffff');
    trGrad.addColorStop(1, '#cbd5e1');
    ctx.fillStyle = trGrad;
    ctx.beginPath();
    ctx.moveTo(42, 0);
    ctx.quadraticCurveTo(36, -10.5, 18, -10.5);
    ctx.lineTo(-36, -10.5);
    ctx.quadraticCurveTo(-42, -10.5, -42, -4);
    ctx.lineTo(-42, 4);
    ctx.quadraticCurveTo(-42, 10.5, -36, 10.5);
    ctx.lineTo(18, 10.5);
    ctx.quadraticCurveTo(36, 10.5, 42, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.22)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Accent stripe + carriage seam + dark cockpit visor
    ctx.fillStyle = routeColor;
    ctx.fillRect(-38, -2.5, 58, 5);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
    ctx.fillRect(-10, -10.2, 2, 20.4);
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(31, 0);
    ctx.quadraticCurveTo(27, -6.5, 22, -6.5);
    ctx.lineTo(22, 6.5);
    ctx.quadraticCurveTo(27, 6.5, 31, 0);
    ctx.closePath();
    ctx.fill();
  } else if (mode === 'boat') {
    const k = s;
    ctx.scale(k, k);

    // Delicate white V-wake foaming in the water behind the boat
    const wakeGrad = ctx.createLinearGradient(-20, 0, -68, 0);
    wakeGrad.addColorStop(0, 'rgba(255, 255, 255, 0.62)');
    wakeGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.strokeStyle = wakeGrad;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-22, -6); ctx.lineTo(-68, -24);
    ctx.moveTo(-22, 6); ctx.lineTo(-68, 24);
    ctx.stroke();

    // Yacht / ferry hull
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(30, 0);
    ctx.quadraticCurveTo(14, -12, -22, -10);
    ctx.lineTo(-26, 0);
    ctx.lineTo(-22, 10);
    ctx.quadraticCurveTo(14, 12, 30, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.28)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Teak/slate inner deck + cabin roof + windshield
    ctx.fillStyle = routeColor;
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.quadraticCurveTo(10, -8.5, -18, -7.2);
    ctx.lineTo(-18, 7.2);
    ctx.quadraticCurveTo(10, 8.5, 22, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(-14, -6.2, 22, 12.4, 4);
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(4, -5.2, 5, 10.4, 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Draw clean flag + city pin right on the map (matches the reference reel's clean style!).
 */
function drawPlaceLabel(ctx, place, x, y, s, showFlag = true, alpha = 1, alignRight = true) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = alpha;

  const iso = place.iso || isoFromCountry(place.country);
  const flagW = showFlag ? 34 * s : 0;
  const flagH = showFlag ? 23 * s : 0;
  const gap = showFlag ? 10 * s : 0;
  const fontSize = Math.round(31 * s);

  ctx.font = `700 ${fontSize}px "Inter", system-ui, sans-serif`;
  const textW = ctx.measureText(place.city).width;
  const padX = 14 * s;
  const totalW = flagW + gap + textW;

  // Dot marker at exact coordinate
  ctx.beginPath();
  ctx.arc(x, y, 7 * s, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 8 * s;
  ctx.fill();
  ctx.shadowBlur = 0;

  // Subtle dark pill behind flag + city text for crisp legibility on bright clouds/sand
  const cw = ctx.canvas.width;
  let bx = alignRight ? x + 16 * s : x - totalW - padX * 2 - 16 * s;
  if (bx + totalW + padX * 2 > cw - 24 * s) bx = x - totalW - padX * 2 - 16 * s;
  if (bx < 24 * s) bx = 24 * s;
  const bh = 44 * s;
  const by = y - bh / 2;

  ctx.fillStyle = 'rgba(10, 14, 20, 0.56)';
  ctx.beginPath();
  ctx.roundRect(bx, by, totalW + padX * 2, bh, 12 * s);
  ctx.fill();

  if (showFlag) {
    drawFlag(ctx, iso, bx + padX, y - flagH / 2, flagW, flagH);
  }

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 6 * s;
  ctx.fillText(place.city, bx + padX + flagW + gap, y + 1 * s);
  ctx.restore();
}

/**
 * Draw bottom country stamp (e.g., flag + "Laos") cleanly above IG bottom safe zone.
 */
function drawCountryStamp(ctx, country, iso, width, height, s, alpha = 1) {
  if (!country || alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  const fontSize = Math.round(44 * s);
  ctx.font = `700 ${fontSize}px "Space Grotesk", sans-serif`;
  const textW = ctx.measureText(country).width;
  const flagW = 48 * s;
  const flagH = 33 * s;
  const gap = 16 * s;
  const totalW = flagW + gap + textW;
  const startX = (width - totalW) / 2;
  const cy = height * 0.78;

  // Soft readability shadow beneath floating stamp (no heavy box!)
  drawFlag(ctx, iso || isoFromCountry(country), startX, cy - flagH / 2, flagW, flagH);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.75)';
  ctx.shadowBlur = 18 * s;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(country, startX + flagW + gap, cy + 2 * s);
  ctx.restore();
}

/**
 * Preload satellite tiles along the entire journey so video export is razor-sharp from frame 1!
 */
export async function preloadJourneyTiles(state, width, height) {
  const promises = [];
  for (const leg of state.legs) {
    // Trigger OSRM road route fetch in parallel
    getLegPathCoords(leg);
    const z = zoomForLeg(leg.from, leg.to, leg.mode, width, height);
    const midLng = (leg.from.lng + leg.to.lng) / 2;
    const midLat = (leg.from.lat + leg.to.lat) / 2;
    promises.push(...satelliteTiles.preloadView(leg.from.lng, leg.from.lat, z, width, height));
    promises.push(...satelliteTiles.preloadView(midLng, midLat, z, width, height));
    promises.push(...satelliteTiles.preloadView(leg.to.lng, leg.to.lat, z, width, height));
  }
  if (state.legs.length > 0) {
    const fc = computeFinaleCamera(state.legs, width, height);
    promises.push(...satelliteTiles.preloadView(fc.lng, fc.lat, fc.zoom, width, height));
  }
  await Promise.race([
    Promise.all(promises),
    new Promise((r) => setTimeout(r, 4500)),
  ]);
}

/**
 * Main render function for Satellite Journey Reel.
 */
export function renderSatelliteJourneyFrame(ctx, width, height, t, state) {
  const s = Math.min(width, height) / 1080;
  const tl = getJourneyTimeline(state);
  const rc = ROUTE_COLORS.find((c) => c.id === state.routeColor) || ROUTE_COLORS[0];
  const useMiles = state.units === 'mi';
  const unitLabel = useMiles ? 'mi' : 'km';

  if (state.legs.length === 0) {
    drawSatelliteBackdrop(ctx, 92, 19, 4.3, width, height);
    ctx.textAlign = 'center';
    ctx.font = `700 ${Math.round(42 * s)}px "Space Grotesk", sans-serif`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText('Add your 2026 travel stops', width / 2, height * 0.48);
    ctx.font = `500 ${Math.round(24 * s)}px "Inter", sans-serif`;
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.fillText('Flights, trains, buses, cars & boats on a real satellite map', width / 2, height * 0.525);
    return { duration: tl.total, statusText: 'No legs yet', activeIndex: -1, cueKey: -1, cueType: null };
  }

  // Opening personal photo hook (if user added one!) or quick zooming satellite reveal
  if (t < tl.introEnd) {
    const p = clamp(t / tl.introEnd, 0, 1);
    const first = state.legs[0];
    if (state.introPhoto?.img) {
      const img = state.introPhoto.img;
      const scale = Math.max(width / img.naturalWidth, height / img.naturalHeight) * (1.02 + p * 0.08);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      ctx.drawImage(img, (width - dw) / 2, (height - dh) / 2, dw, dh);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(0, 0, width, height);
    } else {
      const z0 = zoomForLeg(first.from, first.to, first.mode, width, height);
      drawSatelliteBackdrop(ctx, first.from.lng, first.from.lat, lerp(z0 - 1.8, z0, easeInOutCubic(p)), width, height);
    }
    const fade = p > 0.72 ? 1 - (p - 0.72) / 0.28 : easeOutCubic(clamp(p / 0.28, 0, 1));
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.75)';
    ctx.shadowBlur = 22 * s;
    ctx.font = `700 ${Math.round(58 * s)}px "Space Grotesk", sans-serif`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(state.hookTitle || 'My 2026 travel wrapped', width / 2, height * 0.48);
    if (state.handle) {
      ctx.font = `500 ${Math.round(28 * s)}px "JetBrains Mono", monospace`;
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fillText(state.handle, width / 2, height * 0.53);
    }
    ctx.restore();
    return { duration: tl.total, statusText: 'Opening Hook', activeIndex: -1, cueKey: -1, cueType: null };
  }

  // Active Journey Legs
  if (t < tl.legsEnd) {
    const elapsed = t - tl.introEnd;
    const idx = clamp(Math.floor(elapsed / tl.legDur), 0, state.legs.length - 1);
    const lp = clamp((elapsed - idx * tl.legDur) / tl.legDur, 0, 1);
    const leg = state.legs[idx];
    const pathInfo = getLegPathCoords(leg);
    const coords = pathInfo.coords;
    const legKm = pathInfo.roadKm || distanceKm(leg.from, leg.to);

    // Phase split: camera flies & route draws (0..0.78), then crisp landing pause (+km pop!)
    const travelP = easeInOutCubic(clamp((lp - 0.04) / 0.74, 0, 1));
    const sample = samplePolyline(coords, travelP);

    const targetZoom = zoomForLeg(leg.from, leg.to, leg.mode, width, height);
    const prevZoom = idx > 0
      ? zoomForLeg(state.legs[idx - 1].from, state.legs[idx - 1].to, state.legs[idx - 1].mode, width, height)
      : targetZoom;
    const zoom = lerp(prevZoom, targetZoom, easeInOutCubic(clamp(lp / 0.4, 0, 1)));
    const camLng = sample.lng;
    const camLat = sample.lat;

    drawSatelliteBackdrop(ctx, camLng, camLat, zoom, width, height);

    // Highlight active & previously visited countries with crisp white border!
    if (state.showBorders) {
      const seenIds = new Set();
      for (let i = 0; i < idx; i++) {
        const pf = getCountryFeatureAt(state.legs[i].to.lat, state.legs[i].to.lng);
        if (pf && !seenIds.has(pf.id)) {
          seenIds.add(pf.id);
          drawCountryHighlight(ctx, pf, camLng, camLat, zoom, width, height, false);
        }
      }
      const curCountryFeat = getCountryFeatureAt(
        travelP > 0.55 ? leg.to.lat : leg.from.lat,
        travelP > 0.55 ? leg.to.lng : leg.from.lng
      );
      if (curCountryFeat) {
        drawCountryHighlight(ctx, curCountryFeat, camLng, camLat, zoom, width, height, true);
      }
    }

    // Completed routes stay painted cleanly in electric blue!
    const lineW = Math.max(4.5, 7.5 * s);
    for (let i = 0; i < idx; i++) {
      const prevInfo = getLegPathCoords(state.legs[i]);
      drawPolyline(ctx, prevInfo.coords, camLng, camLat, zoom, width, height, rc.color, rc.glow, lineW * 0.85);
    }

    // Active animated route polyline
    drawPolyline(ctx, sample.subCoords, camLng, camLat, zoom, width, height, rc.color, rc.glow, lineW);

    // Origin & destination place labels with crisp vector flags
    const fromPt = projectPoint(leg.from.lng, leg.from.lat, camLng, camLat, zoom, width, height);
    const toPt = projectPoint(leg.to.lng, leg.to.lat, camLng, camLat, zoom, width, height);
    drawPlaceLabel(ctx, leg.from, fromPt.x, fromPt.y, s, state.showCityFlags, lp < 0.55 ? 1 : lerp(1, 0.45, (lp - 0.55) / 0.45), true);
    drawPlaceLabel(ctx, leg.to, toPt.x, toPt.y, s, state.showCityFlags, easeOutCubic(clamp((lp - 0.42) / 0.28, 0, 1)), true);

    // Moving transport marker (rotates accurately for planes!)
    const tipPt = projectPoint(sample.lng, sample.lat, camLng, camLat, zoom, width, height);
    const prevIdx = Math.max(0, sample.subCoords.length - 2);
    const prevPt = projectPoint(sample.subCoords[prevIdx][0], sample.subCoords[prevIdx][1], camLng, camLat, zoom, width, height);
    const angle = Math.atan2(tipPt.y - prevPt.y, tipPt.x - prevPt.x);
    if (lp < 0.92) {
      drawVehicleMarker(ctx, leg.mode, tipPt.x, tipPt.y, angle, s, rc.color);
    }

    // Floating "+358 km" distance pop matching the reference reel!
    if (state.showDistancePop && lp > 0.55) {
      const popA = easeOutCubic(clamp((lp - 0.55) / 0.22, 0, 1));
      const popDist = Math.round(useMiles ? kmToMiles(legKm) : legKm);
      const midPt = projectPoint((leg.from.lng + leg.to.lng) / 2, (leg.from.lat + leg.to.lat) / 2, camLng, camLat, zoom, width, height);
      ctx.save();
      ctx.globalAlpha = popA;
      ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(0,0,0,0.8)';
      ctx.shadowBlur = 12 * s;
      ctx.font = `600 ${Math.round(32 * s)}px "Space Grotesk", sans-serif`;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`+${popDist.toLocaleString()} ${unitLabel}`, clamp(midPt.x, 140 * s, width - 140 * s), clamp(midPt.y + 42 * s, 220 * s, height * 0.68));
      ctx.restore();
    }

    // Bottom country stamp (e.g., flag + "Laos")
    if (state.showCountryStamp) {
      const curPlace = travelP > 0.48 ? leg.to : leg.from;
      drawCountryStamp(ctx, curPlace.country, curPlace.iso, width, height, s, 0.96);
    }

    return {
      duration: tl.total,
      statusText: `Stop ${idx + 1}/${state.legs.length} · ${leg.from.city} → ${leg.to.city}`,
      activeIndex: idx,
      cueKey: idx,
      cueType: 'takeoff',
    };
  }

  // Finale Zoom-Out showing the ENTIRE year's route across the satellite map!
  const fp = clamp((t - tl.legsEnd) / tl.finaleDur, 0, 1);
  const fe = easeInOutCubic(clamp(fp / 0.5, 0, 1));
  const lastLeg = state.legs[state.legs.length - 1];
  const lastZoom = zoomForLeg(lastLeg.from, lastLeg.to, lastLeg.mode, width, height);
  const fc = computeFinaleCamera(state.legs, width, height);
  const camLng = lerp(lastLeg.to.lng, fc.lng, fe);
  const camLat = lerp(lastLeg.to.lat, fc.lat, fe);
  const zoom = lerp(lastZoom, fc.zoom, fe);

  drawSatelliteBackdrop(ctx, camLng, camLat, zoom, width, height);

  // Highlight ALL visited countries
  if (state.showBorders) {
    const seen = new Set();
    for (const l of state.legs) {
      for (const p of [l.from, l.to]) {
        const f = getCountryFeatureAt(p.lat, p.lng);
        if (f && !seen.has(f.id)) {
          seen.add(f.id);
          drawCountryHighlight(ctx, f, camLng, camLat, zoom, width, height, true);
        }
      }
    }
  }

  let totalKm = 0;
  const countries = new Set();
  for (const l of state.legs) {
    const info = getLegPathCoords(l);
    totalKm += info.roadKm || distanceKm(l.from, l.to);
    if (l.from.country) countries.add(l.from.country);
    if (l.to.country) countries.add(l.to.country);
    drawPolyline(ctx, info.coords, camLng, camLat, zoom, width, height, rc.color, rc.glow, Math.max(4, 6.5 * s));
  }

  // Dots for all visited stops
  for (const l of state.legs) {
    for (const p of [l.from, l.to]) {
      const pt = projectPoint(p.lng, p.lat, camLng, camLat, zoom, width, height);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 6 * s, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    }
  }

  // Minimal floating finale summary with crisp readability pill over mountains/deserts
  const cardA = easeOutQuart(clamp((fp - 0.2) / 0.35, 0, 1));
  if (cardA > 0.02) {
    const dispTotal = Math.round(useMiles ? kmToMiles(totalKm) : totalKm);
    ctx.save();
    ctx.globalAlpha = cardA;
    ctx.textAlign = 'center';

    const topLabel = (state.hookTitle || 'MY 2026 TRAVEL WRAPPED').toUpperCase();
    ctx.font = `700 ${Math.round(24 * s)}px "JetBrains Mono", monospace`;
    const lw = ctx.measureText(topLabel).width;
    const pillW = lw + 44 * s;
    const pillH = 52 * s;
    const pillY = height * 0.125;
    ctx.fillStyle = 'rgba(8, 12, 18, 0.72)';
    ctx.beginPath();
    ctx.roundRect((width - pillW) / 2, pillY, pillW, pillH, 999);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = 1.4 * s;
    ctx.stroke();

    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(topLabel, width / 2, pillY + pillH / 2 + 1 * s);

    ctx.textBaseline = 'alphabetic';
    ctx.shadowColor = 'rgba(0,0,0,0.85)';
    ctx.shadowBlur = 22 * s;
    ctx.font = `700 ${Math.round(78 * s)}px "Space Grotesk", sans-serif`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${dispTotal.toLocaleString()} ${unitLabel}`, width / 2, height * 0.725);

    ctx.font = `600 ${Math.round(27 * s)}px "Inter", sans-serif`;
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.fillText(
      `${countries.size} countries  ·  ${state.legs.length} trips${state.handle ? '  ·  ' + state.handle : ''}`,
      width / 2,
      height * 0.775
    );
    ctx.restore();
  }

  return { duration: tl.total, statusText: 'Full 2026 Map', activeIndex: -1, cueKey: 9999, cueType: 'finale' };
}
