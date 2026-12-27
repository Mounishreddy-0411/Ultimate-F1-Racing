# Ultimate F1 Racing

A modular, browser-based 3D Formula 1 racing game built with **HTML5**, **CSS3**, **JavaScript**, and **Three.js (WebGL)** — zero build tools, zero external CDN dependencies, and fully offline-ready.

## Description

**Ultimate F1 Racing** delivers a cinematic motorsport hub and 3D driving experience directly in the browser. It combines a full-screen Garage, 10 Formula 1 teams with configurable driver lineups, 5 full-length Grand Prix circuits (`4.31–6.20 km`), realistic-feeling driving physics, competing AI opponents, four playable race modes, procedural Web Audio F1 synthesis, and a persistent Career & Championship progression system powered by `localStorage`.

## Features

- **Cinematic Main Menu & Navigation Hub:** Dark motorsport interface with bespoke key art, top navigation bar (logo, active chassis, live race credits, controls modal, driver profile), keyboard arrow/`Escape` navigation, and smooth screen transitions.
- **Immersive 3D Driving Engine (`Three.js r149`):**
  - Procedural **120-mesh 3D Formula 1 car** (`11,424` triangles/car, shared materials & `LatheGeometry` slick tires, 34 LOD fine-detail parts) with beveled monocoque, undercut sidepods, airbox & T-Cam, multi-element front wing, rear wing with **animated DRS flap**, curved titanium Halo, driver helmet & visor, compound sidewall rings, spinning metallic hubs, steering front wheels, glowing brake discs, rain/brake LED, and exhaust flame.
  - **Lightweight Optimized Environments:** `PMREMGenerator` sky-dome reflections, bump-mapped asphalt, red-and-white FIA kerbs, Armco/TecPro barriers with wire catch fencing, `100m`/`50m` braking boards, 3D pit lane & pit garage complex, tiered grandstands, and `THREE.InstancedMesh` trees and lamps.
  - **Graphics Presets:** `LOW`, `MEDIUM`, and `HIGH` quality modes with automatic hardware-based defaults.
  - **3 Camera Modes:** `CHASE`, `COCKPIT` (with Halo & steering front wheels), and `TV POD`, plus a **dedicated corner minimap** separate from the driving view.
- **10 Formula 1 Teams & 5 Full-Length Circuits:**
  - **Teams:** Mercedes-AMG Petronas, Scuderia Ferrari, Oracle Red Bull Racing, McLaren, Racing Bulls, BWT Alpine, Audi, Atlassian Williams Racing, Cadillac Formula 1 Team, and Aston Martin Aramco. *(Driver lineups are fully user-configurable — no unofficial driver-team pairings.)*
  - **Circuits** *(1:1 meter scale, `lengthKm` computed directly from playable geometry)*:
    - **Silverstone Circuit** (United Kingdom) — `5.891 km`
    - **Las Vegas Strip Circuit** (United States, neon night skyline) — `6.201 km`
    - **Yas Marina Circuit** (United Arab Emirates, sunset marina) — `5.281 km`
    - **Madring** (Spain, twilight towers) — `5.474 km`
    - **Autódromo José Carlos Pace / Interlagos** (Brazil, vibrant hills) — `4.309 km`
- **Advanced Driving Physics & Broadcast HUD:**
  - Real SI-unit physics (`1 unit = 1 m`), mass/momentum, 8-speed **Automatic & Manual** gearbox, RPM shift LEDs & rev limiter, speed-dependent steering, understeer/oversteer, drifting, handbrake, **DRS zones** (auto-closes on brake), **4-tire wear/temperature/grip** (`SOFT` / `MEDIUM` / `HARD` / `INTER`), fuel burn, front wheel lock-up, kerb suspension bounce, titanium sparks, high-speed camera vibration, peripheral speed lines, live race tower, gap ahead/behind, `DISTANCE` readout, and track-limits warnings / `+5s` penalties.
- **AI Racing & Hardened Lap Detection:**
  - AI opponents with racing lines, corner braking look-ahead, lateral overtaking, defensive line cover, and car-to-car collisions (`4.2 m` radius).
  - **8-gate sequential windowed checkpoint system**, forward-direction start/finish crossing validation, minimum lap distance threshold (`>= 78%`), and lap cooldown to block shortcuts and reverse-crossing exploits.
