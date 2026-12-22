import exifr from 'exifr';
import { DESTINATIONS } from '../data/destinations.js';
import { distanceKm } from './geo.js';
import { getCountryFeatureAt } from './tiles.js';

let offlineCitiesPromise = null;
let offlineCities = null;

// ISO-2 -> Country display name fallback (covers most travel countries cleanly)
const ISO_TO_COUNTRY = {
  IN: 'India', TH: 'Thailand', LA: 'Laos', VN: 'Vietnam', KH: 'Cambodia',
  ID: 'Indonesia', JP: 'Japan', KR: 'South Korea', SG: 'Singapore',
  MY: 'Malaysia', NP: 'Nepal', LK: 'Sri Lanka', MV: 'Maldives',
  AE: 'United Arab Emirates', QA: 'Qatar', OM: 'Oman', SA: 'Saudi Arabia',
  TR: 'Turkey', GE: 'Georgia', AZ: 'Azerbaijan', UZ: 'Uzbekistan',
  KZ: 'Kazakhstan', CN: 'China', HK: 'Hong Kong', TW: 'Taiwan',
  PH: 'Philippines', AU: 'Australia', NZ: 'New Zealand', FJ: 'Fiji',
  GB: 'United Kingdom', IE: 'Ireland', FR: 'France', ES: 'Spain',
  PT: 'Portugal', IT: 'Italy', DE: 'Germany', CH: 'Switzerland',
  AT: 'Austria', NL: 'Netherlands', BE: 'Belgium', CZ: 'Czechia',
  HU: 'Hungary', PL: 'Poland', GR: 'Greece', HR: 'Croatia',
  NO: 'Norway', SE: 'Sweden', FI: 'Finland', DK: 'Denmark',
  IS: 'Iceland', RO: 'Romania', BG: 'Bulgaria', EG: 'Egypt',
  MA: 'Morocco', KE: 'Kenya', TZ: 'Tanzania', ZA: 'South Africa',
  MU: 'Mauritius', SC: 'Seychelles', US: 'United States', CA: 'Canada',
  MX: 'Mexico', CR: 'Costa Rica', PA: 'Panama', CO: 'Colombia',
  PE: 'Peru', EC: 'Ecuador', CL: 'Chile', AR: 'Argentina',
  BR: 'Brazil', UY: 'Uruguay', BT: 'Bhutan', BD: 'Bangladesh',
  PK: 'Pakistan',
};

/**
 * Lazy-load compact offline 19,645-city database (~215 KB gzipped) for 100% private,
 * zero-rate-limit reverse geocoding right inside the browser.
 */
export async function ensureOfflineCities() {
  if (offlineCities) return offlineCities;
  if (!offlineCitiesPromise) {
    offlineCitiesPromise = fetch('/cities.json')
      .then((r) => (r.ok ? r.json() : []))
      .then((arr) => {
        offlineCities = Array.isArray(arr) ? arr : [];
        return offlineCities;
      })
      .catch(() => {
        offlineCities = [];
        return offlineCities;
      });
  }
  return offlineCitiesPromise;
}

/**
 * Resolve any (lat, lng) to the nearest city + country + ISO code offline.
 * Prioritizes iconic travel hubs in DESTINATIONS within 35 km (e.g., Khao Sok, Hoi An, Houayxay).
 */
