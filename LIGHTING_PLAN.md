# DMX Selecta
## Feasibility review and revised implementation plan

15 December 2026 · Lighting only · Planning estimates, pending bench tests

**Recommendation — proceed with a supervised, one-universe lighting pilot.** Get a real wash following music and obeying a physical blackout control by week 4. Spend the remaining eight weeks making it musically useful, predictable under load and recoverable when equipment fails. Treat week 12 as a rehearsal decision. A public show needs a separate sign-off for the actual rig and venue.

The operator should be able to load a saved patch, confirm a dark start, tap tempo, let audio drive a look, take over individual controls and return to the current beat without restarting the show. Neither deck data nor a camera is required. The DJ widget and iOS app are separate projects with no deliverables or dependencies here.

### Simulator checkpoint · 16 December 2026

The browser prototype runs offline. [Setup](index.html) builds mirrored
arrays up to 5 × 5, discovers simulated channel maps from camera pixels and
checks chase timing. Live / Busking recalls eight looks, queues beat or bar
changes and accepts virtual MIDI input. Saved shows reconstruct the rig and
rescan it in blackout.

The [local mix rehearsal](README.md#rehearse-with-a-local-drum-and-bass-mix)
drives the same engine from a preanalysed recording. It estimates a tempo
between 165 and 185 BPM and selects a look every four estimated bars.
The analyser can see future audio. The live line-input design will need
separate testing with only past and present samples available.

### Streaming prototype · 17 December 2026

The [streaming rehearsal](README.md#streaming-rehearsal) now feeds incoming
stereo PCM from a selected recording or [live audio input](README.md#microphone-or-line-input)
into a separate causal tempo and lighting engine. The silent replay checks the same clock against the
virtual rig. The preanalysed rehearsal remains available for comparison.
Next, compare both clocks against independent annotations, test recovery
through blends and silence, and measure browser scheduling delay.
Simulated browser inputs cover permission handling, silent monitoring,
pause and resume, disconnection and blackout. Bench-test a physical mixer
feed for channel mapping, input processing, latency and unplug recovery.
Check both a named device and the system default for unexpected rerouting.

### Audio-to-light timing

The streaming prototype now estimates kick, snare and hi-hat attacks and
routes them to dimmable groups. Five [drum patterns](README.md#route-drum-hits-and-spectrum-bands)
combine hit-driven chases, mirrored waves and pulses with per-instrument
peak and decay. A ten-band spectrum can also drive the rig.
Run `npm run check:drums` to measure signed onset errors and missed and
extra triggers for synthetic attacks, fills, simultaneous hits and sustained
bass. Repeat with independently labelled music before judging real drum
accuracy. The initial attack of the bass-only test still registers as a kick.

**First experiment.** Run `npm run check:sync`. Sixteen synthetic kick pulses
drive one virtual white dimmer through the streaming detector at 30 lighting
updates per second. The model assumes 15 ms input delay, 40 ms fixture delay,
60 camera frames per second and 50 ms delivery delay. It records the first
camera exposure above a brightness threshold and the later frame arrival.
Changing delivery delay alone must leave the measured exposure times intact.
This is a simulation with known timestamps and no real device jitter.

**Three-lamp timing experiment.** The [timing lab](timing.html) learns
command-to-exposure times from 12 irregular probes and checks a separate
18-kick sequence. Five stable detections permit one forecast at a time.
With the default settings the middle lamp's median exposure lag fell from
88 ms to 7 ms, but its 95th percentile absolute error remained 104 ms.
One omitted kick produced an extra flash on each lamp. Keep prediction
in the simulator while testing transitions, silence and real device clocks.

**Isolated camera and Art-Net bench.** The [test guide](BENCH.md) covers
the localhost sender, verified direct-slot discovery and known maps. This
is a separate physical output path for supervised LED tests. Validate
the actual node, loss of signal, camera exposure and manual blackout
before extending it to live music. It has no exposure timestamp calibration.

**Physical calibration milestone.**

1. Define the reference at the listening position. Record an electrical
   audio tap and the acoustic signal separately where possible. Measure
   mixer, speaker, propagation and microphone offsets at that position.
2. Put audio sample timestamps, lighting commands and camera exposure
   timestamps on a common clock. Use a synchronised reference light and
   audio pulse to measure fixed offsets and clock drift. If only frame
   arrival is available, report the combined uncertainty. Never subtract
   an assumed camera delay from a real measurement.
3. Track brightness in each mapped fixture region under fixed exposure.
   Match unique, irregularly spaced test pulses to avoid pairing with
   the wrong beat. Separate onset and peak, account for exposure time
   and rolling shutter, and report median signed lag, jitter, 95th
   percentile absolute error, missed pulses and unmatched observations.
4. For a stable beat grid, schedule predictable cues early by a bounded,
   verified per-fixture amount. Recheck on independent passages. Exclude
   intentional chase offsets and wheel travel from the error target.
   Suspend prediction on low confidence, tempo changes or lost signal.
   Keep camera feedback slow and optional. Never let it release blackout.
5. An unexpected hit can only trigger after evidence arrives. For closer
   alignment, evaluate a direct mixer feed ahead of the house audio path
   or a recorded source with lookahead. Preserve the DJ monitor path.
   Report residual error rather than promising zero latency.

### Next rehearsal milestone

Measure whether the cues land where a DJ would place them before tuning
the scene thresholds again.

1. **Mark the music independently.** On a private copy of a mix, mark
   downbeats, builds, drops and breaks by ear before viewing the estimated
   timeline. Include quiet sections, blends and tempo changes. Reserve a
   second recording for a check after tuning.
2. **Score the timing.** Compare beat times with marked beats and report
   median and 95th-percentile absolute errors in milliseconds. Record
   downbeat errors separately. A steady pulse can still be a beat late
   at the start of every bar.
3. **Score the scenes.** Match each estimated Peak entry to at most one
   marked drop within one beat. List early, late, missed and extra entries.
   Review mismatches with Replay transition. A sustained loud section may
   deserve a Peak look even when the DJ hears no drop.
4. **Check the operator workflow.** Run the same passage on a small wash
   array and a mixed rig. Try manual takeover, return to Auto looks and
   blackout during a queued wheel change. Record any surprising behaviour.

Run `npm test` for synthetic checks and `npm run check:mix` for a private
full-length simulation. These verify internal consistency. Musical alignment
still needs independent annotations. Keep recordings and annotations local.
Physical camera, MIDI and DMX acceptance tests remain outstanding.

### Planning assumptions

One full-time engineer with access to the DJ/operator for rehearsals, an Apple Silicon Mac, a stereo line input, one MIDI controller, one buffered USB interface and a representative RGB or RGBW wash by week 1. A moving head and its manual are needed by week 7. These are proposed test resources, not confirmed inventory. Choose the interface already owned if it passes the bench test. Use ENTTEC DMX USB Pro as the reference if a choice is needed.

**Baseline scope** covers a saved manual patch, a limited GDTF importer, one output driver, one MIDI mapping, line audio with tap fallback, live preview, three editable looks and recovery controls. Limit the first rig to verified fixture modes on one 512-slot universe. If hardware arrives late, continue replay and simulation work and move the physical acceptance date. Simulation alone cannot qualify an output driver.

## V1 camera prototype

The 2D discovery lab in [index.html](index.html) is included in V1 as a separate simulation. Run its regression tests before changing the detector. Track exact visible maps, missed fixtures, false matches, shared controls and probe count. The viewer demonstrates effects in camera coordinates. The exported maps remain simulation-only.

In weeks 7–8, if a camera and isolated test rig are available, validate one known wash under fixed exposure. Use only a reviewed intensity channel, correlate timestamped frames with commanded changes, then repeat with two fixtures. Compare camera centroids with operator labels and measure settling time and false detections. Keep this experiment off the show output path. Never replay the simulator’s arbitrary probes on equipment. Defer general physical discovery and calibrated 3D to later trials.

## Unified desk and room mapping

**Field test baseline.** The operator reported repeatable wall-spot detection and successful Horizontal, Pairs and Wash playback on three six-channel lights. Vertical still needs a staggered layout. The earlier UDP send fault remains unexplained. Verify recovery and independent blackout before relying on live output.

### One launcher and three tabs

- [ ] Keep browser testing simple with one local address and one shared rig. Setup connects the controller, camera and audio. Rig contains Camera Patch and Room Map. Live opens the same rig with a preview, pattern, palette, direction and brightness. Put diagnostics and rehearsal tools under More.
- [ ] Keep Blackout and output status visible throughout. Switching internal tabs preserves playback and beat phase. Require disarm before changing the patch. Preserve existing loss-of-control protections and distinguish simulation from physical output.
- [ ] Place Fine tune beside each control. Open a contextual side drawer for details such as chase speed, spacing and fade. Keep the preview visible and retain edits when the drawer closes. Keep hover and keyboard Help optional.
- [ ] Explain disabled actions beside the button. For Scan, show the next missing step. Distinguish examples from filled values and physical checks from clickable confirmations.

### Camera Bench setup recall


- [ ] Detect the controller and prefill its address and reported universe. Restore the last local fixture map for that controller and port. Show a plain-language summary with Edit and Forget controls.
- [ ] On reconnect, flag mismatches and explain what still blocks Scan. Keep output disarmed and require fresh safety confirmation. Verify reopening the same rig needs no retyping and switching rigs never applies the previous patch automatically.

### Map the room once

- [ ] Store each fixture's mounting position in three dimensions, separately from observed beam spots. Define left and right from the audience facing the stage, depth from stage to rear and height from floor. Re-aiming a beam must leave the mount unchanged.
- [ ] Prototype Find fixture faces for a rear camera viewing crowd-facing fixtures before doors open. Use low individual pulses and an off-axis view. Test glare, reflections and repeatability against known positions. Keep Find beam spots for projected patterns.
- [ ] Calibrate a known plane using four corners and dimensions. Estimate positions only on that plane. Assign depth by truss or group and flag uncertain matches for review. A single camera view cannot establish arbitrary depth.
- [ ] Let users drag off-camera fixtures onto a floor plan and set height. Add a row by count and spacing, then duplicate it at another height for rear walls. Preserve manual placements when rescanning the stage.

### Live acceptance tests

- [ ] Bring player palettes and sequences to the verified physical output. Reopen the saved three-light rig, confirm the patch and test a slow red-to-blue transition over a horizontal chase. Check palette lock, resume and blackout before adding live music sync.
- [ ] Give patterns a Direction control for left to right, stage to rear and floor to ceiling, plus Reverse. Preserve beat and palette when switching. Group fixtures at equal positions on the chosen axis and time the wave by physical distance regardless of DMX order.
- [ ] Test a wave from stage to rear, up the rear rows and back along the sides. Include manually placed lights behind the camera. Verify wider gaps take longer to cross and equal-depth lights peak together.

### Later engineering review

#### Native engine evaluation — JavaScript, Rust and Blood

- [x] [Benchmark the Blood stereo filter prototype](experiments/blood-audio/README.md#decision-from-the-first-stereo-prototype) against JavaScript on synthetic audio. Retain the current live engine pending broader measurements.

- [ ] After usability testing, benchmark the current JavaScript engine and 25 Hz Node.js sender. Start with a repeatable horizontal chase on 25, 100, 500 and 1,000 simulated fixtures.
- [ ] Prototype the same chase in Rust and experimentally in [Blood](https://github.com/anomalyco/blood). Replay identical timestamps, fixture positions and palettes. Verify matching frames, timing and blackout behaviour before comparing speed.
- [ ] Add real-time stereo replay and UI activity. Record CPU, memory, frame jitter, missed deadlines and recovery after stalls during an extended run. Compare at equal rates, then test 44 Hz where supported. Measure physical beat-to-light delay separately in a supervised rig test.
- [ ] Document whether either prototype improves live reliability enough to justify migration. Include macOS and Windows support, hardware integration and maintenance costs. Keep the current engine unless testing shows a clear benefit.

#### Desktop packaging

- [ ] Evaluate standalone desktop packaging with the same interface and one-click startup. Keep the browser workflow available through testing.

## Technical findings

| Brief assumption | Feasibility and design decision |
|---|---|
| Strict 44 Hz on every interface | At nominal 250 kbit/s, 513 slots × 11 bits plus 92 µs break and 12 µs mark take 22.676 ms. The [DMX512-A timing table](https://tsp.esta.org/tsp/documents/docs/ANSI%20E1.11%20-%202024.pdf#page=30) gives 44 full updates/s as the maximum. [ENTTEC's API](https://support.enttec.com/dmx/usbdmx-dmx-usb-pro-70304/dmx-usb-pro-api) lists 1–40 fps and a fastest mode. Start at 40 Hz on that model. Verify each model and firmware on the wire. A raw FTDI adapter needs a different timing strategy. |
| 11.6 ms audio latency and immediate drop prediction | At 44.1 kHz the hop is 11.61 ms and the window spans 46.44 ms. A trailing window can react before it fills with new sound. Neither number measures end-to-end latency. Use a short transient path for accents and the longer FFT for musical context. A microphone hears a drop after it happens. Give the DJ a manual build/drop cue for anticipation. |
| Universal GDTF import and automatic 3D positioning | [GDTF and MVR](https://github.com/mvrdevelopment/spec) describe device types and rig layouts respectively. A start address gives no position. Enter left-to-right order first, then import verified transforms. Treat missing speed, photometry and geometry as unknown. Require a reviewed manual profile when a mode cannot be represented. |
| Blind channel scans identify every fixture and mode | Multiple fixtures can share an address or respond identically. An unknown slot may select a reset or special function. Prefer read-only [RDM discovery and personality queries](https://www.rdmprotocol.org/files/What_Comes_After_Streaming_DMX_over_ACN_%20%284%29.pdf#page=16) where supported, then operator confirmation. Camera tests should identify known, isolated dimmer channels on an empty stage. A single image yields screen location. Metric depth requires additional constraints such as surveyed geometry, calibrated views or depth sensing. See [OpenCV pose estimation](https://docs.opencv.org/3.4.20/d5/d1f/calib3d_solvePnP.html). |
| Guaranteed matching across emitters | A fixture cannot emit every target color. Begin with reviewed RGB mappings and per-fixture trim. Later convert Lab with a defined white point to [CIE XYZ](https://cie.co.at/publications/colorimetry-part-3-cie-tristimulus-values-2), fit measured linear XYZ columns with bounded least squares, constrain duty to 0–1 and apply measured response curves. Use xyY for inspection. Report clipping and measured color error. Keep UV outside automatic visible-color mixing. |
| AI classifies six sections in under 35 ms | Inference runtime excludes the listening history needed to recognize a section. No model, labeled corpus or target-machine benchmark was supplied. Begin with energy, onset density, persistence and manual cues. Compare a causal model on held-out sets before enabling it. |
| 30 fps crowd tracking drives lights within 50 ms | Waiting for a camera frame and a 40 Hz output tick alone can approach 33.3 + 25 = 58.3 ms before inference, transport or fixture response. Use crowd energy only for slow, bounded changes. Exclude automatic strobes, blinders and audience targeting. |

## Colour direction and Live interface

[Colour moods](README.md#colour-moods-in-live) now run on the simulated Live desk and both local rehearsal pages. A show can store one optional mood independent of the look pads. The [colour study](mood.html) still offers accelerated previews. Next, review first-use controls with a DJ, test a short fade into and out of Trio boost on mixing lamps and check pending wheel changes against visible output. See the [design and acceptance checks](COLOUR_DESIGN.md).

## Stepped colour policy

Classify colour mixing and intensity control separately. Never interpolate a stepped selector. During a wash fade, let RGB fixtures carry the gradient while wheels hold a complementary accent. For a new scene, queue a discrete colour and change it during darkness. On a fixture with a verified dimmer or shutter, close it before moving, allow the measured travel and settling time, then restore intensity on the next suitable cue. Skip rapid changes that cannot fit this window. Without independent intensity, default to a fixed colour. Allow deliberate hard cuts only with a verified off function. Flag fixtures without blackout capability for operator review.

Before physical use, confirm each wheel profile against the manual, exclude rotation and split-colour ranges unless explicitly requested, and measure the slowest transition in both directions. Check startup, blackout release and manual overrides separately. A single-channel mechanical wheel can visibly traverse other colours even after an instantaneous DMX jump. Disable automatic changes where that cannot be masked.

## Runtime design

Use a SwiftUI operator panel, CoreAudio and CoreMIDI on macOS, with one portable C++20 core behind a small C interface. This is a proposed staffing and integration choice. Keep Python for offline analysis if needed. Revisit Windows, ASIO and additional languages after measuring the first implementation.

1. **Capture** timestamps stereo blocks and MIDI events against one monotonic clock. The audio callback writes to a preallocated ring. No allocation, waits, device writes or UI calls in that callback. Count dropped blocks.
2. **Analysis** combines channel powers to avoid stereo cancellation. Compute flux in 20–80, 80–250, 250–4,000 and 4,000–20,000 Hz bands, capped at Nyquist. Estimate tempo from onset periodicity, smooth phase, expose confidence and offer half/double tempo correction. Let the operator set beat one. Treat bar and phrase alignment as uncertain until anchored.
3. **Show engine** evaluates a continuous beat counter and fixture order on each tick. Apply phase spread in cycles across normalized group position, using zero for a single fixture. Keep phase running during overrides. Crossfade on release. Initial looks are a static two-color wash, a traveling dimmer wave and a bounded fan sweep. Fall back to a wash on fixed heads.
4. **Output** consumes the latest complete immutable frame from a bounded exchange. A dedicated sender skips obsolete frames and records missed deadlines. Buffered hardware generates wire timing. UI, file parsing and future model inference stay off this path. The preview shows actual post-limit slot values, source age and output status.
5. **Persistence and replay** store versioned patches, fixture mode IDs, limits, mappings, presets and timestamped control events. Compare rendered frames with golden captures using a virtual clock. Distinguish reproducible frame content from operating-system scheduling jitter.

### Output and operator control

Highest priority first. Enforce fixture limits and reserved-slot protection after every merge, including manual input.

| Condition | Required behavior |
|---|---|
| Startup, patch change, reconnect or latched blackout | Use verified dark values per mode, inhibit automatic motion and require deliberate re-arm. A dark frame can retain position and nonzero control defaults. Never assume all zeroes are safe for every mode. |
| MIDI takeover | Map only approved attributes. Provide a separate on-screen blackout. Use soft pickup for absolute faders and clear held pads on disconnect. Blackout stays latched across disconnects. |
| Audio confidence drops | Coast briefly, then fade to a low static look or follow manual tempo. Distinguish intentional musical silence from a disconnected input. Display the active source. |
| Renderer stalls | Repeat the last complete frame for at most two ticks, then send the reviewed dark scene from the sender while it remains healthy. Stale model or camera events expire separately. |
| Sender crashes, USB disconnects or power fails | Software cannot force a new frame through a dead link. Test actual interface and fixture loss behavior, including hold-last. Require an independently operable means to bring the rig dark and rehearse it before public use. |

Keep strobe, reset, lamp commands and unreviewed functions unavailable to presets. Check movement envelopes on the installed rig. Thermal limits alone do not address [photosensitivity risks at live events](https://www.epilepsy.com/what-is-epilepsy/seizure-triggers/photosensitivity). Keep emergency and house lighting independent.

## Twelve-week delivery plan

Each row ends in an observable decision. The targets below are proposed acceptance criteria, not measurements.

| Weeks | Work and demonstration | Pass condition or fallback |
|---|---|---|
| 1 | Inventory exact models, firmware, modes, channel tables and audio routing. Establish independent blackout. Send a reviewed test look to one wash in an isolated bench setup. | Confirm dark start, address, color order, refresh behavior and link-loss response. If the interface fails, select another buffered device before expanding scope. |
| 2 | Build virtual clock, simulator, event replay, manual patch editor and frame monitor. Add the first hardware sender. | Reject overlaps and slot overflow. Exercise slots 1 and 512. Replay identical events twice with identical frames. Verify actual wire output with a DMX analyzer. |
| 3–4 | Integrate line input, onset accent, tap tempo, wash, dimmer wave, master fader and latched blackout. Run under normal DJ workload. | Demonstrate a 30-minute set on real lights. Test silence, input loss, MIDI removal and re-arm. If tracking is unstable, ship tap-led timing for the rehearsal. |
| 5–6 | Add tempo lock, downbeat reset, half/double correction, build/release rules, palette lock, preset save/recall and override release. | Replay annotated drum and bass, half-time, breakdown and tempo-change excerpts. Measure beat error, recovery and false accents. Preserve manual timing whenever confidence falls. |
| 7–8 | Import selected GDTF modes and add a moving head, position bounds, velocity and acceleration limits, zoom and fan sweep. | Compare each mapped byte against the manual, including coarse/fine boundaries. Test one fixed and one moving model separately. Keep unsupported modes manual and disable motion if bounds cannot be verified. |
| 9–10 | Finish saved-show loading, source indicators, trim, device reconnect, diagnostics and controller mapping. Run failure drills and a two-hour soak. | No unexpected output on launch or recovery. Every blackout drill passes. Record timing distributions, longest gaps and audio dropouts under representative load. Fix faults before adding features. |
| 11–12 | Freeze features, rehearse two full sets, repeat the installation from a cold start and prepare a known-good show, rollback copy and one-page operator checklist. | Operator can recover without a developer. Record exact approved hardware and unresolved faults. Restrict the pilot to passing modes or remain in preview if blackout or recovery fails. |

### Measurement and release criteria

- **Transport** — for the 40 Hz reference, log host send intervals and separately capture physical DMX. Target p99 host interval ≤30 ms and no unexplained wire gaps over 50 ms in the two-hour test. Track repeated frames separately using a changing test sequence. An interface may repeat stale data at a perfect cadence.
- **Response** — inject a timestamped click and record a photodiode on the wash on a shared timebase. Across 200 events report median, p95, p99 and maximum. Aim for p95 ≤100 ms for reactive accents. Separately target p95 absolute beat error ≤50 ms on stable, annotated 4/4 sections after lock. Report unlocked time and half-tempo errors so they cannot disappear from the score.
- **Control** — run 100 blackout trials across automatic and manual states. Require dark values in the next newly rendered frame, no relight until re-arm and a measured optical response for each mode. Any unexpected flash, movement or failed latch blocks release. Test independent blackout with the app stopped.
- **Audio coexistence** — require zero observed DJ playback interruptions during rehearsal. Log audio overruns, CPU peaks, thermal behavior and device changes. Reduce visualization and analysis load first if contention appears.

### Simulated blackout checkpoint

Run `node controls.test.js` for 100 offline trials on a 25-fixture rig.
The controller starts each trial lit under automatic, manual, queued or
paused playback. It triggers blackout from the desk, keyboard or virtual
MIDI controller. The test checks every simulated slot and lamp on the next
render and after attempts to resume media, seek, recall a look and raise
the master. It verifies that Play can restore light. It uses a synthetic
media clock and measures neither physical latency nor fixture behaviour.
The physical control and independent blackout checks above remain open.

### Import boundaries

Read ZIP/XML off the show thread, limit expanded size, disable external entities and reject unsafe paths. Resolve the selected mode, physical offsets, byte order, defaults, channel functions and legal ranges. Compute footprint from occupied offsets including gaps. Test virtual channels, multi-break layouts, geometry references and shared function ranges. Explicitly reject unsupported combinations before arming. Keep the manual editor available. OCR can later draft a profile with source-page references and highlighted uncertain cells for human review.

## After the pilot

Select the next investment using rehearsal evidence. Estimates assume the same engineer and exclude hardware lead time and data collection.

| Priority | Proposed work | Decision to advance |
|---|---|---|
| 1 · 2–4 weeks | Add the most useful second transport, either Art-Net unicast or sACN, then qualify another USB model separately. | Prove universe numbering, receiver loss behavior and reconnect on the target node. Budget Windows as a separate port. |
| 2 · 3–6 weeks | Expand GDTF coverage, MVR placement, RDM-assisted patching, 14-bit controls, LED feedback, wings, blocks, splines and preset favorites. | Rebuild the actual rig from saved data and compare setup time and errors with manual patching. Split features if the rig does not use them. |
| 3 · 2–4 weeks per experiment | Try calibrated multi-emitter matching, prompt-to-preset translation or structural classification independently. | Measure color error against trims, validate generated presets in preview, or compare drop precision, recall, false triggers/hour and delay against rules on unseen sets. Retain manual fallback. |
| 4 · research only | Test camera patch confirmation on an empty stage. Evaluate aggregate crowd motion separately with consented footage. | Measure wrong assignments, abstentions and latency under haze, occlusion and changing light. Require venue and privacy review before audience use. |
| 5 · final stretch goal | Investigate laptop-free show playback on Ableton Push 3 Standalone. | Require direct output from Push through the intended USB-DMX hub/interface to physical fixtures. |

For any audience trial, define purpose, notice and applicable requirements with the venue. Process locally, discard frames, avoid identity tracking and expose only aggregate confidence and motion. Use hysteresis, minimum dwell and expiry. On camera loss, return to audio control. The [Canadian privacy commissioners' guidance on overt surveillance](https://www.priv.gc.ca/en/privacy-topics/surveillance/video-surveillance-by-businesses/gl_vs_080306) is a starting point for Canadian venues.

**First purchasing decision** — confirm the existing interface and fixture modes before buying additional hardware. The first evidence worth collecting is a measured output trace, an observed loss-of-signal result and a repeatable blackout drill on the intended rig.

## Final stretch goal — Ableton Push 3 Standalone

**Goal** — prepare a show in DMX Selecta, load it onto Push, disconnect the computer and run the set from Push in Standalone Mode. Schedule this feasibility experiment last, after the desktop show engine, patch format and hardware output are proven. No dependency for the initial release.

1. **Verify USB-DMX access first.** Connect the intended USB-DMX hub/interface to Push’s USB-A host port in Standalone Mode. Record the exact model, firmware, power arrangement, any intermediate USB hub and Push software version. [Ableton documents USB hubs for class-compliant MIDI devices](https://help.ableton.com/hc/en-us/articles/9109387410716-Push-3-USB-power-FAQ). USB-DMX compatibility remains unverified. Confirm that the on-device software can open the interface and send its required protocol. Measure changing slot values and refresh rate with a DMX analyzer and verify one reviewed wash responds. If access fails, record the blocker and leave the milestone open.
2. **Build the on-device player.** Export a compact, versioned show containing the approved patch, cue bank, palettes, chase timing, stepped-colour rules and dark scene. Prototype a small Max for Live player in a [transferable Live Project](https://help.ableton.com/hc/en-us/articles/8863603744412-Projects-on-Push-3-standalone). Confirm the required Live licence, device objects, saved mappings and show data survive a cold start on the target Push. [Ableton does not guarantee third-party device compatibility](https://help.ableton.com/hc/en-us/articles/8506527153308-Max-for-Live-Devices-on-Push-3-standalone). Keep rig editing and camera discovery on the desktop.
3. **Prove standalone control.** Test pad-launched scenes, tempo-synced chases, encoder control of brightness and speed, and dedicated blackout and re-arm controls.

**Acceptance test** — cold-start Push with the laptop disconnected. Run the saved show from Push through the tested USB-DMX hub/interface for two hours alongside music playback. Verify a dark start, compare cue timing and wheel transitions with desktop replay, and test USB loss, reconnect, independent blackout and deliberate re-arm. Network DMX or an external MIDI-controlled playback computer cannot satisfy this milestone.
