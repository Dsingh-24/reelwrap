import { AIRPORTS } from './airports.js';
import { isoFromCountry } from '../engine/flags.js';

// Popular backpacking, road-trip, island & cultural destinations not always in airport lists
const EXTRA_PLACES = [
  { code: 'IXC', city: 'Chandigarh', country: 'India', iso: 'IN', lat: 30.7333, lng: 76.7794 },
  { code: 'RSH', city: 'Rishikesh', country: 'India', iso: 'IN', lat: 30.0869, lng: 78.2676 },
  { code: 'MNL', city: 'Manali', country: 'India', iso: 'IN', lat: 32.2432, lng: 77.1892 },
  { code: 'KSL', city: 'Kasol', country: 'India', iso: 'IN', lat: 32.01, lng: 77.315 },
  { code: 'HMP', city: 'Hampi', country: 'India', iso: 'IN', lat: 15.335, lng: 76.46 },
  { code: 'MNR', city: 'Munnar', country: 'India', iso: 'IN', lat: 10.0889, lng: 77.0595 },
  { code: 'AGRA', city: 'Agra', country: 'India', iso: 'IN', lat: 27.1767, lng: 78.0081 },
  { code: 'SHM', city: 'Shimla', country: 'India', iso: 'IN', lat: 31.1048, lng: 77.1734 },
  { code: 'DAR', city: 'Darjeeling', country: 'India', iso: 'IN', lat: 27.041, lng: 88.2663 },
  { code: 'USM', city: 'Koh Samui', country: 'Thailand', iso: 'TH', lat: 9.512, lng: 100.0136 },
  { code: 'URT', city: 'Surat Thani', country: 'Thailand', iso: 'TH', lat: 9.1382, lng: 99.3217 },
  { code: 'KSK', city: 'Khao Sok', country: 'Thailand', iso: 'TH', lat: 8.9369, lng: 98.5269 },
  { code: 'KBV', city: 'Krabi', country: 'Thailand', iso: 'TH', lat: 8.0863, lng: 98.9063 },
  { code: 'KTP', city: 'Koh Phangan', country: 'Thailand', iso: 'TH', lat: 9.7319, lng: 100.0136 },
  { code: 'KTA', city: 'Koh Tao', country: 'Thailand', iso: 'TH', lat: 10.0956, lng: 99.8404 },
  { code: 'PAI', city: 'Pai', country: 'Thailand', iso: 'TH', lat: 19.3582, lng: 98.4405 },
  { code: 'CEI', city: 'Chiang Rai', country: 'Thailand', iso: 'TH', lat: 19.9105, lng: 99.8406 },
  { code: 'HOE', city: 'Houayxay', country: 'Laos', iso: 'LA', lat: 20.2784, lng: 100.4158 },
  { code: 'LPQ', city: 'Luang Prabang', country: 'Laos', iso: 'LA', lat: 19.8833, lng: 102.1347 },
  { code: 'VVG', city: 'Vang Vieng', country: 'Laos', iso: 'LA', lat: 18.9235, lng: 102.4478 },
  { code: 'VTE', city: 'Vientiane', country: 'Laos', iso: 'LA', lat: 17.9757, lng: 102.6331 },
  { code: 'HOI', city: 'Hoi An', country: 'Vietnam', iso: 'VN', lat: 15.8801, lng: 108.338 },
  { code: 'HLB', city: 'Ha Long Bay', country: 'Vietnam', iso: 'VN', lat: 20.9101, lng: 107.1839 },
  { code: 'SAP', city: 'Sapa', country: 'Vietnam', iso: 'VN', lat: 22.3364, lng: 103.8438 },
  { code: 'NIB', city: 'Ninh Binh', country: 'Vietnam', iso: 'VN', lat: 20.2506, lng: 105.9745 },
  { code: 'UBD', city: 'Ubud', country: 'Indonesia', iso: 'ID', lat: -8.5069, lng: 115.2625 },
  { code: 'CNG', city: 'Canggu', country: 'Indonesia', iso: 'ID', lat: -8.6478, lng: 115.1385 },
  { code: 'GILI', city: 'Gili Islands', country: 'Indonesia', iso: 'ID', lat: -8.352, lng: 116.038 },
  { code: 'KYO', city: 'Kyoto', country: 'Japan', iso: 'JP', lat: 35.0116, lng: 135.7681 },
  { code: 'HAK', city: 'Hakone', country: 'Japan', iso: 'JP', lat: 35.2324, lng: 139.1069 },
  { code: 'INT', city: 'Interlaken', country: 'Switzerland', iso: 'CH', lat: 46.6863, lng: 7.8632 },
  { code: 'ZMT', city: 'Zermatt', country: 'Switzerland', iso: 'CH', lat: 46.0207, lng: 7.7491 },
  { code: 'AMF', city: 'Amalfi Coast', country: 'Italy', iso: 'IT', lat: 40.6333, lng: 14.6029 },
  { code: 'CIN', city: 'Cinque Terre', country: 'Italy', iso: 'IT', lat: 44.1461, lng: 9.6439 },
  { code: 'PKR', city: 'Pokhara', country: 'Nepal', iso: 'NP', lat: 28.2096, lng: 83.9856 },
  { code: 'ELL', city: 'Ella', country: 'Sri Lanka', iso: 'LK', lat: 6.8667, lng: 81.0466 },
  { code: 'BNF', city: 'Banff', country: 'Canada', iso: 'CA', lat: 51.1784, lng: -115.5708 },
];

