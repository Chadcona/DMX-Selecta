# Colour direction for DMX Selecta

**Design proposal and [interactive study](mood.html)** · 17 December 2026

Give the DJ three independent decisions. What colour should the room feel like? How should the lights move with the music? How long should this mood last?

The study uses 25 simulated RGB lamps and a slow illustrative pulse. It runs separately from the desk. Try **Hold colour**, change from **Pulse** to **Centre out**, tap **Trio boost** and then **Return to mood**. The original colour distribution should come back. **Preview 10×** accelerates colour only. Dragging the timeline holds the chosen point for inspection.

## Lessons from show design

| Observed practice | What belongs in Selecta |
| --- | --- |
| Mallrat’s tour brief favoured white plus a single colour. Zoe Spratling described using very few cues on some songs. [ALIA interview](https://alia.com.au/on-the-road-with-mallrat/) | A solid wash should be a complete starting look. Let pulses, negative space and direction carry the changes. |
| Luke Edwards described a usual preference for one or two colours and a deliberate departure for Jacob Collier. [TPi interview](https://www.tpimagazine.com/vari-lite-vl2600-brings-style-to-jacob-colliers-world-tour/) | Make restraint the starting point. Give richer colour a deliberate, reversible control. |
| Kyle Kegan used red, green and gold across a Major Lazer show while varying the scale and energy of the looks. [ETNow production report](https://www.etnow.com/news/2013/12/colour-sound-frees-the-universe-with-major-lazer) | A trio can define the identity of a whole set. It need not imply fast colour cycling. |
| Avolites exposes palette fade time and fixture overlap separately. [Palette timing](https://manual.avolites.com/docs/12.0/palettes/timing-with-palettes/) | Offer a whole-room blend and a staggered handover as two simple choices. |
| grandMA3 phasers allow distinct attribute speeds and phases. [Phaser documentation](https://help.malighting.com/grandMA3/2.4/HTML/phaser.html) | Keep the musical pulse, movement and slow palette progression on separate clocks. |

These are design precedents. The starter library below is a recommendation for a small club rig. The sources provide no reliable ranking of the most popular colour pairs or chases.

## What the DJ sees

Keep the existing stage, Play, master, Blackout and Help visible. Add one compact colour strip to Live. Show the actual swatches, current and destination colours, time remaining, **Hold colour** and **Trio boost**. Tapping the swatches opens the library. Tapping the time opens duration and style. Leave the scope, tempo evidence, patch and per-fixture diagnostics behind expandable controls or in Setup.

- **Solo** fills the rig with Red, Blue, Green, Purple, Amber, Cyan, Pink or White.
- **Duo** starts with Red / Blue, Green / Blue, Red / Green, Purple / Amber and Pink / Cyan.
- **Trio** starts with Red / Purple / Blue, Red / Green / Amber, Blue / Cyan / White, Purple / Pink / Amber and Red / Blue / White.
- **Travel** moves the destination colour across pairs of lights, outside first. **Split** keeps the selected colours side by side. **Blend** fades all mixing lights together. Red and blue can remain distinct in Travel or pass through purple together in Blend.
- **Fine tune** lets the operator choose the exact order and how long each source colour dominates. Later add start position, group size, overlap and an optional repeat. The default should finish on the last colour and stay there.

### A five-minute red to blue example

| Elapsed colour time | Room | Musical action |
| --- | --- | --- |
| 0:00–1:15 | All red | A wash gives way to kick pulses. |
| 1:30 | 23 red, two blue on opposite edges | Change chase or recall another pad. |
| 1:30 held for five minutes | The same two accents stay blue | Bring in snares, change pace, then release the hold. |
| 1:30–5:00 resumed | More pairs move to blue, then the centre | Let the colour change span several presets. |
| 5:00 | All blue | Remain blue until the DJ chooses another direction. |

Five minutes of holding makes this a ten-minute passage. The clock resumes exactly where it stopped. The cue suggestions in this table describe the intended live workflow. The study has manual pattern buttons.

## Professional patterns, small controls

Start with a few distinctive families. Choose the family first and expose variations only when requested. [Avolites pattern selection](https://manual.avolites.com/docs/13.0/controlling-fixtures/using-the-select-buttons-and-wheels/) documents alternating fixtures and symmetrical selection. Its [shape generator](https://manual.avolites.com/docs/effects/shape-generator/) describes phased waves and circles around a base position.

| Family | One-tap intent | Fine tune |
| --- | --- | --- |
| Wash | Bathe the room in colour | Brightness floor and fade |
| Pulse | Whole rig breathes or follows drums | Kick, snare or hat source, attack, release, depth |
| Chase | Travel across the room | Direction, speed, width, reverse |
| Pairs | Alternating sides or mirrored centre out | Odd/even, wings, blocks, overlap |
| Ripple | Expand from a point | Origin, radius and rate |
| Motion, later | Fan, sweep, circle or figure eight | Verified centre, size, phase and velocity bounds |

The design study illustrates four brightness patterns. The full desk already has several more. Keep future movement controls hidden until a compatible head and verified movement bounds are present.

## Integration order and acceptance checks

**Simulator status** · [Live controls](README.md#colour-moods-in-live) now cover the separate colour clock, camera-position grouping, mixed fixtures, reversible Trio boost and one optional saved mood per show. The existing palette lock remains available when following looks. A silent 25-fixture replay with a five-minute Red → Purple → Blue mood covered 129,243 frames and 120 scene changes. Every fixture lit and there were no all-dark frames during active passages.

The checklist below includes further work. Trio boost currently switches mixing colours immediately. Short fades, a library of named sequences, operator testing and physical fixture verification remain open.

1. **Prove the interaction in isolation.** Check the study on desktop and narrow screens. Test whether a DJ can find a solid red wash, add two blue accents, hold them and return from a trio without reading setup instructions.
2. **Integrate the colour clock into the simulator.** Preserve existing show behaviour by default. When a mood owns colour, pad recalls and automatic scene changes can change intensity, timing and movement while colour continues. Reuse the existing palette lock for static colours. While Travel or Blend owns colour, show Hold and Resume in the same control position. An explicit Follow looks action hands colour back to the current look. Never reset beat phase during handoff.
3. **Use the real simulated patch.** Build mirror pairs from the detected stage coordinates, independently of address order. For small arrays retain at least one source group until the final step when possible. Use a single fade on one mixing fixture. Skip unverified fixtures. White-only lamps follow intensity. Hold stepped wheels until a verified dark interval and observe travel time. Show pending changes separately from visible colours.
4. **Make peak accents reversible.** The study temporarily replaces the colours with a three-way split. Preserve the exact prior progress and hold state while it is active. In the desk, use a short fade on compatible emitters, keep the master and blackout authoritative, and provide an explicit return. No automatic escalation based solely on loudness.
5. **Save and qualify.** Save named colour sequences and settings separately from look pads. Start recalled shows in blackout. Pause the colour clock during blackout and pause. Check manual, prerecorded and streaming clocks, skipped frames, hold across scene changes, mixed wheels and RGB, sparse arrays and old show imports. Test both a four-light rig and the 5 × 5 with a full mix before making this the default.
