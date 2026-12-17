# Halcyon Rheostat

**Halcyon Rheostat** is a 2D platformer and salvage-control puzzle-action game set in a moonlit cove. You play as a tidepool engineer running across coastal catwalks to tune dual rheostat stations, regulate conveyor belt speeds, vent excess steam pressure, and prevent salvage pods from colliding in the central junction.

## Game Concept

Two salvage belts (**Belt A** and **Belt B**) feed glass float pods toward a shared central junction. Each station's rheostat controls its belt's resistance:
- **Higher resistance** slows the belt down but increases system pressure.
- **Lower resistance** speeds the belt up and relieves pressure.
- **Junction collisions** or **pressure crossing the redline** end the shift.

## Main Features

- **Main Menu & Navigation**: Interactive Play, Instructions, Settings, and Credits screens with keyboard and mouse support.
- **30 Authored Phases across 5 Coastlines**: Progressive mechanics including heavy float glass, relief valves, drifting eddies, retreating ebb tides, moving spans, and sticky dials.
- **Scoring & Star Ratings**: Real-time score calculation with delivery combo bonuses, time bonuses, and low-pressure bonuses.
- **Achievements & Persistence**: LocalStorage save system for unlocked phases, best scores/stars, achievements, and audio/accessibility settings.
- **Procedural Web Audio**: Synthesized sound effects (jump, dial, delivery, vent, warning, win/lose) and ambient moonlit cove background music with mute and volume controls.
- **Interactive Tutorial & Accessibility**: Contextual tutorial prompts in Phase 1.1, keyboard navigation, high-contrast toggle (`H`), and responsive 16:9 cabinet layout.

## Gameplay Instructions

1. Select **Play** from the Main Menu and choose an unlocked coastline and phase.
2. Run along the rock ledges and wooden spans to reach **Station A** (left) or **Station B** (right).
3. Adjust resistance (`Q` / `E` or mouse wheel) so pods from opposite belts do not enter the central junction at the same time.
4. Watch the central **Pressure Gauge**. When available, stand near the central relief valve and press `F` to vent steam.
5. Deliver the target quota of salvage pods before time runs out or pressure hits the redline.

## Controls

| Action | Keys / Input |
| :--- | :--- |
| Move Left / Right | `A` / `D` or `Left` / `Right` Arrow |
| Jump | `Space`, `W`, or `Up` Arrow |
| Tune Nearby Rheostat | `Q` / `E`, `[` / `]`, or Mouse Wheel |
| Vent Pressure | `F` (near central valve) |
| Pause / Resume | `P` or `Esc` |
| Restart Phase | `R` |
| Toggle Sound | `M` |
| Toggle High Contrast | `H` |

## Level Details

1. **Sheltered Cove** (Phases 1.1–1.6): Core movement, rheostat tuning, junction timing, and pressure gauge basics.
2. **Rising Current** (Phases 2.1–2.6): Faster schedules, paired cargo, high rock ledges, heavy float glass, and the relief valve.
3. **Drifting Eddies** (Phases 3.1–3.6): Swirling eddies that boost passing belts and push the engineer.
4. **Ebb Tide** (Phases 4.1–4.6): Retreating waterline, slick stone, moving wooden span, sticky dials, and lower redlines.
5. **Moon-Tide Finale** (Phases 5.1–5.6): High starting pressure, tight arrival windows, and the final salvage run.

## Technologies Used

- **HTML5 Canvas** for 2D rendering, particles, and UI overlays
- **Vanilla JavaScript (ES5/ES6)** for game engine, physics, and state management
- **Web Audio API** for procedural sound effects and ambient music
- **CSS3** for responsive 16:9 cabinet framing

## Installation & How to Run

1. Clone the repository:
   ```bash
   git clone https://github.com/madesh77-coder/halcyon-rheostat.git
   cd halcyon-rheostat
   ```
2. Open `index.html` directly in any modern web browser, or serve the folder with a local static server:
   ```bash
   npx serve .
   ```

## Project Folder Structure

```text
halcyon-rheostat/
├── index.html      # Main HTML entry point and canvas container
├── style.css       # Responsive 16:9 cabinet styling and accessibility focus rules
├── config.js       # Tunable physics, belt, pressure, and junction constants
├── levels.js       # 5 coastlines and 30 deterministic phase definitions
├── audio.js        # Procedural Web Audio SFX, ambience, and background music
├── render.js       # Canvas 2D world, HUD, menu, and overlay renderer
├── game.js         # Core GameEngine, CampaignApp, input, save, and achievements
└── README.md       # Project documentation
```