function cleanCity(city) {
  return city
    .replace(' Heathrow', '')
    .replace(' Gatwick', '')
    .replace(' Narita', '')
    .replace(' Haneda', '')
    .replace(' Orly', '')
    .replace(' JFK', '');
}

export const DESTINATIONS = [
  ...EXTRA_PLACES,
  ...AIRPORTS.map((a) => ({
    code: a.code,
    city: cleanCity(a.city),
    country: a.country,
    iso: isoFromCountry(a.country),
    lat: a.lat,
    lng: a.lng,
  })),
];

export function findPlace(query) {
  const q = (query || '').trim().toLowerCase();
  if (!q) return null;
  return (
    DESTINATIONS.find((d) => d.city.toLowerCase() === q) ||
    DESTINATIONS.find((d) => d.code.toLowerCase() === q) ||
    DESTINATIONS.find((d) => d.city.toLowerCase().includes(q)) ||
    null
  );
}

export function searchDestinations(query, limit = 8) {
  const q = (query || '').trim().toLowerCase();
  if (!q) return DESTINATIONS.slice(0, limit);
  const exact = [];
  const starts = [];
  const contains = [];
  for (const d of DESTINATIONS) {
    const city = d.city.toLowerCase();
    const country = d.country.toLowerCase();
    const code = d.code.toLowerCase();
    if (city === q || code === q) exact.push(d);
    else if (city.startsWith(q) || code.startsWith(q)) starts.push(d);
    else if (city.includes(q) || country.includes(q) || code.includes(q)) contains.push(d);
  }
  return [...exact, ...starts, ...contains].slice(0, limit);
}

/**
 * Live keyless OpenStreetMap Nominatim lookup so users can add literally ANY town on Earth.
 */