export function resolveNearestCity(lat, lng) {
  let bestDest = null;
  let bestDestKm = Infinity;
  for (const d of DESTINATIONS) {
    const km = distanceKm({ lat, lng }, d);
    if (km < bestDestKm) {
      bestDestKm = km;
      bestDest = d;
    }
  }
  if (bestDest && bestDestKm <= 35) {
    return {
      code: bestDest.code,
      city: bestDest.city,
      country: bestDest.country,
      iso: bestDest.iso,
      lat,
      lng,
    };
  }

  let bestCity = null;
  let bestCityDist = Infinity;
  if (offlineCities && offlineCities.length > 0) {
    const cosLat = Math.cos((lat * Math.PI) / 180);
    for (let i = 0; i < offlineCities.length; i++) {
      const c = offlineCities[i];
      const dLat = c[2] - lat;
      if (Math.abs(dLat) > 2.5) continue; // fast bounding box skip
      const dLng = (c[3] - lng) * cosLat;
      const d2 = dLat * dLat + dLng * dLng;
      if (d2 < bestCityDist) {
        bestCityDist = d2;
        bestCity = c;
      }
    }
  }

  if (bestCity) {
    const name = bestCity[0];
    const iso = bestCity[1];
    const feat = getCountryFeatureAt(lat, lng);
    const country = ISO_TO_COUNTRY[iso] || feat?.properties?.name || iso;
    return {
      code: name.slice(0, 3).toUpperCase(),
      city: name,
      country,
      iso,
      lat,
      lng,
    };
  }

  // Fallback to closest curated destination or country polygon name
  if (bestDest && bestDestKm <= 160) {
    return {
      code: bestDest.code,
      city: bestDest.city,
      country: bestDest.country,
      iso: bestDest.iso,
      lat,
      lng,
    };
  }

  const feat = getCountryFeatureAt(lat, lng);
  const country = feat?.properties?.name || 'Stop';
  return {
    code: country.slice(0, 3).toUpperCase(),
    city: country,
    country,
    iso: '',
    lat,
    lng,
  };
}

/**
 * Parse Google Maps coordinate formats:
 *  - "28.5562°, 77.1000°"
 *  - "geo:28.5562,77.1000"
 *  - { latitudeE7: 285562000, longitudeE7: 771000000 }
 */
function parseLatLng(val) {
  if (!val) return null;
  if (typeof val === 'object') {
    if (typeof val.latitudeE7 === 'number' && typeof val.longitudeE7 === 'number') {
      return { lat: val.latitudeE7 / 1e7, lng: val.longitudeE7 / 1e7 };
    }
    if (typeof val.lat === 'number' && typeof val.lng === 'number') {
      return { lat: val.lat, lng: val.lng };
    }
    if (val.latLng) return parseLatLng(val.latLng);
    return null;
  }
  if (typeof val === 'string') {
    const cleaned = val.replace(/^geo:/i, '').replace(/°/g, '').trim();
    const parts = cleaned.split(',').map((s) => parseFloat(s.trim()));
    if (parts.length >= 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
      return { lat: parts[0], lng: parts[1] };
    }
  }
  return null;
}

function mapGoogleMode(rawType, km, durationHours) {
  const t = String(rawType || '').toUpperCase();
  if (t.includes('FLY') || t.includes('AIR')) return 'plane';
  if (t.includes('FERRY') || t.includes('BOAT') || t.includes('SHIP')) return 'boat';
  if (t.includes('TRAIN') || t.includes('SUBWAY') || t.includes('RAIL') || t.includes('TRAM')) return 'train';
  if (t.includes('BUS')) return 'bus';
  if (t.includes('VEHICLE') || t.includes('DRIVE') || t.includes('CAR') || t.includes('TAXI') || t.includes('MOTORCYCLE')) {
    // Google occasionally mislabels fast flights or short hops
    if (durationHours > 0 && km / durationHours > 260) return 'plane';
    return 'car';
  }
  if (km > 900 || (durationHours > 0 && km / durationHours > 260)) return 'plane';
  return 'car';
}

function toMonthLabel(dateObj) {
  if (!dateObj || Number.isNaN(dateObj.getTime())) return '';
  return `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}`;
}

/**
 * Parse one or more Google Maps Timeline JSON files (supports modern mobile export
 * `semanticSegments`, legacy Takeout `timelineObjects`, and legacy `Records.json`).
 * Returns normalized chronological event list + available years.
 */