- **4 Playable Race Modes:**
  - **Grand Prix Weekend:** Practice → Qualifying (`60s` timer + flying laps) → Starting Grid → Main Race → Checkered Flag Results.
  - **Quick Race:** Select difficulty (`EASY` / `MEDIUM` / `HARD` / `PRO`), AI count (`1` / `3` / `5`), and race distance (`3` / `5` / `10` laps).
  - **Time Trial:** Solo against the clock with persistent per-circuit personal bests.
  - **Practice:** Free solo driving and tire testing.
- **Full-Screen Garage, Career Mode, Rewards & Audio:**
  - 8 paint colors, 5 racing liveries, 4 upgrade categories (`Engine`, `Tires`, `Aerodynamics`, `Brakes`, max LVL 5), locked/unlocked vehicles, virtual currency, driver name customization, and upgrade history.
  - **Zero-fake-stats Career Mode** (`Races`, `Wins`, `Podiums`, `Poles`, `Fastest Laps`, `Titles`, `Points`, `Reputation`, `Race History`), **9 cosmetic unlockable rewards**, podium trophy celebration, and confirmation-protected career reset.
  - **Procedural Web Audio F1 Engine & SFX Synth** (`DynamicsCompressorNode`, multi-harmonic V6 + turbo whistle, shifts, tyre squeal, kerb rumble, gravel/grass, wind, crowd, DRS beep, start signal, checkered flag fanfare) with a **5-bus Audio Mixer + Mute**.

## Technologies Used

- **HTML5** (semantic UI shell, overlays, Canvas fallback surface)
- **CSS3** (responsive dark motorsport theme, transitions, telemetry HUD)
- **JavaScript (ES6+, classic deferred scripts)** under a shared `window.UltimateF1` namespace (compatible with both `file://` and `http://`)
- **Three.js r149** (WebGL 3D rendering, local UMD bundle at `assets/vendor/three.min.js`)
- **Web Audio API** (procedural multi-bus sound synthesis)
- **Web Storage API (`localStorage`)** (client-side save persistence with safe corrupt-data fallback)

## How to Install and Run

No build step, package manager, or internet connection is required.

1. **Clone or download the repository:**
   ```bash
   git clone https://github.com/<your-username>/ultimate-f1-racing.git
   cd ultimate-f1-racing
   ```
2. **Launch directly in your browser:**
   Open `index.html` by double-clicking it in Chrome, Edge, Firefox, or Safari.
3. **Or serve locally over HTTP (optional):**
   ```bash
   python -m http.server 8000
   ```
   Then visit `http://localhost:8000`.

## Keyboard Controls

| Key | Action |
| --- | --- |
| `W` / `↑` | Accelerate |
| `S` / `↓` | Brake / Reverse |
| `A` / `←`, `D` / `→` | Steer Left / Right |
| `Space` | Handbrake / Drift |
| `E` / `Q` | Upshift / Downshift (switches to Manual) |
| `F` | Toggle DRS (inside green DRS zones) |
| `R` | Reset car to nearest circuit centerline |
| `C` | Change Camera (`CHASE` → `COCKPIT` → `TV POD`) |
| `Esc` / `P` | Pause / Resume (in race) · Back / Close modal (in menus) |
| `F3` | Toggle FPS counter |
| On-Screen `TOUCH` | Mobile multi-touch driving controls |

## Project Structure