export async function searchOnlinePlace(query) {
  const q = (query || '').trim();
  if (q.length < 2) return [];
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=5&q=${encodeURIComponent(q)}`,
      { headers: { 'Accept-Language': 'en' } }
    );
    if (!res.ok) return [];
    const data = await res.json();
    return data.map((item) => {
      const addr = item.address || {};
      const city =
        addr.city || addr.town || addr.village || addr.county || addr.state || item.name || q;
      const country = addr.country || '';
      const iso = (addr.country_code || '').toUpperCase();
      return {
        code: (city.slice(0, 3) || 'LOC').toUpperCase(),
        city,
        country,
        iso,
        lat: parseFloat(item.lat),
        lng: parseFloat(item.lon),
      };
    });
  } catch {
    return [];
  }
}

export const ROUTE_COLORS = [
  { id: 'blue', name: 'Route Blue', color: '#0d8bff', glow: 'rgba(13, 139, 255, 0.48)' },
  { id: 'amber', name: 'Amber', color: '#f0b14d', glow: 'rgba(240, 177, 77, 0.48)' },
  { id: 'coral', name: 'Coral', color: '#ff5d47', glow: 'rgba(255, 93, 71, 0.48)' },
  { id: 'mint', name: 'Mint', color: '#38e8a6', glow: 'rgba(56, 232, 166, 0.45)' },
];

export const TRANSPORT_MODES = [
  { id: 'plane', label: 'Flight' },
  { id: 'car', label: 'Car' },
  { id: 'bus', label: 'Bus' },
  { id: 'train', label: 'Train' },
  { id: 'boat', label: 'Boat' },
];

function jleg(fromName, toName, mode, note = '') {
  const from = findPlace(fromName);
  const to = findPlace(toName);
  return {
    id: `j-${from.city}-${to.city}-${Math.random().toString(36).slice(2, 6)}`,
    from: { ...from },
    to: { ...to },
    mode,
    note,
  };
}

export const JOURNEY_PRESETS = [
  {
    id: 'asia-backpack',
    name: 'Asia Backpacking',
    hookTitle: 'My 2026 travel wrapped',
    legs: [
      jleg('New Delhi', 'Chandigarh', 'car', 'Road north'),
      jleg('New Delhi', 'Koh Samui', 'plane', 'Island time'),
      jleg('Koh Samui', 'Surat Thani', 'boat', 'Ferry crossing'),
      jleg('Surat Thani', 'Khao Sok', 'bus', 'Rainforest lake'),
      jleg('Khao Sok', 'Chiang Mai', 'plane', 'Northern mountains'),
      jleg('Chiang Mai', 'Houayxay', 'bus', 'Border run'),
      jleg('Houayxay', 'Luang Prabang', 'boat', 'Mekong slow boat'),
      jleg('Luang Prabang', 'Hanoi', 'plane', 'Old Quarter'),
    ],
  },
  {
    id: 'india-circuit',
    name: 'India Road & Sky',
    legs: [
      jleg('New Delhi', 'Jaipur', 'car', 'Pink city'),
      jleg('Jaipur', 'Udaipur', 'car', 'City of lakes'),
      jleg('Udaipur', 'Mumbai', 'plane', 'West coast'),
      jleg('Mumbai', 'Goa', 'train', 'Konkan rail'),
      jleg('Goa', 'Kochi', 'plane', 'Backwaters'),
      jleg('Kochi', 'Varanasi', 'plane', 'Ghats at dawn'),
    ],
    hookTitle: 'India 2026 wrapped',
  },
  {
    id: 'euro-rail',
    name: 'Europe Rail Loop',
    hookTitle: 'Euro summer 2026',
    legs: [
      jleg('London', 'Paris', 'train', 'Eurostar'),
      jleg('Paris', 'Interlaken', 'train', 'Alps express'),
      jleg('Interlaken', 'Milan', 'train', 'Scenic pass'),
      jleg('Milan', 'Amalfi Coast', 'car', 'Coastal drive'),
      jleg('Rome', 'Santorini', 'plane', 'Aegean sunset'),
    ],
  },
];

export function defaultJourneyState() {
  const preset = JOURNEY_PRESETS[0];
  return {
    routeColor: 'blue',
    pace: 'balanced',
    units: 'km',
    hookTitle: preset.hookTitle,
    hookSubtitle: '2026',
    handle: '',
    showBorders: true,
    showDistancePop: true,
    showCountryStamp: true,
    showCityFlags: true,
    introPhoto: null, // Optional { url, img } local photo for opening hook
    legs: preset.legs.map((l) => ({ ...l, from: { ...l.from }, to: { ...l.to } })),
  };
}