export async function parseGoogleTimelineFiles(files) {
  await ensureOfflineCities();
  const events = [];
  let detectedFormat = 'unknown';

  for (const file of Array.from(files)) {
    const text = await file.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch {
      continue;
    }

    // Format A: Modern Android / iOS on-device export (semanticSegments)
    if (Array.isArray(json.semanticSegments)) {
      detectedFormat = 'On-Device Timeline (semanticSegments)';
      for (const seg of json.semanticSegments) {
        const start = seg.startTime ? new Date(seg.startTime) : null;
        const end = seg.endTime ? new Date(seg.endTime) : null;
        const durHours =
          start && end && !Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime())
            ? Math.max(0, (end - start) / 3_600_000)
            : 0;

        if (seg.activity) {
          const fromPt = parseLatLng(seg.activity.start);
          const toPt = parseLatLng(seg.activity.end);
          if (fromPt && toPt) {
            const km = seg.activity.distanceMeters
              ? seg.activity.distanceMeters / 1000
              : distanceKm(fromPt, toPt);
            events.push({
              kind: 'move',
              from: fromPt,
              to: toPt,
              km,
              time: start,
              year: start && !Number.isNaN(start.getTime()) ? start.getFullYear() : null,
              mode: mapGoogleMode(seg.activity.topCandidate?.type, km, durHours),
            });
          }
        } else if (seg.visit?.topCandidate?.placeLocation) {
          const pt = parseLatLng(seg.visit.topCandidate.placeLocation);
          if (pt) {
            events.push({
              kind: 'visit',
              pt,
              time: start,
              year: start && !Number.isNaN(start.getTime()) ? start.getFullYear() : null,
            });
          }
        }
      }
      continue;
    }

    // Format B: Legacy Google Takeout Semantic Location History (timelineObjects)
    if (Array.isArray(json.timelineObjects)) {
      detectedFormat = 'Legacy Takeout Semantic History';
      for (const obj of json.timelineObjects) {
        if (obj.activitySegment) {
          const a = obj.activitySegment;
          const fromPt = parseLatLng(a.startLocation);
          const toPt = parseLatLng(a.endLocation);
          const start = a.duration?.startTimestamp ? new Date(a.duration.startTimestamp) : null;
          const end = a.duration?.endTimestamp ? new Date(a.duration.endTimestamp) : null;
          const durHours = start && end ? Math.max(0, (end - start) / 3_600_000) : 0;
          if (fromPt && toPt) {
            const km = a.distance ? a.distance / 1000 : distanceKm(fromPt, toPt);
            events.push({
              kind: 'move',
              from: fromPt,
              to: toPt,
              km,
              time: start,
              year: start && !Number.isNaN(start.getTime()) ? start.getFullYear() : null,
              mode: mapGoogleMode(a.activityType, km, durHours),
            });
          }
        } else if (obj.placeVisit?.location) {
          const pt = parseLatLng(obj.placeVisit.location);
          const start = obj.placeVisit.duration?.startTimestamp
            ? new Date(obj.placeVisit.duration.startTimestamp)
            : null;
          if (pt) {
            events.push({
              kind: 'visit',
              pt,
              time: start,
              year: start && !Number.isNaN(start.getTime()) ? start.getFullYear() : null,
            });
          }
        }
      }
      continue;
    }

    // Format C: Legacy Takeout Records.json ({ locations: [...] })
    if (Array.isArray(json.locations)) {
      detectedFormat = 'Legacy Records.json';
      const step = Math.max(1, Math.floor(json.locations.length / 4000));
      for (let i = 0; i < json.locations.length; i += step) {
        const loc = json.locations[i];
        const pt = parseLatLng(loc);
        const start = loc.timestamp ? new Date(loc.timestamp) : null;
        if (pt && start && !Number.isNaN(start.getTime())) {
          events.push({
            kind: 'visit',
            pt,
            time: start,
            year: start.getFullYear(),
          });
        }
      }
    }
  }

  events.sort((a, b) => (a.time?.getTime() || 0) - (b.time?.getTime() || 0));

  const yearCounts = new Map();
  for (const ev of events) {
    if (ev.year) yearCounts.set(ev.year, (yearCounts.get(ev.year) || 0) + 1);
  }
  const years = Array.from(yearCounts.keys()).sort((a, b) => b - a);

  return {
    source: 'timeline',
    format: detectedFormat,
    events,
    years,
    totalEvents: events.length,
  };
}

/**
 * Parse local photo files' EXIF GPS + timestamp entirely in the browser (zero upload).
 */
