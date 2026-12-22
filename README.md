# ReelWrap — Open-Source Viral Instagram Reel Studio

Create crisp **9:16 vertical Instagram Reels**, Shorts, and TikToks right in your browser — **free, MIT-licensed, zero watermarks, zero uploads**.

## Included Viral Templates

1. **Journey Map (Satellite Travel Wrap)** — Full-bleed real satellite terrain map (`Esri World Imagery` CORS tiles), glowing white country borders (`world-atlas` 50m), real highway road routing (`OSRM`), crisp Canvas vector country flags, multi-transport icons (`Flight`, `Car`, `Bus`, `Train`, `Boat`), floating `+km` distance popups, bottom country stamp, optional opening personal photo hook, and zoomed-out finale map. Search any town worldwide via OpenStreetMap Nominatim.
2. **2026 Flight Globe Wrap** — Animated 3D rotating world globe using Natural Earth coastlines (`world-atlas`), elevated great-circle flight arcs with true horizon occlusion, rotating vector jet marker, highlighted visited countries, live odometer stats, and a shareable finale summary card.
3. **Year in Numbers (Stats Recap)** — Kinetic rolling-counter recap reel in the viral "Year Wrapped" style.
4. **Beat-Cut Photo Montage** — Drop local images to create a BPM-synced photo cut reel with Ken Burns zoom, flash cuts, and subtle film grain. All photos stay 100% on your device.

## Features

- **210+ Built-in Airports + 37 Backpacking Hubs + Live Worldwide Place Search** (Nominatim fallback for any town on Earth)
- **Real Highway Routing** for Car, Bus, and Train legs via keyless OSRM (with organic bezier fallback offline)
- **Automatic Satellite Tile Preloading** before video export so exported reels are razor-sharp from frame 1
- **Direct Video Export**: `1080×1920` (9:16), `1080×1080` (1:1), or `1920×1080` (16:9) via browser-native `MediaRecorder` (`MP4 H.264` where supported, `WebM VP9` fallback)
- **End-Card PNG Export** for Instagram Stories or carousel slides
- **Instagram Safe-Zone Guide** so headlines and stats never sit behind Reels UI buttons
- **Local Audio Upload** muxed directly into the exported video, plus optional subtle synthesized cues
- **Local Autosave & Trip JSON Export**

## Quick Start

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm run preview
```

## Adding Your Own Viral Trend Template

ReelWrap uses a pluggable template engine (`src/engine/templates.js`):

1. Create `src/templates/myTrend.js` exporting `getTimeline(state)` and `renderFrame(ctx, width, height, t, state)`.
2. Optionally export `preload(state, width, height)` to warm external map/image assets before export.
3. Register it in `TEMPLATES` inside `src/engine/templates.js`.

## License

[MIT](./LICENSE)
