import { getFlightTimeline, renderFlightGlobeFrame } from '../templates/flightGlobe.js';
import { getMontageTimeline, renderBeatMontageFrame } from '../templates/beatMontage.js';
import {
  getJourneyTimeline,
  preloadJourneyTiles,
  renderSatelliteJourneyFrame,
} from '../templates/satelliteJourney.js';
import { getStatsTimeline, renderYearStatsFrame } from '../templates/yearStats.js';

/**
 * Pluggable viral reel template registry.
 * To add a new open-source Instagram trend template:
 *   1. Create src/templates/myTrend.js with getTimeline(state) & renderFrame(ctx, w, h, t, state)
 *   2. Register it below — the studio playback, aspect switcher, and video exporter pick it up automatically.
 */
export const TEMPLATES = [
  {
    id: 'satellite-journey',
    name: 'Journey Map',
    shortDesc: 'Real satellite map travel wrap with borders, flags, cars, trains, boats & flights',
    defaultTab: 'stops',
    draggable: false,
    getTimeline: getJourneyTimeline,
    renderFrame: renderSatelliteJourneyFrame,
    preload: preloadJourneyTiles,
  },
  {
    id: 'flight-globe',
    name: 'Flight Globe',
    shortDesc: '3D 2026 travel wrap across a rotating world globe',
    defaultTab: 'routes',
    draggable: true,
    getTimeline: getFlightTimeline,
    renderFrame: renderFlightGlobeFrame,
  },
  {
    id: 'year-stats',
    name: 'Year Stats',
    shortDesc: 'Kinetic rolling-number recap card (Spotify / Strava style)',
    defaultTab: 'items',
    draggable: false,
    getTimeline: getStatsTimeline,
    renderFrame: renderYearStatsFrame,
  },
  {
    id: 'beat-montage',
    name: 'Beat Montage',
    shortDesc: 'BPM-synced photo cut reel with flash transitions & grain',
    defaultTab: 'photos',
    draggable: false,
    getTimeline: getMontageTimeline,
    renderFrame: renderBeatMontageFrame,
  },
];

export function getTemplate(id) {
  return TEMPLATES.find((tpl) => tpl.id === id) || TEMPLATES[0];
}
