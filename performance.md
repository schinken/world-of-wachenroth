# Performance review

The terrain blur now runs in about **70 ms**, saving about **one second of world generation** in the A/B trial. The game also offers fixed render resolutions, uses deadline-based frame pacing, and refreshes the shadow map at 30 Hz during ordinary movement.

## 1. Speed up terrain generation

The title was ready for its first render after about **6.8 s** in two local runs. The first render call returned after about **7.3 s**.

| Startup step | Time |
| --- | ---: |
| World | 2.94–2.95 s |
| Houses | 1.26–1.27 s |
| Props | 0.56–0.57 s |
| Vegetation | 0.48–0.49 s |

The original world step spent **1.34 s** generating terrain surface maps, including **0.98 s** across four calls to `soften()`. The blur now uses direct typed-array loops in place of per-pixel callbacks. The horizontal pass writes to a `Float32Array`, and the vertical pass keeps one running sum per column so it can process whole rows. This preserves edge clamping and rounding for the maps used by both the terrain shader and ground material lookup. [Terrain blur](src/world/surface.js#L278)

In a separate browser A/B trial with two runs per version, the blur fell from **1.02–1.09 s to 67–74 ms**, and the world build fell from **2.97–3.17 s to 1.99–2.01 s**. The implemented blur matched the original output byte for byte across 60 cases covering full-sized random, constant and sparse inputs, the radii used in the game, and edge cases with one row or column.

[Terrain noise](src/world/noise.js) caches lattice values and interpolation weights for each octave. The Voronoi generator wraps its seed grid once and compares squared distances. In two local Chrome A/B runs against `656fd70`, rock tops, rock sides, red earth and cobblestones together took **0.54–0.58 s** compared with **1.30–1.34 s**. The four 1024 × 1024 textures matched byte for byte. The cache lasts only for the calculation and adds no image downloads.

Reducing the initial size of [house mesh lists](src/buildings/house-mesh.js) from 4096 to 512 vertices reduced their combined buffer capacity from **390 MB to 288 MB** at the end of house construction. This measures allocated array capacity. Browser memory use also depends on garbage collection and the GPU. With direct position writes, two local trials took **0.78–0.81 s** from the start of geometry generation through chunk assembly, down from **0.90–0.92 s**. These measurements exclude atlas painting.

In the original profile, houses spent **0.67 s** building individual meshes, **0.34 s** painting atlases and **0.20 s** assembling the chunk meshes. Compare the CPU saved with the transfer and decode costs. If precomputing house geometry, preserve the building collision, doorway and interior data produced during setup. [Terrain texture creation](src/world.js#L244) · [House generation](src/buildings/houses.js) · [Startup build order](src/rendering/scene.js)

The baseline production bundle is **2.19 MB** minified, **779 kB** gzip or **653 kB** Brotli in a local build. The map contributes **634 kB** of minified JavaScript and Three.js contributes **595 kB**. Include a cold-cache run over a throttled connection before choosing which generated data to ship. [Map data](map.js) · [Build script](package.json) · [Bundle caching](tools/stamp.js)

## 2. Improve render scaling and frame pacing

At 1920 × 1080 CSS pixels in the street view, switching from render scale **1.5** to **1.0** reduced median GPU time from **7.86 ms to 4.71 ms** with full shadow refreshes. At 1280 × 760, switching from **1.0 to 0.75** reduced median GPU time from **5.24–5.53 ms to 4.52–4.70 ms** across two samples at each scale. The **3D-Auflösung** setting now offers automatic scaling and fixed scales of **75%, 100%, and 150%**. Automatic mode can step down to 75% after sustained slow frames. Switching back to automatic starts it at the device pixel ratio, capped at 150%. [Graphics settings](src/hud/settings.js#L108) · [Automatic scaling](src/rendering/timing.js#L35)

The old 60 fps cap waited for a gap of at least **14.17 ms** between rendered frames. On a steady 144 Hz display, that meant rendering every third refresh at **48 fps**. The loop now advances a deadline by whole frame intervals, carrying the fractional timing over to the next frame. Synthetic browser timestamps at **60, 90, 120, and 144 Hz** produced the expected frame counts at both caps and in unlimited mode. The simulation still uses elapsed time between rendered frames. The title fly-over also runs at a consistent speed across refresh rates. [Frame loop](src/main.js)

## 3. Refresh the shadow map less often

The original 2048 × 2048 directional shadow map redrew every frame. Reusing the last shadow map in stationary-camera trials removed **0.5–0.6 ms** from median CPU render time while keeping shadow sampling enabled. The street shadow pass alone submitted about **137,000 triangles** per refresh. GPU results for shadow reuse varied by render scale. [Shadow setup](src/rendering/lighting.js#L28) · [Shadow refresh logic](src/rendering/lighting.js#L104)

| View at 1280 × 760 | CPU render with refresh | CPU render with cached map | Shadow triangles per refresh |
| --- | ---: | ---: | ---: |
| Street | 3.1 ms | 2.5 ms | 137,000 |
| Meadow | 2.2 ms | 1.7 ms | 86,000 |
| Above the village | 2.6 ms | 2.0 ms | 119,000 |

The game now targets a 30 Hz shadow refresh, with immediate updates on large camera or shadow-center moves, sun direction changes, and WebGL context restoration. On a repeatable 10.4 m run at 60 fps, refreshes fell from **78 to 39** over 78 rendered frames. Mean CPU render time fell from **2.50–2.55 ms to 2.29–2.30 ms** over two runs per mode. Browser checks verified first-frame refresh after a 90° turn, teleport, and sun direction change, and confirmed the cached projection was held between updates. [World rendering](src/rendering/scene.js) · [Sun direction updates](src/rendering/lighting.js#L46)

## Lower priority

- **HUD and gathering items.** The original measurements showed **0.2–0.3 ms** per stationary frame in the three views. Nameplates and the minimap now share one quest marker calculation per villager per frame. Hidden gathering items skip terrain-height lookups but keep rotating so their animation stays continuous. Profile during movement before considering a longer-lived marker cache. [HUD updates](src/rendering/hud-update.js) · [Gathering models](src/rendering/gatherable-models.js) · [Quest marker calculation](src/quests.js)
- **Multiplayer tick.** Mob messages already use distance filtering, but the server still builds a JSON row for every mob each tick and checks every row against each placed player. Player snapshots also serialize all other placed players for each recipient at 10 Hz. Use the existing tick metrics under a representative player load before changing the protocol. If this path is hot, build typed mob snapshots and serialize only relevant rows, then consider a spatial index. Preserve the 170 m enter radius, 185 m leave radius and periodic full refresh. [Server tick](server/src/main.rs#L146) · [Snapshot loops](server/src/world/broadcast.rs) · [Tick metrics](server/src/ops.rs#L72)

## Measuring a local build

Run `npm run perf` with Chrome installed to build and measure the production page.
Use `node tools/perf.js` for the development page. Each run starts a fresh browser
context at 1280 × 760. The JSON result reports elapsed time from navigation until
the first observed draw, then the median and 95th percentile of 60 game frame
intervals after starting play. These include the frame cap and browser scheduling.
Run on an idle machine and compare several runs on the same hardware.

## Measurement details

The measurements use local headless Chrome with hardware-accelerated ANGLE/Metal on an Apple M1 Pro. The baseline uses the unbundled game at commit `33cf942`, fixed daylight at 14:00, and three stationary views at 1280 × 760 and render scale 1, with the frame cap disabled. The implementation's movement test uses the 60 fps cap. Render scale comparisons use the stationary street view and WebGL GPU timer queries. Startup timings include local module loading and synchronous generation, and the first-render figure measures the return from the render call. All resources were served locally. Mobile, production download time, and server load remain unmeasured.

The benchmark runner sets the game to unlimited frame rate and explicitly refreshes shadows for its bare-render measurements. Browsers without GPU timer queries still report CPU time. Keep shadow sampling enabled when isolating refresh cost. [Benchmark runner](tools/bench-run.js) · [Benchmark implementation](tools/bench.js)