```text
ultimate-f1-racing/
├── index.html          # Main entry point & screen markup
├── style.css           # Cinematic motorsport styling & responsive layouts
├── game.js             # Core game loop, state machine & module orchestration
├── LICENSE             # MIT License & third-party credits
├── .gitignore          # Git ignore rules
├── README.md           # Project documentation
├── js/
│   ├── config.js       # Constants, GameState enum & key bindings
│   ├── teams.js        # 10 Formula 1 teams & configurable driver slots
│   ├── circuits.js     # 5 full-length circuits, DRS zones & track metrics
│   ├── data.js         # Unified data aggregator (paints, liveries, upgrades, points)
│   ├── input.js        # Keyboard & multi-touch input manager
│   ├── entities.js     # Base Track, Car, OpponentAI & LapCounter models
│   ├── car3d.js        # 120-mesh procedural 3D F1 car (shared materials & LOD)
│   ├── world3d.js      # Three.js circuits, sky dome, PMREM, InstancedMesh & cameras
│   ├── renderer.js     # Graceful 2D Canvas fallback renderer
│   ├── physics.js      # SI-unit F1 physics, gearbox, DRS, fuel, lock-up & 4-tire model
│   ├── audio.js        # Multi-bus procedural Web Audio F1 sound engine
│   ├── modes.js        # GP Weekend, Quick Race, Time Trial, Practice & Qualifying
│   ├── career.js       # Career stats, history, rewards & driver profile
│   ├── ai.js           # AI racing lines, overtaking, defending & 8-gate lap detection
│   ├── garage.js       # Interactive garage, customization, upgrades & currency
│   ├── championship.js # Championship Hub, driver editor & standings
│   ├── menu.js         # Race selection, settings mixer & hero parallax
│   └── hud.js          # Broadcast HUD, lap clock, race tower, modals & minimap
└── assets/
    ├── vendor/three.min.js   # Local Three.js r149 UMD bundle (MIT)
    ├── images/hero-car.jpg   # Original hero main menu artwork
    ├── images/favicon.svg    # App icon
    ├── fonts/.gitkeep        # Placeholder for optional custom fonts
    └── sounds/.gitkeep       # Placeholder for optional audio assets
```

## Save Data (`localStorage`)

- `ultimate_f1_racing_profile_v2` — Settings, audio mixer, graphics quality, race selection.
- `ultimate_f1_racing_garage_v2` — Credits, unlocked cars, customizations, upgrades.
- `ultimate_f1_racing_championship_v1` — Team, configurable driver lineups, standings.
- `ultimate_f1_racing_career_v1` — Real career stats, race history, upgrade history, rewards.
- `ultimate_f1_racing_records_v1` — Per-circuit Time Trial personal best lap times.

All save loaders validate JSON safely and fall back to clean defaults if data is missing or corrupted.

## Current Development Status

**Pre-release (Stages 1–10 implemented, full-length circuit rebuild & optimization complete).**

- **Verified via automated/headless checks:**
  - All 19 game JS modules pass `node --check` syntax validation.
  - All 24 HTML script/asset links resolve and all 166 HTML IDs referenced in JS exist.
  - Headless VM boot (`DOMContentLoaded`) succeeds cleanly with zero load/boot errors.
  - All 5 circuits verified for continuous closed geometry (0 self-intersections), full real-world scale lengths (`4.309–6.201 km`), full-distance player & AI lap completions, and shortcut/reverse-crossing blocking.
  - Secret/credential scan and local-path scan are clean.
- **Pending live browser verification before final v1.0 tag:**
  - Interactive manual driving and visual inspection of Chase/Cockpit views & track seams in a live browser.
  - Live WebGL FPS profiling (`F3`) across `LOW` / `MEDIUM` / `HIGH` presets.
  - Physical Web Audio speaker playback verification.

## Known Limitations

- **Procedural 3D assets:** Cars and tracks use sculpted procedural Three.js geometry and canvas PBR textures rather than external `.glb`/`.gltf` CAD models.
- **Procedural audio:** Engine and surface sounds are synthesized with the Web Audio API rather than recorded audio samples.
- **Simplified track layouts:** Circuit centerlines are game-simplified schematic layouts inspired by each venue, not laser-scanned replicas.
- **Weather:** Ambient rain audio and a 3D rain weather mode are not yet implemented.
- **AI pace balance:** In headless full-length simulation, the slowest AI finishes roughly `17–29 s` behind a full-throttle autopilot on Lap 1; pack pace can be tightened after live playtesting.
- **Minor UI label:** The main menu footer displays `BUILD 0.4.0`.

## Third-Party Credits & Licensing

- **[Three.js r149](https://threejs.org/)** — MIT License (`assets/vendor/three.min.js`).
- **Project License:** MIT License — see [LICENSE](LICENSE).
- **Non-Affiliation Notice:** Fan-made interactive concept for educational and portfolio use. Formula 1 team and circuit names are referenced without official affiliation; all car models, liveries, procedural audio, UI visuals, and schematic track layouts are original.
