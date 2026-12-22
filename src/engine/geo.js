import { geoContains, geoDistance, geoGraticule10, geoInterpolate } from 'd3-geo';
import { feature, mesh } from 'topojson-client';
import countriesAtlas from 'world-atlas/countries-110m.json';

const EARTH_RADIUS_KM = 6371;
const EARTH_CIRCUMFERENCE_KM = 40075;
const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

// Pre-decoded Natural Earth geometry (zero runtime network requests!)
export const WORLD_COUNTRIES = feature(countriesAtlas, countriesAtlas.objects.countries);
export const WORLD_BORDERS = mesh(
  countriesAtlas,
  countriesAtlas.objects.countries,
  (a, b) => a !== b
);
export const WORLD_GRATICULE = geoGraticule10();

const countryIdCache = new Map();

/**
 * Find the Natural Earth country feature ID for a given [lng, lat] point.
 * Cached so per-frame lookups cost virtually nothing.
 */
export function getCountryIdAt(lat, lng) {
  const key = `${lat.toFixed(2)},${lng.toFixed(2)}`;
  if (countryIdCache.has(key)) return countryIdCache.get(key);
  let found = null;
  for (const f of WORLD_COUNTRIES.features) {
    if (geoContains(f, [lng, lat])) {
      found = f.id;
      break;
    }
  }
  countryIdCache.set(key, found);
  return found;
}

/**
 * Great-circle distance in km between two airport-like objects {lat, lng}.
 */
export function distanceKm(a, b) {
  return geoDistance([a.lng, a.lat], [b.lng, b.lat]) * EARTH_RADIUS_KM;
}

export function kmToMiles(km) {
  return km * 0.621371;
}

export function earthLaps(km) {
  return km / EARTH_CIRCUMFERENCE_KM;
}

/**
 * Realistic cruise-time estimate in hours (including climb/descent overhead).
 */
export function estimateFlightHours(km) {
  if (km <= 10) return 0;
  return 0.48 + km / 835;
}

export function formatDuration(hours) {
  const totalMins = Math.round(hours * 60);
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export function formatMonth(ym) {
  if (!ym) return '';
  const match = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(ym.trim());
  if (!match) return ym.toUpperCase();
  const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  const mIdx = Math.max(0, Math.min(11, parseInt(match[2], 10) - 1));
  return match[3] ? `${match[3]} ${months[mIdx]} ${match[1]}` : `${months[mIdx]} ${match[1]}`;
}

export function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

export function easeOutQuart(t) {
  return 1 - Math.pow(1 - t, 4);
}

export function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

/**
 * Smooth spherical interpolation between two [lng, lat] points using d3-geo.
 */
export function slerpCoord(a, b, t) {
  if (Math.abs(a[0] - b[0]) < 1e-4 && Math.abs(a[1] - b[1]) < 1e-4) {
    return [a[0], a[1]];
  }
  return geoInterpolate(a, b)(clamp(t, 0, 1));
}

/**
 * Convert [lng, lat] to unit sphere vector (matching d3-geo orthographic convention).
 * X points right (east of center lon), Y points north, Z points toward viewer at (0, 0).
 */
export function projectElevatedPoint(lng, lat, alt, centerLng, centerLat, radius, cx, cy) {
  const lam = (lng - centerLng) * DEG2RAD;
  const phi = lat * DEG2RAD;
  const phi0 = centerLat * DEG2RAD;

  const cosPhi = Math.cos(phi);
  const sinPhi = Math.sin(phi);
  const cosPhi0 = Math.cos(phi0);
  const sinPhi0 = Math.sin(phi0);
  const cosLam = Math.cos(lam);
  const sinLam = Math.sin(lam);

  // Camera-space unit vector
  const vx = cosPhi * sinLam;
  const vy = cosPhi0 * sinPhi - sinPhi0 * cosPhi * cosLam;
  const vz = sinPhi0 * sinPhi + cosPhi0 * cosPhi * cosLam;

  const r = 1 + alt;
  // True 3D spherical occlusion: behind planet if behind tangent plane AND inside disk radius 1
  const behindSphere = vz < 0 && vx * vx * r * r + vy * vy * r * r < 1.0;

  return {
    x: cx + vx * r * radius,
    y: cy - vy * r * radius,
    z: vz,
    visible: !behindSphere,
    // Soft fade near the horizon limb
    limbAlpha: clamp((vz + 0.14) / 0.3, 0, 1),
  };
}

/**
 * Build rich summary statistics for a list of flights.
 */
export function computeTripStats(flights) {
  let totalKm = 0;
  let totalHours = 0;
  const countries = new Set();
  const cities = new Set();
  const hubCounts = new Map();
  let longest = null;

  const legs = flights.map((f) => {
    const km = distanceKm(f.from, f.to);
    const hours = estimateFlightHours(km);
    const fromCountryId = getCountryIdAt(f.from.lat, f.from.lng);
    const toCountryId = getCountryIdAt(f.to.lat, f.to.lng);
    if (f.from.country) countries.add(f.from.country);
    if (f.to.country) countries.add(f.to.country);
    if (f.from.code) {
      cities.add(f.from.code);
      hubCounts.set(f.from.code, (hubCounts.get(f.from.code) || 0) + 1);
    }
    if (f.to.code) {
      cities.add(f.to.code);
      hubCounts.set(f.to.code, (hubCounts.get(f.to.code) || 0) + 1);
    }
    totalKm += km;
    totalHours += hours;
    if (!longest || km > longest.km) {
      longest = { from: f.from.code, to: f.to.code, km };
    }
    return {
      ...f,
      km,
      hours,
      fromCountryId,
      toCountryId,
      interp: geoInterpolate([f.from.lng, f.from.lat], [f.to.lng, f.to.lat]),
      arcHeight: clamp(0.055 + (km / 14000) * 0.34, 0.06, 0.42),
    };
  });

  let topHub = null;
  let topHubCount = 0;
  for (const [code, count] of hubCounts.entries()) {
    if (count > topHubCount) {
      topHub = code;
      topHubCount = count;
    }
  }

  return {
    legs,
    totalKm,
    totalHours,
    flightsCount: legs.length,
    countriesCount: countries.size,
    citiesCount: cities.size,
    earthLaps: earthLaps(totalKm),
    longest,
    topHub,
    topHubCount,
  };
}

/**
 * Clamp latitude gently so polar poles never flip wildly during globe drags.
 */
export function clampLat(lat) {
  return clamp(lat, -78, 78);
}

/**
 * Normalize longitude delta to [-180, 180].
 */
export function wrapLng(lng) {
  let x = lng;
  while (x > 180) x -= 360;
  while (x < -180) x += 360;
  return x;
}

export { RAD2DEG, DEG2RAD };
