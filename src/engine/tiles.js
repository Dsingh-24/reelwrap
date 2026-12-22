import { geoContains } from 'd3-geo';
import { feature } from 'topojson-client';
import countries50m from 'world-atlas/countries-50m.json';

// High-resolution Natural Earth 50m country borders for crisp satellite zooms!
export const COUNTRIES_50M = feature(countries50m, countries50m.objects.countries);

const MAX_LAT = 85.05112878;
const TILE_SIZE = 256;

// Keyless, CORS-enabled Esri World Imagery satellite tiles (Access-Control-Allow-Origin: *)
export function getSatelliteTileUrl(z, x, y) {
  return `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`;
}

export function lngToWorldX(lng, zoom) {
  return ((lng + 180) / 360) * TILE_SIZE * Math.pow(2, zoom);
}

export function latToWorldY(lat, zoom) {
  const clamped = Math.max(-MAX_LAT, Math.min(MAX_LAT, lat));
  const rad = (clamped * Math.PI) / 180;
  return ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * TILE_SIZE * Math.pow(2, zoom);
}

export function worldXToLng(wx, zoom) {
  return (wx / (TILE_SIZE * Math.pow(2, zoom))) * 360 - 180;
}

export function worldYToLat(wy, zoom) {
  const n = Math.PI - (2 * Math.PI * wy) / (TILE_SIZE * Math.pow(2, zoom));
  return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
}

/**
 * Tile pyramid cache with instant parent-tile upscaling so there are zero blank
 * flashes while flying/zooming across satellite terrain.
 */
class SatelliteTileCache {
  constructor() {
    this.images = new Map(); // key -> { img, status: 'loading' | 'ready' | 'error' }
    this.pendingCount = 0;
  }

  getOrLoad(z, x, y) {
    const n = Math.pow(2, z);
    const wx = ((x % n) + n) % n;
    if (y < 0 || y >= n) return null;
    const key = `${z}/${wx}/${y}`;
    let entry = this.images.get(key);
    if (!entry) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      entry = { img, status: 'loading' };
      this.images.set(key, entry);
      this.pendingCount++;
      img.onload = () => {
        entry.status = 'ready';
        this.pendingCount = Math.max(0, this.pendingCount - 1);
      };
      img.onerror = () => {
        entry.status = 'error';
        this.pendingCount = Math.max(0, this.pendingCount - 1);
      };
      img.src = getSatelliteTileUrl(z, wx, y);
    }
    return entry;
  }

  /**
   * Draw tile (z, x, y) into rect (dx, dy, dw, dh).
   * If still loading, draw the highest-zoom ready ancestor scaled cleanly underneath!
   */
  drawTile(ctx, z, x, y, dx, dy, dw, dh) {
    const entry = this.getOrLoad(z, x, y);
    if (entry && entry.status === 'ready') {
      ctx.drawImage(entry.img, dx, dy, dw, dh);
      return true;
    }

    // Fallback to nearest loaded parent tile
    for (let pz = z - 1; pz >= 1; pz--) {
      const diff = z - pz;
      const scale = Math.pow(2, diff);
      const px = Math.floor(x / scale);
      const py = Math.floor(y / scale);
      const pEntry = this.images.get(`${pz}/${((px % Math.pow(2, pz)) + Math.pow(2, pz)) % Math.pow(2, pz)}/${py}`);
      if (pEntry && pEntry.status === 'ready') {
        const subW = TILE_SIZE / scale;
        const sx = (x - px * scale) * subW;
        const sy = (y - py * scale) * subW;
        ctx.drawImage(pEntry.img, sx, sy, subW, subW, dx, dy, dw, dh);
        return true;
      }
    }
    return false;
  }

  /**
   * Preload all tiles visible inside a bounding viewport at integer zoom.
   */
  preloadView(centerLng, centerLat, zoom, width, height) {
    const iz = Math.max(2, Math.min(10, Math.round(zoom)));
    const scale = Math.pow(2, zoom - iz);
    const tilePx = TILE_SIZE * scale;
    const cx = lngToWorldX(centerLng, iz);
    const cy = latToWorldY(centerLat, iz);
    const halfW = width / (2 * scale);
    const halfH = height / (2 * scale);
    const x0 = Math.floor((cx - halfW) / TILE_SIZE);
    const x1 = Math.floor((cx + halfW) / TILE_SIZE);
    const y0 = Math.floor((cy - halfH) / TILE_SIZE);
    const y1 = Math.floor((cy + halfH) / TILE_SIZE);
    const promises = [];
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const e = this.getOrLoad(iz, tx, ty);
        if (e && e.status === 'loading') {
          promises.push(
            new Promise((resolve) => {
              e.img.addEventListener('load', resolve, { once: true });
              e.img.addEventListener('error', resolve, { once: true });
              setTimeout(resolve, 4000);
            })
          );
        }
      }
    }
    return promises;
  }
}

