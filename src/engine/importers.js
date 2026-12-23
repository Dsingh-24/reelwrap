import exifr from 'exifr';
import { DESTINATIONS } from '../data/destinations.js';
import { distanceKm } from './geo.js';
import { getCountryFeatureAt } from './tiles.js';

let offlineCitiesPromise = null;
let offlineCities = null;
const reverseGeoCache = new Map();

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
        reverseGeoCache.clear();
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
 * Grid-cached (~5 km) so 8–25 MB Timeline files parse in milliseconds.
 */
export function resolveNearestCity(lat, lng) {
  const key = `${Math.round(lat * 20)},${Math.round(lng * 20)}`;
  const cached = reverseGeoCache.get(key);
  if (cached) {
    return { ...cached, lat, lng };
  }

  let bestDest = null;
  let bestDestKm = Infinity;
  for (const d of DESTINATIONS) {
    const km = distanceKm({ lat, lng }, d);
    if (km < bestDestKm) {
      bestDestKm = km;
      bestDest = d;
    }
  }
  if (bestDest && bestDestKm <= 40) {
    const res = {
      code: bestDest.code,
      city: bestDest.city,
      country: bestDest.country,
      iso: bestDest.iso,
    };
    reverseGeoCache.set(key, res);
    return { ...res, lat, lng };
  }

  let bestCity = null;
  let bestCityDist = Infinity;
  if (offlineCities && offlineCities.length > 0) {
    const cosLat = Math.cos((lat * Math.PI) / 180);
    for (let i = 0; i < offlineCities.length; i++) {
      const c = offlineCities[i];
      const dLat = c[2] - lat;
      if (Math.abs(dLat) > 2.5) continue;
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
    const res = {
      code: name.slice(0, 3).toUpperCase(),
      city: name,
      country,
      iso,
    };
    reverseGeoCache.set(key, res);
    return { ...res, lat, lng };
  }

  if (bestDest && bestDestKm <= 180) {
    const res = {
      code: bestDest.code,
      city: bestDest.city,
      country: bestDest.country,
      iso: bestDest.iso,
    };
    reverseGeoCache.set(key, res);
    return { ...res, lat, lng };
  }

  const feat = getCountryFeatureAt(lat, lng);
  const country = feat?.properties?.name || 'Stop';
  const res = {
    code: country.slice(0, 3).toUpperCase(),
    city: country,
    country,
    iso: '',
  };
  reverseGeoCache.set(key, res);
  return { ...res, lat, lng };
}

/**
 * Parse Google Maps coordinate formats (handles Android casing variants):
 *  - "28.5562°, 77.1000°"
 *  - "geo:28.5562,77.1000"
 *  - { latitudeE7: 285562000, longitudeE7: 771000000 }
 *  - { latLng: "..." } or { LatLng: "..." }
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
    if (val.LatLng) return parseLatLng(val.LatLng);
    if (val.point) return parseLatLng(val.point);
    return null;
  }
  if (typeof val === 'string') {
    const cleaned = val.replace(/^geo:/i, '').replace(/°/g, '').trim();
    const parts = cleaned.split(',').map((s) => parseFloat(s.trim()));
    if (
      parts.length >= 2 &&
      Number.isFinite(parts[0]) &&
      Number.isFinite(parts[1]) &&
      Math.abs(parts[0]) <= 90 &&
      Math.abs(parts[1]) <= 180
    ) {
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
  if (
    t.includes('VEHICLE') ||
    t.includes('DRIVE') ||
    t.includes('CAR') ||
    t.includes('TAXI') ||
    t.includes('MOTORCYCLE')
  ) {
    if (durationHours > 0 && km / durationHours > 260) return 'plane';
    return 'car';
  }
  if (km > 900 || (durationHours > 0 && km / durationHours > 260)) return 'plane';
  return 'car';
}

function safeDate(val) {
  if (!val) return null;
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? null : d;
}

function toMonthLabel(dateObj) {
  if (!dateObj || Number.isNaN(dateObj.getTime())) return '';
  return `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}`;
}

/**
 * Parse one or more Google Maps Timeline JSON files:
 *  - iOS on-device export (location-history.json): bare top-level array of visit/activity/timelinePath entries
 *  - Modern Android on-device export (Timeline.json): { semanticSegments, rawSignals }
 *  - Legacy Google Takeout Semantic Location History: timelineObjects
 *  - Legacy Takeout Records.json: locations
 */
export async function parseGoogleTimelineFiles(files) {
  await ensureOfflineCities();
  const events = [];
  let detectedFormat = 'unknown';
  const counts = { activity: 0, visit: 0, path: 0, raw: 0 };
  let parsedFiles = 0;
  let invalidJsonFiles = 0;

  const getPathPointTime = (ptObj, segStart) => {
    const direct = safeDate(ptObj?.time);
    if (direct) return direct;
    const rawOffset = ptObj?.durationMinutesOffsetFromStartTime;
    if (segStart && rawOffset !== undefined && rawOffset !== null && rawOffset !== '') {
      const mins = Number(rawOffset);
      if (Number.isFinite(mins)) {
        return new Date(segStart.getTime() + mins * 60_000);
      }
    }
    return null;
  };

  for (const file of Array.from(files)) {
    const text = await file.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch {
      invalidJsonFiles++;
      continue;
    }
    if (!json || typeof json !== 'object') {
      invalidJsonFiles++;
      continue;
    }
    parsedFiles++;

    // Format A: Modern Android ({ semanticSegments, rawSignals }) AND iOS (bare top-level array)
    const isRootArray = Array.isArray(json);
    const segments = isRootArray
      ? json
      : Array.isArray(json.semanticSegments)
      ? json.semanticSegments
      : null;
    const rawSignals = !isRootArray && Array.isArray(json.rawSignals) ? json.rawSignals : null;

    if (segments || rawSignals) {
      const isIosArray =
        isRootArray &&
        (segments.length === 0 ||
          segments.some((s) => s && (s.visit || s.activity || s.timelinePath || s.timelineMemory)));
      if (isRootArray && !isIosArray) {
        // Unrecognized JSON array (not a Timeline export)
        continue;
      }
      detectedFormat = isRootArray ? 'iOS Timeline' : 'On-Device Timeline';
      const BUFFER_MS = 30 * 60 * 1000; // 30-minute overlap buffer
      const coveredActivityWindows = [];
      const coveredAnyWindows = [];
      const pendingPaths = [];

      if (segments) {
        for (const seg of segments) {
          if (!seg || typeof seg !== 'object') continue;
          const start = safeDate(seg.startTime);
          const end = safeDate(seg.endTime);
          const refTime = start || end;
          const startMs = start ? start.getTime() : refTime ? refTime.getTime() : null;
          const endMs = end ? end.getTime() : startMs;
          const durHours = start && end ? Math.max(0, (end - start) / 3_600_000) : 0;

          if (seg.activity) {
            const fromPt = parseLatLng(seg.activity.start);
            const toPt = parseLatLng(seg.activity.end);
            if (fromPt && toPt) {
              const rawDist = parseFloat(seg.activity.distanceMeters);
              const km = Number.isFinite(rawDist) && rawDist > 0 ? rawDist / 1000 : distanceKm(fromPt, toPt);
              events.push({
                kind: 'move',
                src: 'activity',
                from: fromPt,
                to: toPt,
                km,
                time: refTime,
                endTime: end || refTime,
                year: refTime ? refTime.getFullYear() : null,
                mode: mapGoogleMode(seg.activity.topCandidate?.type, km, durHours),
              });
              counts.activity++;
              if (startMs != null && endMs != null) {
                coveredActivityWindows.push([startMs - BUFFER_MS, endMs + BUFFER_MS]);
                coveredAnyWindows.push([startMs - BUFFER_MS, endMs + BUFFER_MS]);
              }
            }
          }

          if (seg.visit) {
            const pt = parseLatLng(
              seg.visit.topCandidate?.placeLocation || seg.visit.placeLocation || seg.visit.latLng
            );
            if (pt) {
              events.push({
                kind: 'visit',
                src: 'visit',
                pt,
                time: refTime,
                year: refTime ? refTime.getFullYear() : null,
              });
              counts.visit++;
              if (startMs != null && endMs != null) {
                coveredAnyWindows.push([startMs - BUFFER_MS, endMs + BUFFER_MS]);
              }
            }
          }

          // Hold timelinePath until all activity/visit windows are collected so we ONLY fill true gaps!
          if (Array.isArray(seg.timelinePath) && seg.timelinePath.length > 0) {
            pendingPaths.push({ seg, start, end, durHours });
          }
        }
      }

      const isOverlapping = (tMs, windows) => {
        if (tMs == null) return false;
        for (let i = 0; i < windows.length; i++) {
          if (tMs >= windows[i][0] && tMs <= windows[i][1]) return true;
        }
        return false;
      };

      const rangeOverlaps = (aMs, bMs, windows) => {
        if (aMs == null || bMs == null) return false;
        for (let i = 0; i < windows.length; i++) {
          if (aMs <= windows[i][1] && bMs >= windows[i][0]) return true;
        }
        return false;
      };

      // Only add timelinePath points/moves that don't duplicate an existing activity segment
      for (const { seg, start, end, durHours } of pendingPaths) {
        const firstObj = seg.timelinePath[0];
        const lastObj = seg.timelinePath[seg.timelinePath.length - 1];
        const pFirst = parseLatLng(firstObj);
        const pLast = parseLatLng(lastObj);
        const tFirst = getPathPointTime(firstObj, start) || start;
        const tLast = getPathPointTime(lastObj, start) || end || tFirst;
        const tFirstMs = tFirst ? tFirst.getTime() : null;
        const tLastMs = tLast ? tLast.getTime() : tFirstMs;

        if (seg.timelinePath.length > 1 && pFirst && pLast) {
          const spanKm = distanceKm(pFirst, pLast);
          if (spanKm >= 25 && !rangeOverlaps(tFirstMs, tLastMs, coveredActivityWindows)) {
            const pathHours = tFirst && tLast ? Math.max(0, (tLast - tFirst) / 3_600_000) : durHours;
            events.push({
              kind: 'move',
              src: 'path',
              from: pFirst,
              to: pLast,
              km: spanKm,
              time: tFirst,
              endTime: tLast,
              year: tFirst ? tFirst.getFullYear() : null,
              mode: mapGoogleMode('', spanKm, pathHours),
            });
            counts.path++;
            if (tFirstMs != null && tLastMs != null) {
              coveredAnyWindows.push([tFirstMs - BUFFER_MS, tLastMs + BUFFER_MS]);
            }
          } else if (!isOverlapping(tFirstMs, coveredAnyWindows)) {
            events.push({
              kind: 'visit',
              src: 'path',
              pt: pFirst,
              time: tFirst,
              year: tFirst ? tFirst.getFullYear() : null,
            });
            counts.path++;
          }
        } else if (pFirst && !isOverlapping(tFirstMs, coveredAnyWindows)) {
          events.push({
            kind: 'visit',
            src: 'path',
            pt: pFirst,
            time: tFirst,
            year: tFirst ? tFirst.getFullYear() : null,
          });
          counts.path++;
        }
      }

      // Only add rawSignals pings outside ALL semanticSegments windows (Airplane Mode / gap filler)
      if (rawSignals && rawSignals.length > 0) {
        const step = Math.max(1, Math.floor(rawSignals.length / 5000));
        for (let i = 0; i < rawSignals.length; i += step) {
          const sig = rawSignals[i];
          const pos = sig.position;
          if (!pos) continue;
          const pt = parseLatLng(pos.LatLng || pos.latLng || pos);
          const dt = safeDate(pos.timestamp);
          if (!pt || !dt) continue;
          if (isOverlapping(dt.getTime(), coveredAnyWindows)) continue;
          events.push({
            kind: 'visit',
            src: 'raw',
            pt,
            time: dt,
            year: dt.getFullYear(),
          });
          counts.raw++;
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
          const start = safeDate(a.duration?.startTimestamp);
          const end = safeDate(a.duration?.endTimestamp);
          const durHours = start && end ? Math.max(0, (end - start) / 3_600_000) : 0;
          if (fromPt && toPt) {
            const km = a.distance ? a.distance / 1000 : distanceKm(fromPt, toPt);
            events.push({
              kind: 'move',
              from: fromPt,
              to: toPt,
              km,
              time: start || end,
              year: (start || end) ? (start || end).getFullYear() : null,
              mode: mapGoogleMode(a.activityType, km, durHours),
            });
            counts.activity++;
          }
        } else if (obj.placeVisit?.location) {
          const pt = parseLatLng(obj.placeVisit.location);
          const start = safeDate(obj.placeVisit.duration?.startTimestamp);
          if (pt) {
            events.push({
              kind: 'visit',
              pt,
              time: start,
              year: start ? start.getFullYear() : null,
            });
            counts.visit++;
          }
        }
      }
      continue;
    }

    // Format C: Legacy Takeout Records.json ({ locations: [...] })
    if (Array.isArray(json.locations)) {
      detectedFormat = 'Legacy Records.json';
      const step = Math.max(1, Math.floor(json.locations.length / 5000));
      for (let i = 0; i < json.locations.length; i += step) {
        const loc = json.locations[i];
        const pt = parseLatLng(loc);
        const start = safeDate(loc.timestamp);
        if (pt && start) {
          events.push({
            kind: 'visit',
            pt,
            time: start,
            year: start.getFullYear(),
          });
          counts.raw++;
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

  const summaryParts = [];
  if (counts.activity) summaryParts.push(`${counts.activity} moves`);
  if (counts.visit) summaryParts.push(`${counts.visit} visits`);
  if (counts.path) summaryParts.push(`${counts.path} paths`);
  if (counts.raw) summaryParts.push(`${counts.raw} GPS pings`);

  return {
    source: 'timeline',
    format: summaryParts.length ? `${detectedFormat} (${summaryParts.join(' · ')})` : detectedFormat,
    events,
    years,
    yearCounts: Object.fromEntries(yearCounts),
    totalEvents: events.length,
    parsedFiles,
    invalidJsonFiles,
  };
}

/**
 * Parse local photo files' EXIF GPS + timestamp entirely in the browser (zero upload).
 */
export async function parsePhotosExif(files) {
  await ensureOfflineCities();
  const imageFiles = Array.from(files).filter(
    (f) => f.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif|tiff?)$/i.test(f.name)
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
        const dt = safeDate(rawDate);
        events.push({
          kind: 'visit',
          pt: { lat, lng },
          time: dt,
          year: dt ? dt.getFullYear() : null,
        });
      }
    } catch {
      // Skip unreadable photos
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
    yearCounts: Object.fromEntries(yearCounts),
    totalEvents: imageFiles.length,
    gpsFound,
  };
}

/**
 * Convert parsed chronological events into clean, deduplicated travel legs
 * with city names, country flags, inferred transport modes, and distance filtering.
 *
 * Returns { legs, totalFound, truncated } so the UI NEVER silently drops later trips!
 */
export function buildLegsFromParsed(parsed, { year = 'all', minKm = 80, maxLegs = 0 } = {}) {
  const filtered = parsed.events.filter((ev) => {
    if (year === 'all') return true;
    return String(ev.year) === String(year);
  });

  if (filtered.length === 0) return { legs: [], totalFound: 0, truncated: false };

  const rawLegs = [];
  let lastCity = null;
  let lastTime = null;

  const MODE_RANK = { plane: 5, train: 4, boat: 3, bus: 2, car: 1 };

  const pushLeg = (leg) => {
    const prev = rawLegs[rawLegs.length - 1];
    if (prev) {
      const sameRoute =
        prev.from.city === leg.from.city && prev.to.city === leg.to.city;
      const gapHours =
        prev.ts && leg.ts ? Math.abs(leg.ts - prev.ts) / 3_600_000 : Infinity;

      // Exact back-to-back duplicate (within 48h or same month)
      if (sameRoute && (gapHours <= 48 || (prev.date && prev.date === leg.date))) {
        if ((MODE_RANK[leg.mode] || 0) > (MODE_RANK[prev.mode] || 0)) prev.mode = leg.mode;
        if (leg.km > prev.km) prev.km = leg.km;
        return false;
      }

      // GPS jitter bounce-back: A -> B followed immediately by B -> A within < 2 hours
      const isBounce =
        prev.from.city === leg.to.city && prev.to.city === leg.from.city && gapHours < 2;
      if (isBounce) {
        return false;
      }
    }
    rawLegs.push(leg);
    return true;
  };

  for (const ev of filtered) {
    const evMs = ev.time ? ev.time.getTime() : 0;
    if (ev.kind === 'move') {
      const km = ev.km || distanceKm(ev.from, ev.to);
      if (km < minKm) {
        // Still notice if the user quietly drifted far from last anchor
        if (lastCity && distanceKm(lastCity, ev.to) >= minKm) {
          const driftedTo = resolveNearestCity(ev.to.lat, ev.to.lng);
          if (driftedTo.city !== lastCity.city || driftedTo.country !== lastCity.country) {
            const driftKm = distanceKm(lastCity, ev.to);
            pushLeg({
              id: `imp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              from: lastCity,
              to: driftedTo,
              mode: driftKm > 650 ? 'plane' : 'car',
              date: toMonthLabel(ev.time),
              ts: evMs,
              km: driftKm,
              note: '',
              included: true,
            });
            lastCity = driftedTo;
            lastTime = ev.time;
          }
        }
        continue;
      }

      const fromPlace = resolveNearestCity(ev.from.lat, ev.from.lng);
      const toPlace = resolveNearestCity(ev.to.lat, ev.to.lng);
      if (fromPlace.city === toPlace.city && fromPlace.country === toPlace.country) continue;

      const prevLeg = rawLegs[rawLegs.length - 1];
      const hoursSincePrev = prevLeg?.ts && evMs ? Math.abs(evMs - prevLeg.ts) / 3_600_000 : Infinity;

      // Guard: if this move is a duplicate of the immediately preceding A -> B within 48h,
      // DO NOT insert a fake B -> A bridge before skipping it!
      if (
        prevLeg &&
        prevLeg.from.city === fromPlace.city &&
        prevLeg.to.city === toPlace.city &&
        (hoursSincePrev <= 48 || (prevLeg.date && prevLeg.date === toMonthLabel(ev.time)))
      ) {
        if ((MODE_RANK[ev.mode] || 0) > (MODE_RANK[prevLeg.mode] || 0)) prevLeg.mode = ev.mode;
        if (km > prevLeg.km) prevLeg.km = km;
        lastCity = toPlace;
        lastTime = ev.time;
        continue;
      }

      // If there's a genuine unrecorded gap between lastCity and this move's origin, bridge it
      if (
        lastCity &&
        (lastCity.city !== fromPlace.city || lastCity.country !== fromPlace.country) &&
        distanceKm(lastCity, fromPlace) >= minKm
      ) {
        const gapKm = distanceKm(lastCity, fromPlace);
        const gapHours = ev.time && lastTime ? Math.max(0, (ev.time - lastTime) / 3_600_000) : 0;
        pushLeg({
          id: `imp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          from: lastCity,
          to: fromPlace,
          mode: gapKm > 650 || (gapHours > 0 && gapHours < 24 && gapKm / gapHours > 250) ? 'plane' : 'car',
          date: toMonthLabel(ev.time),
          ts: evMs,
          km: gapKm,
          note: '',
          included: true,
        });
      }

      pushLeg({
        id: `imp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        from: fromPlace,
        to: toPlace,
        mode: ev.mode || (km > 650 ? 'plane' : 'car'),
        date: toMonthLabel(ev.time),
        ts: evMs,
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

      const durHours = ev.time && lastTime ? Math.max(0, (ev.time - lastTime) / 3_600_000) : 0;
      const inferredMode =
        km > 650 || (durHours > 0 && durHours < 24 && km / durHours > 250) ? 'plane' : 'car';

      pushLeg({
        id: `imp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        from: lastCity,
        to: nextCity,
        mode: inferredMode,
        date: toMonthLabel(ev.time),
        ts: evMs,
        km,
        note: '',
        included: true,
      });
      lastCity = nextCity;
      lastTime = ev.time;
    }
  }

  // Final cleanup pass: remove ts internal field & collapse any remaining exact back-to-back pair
  const deduped = [];
  for (const leg of rawLegs) {
    const prev = deduped[deduped.length - 1];
    if (
      prev &&
      prev.from.city === leg.from.city &&
      prev.to.city === leg.to.city
    ) {
      if ((MODE_RANK[leg.mode] || 0) > (MODE_RANK[prev.mode] || 0)) prev.mode = leg.mode;
      continue;
    }
    const { ts, ...clean } = leg;
    deduped.push(clean);
  }

  const totalFound = deduped.length;
  const limit = maxLegs > 0 ? maxLegs : totalFound;
  return {
    legs: deduped.slice(0, limit),
    totalFound,
    truncated: totalFound > limit,
  };
}