export async function parsePhotosExif(files) {
  await ensureOfflineCities();
  const imageFiles = Array.from(files).filter((f) =>
    f.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif|tiff?)$/i.test(f.name)
  );
  const events = [];
  let gpsFound = 0;

  for (const file of imageFiles) {
    try {
      const data = await exifr.parse(file, {
        gps: true,
        pick: ['DateTimeOriginal', 'CreateDate', 'ModifyDate', 'latitude', 'longitude'],
      });
      const lat = data?.latitude;
      const lng = data?.longitude;
      if (typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng)) {
        gpsFound++;
        const rawDate = data.DateTimeOriginal || data.CreateDate || data.ModifyDate || file.lastModified;
        const dt = rawDate ? new Date(rawDate) : null;
        events.push({
          kind: 'visit',
          pt: { lat, lng },
          time: dt && !Number.isNaN(dt.getTime()) ? dt : null,
          year: dt && !Number.isNaN(dt.getTime()) ? dt.getFullYear() : null,
        });
      }
    } catch {
      // Skip photos without readable EXIF
    }
  }

  events.sort((a, b) => (a.time?.getTime() || 0) - (b.time?.getTime() || 0));

  const yearCounts = new Map();
  for (const ev of events) {
    if (ev.year) yearCounts.set(ev.year, (yearCounts.get(ev.year) || 0) + 1);
  }
  const years = Array.from(yearCounts.keys()).sort((a, b) => b - a);

  return {
    source: 'exif',
    format: `Photo EXIF (${gpsFound} of ${imageFiles.length} photos had GPS)`,
    events,
    years,
    totalEvents: imageFiles.length,
    gpsFound,
  };
}

/**
 * Convert parsed chronological events into clean, deduplicated travel legs
 * with city names, country flags, inferred transport modes, and distance filtering.
 */
export function buildLegsFromParsed(parsed, { year = 'all', minKm = 80, maxLegs = 28 } = {}) {
  const filtered = parsed.events.filter((ev) => {
    if (year === 'all') return true;
    return String(ev.year) === String(year);
  });

  if (filtered.length === 0) return [];

  // Build ordered city transitions
  const rawLegs = [];
  let lastCity = null;
  let lastTime = null;

  for (const ev of filtered) {
    if (ev.kind === 'move') {
      const km = ev.km || distanceKm(ev.from, ev.to);
      if (km < minKm) continue;
      const fromPlace = resolveNearestCity(ev.from.lat, ev.from.lng);
      const toPlace = resolveNearestCity(ev.to.lat, ev.to.lng);
      if (fromPlace.city === toPlace.city && fromPlace.country === toPlace.country) continue;
      rawLegs.push({
        id: `imp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        from: fromPlace,
        to: toPlace,
        mode: ev.mode || (km > 650 ? 'plane' : 'car'),
        date: toMonthLabel(ev.time),
        km,
        note: '',
        included: true,
      });
      lastCity = toPlace;
      lastTime = ev.time;
    } else if (ev.kind === 'visit') {
      if (!lastCity) {
        lastCity = resolveNearestCity(ev.pt.lat, ev.pt.lng);
        lastTime = ev.time;
        continue;
      }
      const km = distanceKm(lastCity, ev.pt);
      if (km < minKm) continue;
      const nextCity = resolveNearestCity(ev.pt.lat, ev.pt.lng);
      if (nextCity.city === lastCity.city && nextCity.country === lastCity.country) continue;

      const durHours =
        ev.time && lastTime ? Math.max(0, (ev.time - lastTime) / 3_600_000) : 0;
      const inferredMode =
        km > 700 || (durHours > 0 && durHours < 24 && km / durHours > 250) ? 'plane' : 'car';

      rawLegs.push({
        id: `imp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        from: lastCity,
        to: nextCity,
        mode: inferredMode,
        date: toMonthLabel(ev.time),
        km,
        note: '',
        included: true,
      });
      lastCity = nextCity;
      lastTime = ev.time;
    }
  }

  // Collapse immediate exact duplicates (e.g., overlapping move + visit segment)
  const deduped = [];
  for (const leg of rawLegs) {
    const prev = deduped[deduped.length - 1];
    if (
      prev &&
      prev.from.city === leg.from.city &&
      prev.to.city === leg.to.city &&
      prev.date === leg.date
    ) {
      continue;
    }
    deduped.push(leg);
  }

  return deduped.slice(0, maxLegs);
}
