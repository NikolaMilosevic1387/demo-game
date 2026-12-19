<img src="assets/icon.svg" width="64" height="64" alt="">

# YUGO RUN: BEOGRAD

A stylized browser street-rally game built with **Three.js r187 `WebGPURenderer` + TSL (`three/tsl`)** (with automatic **WebGL 2** fallback), inspired by `rallyrun.io`'s comic ink-outline aesthetic and arcade-rally drift physics, starring the iconic **1980s Yugo 45 (Zastava Koral)** racing a complete **~3.3 km closed street lap through Belgrade**.

## Quick Start (Zero Build Step)

Run from the project folder:

```powershell
python -m http.server 8080
```

Or double-click / run `.\start.ps1`, then open **http://localhost:8080/**.

- Force WebGL 2 fallback check: `http://localhost:8080/?webgl=1`
- Toggle TSL ink outlines off: `http://localhost:8080/?ink=0`

## Controls

| Action | Keys / Input |
| :--- | :--- |
| Drive / Steer | `W A S D` or `Arrow Keys` (Gamepad & Touch supported) |
| Handbrake Drift | `Space` |
| Cycle Camera (`Chase` / `Close` / `Hood`) | `C` |
| Instant Restart | `R` |
| Garage / Menu | `Esc` |

## Highlights

- **WebGPU + TSL Ink Pipeline**: Custom inverse-depth Laplacian silhouette outline + warm interior rim light + ACES Filmic tone mapping compiling cleanly to both WGSL (WebGPU) and GLSL 300 ES (WebGL 2).
- **Stylized 1980s Yugo 45**: Tapered greenhouse, slatted grille with `YUGO` badge, rectangular fluted headlights, bumper-mounted turn signals, C-pillar louvers, rear defroster lines, `ZASTAVA` / `YUGO 45` badges, `BG·045-YU` plate, 8-slot 13" steel rims, 5 classic Zastava paints, Rally 45 / Stock 45 HP specs, and Fog Lamps / Belgrade TAXI / Clean roof options.
- **Full Belgrade Street Lap (3 Sectors)**: Trg Republike → Terazije (Palata Albanija & Hotel Moskva) → Beograđanka → Slavija Roundabout (animated musical fountain & Hram Svetog Save skyline) → Nemanjina tram corridor (animated Belgrade GSP trams) → Savamala / Beton Hala → Brankov Most (Sava River, Genex Tower & Ada Bridge skyline) → Kosančićev Venac *kaldrma* cobblestone hairpins → Kalemegdan Fortress & Pobednik Overlook → Finish.
- **60 Hz / 12-Substep Rally Physics, Procedural 903cc WebAudio Synth & Personal-Best Ghost Replay**.