export const satelliteTiles = new SatelliteTileCache();

// ── High-Resolution Country Hit Testing (50m borders) ──
const country50mCache = new Map();

export function getCountryFeatureAt(lat, lng) {
  const key = `${lat.toFixed(2)},${lng.toFixed(2)}`;
  if (country50mCache.has(key)) return country50mCache.get(key);
  let found = null;
  for (const f of COUNTRIES_50M.features) {
    if (geoContains(f, [lng, lat])) {
      found = f;
      break;
    }
  }
  country50mCache.set(key, found);
  return found;
}

// ── Real Road Geometry via Free Keyless OSRM (with graceful fallback) ──
const roadCache = new Map();
const roadInflight = new Set();
const roadListeners = new Set();

export function onRoadRouteLoaded(cb) {
  roadListeners.add(cb);
  return () => roadListeners.delete(cb);
}

function makeOrganicCurve(from, to, mode = 'plane', segments = 48) {
  const pts = [];
  const dLng = to.lng - from.lng;
  const dLat = to.lat - from.lat;
  const dist = Math.hypot(dLng, dLat);

  // Subtle lateral bend so flight/boat routes feel cinematic and natural
  const bendFactor = mode === 'plane' ? 0.16 : mode === 'boat' ? 0.09 : 0.05;
  const nx = dist > 0.001 ? -dLat / dist : 0;
  const ny = dist > 0.001 ? dLng / dist : 0;
  const bend = dist * bendFactor;

  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const arc = Math.sin(u * Math.PI) * bend;
    pts.push([from.lng + dLng * u + nx * arc, from.lat + dLat * u + ny * arc]);
  }
  return pts;
}

/**
 * Returns real OSRM road polyline if fetched for ground routes, otherwise smooth organic curve.
 * Automatically kicks off background fetch for car/bus/train legs.
 */
export function getLegPathCoords(leg) {
  const mode = leg.mode || 'plane';
  const key = `${mode}:${leg.from.lng.toFixed(3)},${leg.from.lat.toFixed(3)}>${leg.to.lng.toFixed(3)},${leg.to.lat.toFixed(3)}`;

  if (roadCache.has(key)) {
    return roadCache.get(key);
  }

  // Trigger async real highway fetch for driving/bus/train routes
  if ((mode === 'car' || mode === 'bus' || mode === 'train') && !roadInflight.has(key)) {
    roadInflight.add(key);
    fetch(
      `https://router.project-osrm.org/route/v1/driving/${leg.from.lng},${leg.from.lat};${leg.to.lng},${leg.to.lat}?overview=simplified&geometries=geojson`
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const coords = data?.routes?.[0]?.geometry?.coordinates;
        if (Array.isArray(coords) && coords.length >= 2) {
          roadCache.set(key, {
            coords,
            roadKm: data.routes[0].distance ? data.routes[0].distance / 1000 : null,
          });
          roadListeners.forEach((fn) => fn());
        }
      })
      .catch(() => {})
      .finally(() => roadInflight.delete(key));
  }

  return { coords: makeOrganicCurve(leg.from, leg.to, mode), roadKm: null };
}

/**
 * Sample a polyline [lng, lat][] at normalized arc-length progress u in [0, 1].
 */
export function samplePolyline(coords, u) {
  if (!coords || coords.length === 0) return { lng: 0, lat: 0, index: 0, subCoords: [] };
  if (coords.length === 1 || u <= 0) return { lng: coords[0][0], lat: coords[0][1], index: 0, subCoords: [coords[0]] };
  if (u >= 1) {
    const last = coords[coords.length - 1];
    return { lng: last[0], lat: last[1], index: coords.length - 1, subCoords: coords };
  }

  const cum = [0];
  let total = 0;
  for (let i = 1; i < coords.length; i++) {
    total += Math.hypot(coords[i][0] - coords[i - 1][0], coords[i][1] - coords[i - 1][1]);
    cum.push(total);
  }
  const target = total * u;
  let i = 1;
  while (i < cum.length && cum[i] < target) i++;
  const prevLen = cum[i - 1];
  const segLen = Math.max(1e-9, cum[i] - prevLen);
  const f = (target - prevLen) / segLen;
  const lng = coords[i - 1][0] + (coords[i][0] - coords[i - 1][0]) * f;
  const lat = coords[i - 1][1] + (coords[i][1] - coords[i - 1][1]) * f;

  return {
    lng,
    lat,
    index: i,
    subCoords: [...coords.slice(0, i), [lng, lat]],
  };
}
