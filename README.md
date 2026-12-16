# DMX Selecta

A 2D virtual stage for testing camera-assisted fixture discovery and spatial lighting effects. The [lighting plan](LIGHTING_PLAN.md) covers the wider project.

## Try it

Download and extract the project, then open **index.html** in a recent desktop browser. No dependencies, network, camera or DMX hardware required.

1. Press **Scan rig**. The detector gets RGB frames from a synthetic sensor and writes to an in-memory 512-slot universe. Probe frames run offscreen. The viewer shows a steady preview during scanning to avoid displaying rapid changes.
2. Watch the horizontal chase follow physical order despite scrambled addresses. Switch to Vertical or All on. Click a fixture or table row to inspect the learned channel order or color ranges.
3. Shuffle and rescan. Try high noise, a blocked camera view or a shared address. Shared fixtures are omitted from independent effects. Blackout stops the simulated effect until Play or a new scan.
4. Export the detected patch as JSON for inspection. Coordinates are pixels in a 160 × 90 image with the origin at top left. DMX addresses start at 1.

## How discovery works

The detector in engine.js receives a capture function, without access to fixture definitions. It subtracts a dark frame, finds connected light spots and recursively splits address ranges, skipping dark groups. For independently emitting fixtures it compares individual responses at two intensities with RGB, white and amber references. For a single slot it sweeps 0–255 and segments color plateaus, including combination colors. Playback picks the nearest preset and sends its midpoint value. The validator compares results against the hidden rig only after discovery.

Run **node test.js** using Node 24. The default suite covers 30 seeded rigs at two noise settings. It checks position, starting address, emitter order, macro boundaries and colors, shared addresses, a probe budget and chase output. An exact map requires a position error under two pixels and macro RGB errors under 28 per component. A hidden fixture counts as missing. These tests measure simulator consistency, not field accuracy.

## Limits

This lab infers visible channel behavior, not manufacturer or model. It assumes isolated stationary spots, a fixed background and camera, additive independent emitters, and static stepped single-slot palettes with zero off. It does not handle a continuously cycling time-based program, master dimmer gates, shutters, color wheels with separate intensity controls, overlaps, optical reflections, lens distortion or 3D depth. Unsupported modes may be misclassified. The camera preview shows playback or the standby scene, not a live webcam.

There is no physical output. Never route these arbitrary channel sweeps to real equipment. Any hardware trial needs a separate, restricted test procedure using confirmed profiles. See the V1 camera experiment in the plan.
