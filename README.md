# DMX Selecta

A 2D virtual stage for testing camera-assisted fixture discovery and spatial lighting effects. The [lighting plan](LIGHTING_PLAN.md) covers the wider project.

For the **Setup / Rig / Live desk** with camera mapping, palette fades, optional beat sync and isolated DMXking testing, see the [camera bench guide](BENCH.md). The bench is the only page with physical output. The [Live quick reference](BENCH.md#live-quick-reference) walks through colour lock, chase reversal and pinned beam previews in Demo.

For a microphone, mixer feed or local track, try the [streaming rehearsal](#streaming-rehearsal).
For a recording-driven show, see [Rehearse with a local drum and bass mix](#rehearse-with-a-local-drum-and-bass-mix).
The [next rehearsal milestone](LIGHTING_PLAN.md#next-rehearsal-milestone)
explains how to check beat and scene accuracy independently.

Click **? Help** beside Play to enable tips in Setup, Live or the local
mix rehearsal. Hover over a control or use Tab to focus it. Press Escape
to dismiss a tip, or click **Help on** to turn tips off. Controls still
work normally while Help is on. Each page starts with tips off.

Use [Colour moods in Live](#colour-moods-in-live) on a scanned rig or either local rehearsal page.
Try the [colour mood preview](mood.html) to hold a palette while changing
patterns, or rehearse a five-minute transition at 10× speed. This standalone
[design study](COLOUR_DESIGN.md) uses simulated RGB lights and leaves the
existing desk and saved shows untouched.

## Try a complete show

Open the [printable rehearsal checklist](rehearsal.html) beside the desk
for a cold start, a blackout drill and a saved-show recovery check.
Setup also links to it under **Show file**.

Open **index.html** and choose **Load JSON** in Setup. Select [examples/mirrored-dnb.json](examples/mirrored-dnb.json). The simulator scans a mirrored 5 × 5 mixed array and starts in blackout at 174 BPM with a 75% master. Switch to **Live / Busking** and press **Play**.

Use keys **1–4** to perform the intro, build, drop and breakdown from the scripted rehearsal. Try **Next bar** recall for transitions. Keys **5–6** reverse the direction of a red and blue diagonal. **7** plays a warm vertical sweep and **8** holds a warm wash. Stepped wheels can retain their previous colour under a continuous wash. Use a chase to give them a dark interval. Save your current show before loading the example.

## Setup and Live / Busking

**Setup** is the starting view. Build or load a rig, check its detected patch, test the timing and store your eight looks here. A scan needs at least one independently controlled fixture before Live becomes available. Exit any solo preview and remove any injected test delay first.

**Live / Busking** shows the stage, one-click chase and palette buttons, timing controls and eight recall pads. Keys 1–8 recall stored looks. Selecting a different look while blacked out prepares it for Play. Calibration, patch changes, file access and preset editing stay in Setup.

The top bar keeps Play/Pause and Blackout in the same place. Switching views preserves the running phase, current look, tempo, pause and blackout state. It cancels a pending preset write. Both views use simulated fixtures only.

### Colour moods in Live

Open **Colour mood ＋** beneath Master. Choose **Travel** and **5 minutes**,
then tap **Duo** and **Red / Blue**. Tapping a palette starts it immediately.
You can also prepare it in blackout. The transition starts when the rig plays.

With the default 25% dwell, the first 75 seconds stay red. Travel introduces
blue on the outside first, in mirrored groups based on detected positions.
The centre changes last. Try **Fine tune → Preview and hold** at 30% to
inspect the first accents. Change pads or chases, then choose **Resume colour**.
The transition ends on blue and stays there.

- **Blend** fades the mixing lights together. **Split** spreads fixed colours
  across the rig. A small rig may have fewer lamps than colours.
- **Solo** holds one colour. For a custom sequence, choose up to three
  colours under **Fine tune**, adjust the dwell and press **Start mood**.
  The selected duration covers the whole sequence.
- **Hold colour** freezes the transition while patterns keep playing.
  **Trio boost** temporarily adds a three-way split. **Return to mood**
  restores the previous progress and hold state.
- **Follow looks** restores the current pad or scene palette and removes
  the mood from the next show export.

The mood clock pauses during pause, blackout and Setup. Seeking through a
recording leaves colour progress alone. Setup shows the underlying palette.
**Save JSON** includes the mood settings. Reloading starts in blackout at
the beginning of the mood, with Hold and Trio boost off. Importing looks
alone keeps the destination mood. Older shows still follow their looks.

White dimmers follow intensity. Simulated wheels select discrete colours
and wait for darkness and settling time. A continuous wash can leave a wheel
on its previous colour.

### Hold a palette through cue changes

In Live, choose **Lock palette** to keep the current colours through pad
recalls, the scripted loop and automatic mix scenes. While locked, pick a
different palette to recolour the show without cancelling a queued look or
taking over automation. Pad swatches show the colours that will be used.
Stepped wheels still wait for a dark interval to change colour.

Blackout keeps the lock. **Unlock palette** leaves the current colours in
place until the next recall or scene change. Returning to Setup or loading
a rig clears the lock. Saved looks retain their original palettes.

### Rehearse a 16-bar DnB sequence

With playback running in Live, press **Start loop**. The simulation starts on beat one at the current BPM and cycles through four scripted sections. Bars 1–4 use Horizontal / Cool, 5–8 use Outside in / Sunset, 9–12 use Centre out / Neon and 13–16 use Ripple / Forest. Each change aligns the first group with the downbeat. The loop uses rhythmic timing and leaves master brightness, step mute, wheel policy and stored presets alone.

Choose an effect, unlocked palette, timing mode, saved look or Beat 1 to take over. Stop loop leaves the current look selected. Pause, blackout or returning to Setup also stops automation. Play does not restart the loop. This is a rehearsal clock, with no audio analysis or device access.

### Master brightness

Both workspaces share a 0–100% fader. It scales a dedicated dimmer where available, otherwise the RGB emitter values. Colour selectors keep their assigned slot. The setting also affects solo preview after scanning. Discovery probes run separately at their test values.

Lights with only a stepped selector stay at full output when lit at any positive fader level. Use **Mute steps** to hold those fixtures at their learned off setting while dimmable fixtures continue. At 0% all supported simulated fixtures go dark but the chase keeps running. **Blackout** remains latched even if you raise the fader. The fader and mute travel with the show file and stay unchanged on preset recall. Older shows default to 100% with steps unmuted.

## Try it

Download and extract the project, then open **index.html** in a recent desktop browser. No dependencies, network, camera or DMX hardware required.

1. Keep **Colour wheels** selected and press **Scan rig**. The detector gets RGB frames from a synthetic sensor and writes to an in-memory 512-slot universe. Probe frames run offscreen. The viewer shows a steady preview during scanning to avoid displaying rapid changes.
2. Watch the horizontal chase follow physical order despite scrambled addresses. Switch to Vertical or All on. Click a fixture or table row to inspect the learned channel order or color ranges.
3. For the **Dimmers + auto cycles** scenario, rescan and click **Auto cycle** to isolate a changing color range. Select a fixture marked **+ D** and click **Master dimmer** for a half-brightness test or any emitter for a full-brightness test. Click **Return to chase** to resume.
4. Shuffle and rescan. Try high noise, a blocked camera view or a shared address. Shared fixtures are omitted from independent effects. For partial scans, an amber message in Setup and Live shows the independently mapped count, excluded stage IDs and any shortfall against the simulated rig. It stays visible during blackout. The simulator counts missing lights separately from unmatched detections, so a duplicate cannot hide a missing fixture. A map mismatch identifies a detected stage ID with incorrect channel or wheel data. Check the camera view or address assignments and rescan. Blackout stays active across rig changes, rescans and solo attempts. Press **B** outside text fields, number fields, file inputs and menus or use **Blackout** at any point, including during a scan. Only **Play** after a completed scan restores the simulated output. The offscreen detector can still probe the virtual rig during blackout.
5. Press **Save JSON** to export the detected patch, rig and playback settings. Coordinates are pixels in a 160 × 90 image with the origin at top left. DMX addresses start at 1.

## Virtual MIDI controller

Expand **Virtual MIDI controller** below the preset bank in Setup, Live
or a local mix rehearsal. In Live, try **Next bar** and tap a look pad,
then another before the bar starts to replace the queue. During a mix,
a look pad takes over from Auto looks. Blackout pauses the mix. Tap tempo
is disabled when the recording supplies the clock or a rhythmic chase
is unavailable.

The panel simulates channel 1 messages in memory. It does not request MIDI access. Notes 36–43 recall looks 1–8, note 44 taps tempo and note 45 latches blackout. Each pad click sends a note-on then a note-off. Held notes cannot retrigger until released. Pad recalls cannot overwrite slots during Store or exit solo. Only Play releases blackout. Pads mirror the selected look and any queued launch. During blackout, **Staged** shows which look will resume when you press Play. The blackout pad stays red and reads **Latched** until release.

CC 7 is a seven-bit master brightness control with soft pickup. Move through the current percentage to take control. Moving the regular master independently requires pickup again. Physical controller input, device feedback and custom mappings remain future work.

## Store and recall looks

After a scan, set the effect, timing mode, palette and stepped fixture policy. Click **Store look**, optionally enter a **Look label** of up to 24 characters, then choose one of eight slots. Labels appear on the Live pads and in mix assignments. Leave the field blank to use the effect name. Selecting a filled slot while storing replaces it. Escape cancels store mode. Recall with the slot button or keys **1–8** after adjusting any slider, including the mix position. Text fields, number fields, file inputs and menus keep their normal keyboard behaviour. Solo preview blocks recall. Immediate recall keeps the global BPM, phase, pause and blackout states. A change in group count can change the length of the next pass.

In Setup, choose **Clear look** and click a filled pad to empty it without
changing the running look. Escape cancels. Number keys and virtual MIDI
cannot clear pads. Mix assignments to an empty pad use its demo look.
**Undo clear** restores the last cleared pad. Save JSON to keep the edit.

**Undo store** in Setup reverses the most recent pad write, including
an accidental overwrite. It leaves the running look, brightness and tempo
alone. Recall the restored pad to apply it. Loading another show clears
the undo history.

The bank stays available across shuffles and rescans. Use **Save JSON** before closing or loading another show. Loading replaces the entire bank. Older files without presets open with empty slots.

### Launch presets on a beat

In **Live / Busking**, use **Recall** to choose **Now**, **Next beat** or **Next bar** for the eight stored looks. The default is immediate. Return to Setup and choose **Save JSON** to keep
this preference with the rig. Both the standard desk and the audio rehearsal
restore it from saved shows. Older files default to **Now**. No pending
launch is saved. During rhythmic chase playback the 4/4 counter follows the manual tempo independently of the chase length. Press **Beat 1** on a downbeat to align it. A queued rhythmic look peaks on its first group at launch. A queued spatial look starts at the beginning of its pass.

The amber pad indicates the pending look. Beside **Recall**, the counter shows the queued pad number and how many beat boundaries remain until launch. Press it again to cancel or choose another to replace it. Switching workspaces, changing launch mode, resetting Beat 1, pausing, blackout or a direct effect or unlocked palette choice cancels the queue. Recall is immediate in Setup, during blackout or pause, and while a spatial chase or All on is active. Blackout remains latched. Queued actions are temporary. This simulation uses the browser playback clock, with no external beat synchronization. During playback a delayed screen update skips to the current beat and discards interrupted camera measurements. Pause before leaving the desk if you want to freeze the transport.

### Assign looks to mix scenes

In Setup, expand **Auto looks for mix rehearsals** under the pads. Assign
Roll, Rise, Peak and Break to any of the eight pads, then save the show
and load it into the mix rehearsal. Multiple scenes may share a pad.
Empty pads use the corresponding demo pad. Older shows default to pads
1–4. These assignments leave the standard desk’s scripted loop unchanged.

Setup warns about unsaved pad edits and mix assignments in the current
bank and the one available through **Switch back**. The browser may ask
before closing or reloading. Rig, level and playback changes alone do
not trigger this warning. **Save JSON** clears the current bank warning
when the download is requested. Check that the file was saved. Loading
or importing again replaces the previous snapshot.

## Recall a show

In Setup, enter an optional **Show name** of up to 48 characters before
saving. The stage displays it beside the rig number in both workspaces
and in mix rehearsals. The download filename uses a simplified name and
the rig number. Unnamed shows keep the original filename format.

Choose **Load JSON** and select a saved simulation file. The app checks the settings before replacing the current rig, reconstructs its seed and layout, rescans the virtual camera and waits in blackout for Play. The patch table is informational. Older unversioned simulator exports use the default chase settings. Test delays, solo, current phase and timing corrections are deliberately temporary.

To reuse a bank on a different rig, scan the destination rig and choose
**Import looks only** in Setup. Select another saved show. All eight slots
are replaced, including empty slots, along with the four mix assignments.
A show with no saved looks is rejected. Your rig, levels, current look,
tempo and transport stay unchanged. Recall a pad to audition it and use
**Save JSON** to keep the combination.

**Undo bank import** restores the previous eight pads and mix assignments
without interrupting playback or rescanning. It keeps the look currently
on stage. This option expires when you store or clear a pad, change a mix
assignment or load a show. A second import replaces the undo snapshot.

After a successful load or bank import in Setup, **Switch back** restores the previous
rig, preset bank and settings, including unsaved changes. It rescans in
blackout. Switching again returns to the show you just left. Only one
previous show stays in memory. Another load replaces it and closing the
page clears it. Save JSON to keep either show.

Run **`npm test`** with Node 24 to check the app syntax and all four simulation, MIDI, show and controller suites. No dependency installation is needed. The controller test uses a lightweight DOM substitute without drawing the canvas.

## Build an array

Click any **Build array** button to switch from a demo to a custom layout. Choose 1–5 rows and columns, then Grid, Border or Checker. Pick Mixed or a dedicated RGB, RGBW, RGB + amber, RGBWA, White dimmer or Wheel profile.
**White dimmer** models one linear intensity channel. Try it above a row of
single-channel wheels. The virtual scan checks for proportional white output
throughout the sweep. White lights follow chase intensity and master level
regardless of palette or step mute. Fine greyscale steps within the simulated
noise tolerance can resemble a continuous dimmer.
**RGB + amber** (RGBA) has the same channel count as RGBW. Scan both
and try Sunset to see how the camera identifies the fourth emitter.
The patch uses A for amber and W for white.
Each dedicated profile also has a **+ dimmer** variant. Use it to check
that discovery separates the master channel from the colour channels.
**Wheel + cycle** has one colour selector with a built-in automatic
programme. **Wheel + cycle + dimmer** adds an independent intensity channel.
Scan either array and select **Auto cycle** in the inspector to see how
the colour changes while the selector stays fixed. Automatic looks skip
that range. Mixed retains its original fixture sequence for saved rigs. The stage previews each change immediately. Press **Scan rig** to discover the new patch. Shuffle changes the simulated addresses and channel assignments while retaining the selected layout.

Expand **Fixture types by row** to put different lights on each tier.
For example, build a 2 × 4 grid with Symmetry, set Row 1 to Wheel + cycle
+ dimmer and Row 2 to RGBWA + dimmer, then scan. Rows count from the top.
Default uses the main fixture choice. Choosing any main fixture button
clears row overrides. Reducing the row count drops removed rows. Shuffle
and saved shows retain the remaining row choices.

Changing one row preserves the channel order and wheel colours of other
rows. Packed addresses can move when a row needs more or fewer channels.
Older shows with row overrides reproduce their original layout until the
first row profile edit, which switches the rig to independent row generation.

Enable **Pack addresses** to test neighbouring fixtures with no unused DMX
slots between them. Scan again. The first address defaults to 1 and each next
address follows the previous fixture’s channel count. The stage order and
fixture types stay the same. Toggle it off to restore the original 20-slot
spacing. Saved shows remember this setting. Older arrays use spaced addresses.

**Address order** defaults to Shuffled for discovery practice. Rows assigns
addresses from left to right starting at the top. Snake rows reverses every
second row. Columns goes down each column from the left. Empty positions
are skipped. These settings change only the simulated patch. Stage IDs,
fixture profiles and chase order stay in place. Rescan after a change.
Saved shows retain the selected order.

Set **First DMX address** to reserve the lower channels of the simulated
universe. The displayed range accounts for every fixture through slot 512.
Changing the address requires a new scan. If a layout change or shuffle
makes the array too large, Setup resets the address to 1 and displays a
notice. Loading a show that would overflow the universe is rejected.

Fixture IDs run down each column from left to right. In Rhythmic mode, Horizontal cues a whole column per beat and Vertical cues a whole row. A 5 × 5 grid plays in five beats either way. Spatial mode follows the measured camera coordinates. The exported JSON includes the custom layout settings.

### Symmetry

Press **↔ Symmetry** to enable left–right mirroring on a custom array. From a demo this opens the array builder. Shuffle and scan as usual. Pairs share fixture profiles, channel order and preset ranges while retaining separate addresses. Odd grids keep a centre column. Even-width checkerboards mirror the left half, so adjacent centre cells can match. Symmetry affects the rig, leaving horizontal and vertical chase direction intact. Select **Centre out** or **Outside in** to cue opposing columns together. Five symmetrical columns use three groups, with the middle column on its own beat. Rhythmic pairs by column order. Spatial uses actual distance from the midpoint of the two outermost columns.

### Camera timing

After scanning, play a horizontal or vertical chase for a full pass. The virtual camera samples each detected spot and estimates the centre of its brightness pulse around the repeating cycle. The patch lists signed differences from scheduled cue centres. Positive means late. Offsets beyond ±50 ms are highlighted. Held lights or weak signals can show as steady or unclear.

After a scan, toggle **DMX labels** above the Setup stage to see each
fixture’s detected starting address, such as `@507`. Click the label or
light to inspect its channels. Live keeps the stage IDs used by the chase
and timing displays. Returning to Setup restores your label choice.

**Detected patch** lists each fixture’s observed DMX slots, counts shared
slots once and shows the largest contiguous gap in a complete simulated
patch. Incomplete scans hide the gap because unseen fixtures may occupy it.

In **Detected patch**, choose **Sort by → DMX address** to inspect the
patch in channel order, including shared addresses. Choose **Stage ID**
to return to spatial order. On a focused row, use ↑ or ↓ to move through
the list, Home or End to jump, then Enter or Space to inspect. Moving
focus alone leaves a solo running. Sorting keeps the selected fixture, its timing
readings and the running chase intact. The sort is local to the open page.

Select a detected fixture on stage or in the patch table. The **Channel
inspector** shows each simulated output byte after brightness, step mute and
blackout. Each tile shows the DMX address and channel role above its value.
D is the master dimmer. Step selects a colour range. A selector can stay
nonzero when its separate dimmer is closed. Select a channel to preview it in isolation. Select it again, choose
**Return to chase** or pick another fixture to restore the previous playing
or paused state. Blackout cancels the preview and stays latched.
The readings show commanded
values, so use the virtual camera to check the resulting light.

Select a light, choose a **Simulated delay** and press **Delay selected**.
Repeat on other fixtures to simulate a rig with different response times.
Try 100 and 150 ms together, then add a 250 ms delay to test the correction
limit. Selecting a delayed light recalls its delay for editing. Remove its
delay individually or press **Remove all delays** before Live. Each change
clears all corrections and starts fresh measurements.
A delay of half a chase pass or more can look like an early pulse. The
camera pauses measurement in that case. Lower BPM or shorten the delay.

Wait for a complete pass. The button explains how to get a measurable pulse when the current settings prevent one. For a single-channel colour wheel, unmute steps and choose **Cut on / off**. A wheel with a separate dimmer can be tested under either policy. You can always remove an active delay after changing settings. The first two passes show preliminary readings. After that the table displays the median of the last three passes, with ~ for unstable readings. **Apply correction** advances a cue only when all three delays exceed 50 ms, none exceeds 200 ms, and their spread is at most 40 ms. The camera panel lists each proposed advance by stage ID before you apply it.
If a delayed fixture or an outlying pulse cannot be corrected, the panel
shows the reason and the three offsets. An em dash means the camera
could not measure that pass. After three fresh passes, the panel
lists lights beyond the 200 ms limit alongside corrected fixtures.
After correction, the panel shows the last three measured offsets in order. A
fixture earns **within ±50 ms** only when all three readings are inside
that range and their spread is at most 40 ms. An unclear pulse or unstable
result needs another check. Remove the test delay or rescan to reset. Frame rounding, short passes, transitions and changes during a measurement can affect the estimate.

A frame gap longer than 100 ms restarts the current measurement pass while the chase clock keeps moving. A single gap of up to 500 ms and at most half a pass preserves up to two completed passes. Apply correction stays unavailable until a fresh pass confirms the readings. A longer gap or a second interruption before recovery clears the measurement history. The simulated delay also fills before sampling begins.

This is a simulation of periodic brightness timing. It cannot verify real camera latency, colour accuracy, wheel travel or alignment to external audio. Physical tests need timestamped frames, calibrated camera delay, fixed exposure and validation over multiple cycles.

## Diagonals and ripples

Try **Diagonal right** from the top left, **Diagonal left** from the top right, or **Ripple** radiating from the rig centre. These effects are available in Setup, on the Live desk and in saved looks. A full 5 × 5 grid has nine diagonals and six radial groups. Rhythmic timing advances one occupied group per beat, counting grid positions so pixel rounding does not split matching fixtures. Spatial timing uses the measured coordinates relative to the camera frame. An array with only one ring will pulse together.

## Chase timing

Press **Reverse** in Setup or Live to run the chase in the opposite
direction. Horizontal starts at the right, Vertical starts at the bottom,
and Ripple moves inward. Each fixture keeps its palette position. The
clock keeps running. The Reverse button turns the chase around at its
current position, including when paused. The target brightness stays
continuous for uncorrected fixtures. Per-light timing corrections and
wheel travel can affect the visible result.
Reverse cancels a queued recall and takes over from automation. Store the
direction with a look (marked ↶) for a beat-aligned switch. Older looks
use forward playback. All on has no direction.

After scanning, expand **Chase order and spacing** in Setup. Each row lists
the fixture IDs scheduled to peak together, the target time in milliseconds
and the gap from the preceding peak. The first gap includes the loop boundary.
Select a fixture on stage to highlight its group. Compare this schedule with
the patch’s camera measurements to tell a spacing choice from a late light.
The schedule shows targets before timing correction, including during blackout.
All on has no chase schedule.

On the original demo rigs, **Rhythmic** gives each independently controlled fixture one equally spaced beat in left-to-right or top-to-bottom order. Adjust the simulated tempo from 60 to 200 BPM. At the default 174 BPM the centres are 345 ms apart. Tempo is manual and independent of audio. Use **Tap tempo** at least three times or enter BPM directly. If you tap a 174 BPM track at 87, press **2×** to correct it. **½×** halves the tempo. Both round to whole BPM, clear tap history and keep the current phase and queued beat. Corrections outside 60–200 BPM are disabled. The local mix uses its recorded clock and hides both controls. Press **Beat 1** during rhythmic playback to align the first group peak with your downbeat. The numbered strip shows the scheduled group, independent of the camera measurement. **Spatial** uses measured camera positions over a fixed 4.5-second pass. Both modes retain the same spatial palette.

In Cut mode the on-window for a fixture without a dimmer is centred on its cue. It spans 80% of one average step, capped at 16% of a full pass. On the default eight-light rig, fixture 07 is on for 276 ms at 174 BPM or 450 ms in Spatial mode. These are engine targets. The browser samples them on screen refresh.

## Colour palettes

Choose **Cool**, **Warm**, **Neon**, **Sunset**, **Forest** or **Red / Blue** in Setup or on the Live desk. Each pad shows a swatch of the saved palette. Colours follow the effect’s spatial order, so mirrored groups share a colour target. Red / Blue uses a hard split to avoid purple between the two colours. A centre position of exactly 50% takes blue. The other palettes interpolate between RGB targets across the rig. Swatches represent requested colours. RGBW and RGBWA lights use their
detected white channel for the common RGB component. RGBA and RGBWA lights use
amber for part of the available red and green. This matches the simulator’s
fixed emitter model. Real fixtures would need measured colour data. Stepped selectors use the closest measured static colour and may wait for a dark interval.

## Colour wheel playback

The stage lists fixture IDs waiting for a dark interval and separately
identifies dimmers held closed during simulated wheel travel. The IDs match
the stage and patch table. The suggested control depends on which fixtures
are waiting.

Scan **Colour wheels**, select **All on** and change **Cool** to **Warm**. Both stepped selectors stay fixed while lit. Choose **Horizontal** and **Cut on / off** to let both changes take effect in the next dark gaps. The simulator infers steps from responses. It cannot identify the mechanical design from pixels.

- **Steps + D** uses a separate intensity channel for the chase. The selector jumps directly between static range midpoints after two dark samples. Darkness uses the final dimmer byte after master brightness and mix gain. A value of 1 still counts as lit. In Setup, choose **Wheel travel** to hold these dimmers closed for 300, 500, 750 or 1000 ms after a change. The setting applies to future moves across the rig. A move in progress keeps its original deadline. Saved shows and silent rehearsals use this setting. Older shows default to 300 ms. These times are simulation assumptions. Solo preview and return use the same hold for wheels with dimmers.
  Other dimmed wheels stay parked during solo. Blackout resets wheel state.
  Single-channel selectors have no separate dimmer and switch directly in solo.
- **Steps** without intensity defaults to **Cut on / off**. Select **Hold colour** for a steady accent. A pending colour waits for blackout, a cut or a supported mute. Cuts use the detected dark range only. Without a known off value the chase holds instead.
- During **All on**, bring master brightness to zero for two rendered frames
  to let queued colours change without stopping the music. **Mute steps**
  also gives selector-only fixtures a dark interval if they have a known
  off range. Fixtures with separate dimmers ignore step mute.
- Dynamic ranges are excluded from automatic palette choice. RGB emitters can still vary independently.

## How discovery works

The detector in engine.js receives a capture function, without access to fixture definitions. It subtracts a dark frame, finds connected light spots and recursively splits address ranges, skipping dark groups. It also removes groups of channels from a lit scene to find master dimmers, checks that each candidate stays dark in isolation, then holds confirmed masters open for emitter discovery. For independently emitting fixtures it compares individual responses at two intensities with RGB, white and amber references. For a single slot it sweeps 0–255 and segments color plateaus, including combination colors. Observations at 0, 290 and 750 simulated milliseconds flag colour changes
at a fixed setting, including cycles that return to their starting colour
after exactly 750 ms. Dynamic ranges export as dynamic=true with rgb=null. Playback picks the nearest static preset and sends its midpoint value. The validator compares results against the hidden rig only after discovery.

During channel discovery the detector searches address blocks together
when their parent blocks lit separate spots. A light that spans two blocks
is checked in both. Once channels are located, each exposure can test one
emitter per independent spot. Overlapping address sets are tested separately.

On a 5 × 5 RGBWA + dimmer array at seed 42 with high noise and spaced
addresses, batching reduced master isolation from 288 to 69 frames, channel
search from 449 to 35 and emitter identification from 275 to 11. The
detector rechecks individual cuts because several emitters going dark
together can resemble a single dimmer. The whole scan fell from 1,014
to 117 simulated probes with all 25 fixtures mapped exactly. These
counts measure simulation work. Physical scan time remains untested.

For two-channel wheels, the camera compares both possible dimmer positions
at two intensities against one full-brightness frame. Independent wheels
share these five exposures, even when their channel orders differ. A
5 × 5 Wheel + cycle + dimmer scan at the same settings took 913 probes
instead of 1,008. All 256 selector values still receive three samples each.

Run **node test.js** using Node 24. The default suite checks 75 array layouts, 18 high-noise array scans and 50 seeded demo scans at two noise settings. It checks position, starting address, emitter order, macro boundaries and colors, shared addresses, a probe budget and chase output. An exact map requires a position error under two pixels and macro RGB errors under 28 per component. A hidden fixture counts as missing. These tests measure simulator consistency, not field accuracy.

## Limits

This lab infers visible channel behavior, not manufacturer or model. It assumes isolated stationary spots, a fixed background and camera, additive independent emitters, and stepped single-slot palettes with zero off. The advanced scenario adds one linear master to each RGBW and RGBWA unit and one three-second cycling range to each preset fixture. The three-frame test can still miss slow or synchronized cycles and does not estimate their speed. Virtual time is accelerated. The 256 held comparisons alone would take over three minutes at the modeled cadence. Unsupported cases include shutters, wheels without a dark zero slot during discovery, overlaps, optical reflections, lens distortion or 3D depth. Unsupported modes may be misclassified. The camera preview shows playback or the standby scene, not a live webcam.

The main simulator has no physical output. Never route these arbitrary channel sweeps to real equipment. Any hardware trial needs a separate, restricted test procedure using confirmed profiles. See the V1 camera experiment in the plan.

## Streaming rehearsal

1. Run `npm run build:stream` with Node 24. Open `Stream.local.html` in
   Chrome from this folder. The generated page contains the demo rig.
2. For [live input](#microphone-or-line-input), follow the steps below. For a recording, choose **Local track** and select an audio file your browser can play.
   Wait for the ready message, then press **Play**. Audio starts at 0%.
   Raise **Audio** to listen. The master fader controls lighting separately.
3. Try an effect or pad to take manual control. Press **Auto looks** to
   return to automatic scenes. **Pause** freezes playback. **Blackout**
   stops playback, turns the rig dark and allows a new file selection.
   Play resumes the same track unless you replace it. The end of the
   track latches blackout. Replaying starts a fresh analysis.

### Microphone or line input

Use the [first mixer rehearsal](AUDIO_CHECK.md) to check drum response and compare packet sizes on the simulated stage.

1. In **Stream.local.html**, start in blackout. Choose **Source → Mic / line**.
   Select the browser input connected to your mixer or use **System default**.
   If the device list is incomplete, connect once to allow access, disconnect,
   then select the named input.
2. Click **Connect input** and allow audio access. Watch the spectrum while
   the stage stays dark. The input runs locally with no recording, upload
   or speaker monitoring. If access is denied, check your browser and OS
   microphone permissions. The local track option still works without access.
3. Try **Audio layer → Drums → Pulse & chase**, then press **Play**.
   **Pause** freezes the lighting and its clock. The live spectrum and
   drum meters keep moving. While paused, check the current input tempo
   or tracking status beside **Live spectrum** before resuming.
   Press **Play** to rejoin the current audio. Under **Input timing → Auto range**,
   choose 165–185 BPM or 115–135 BPM. Drum and spectrum responses work independently
   of tempo lock.
4. **Blackout** or **Disconnect** stops capture and turns off the simulated
   lights. Reconnect explicitly to restart. You can also cancel during the
   permission prompt. If the browser reports a muted or ended track, a
   worklet failure or a gap in audio packets longer than two seconds, the
   desk releases the input and enters blackout. It checks the track state
   before accepting each packet, even if the browser has yet to deliver
   the mute or disconnect event. If the browser stalls, the
   desk checks the gap when it resumes and discards late packets before
   they can trigger the lights. Ordinary silence still
   delivers samples and leaves the device connected.

This workflow has been tested with simulated browser devices. Check your
specific interface, channel selection and timing before relying on the
preview. It accepts the first two channels supplied by the browser and
duplicates mono. The requested stereo and audio processing preferences
depend on device and browser support.

### Check the input level

**Input peak** shows the loudest digital sample in each channel over the
last 250 ms, before listening volume and lighting gain. Compare the two bars
to spot an uneven feed. Each division spans 6 dB from −60 to 0 dBFS.
Quieter signals still have a numeric reading. The music analyser removes
steady DC offsets independently on each channel with a 2 Hz high-pass
filter. A constant offset can register on these raw meters while the
simulated rig stays dark. A silent channel
reads −∞. **FULL** stays visible for one second of audio after a sample
reaches the digital limit. Repeated warnings are a reason to check source
gain. A single warning does not establish audible distortion. Mono input
appears on both sides. With live input connected the readings keep updating
while the lights are paused.

A **channel very quiet** hint appears after eight consecutive quarter-second
windows with one side at roughly −60 dBFS or below and the other
at −40 dBFS or higher. The hint uses half the peak-to-peak range so a
constant offset cannot hide a missing signal. The meters still show raw
peaks. Check mixer routing if you expect stereo. Intentional
panning can also produce this hint. It leaves the lighting and gain alone.

### Route drum hits and spectrum bands

**Audio layer** starts at **Off**. Play a track to watch the ten-band
spectrum and kick, snare and hi-hat meters before changing the stage.

- **Drums** lets each estimated hit drive a separate lighting pattern.
  Try Kick → All for a pulse across the rig, Snare → Edges and Hi-hat →
  Alternate sides. Outward wave starts at the centre and reaches the
  edges 160 ms later. Inward wave reverses the direction. On four columns
  the two middle lights arrive together. With only one or two columns,
  both wave directions pulse the whole row immediately. Choose Off on a
  route to ignore that instrument.
- **Spectrum** groups the ten frequency bands into five columns from bass
  on the left to treble on the right. Each column rises from the bottom.
  Under **Bass position**, choose **Right** to reverse the stage, **Centre**
  for mirrored bass in the middle or **Edges** for bass at both ends.
  The input meter stays low to high. Placement also works in **Both**
  and stays independent of drum patterns.
- **Both** uses the brighter response at each fixture. **Blend** sets
  the share of that response in the current chase. At 100% the layer
  controls brightness on its targets. Column chase, Bounce and Mirror bounce cover all
  columns, so inactive steps fade out the underlying look as Blend rises.
  Alternate sides leaves an odd centre column available for the base
  look or another instrument. Unassigned lights keep the chase.

Choose **Compact** to give the stage more room. The spectrum, hit meters
and current audio layer remain visible. **Edit audio** brings back routing
and fine tuning without interrupting playback.

Use **Bypass** in either view to compare the base look with the audio
layer. Click **Bypassed** to rejoin the current rhythm. Your routes, Blend,
gates and pulse settings stay in place. Playback, meters and Auto looks
continue throughout. Choosing **Off** clears bypass.

Choose **Drums** or **Both** to reveal **Pattern**. Selecting a pattern
sets all three routes and their pulse settings immediately. It leaves
the current mood, chase timing and overall Blend in place.

| Pattern | Kick | Snare | Hi-hat |
| --- | --- | --- | --- |
| Outward wave | Centre to edges | Edges | Top row |
| Inward wave | Edges to centre | Centre | Off |
| Pulse & chase | Whole rig | Edges | One column per hit, left to right |
| Side to side | Alternating sides | Centre | Bounce back at each edge |
| Mirror bounce | Bottom row | Mirrored columns step inward and back | Soft top row |
| Slow glow | Long whole-rig pulse | Soft top row | Off |

Try **Mirror bounce** for a symmetrical snare roll. On five columns,
successive hits light 1 + 5, then 2 + 4, then 3, then 2 + 4 and back
to 1 + 5. On four columns the middle pair moves together. With one or
two columns the whole width pulses. You can assign Mirror bounce to any
drum. Each drum follows its own hit count, even when changing patterns.

To check a route, open **Fine tune drums** and change **Preview** from
**Full mix** to **Kick only**, **Snare only** or **Hi-hat only**. The
selected route plays over the base look at the current Blend. Other drum
routes and the spectrum keep analysing silently in the background.
A route set to Off adds no pulse. Return to **Full mix**, close Fine tune
drums, switch audio layers or choose Compact to restore the full response.
Preview leaves listening audio and pattern settings unchanged.

Each drum shows its estimated hit count under **Fine tune drums**.
Use **Reset counts** before a passage to compare the totals with what you
hear. This resets all three displayed totals without moving the chase.
Live input keeps counting during lighting pause, bypass and single-drum
preview. A new input connection or recording restart starts fresh.

**Fine tune drums** adjusts each drum independently. **Peak** sets the
pulse brightness before Blend and Master. Zero removes that drum from
the layer. **Decay** sets how long the pulse takes to fall to about 37%
of its peak. Try 55 ms for tight hats or 360 ms for a lingering kick.
**Gate** raises the minimum detected level for one drum. Try 5 or 10 dB
if quieter sounds advance a chase. Watch the hit meter while adjusting.
**Below gate** briefly appears beside a drum when its gate blocks an
otherwise eligible attack. A stronger attack clears the indicator.
Higher values can miss soft hits. Return to 0 dB for normal sensitivity.
Gates affect future triggers and stay set across patterns and input changes
until reload. The spectrum and beat tracker keep using the original signal.

Under **Fine tune drums**, try **Fast snare rolls** for sixteenth notes
at 165–185 BPM. This shortens the minimum interval between estimated snare
hits from 110 to 70 ms. Turn it off if a single sound advances a chase
twice. The setting follows you across patterns and sources until reload.
It starts off and leaves kick, hi-hat and tempo detection unchanged.

Run `npm run check:stream -- --compare-snare` to replay the private mix
silently with Fast snare rolls off and on. Add `--stereo` for the stereo
WAV. Both passes use the default packet cadence and Mirror bounce.
The report counts estimated snare triggers visible at lighting updates.
`peak` locates the first window of up to four seconds with the largest
increase, or stays null if none increased. Listen there for double
triggers before deciding which setting fits. More triggers alone do
not establish accuracy. Active dark frame counts list normal then fast.

Editing a route, Peak or Decay marks the
pattern **Custom**. Try other presets, then select **Custom** again to
restore your last combination of routes, peaks and decays. Editing any
preset replaces that one custom slot. Reloading clears it. Blend remains
independent so you can compare patterns at the same level.

The layer works with Auto looks and manual controls. Colours, master,
blackout and wheel travel rules still apply. Wheels without dimmers keep
their normal chase behaviour. These settings last for this page session.
The meters estimate attacks by comparing short changes in band energy
with recent levels. A 100 ms bass history helps prevent a single sustained
sub-bass note from advancing a kick chase repeatedly. Soft kicks underneath
strong bass can still be missed. The meters can confuse bass lines, voices and other percussion
with drums. No individual drum stems are extracted.

Run `npm run check:drums` for a silent detector check using stereo test
tones at 44.1 and 48 kHz. The detector receives 512-frame packets and
the simulated desk checks for hits 30 times per second. Each reference
attack can match one detection within ±40 ms. Positive `medianMs` means
late. `p95AbsMs` measures absolute onset error. `maxRenderWaitMs` is the
longest additional wait from a detector timestamp to the first desk
update, including unmatched hits. These results exclude physical latency.
The initial attack of the sustained bass tone can trigger one false kick.
Kick detection also checks for similar bass peaks repeating every 20–40 ms
to reduce false pulses from overlapping bass notes. It can miss a kick
that closely resembles those peaks.
For snare and hi-hat detection the desk also checks for repeating
level changes 20–60 ms apart. This reduces repeated triggers from some
sustained pairs of notes. Their first attacks can still register, and
very regular fast sounds can be missed.
Real drum accuracy still needs independent listening checks.

Run `npm run check:drums -- --compare-packets` to compare 512 and 256
frames per packet. Each synthetic pattern starts at 34 offsets across
one 30 Hz render interval. The report counts which hits reach the desk
earlier, on the same render or later with smaller packets. Both P95
columns measure milliseconds from the reference attack to the first
render that sees the hit. Smaller packets double the message rate. This
simulation excludes browser scheduling costs. The desk defaults to 512 frames.

Run `npm run check:stream -- Both` for a silent replay with the default
routes, or `npm run check:stream -- Drums "Pulse & chase"` to check a
specific pattern. The reported hit counts are estimates. The 11,025 Hz test recording
has less treble than a typical stereo file in the browser. Run
`npm run check:sync` for a synthetic kick-to-camera timing experiment.
See the [timing plan](LIGHTING_PLAN.md#audio-to-light-timing) for assumptions.

### Timing lab

In disarmed **Demo**, open **Setup → More · Simulation tools → Open timing lab**.
The lab opens in a separate tab and leaves your desk settings alone. You can
also open [timing.html](timing.html) locally or use the streaming rehearsal link.

#### Compare audio buffers

1. Select **48 kHz · 512 frames**, 15 ms audio delay, 60 fps camera,
   50 ms delivery and **Steady**. Choose **Run test**.
2. Above the table, choose **256 frames**, then **128 frames (experimental)**.
   Each button repeats the test with only the buffer size changed. The summary
   compares against the immediately preceding run.
3. Compare **Reactive** for the same lamp across runs. These are reference
   results in milliseconds, rounded as shown in the lab.

| Buffer | 10 ms lamp | 40 ms lamp | 85 ms lamp |
| --- | ---: | ---: | ---: |
| 512 frames | 58 | 92 | 142 |
| 256 frames | 58 | 92 | 142 |
| 128 frames | 56 | 89 | 139 |

Identical rows can be expected. Audio arrives in complete blocks and two
different block sizes can feed the same 30 Hz lighting update. **No packet
wait** provides a 48 kHz baseline with every elapsed sample available.
The 128-frame option is experimental and available only in simulation.

#### Check prediction through a tempo change

Return to 512 frames and rerun each rhythm with the other settings above.
**Skip a kick** produces one extra predicted pulse per lamp. **Slow to 140 BPM**
also produces one extra per lamp as the previous tempo predicts a kick too
early. **Speed up to 210 BPM** produces no extras in this example.

Both tempo changes start after kick ten. Prediction needs five regular hits
to restart. From the first kick at the new tempo, the next forecast command
takes 3.32–3.42 seconds for the slowdown and 2.17–2.27 seconds for the speedup,
depending on the lamp. Check **Extra** and **Missed** alongside median lag
because **Forecasts** includes incorrect predictions.

These results use synthetic mono audio and simulated exposures without browser
scheduling jitter. They cannot establish physical latency or musical accuracy.
The live desk and Camera Bench do not apply this predictor.

### Tap tempo during streaming

When the desk shows **Tracking**, press **L** or select **Input timing →
Lock BPM** to keep the current tempo through a breakdown. The clock keeps
its place even if you click between beats. Silence still fades the lights.
A locked clock can drift when the music changes speed. Press **A** to
resume automatic tracking, or tap a replacement tempo.

During a lock or tap override, **Detected** shows the latest automatic
input estimate beside the shortcut for returning to Auto tempo. The BPM
beside **Tempo locked** or **Tap tempo** drives the lights. For example,
if the desk detects 180 BPM while locked at 174, the chase stays at 174.
**No input estimate** means the detector lacks a confident rate. Matching
rates alone do not confirm beat alignment.

During playback open **Input timing** and click **Tap tempo** on at least
three successive beats. You can also press **T** per beat and **A** to
resume automatic tempo, even in Compact view. Watch the status line for
tap progress. These keys leave the current look and Auto looks setting
alone. Click outside menus and text inputs first. Held keys do not repeat.
The desk uses the median of up to six intervals,
limited to 60–200 BPM. It moves gradually toward your tapped beat, up to
a tenth of a beat per second. Tap again to adjust. The override lasts
through silence and pause. Drum detection and automatic looks stay active.
**Auto tempo** immediately adopts the current detected BPM and gradually
aligns the beat. If no estimate is available, the last rate continues
until the detector finds a confident estimate in the selected range. A new recording, replay
from the end or a new live connection starts in automatic tempo mode.
Tap timing follows the latest analysed samples and cannot measure device
or fixture latency.

### Streaming analysis

The page uses the mirrored 25-fixture demo. A Web Audio worklet sends 512
stereo sample frames per packet to the analyser by default. Expand
**Input timing** and try **256 frames** to shorten the wait for a complete
packet. This doubles message traffic. Switch back to 512 if playback or
the display stutters. Switching finishes the current packet and keeps
the beat clock running. The listening gain comes
after capture for local files. Live input uses a silent worklet output and a
muted gain stage. This prototype has no physical MIDI or DMX connection.

The streaming status distinguishes waiting for audio, quiet input, finding
the first tempo and holding a previous estimate. **Aligning beat** means
the analyser has a BPM estimate and the lighting clock still needs to move
by more than a tenth of a beat to reach its estimated grid. For a timed
chase, wait for **Tracking**. Direct drum pulses can respond throughout.
A fallback BPM keeps
patterns moving. After a second without tracking, the display shows how
long the last estimate has been held, measured in processed audio time.

The analyser combines left and right band powers every 10 ms and checks
the last eight seconds of attacks once per second. **Auto range** defaults
to 165–185 BPM with a 174 BPM starting rate. For house tracks try
**115–135 BPM**, which starts at 125 BPM when selected before loading.
Switching ranges during playback clears the old tempo evidence and keeps
the current rate until fresh attacks establish a tempo. A lock or tapped
rate stays in control until you release it. This selection affects the
streaming desk only. The analyser holds the last tempo during weak evidence. When
the eight-second history spans two tempos, a stronger four-second estimate
can take over after two consistent checks. The beat counter keeps moving
while phase catches up. If the
latest 1.5 seconds contain very little attack energy, the next tempo check
discards the old grid. It also checks band energy in 100 ms slices to avoid
mistaking a steady tone for a beat. Very subtle rhythms with little change
in any band may stay on fallback tempo. A sustained note can keep the lights on while the
clock coasts until fresh attacks establish a tempo. Phase
corrections are limited to 0.1 beat per second. Brightness follows the
signal continuously. Below the quiet threshold, brightness fades toward
zero immediately while the input meters still show low-level noise.
After a one-second warm-up, recent energy and its
change select Break, Roll, Rise or Peak every 16 estimated beats. Half
a second of silence clears drum tails, drops gain to zero and selects
Break. The tempo tracker keeps its history for two beats at the slowest
selected rate plus a 20 ms margin. It resets after 750 ms of silence
at 165–185 BPM or 1,070 ms at 115–135 BPM. This lets kicks on alternate
beats maintain timing across dark gaps. Sparse rhythms at half the
selected BPM can therefore register at double time. These are provisional rules. Beat one and actual drops still need
independent listening checks. There is no upcoming cue list or seeking.

For a silent full-length test run `npm run check:stream` after preparing
`.local-mix/test.wav`. It passes only elapsed samples to the same clock
and checks the virtual rig at 30 frames per second. The WAV used for this
test is mono at 11,025 Hz. Browser playback uses the audio context's rate
and stereo channels, so estimates can differ. The test runs faster than
playback. `maxAnalysisMs` and `overBudget` cover sample copying and analysis
per render interval, excluding browser scheduling, decoding and lighting.
`firstTempoSeconds` records the first estimate above the confidence
threshold. In packet tests, `firstSettledGridSeconds` records the first
render with an active estimate and at most a tenth of a beat of correction
remaining. It stays null if that never happens. Neither reading verifies
alignment by ear or measures fixture delay.

For a house recording, run `npm run check:stream -- Both --packets --house`.
The `--house` flag selects 115–135 BPM for this replay and also works
with stereo, packet comparison and snare comparison. Without it the
replay uses 165–185 BPM. The regular report’s `tempoRange` shows the most
frequent detected BPM and total seconds at that rate. It excludes
fallback and held renders. A null BPM means no confident rate appeared.
A frequent estimate can still be off beat.

Run `npm run check:stream -- Both --packets` to model the browser's packet
cadence. Each complete 128-sample block of the private mono WAV spans the
same time as 512 frames at 44.1 kHz. The final incomplete packet stays
unposted. Tests also use 256- and 512-frame synthetic inputs at 44.1 and 48 kHz.

To test actual stereo packets, put a 44.1 or 48 kHz stereo PCM16 WAV in
`.local-mix/stereo.wav` and run `npm run check:stream -- Both --stereo`.
The silent test sends complete 512-frame packets at the file rate, with
left and right interleaved. This keeps opposite-polarity hits from
cancelling during a mono conversion. Use a short excerpt to limit memory
use. The existing mono rehearsal file stays separate.

Run `npm run check:stream -- Both --compare-packets` to compare the two
**Input timing** settings on the same recording. Add `--stereo` for the
stereo WAV. Each pass starts fresh. The mono file uses 128 and 64 frames
to model 512 and 256 at 44.1 kHz. Each pass withholds its own partial
tail. Compare the 95th percentile packet wait and analysis age alongside
time to a settled grid, percentage of renders on hold and tempo recovery.
A shorter wait may leave the lighting unchanged at 30 Hz. This comparison
doesn't measure browser overhead or verify the beat against the music.

At each lighting update, `packetWaitMs` measures the audio still waiting
for a full packet. `analysisAgeMs` measures how far the latest completed
10 ms analysis step trails the render clock. Both report the 95th
percentile and maximum. `firstVisibleTempoSeconds` gives the first render
that can use a tempo estimate. These simulated times exclude sound card,
OS, fixture and camera delays.

The `tempoRecovery` report measures how long the desk coasts after losing
tracking. Startup is excluded. Two continuous seconds of tracking establish
the first lock and confirm each return. Recovery ends at the first frame of
that confirmed stretch. Shorter attempts count as `interrupted` and stay
inside the same recovery. Median and P95 use nearest ranks over completed
recoveries. `unresolvedMs` shows time since a loss still unconfirmed at the
end of the recording. These values measure detector confidence. Checking
actual beat alignment still requires independently marked beats.

Use `gridRecovery` to check when a timed chase can follow the estimated
beat again. It applies the same two-second rule but counts both tempo holds
and **Aligning beat** as unsettled. A transition at unchanged BPM can
require a phase correction even when tempo tracking stays confident.
The two reports measure separate stretches, so their counts can differ.
The packet comparison includes completed grid recoveries, their P95
duration and any unfinished stretch. A null P95 means no completed
recovery was observed.

## Rehearse with a local drum and bass mix

On macOS, run these commands from the project folder with Node installed.
Use the same recording for both conversions. Choose fresh output paths or
move previous previews aside before rebuilding.

```sh
mkdir -p .local-mix
src="/path/to/your-mix.flac"
afconvert -f WAVE -d LEI16@11025 -c 1 "$src" .local-mix/test.wav
afconvert -f m4af -d aac -b 192000 "$src" .local-mix/preview.m4a
node mix-analysis.js "My rehearsal"
open Mix.local.html
```

Wait for the mirrored 5×5 scan, then press Play. If the browser reports an
audio duration more than 250 ms away from the analysis length, playback
stops in blackout. Rebuild both files from the same recording and reload.
The duration check cannot distinguish recordings of equal length.
The timeline ends at the shorter of the audio and analysis. Scene jumps
and Auto next scene skip transitions beyond that point, including ones
pushed past the end by a lighting delay.
The **Audio** slider starts at 40% and adjusts the rehearsal recording
independently of master brightness. Mute audio keeps the mix clock running.
Moving the slider while muted sets the level for when you unmute. Changing
rigs leaves both audio settings alone. If the browser interrupts playback,
the desk follows the pause. Resume with **Play** on the desk. An external
resume cannot release blackout.

Seek with **Mix position**. Its colour bands show the estimated scenes
across the recording. Blue marks Break, teal marks Roll, amber marks Rise
and pink marks Peak. The bands track the analysis even during manual control.
Select a colour label under **Skip to next** to jump directly to the next
scene of that type. For example, **Peak** skips intervening rolls and rises.
A disabled label means there are no more scenes of that type ahead.
The countdown previews the next distinct scene, assigned pad, look label
or effect and palette. A locked palette replaces the saved colour in this
preview. **Demo fallback** identifies an empty pad filled by the demo.
During manual playback, **Suggestion** means the look will stay under your
control. **Auto return** means the displayed pad will take over at the cue.
**Next scene**
jumps there. **Replay transition** seeks four estimated beats before the
current scene began, so you can check how the lights come in. It becomes
available after the first scene change. Both buttons preserve pause,
blackout and manual control. With Auto looks off the countdown is a
suggestion for busking.

Expand **Review a timestamp** to enter a time from the local drop report,
such as `71:03.250` or `1:11:03.250`. Press Enter or **Go to time** to
seek there. **4 beats before** uses the estimated tempo grid to give you
a lead-in, even for a missed drop with no predicted scene. These are audio
times, independent of the lighting adjustment. Seeking keeps blackout,
pause and manual control intact and cancels queued look recalls and
automatic returns. A lit colour wheel keeps its current slot until a dark
interval. A dimmer already closed for wheel travel completes its remaining
wait even when you jump forward or backward in the mix. Browser seek
precision can vary.

To try a custom rig, build and scan it in Setup, then use **Save JSON**.
In the mix page, press **Blackout**, expand **Rehearsal rig** and choose
**Load show JSON**. The simulator rescans the rig and stays in blackout at
the same mix position. Press **Play** when ready. Pressing Play while a
file is still being read cancels that import and keeps the current rig. By default Auto looks use the saved
pads 1–4 for Roll, Rise, Peak and Break respectively. Empty pads borrow
the corresponding demo looks. The mix supplies the tempo. **Restore demo
rig** brings back the original array and bank. Reloading also resets the rig.

Open **Light timing** to move all simulated light changes earlier or later
in 10 ms steps, up to 250 ms each way. If the lights lag behind the audio,
choose **10 ms earlier**. Playback stays in place. Scene jumps account for
the adjustment. Reset timing or reload to return to the original clock.
This corrects a constant offset only.

Use pads 1–8 or choose a direction or palette to take over. Auto looks
returns control to the mix immediately. During manual playback, choose
**Auto next scene** to keep the current look until the next distinct scene
on the timeline. The button names the target and lets you cancel. A new
manual look, pause, seek or blackout also cancels the return. The option
is unavailable while a pad is queued or during the final scene.

With Next beat or Next bar, a queued look starts
its first chase group at the scheduled beat. Seeking or resuming Auto looks
realigns the chase with the recording. Master sets the dimmer ceiling. Dimmable lights
blend between the mix’s 100 ms energy measurements. Stepped fixtures
without dimmers still cut at full output. Blackout pauses the recording
and latches the lights off until Play. Full desk opens the standard simulator.

The offline analyser estimates 165–185 BPM from repeated attacks and blends
beat positions across eight-second sections. **Tempo held** means the rhythm
was too weak or concentrated in too short a burst to update the estimate.
The clock continues at the previous estimate, starting at 174 BPM if needed.
When a 16-second analysis window suggests an abrupt change, the analyser
checks whether the first eight seconds still strongly support the current
tempo. This reduces early changes around track transitions.
Automatic looks follow groups
of 16 estimated beats (four bars in 4/4), counting from the first estimated
beat near the start. The actual downbeat can differ and quiet passages may drift.
Break, Rise, Roll and Peak are energy-based guesses. Break and Peak use
a five-point release margin on the 0–100 energy scale so small changes
near a threshold don't repeatedly switch looks. These guesses can miss a drop
or a phrase boundary. The preanalysed page has no live audio capture or physical output.
The generated page includes private analysis and references the local M4A.
Keep both local. Regenerate after changing the main page. For HTTP testing
use a server supporting byte ranges so the browser can seek.

### Check a local rehearsal without playback

After generating the demo, run `npm run check:mix` in the project folder.
To test your own saved rig, run
`npm run check:mix -- ".local-mix/my-show.json"`. Empty pads borrow the
same demo looks as the player. The check requires every fixture to be
visible and independently mapped, so the blocked and shared-address
scenarios deliberately fail. It leaves the saved show and demo untouched.

The command compares the embedded analysis with the local WAV, rescans the
selected rig, renders the recording in memory at 30 frames per second and checks
beat progression, scene changes and static wheel ranges. An independent
check reads the final DMX bytes and counts colour changes in `wheelChanges`.
It excludes initial colours and cuts back to the same colour. A change
requires two dark samples. Wheels with dimmers must also stay closed
for the configured wheel travel time after a selector change. Failures identify the stage ID and mix
time. This checks the simulated timing policy only. It also checks
scene jumps and replay lead-ins at −250, 0 and +250 ms. The report counts fully dark frames, the longest continuous dark interval
in milliseconds and stage IDs that never lit. It measures simulated RGB
output after dimming. A nonzero colour selector behind a closed dimmer still
counts as dark.

`tempoHolds` shows how often the analyser fell back to the previous tempo
or initial default, the total time and percentage of the mix affected,
and the longest continuous passage. Use its start and end times to check
that section by ear. A hold indicates weak timing evidence. Even a tracked
passage can be out of time.

`activeDarkFrames` counts dark frames while the analysed mix gain is above
zero. `longestActiveDark` gives the longest such gap, its start scene and
assigned pad. Copy its start time into **Review a timestamp** and choose
**4 beats before** to inspect the lead-in with the same rig and zero trim.
The end time is exclusive. A null result means no such gap occurred.
Intentional mutes and gaps in chases can produce these readings. The check is silent. It cannot verify musical accuracy
by ear or test browser playback of the M4A. Regular `npm test` uses synthetic
data and requires no private recording.

### Compare tempo evidence

Run `npm run compare:tempo` to compare four clocks on the private WAV.
The first pass uses the normal three bands. The second uses only high-band
attacks to test whether competing rhythms obscure the pulse. Both use the
same tempo range and confidence threshold. The two streaming rows repeat
the all-band and high-band comparison with only complete packets available
at each 30 Hz render. Both score the first render where the clock crosses
each beat or fourth beat, including beat zero. Their offsets include packet
and render delays. The streaming high-band experiment changes only the
tempo evidence. Live playback continues to use all bands. The offline rows score
continuous grid times. The command leaves the player,
recording and annotations unchanged.

Add `-- --compare-packets` to include a fifth clock using the desk’s
256-frame setting. Both all-band streaming clocks model 44.1 kHz using
the mono rehearsal. The extra table pairs crossings by beat number and
counts how often 256 frames made a beat visible earlier, on the same
render or later than 512. A crossing visible only at one setting before
the recording ends is unpaired. Earlier delivery alone cannot establish
accuracy.

With beat or downbeat marks in `.local-mix/markers.json`, the table also
compares median and 95th-percentile absolute errors against the same marks.
Signed median offsets are positive for late crossings and negative for early
ones. The nearest crossing can serve multiple marks, so the score measures
alignment without counting missed beats.
Without marks the main table shows only time on fallback tempo.
A hi-hat on the offbeat can give a strong signal half a beat out of phase.
Check independent marks across several passages before choosing a grid.

Run `npm run compare:tempo -- --review` to find up to three 16-second
passages where at least half the full-band beats fall 80 ms or more from
the nearest treble beat. Suggestions skip the first eight seconds, mostly
silent windows and completed passages in the marker export. They are
spaced at least one minute apart. Only start and end times are shown.

Use **Jump to** in [Listening review](listen.html), choose **Skip drop
scoring**, then mark beats by ear. Include separately chosen passages too.
The suggestions focus on difficult cases and cannot estimate accuracy
across a whole set.

### Compare the clock with independent markers

Open [listen.html](listen.html) after generating the local preview. This
audio-only page hides all predictions. Scrub to a starting point or enter
a timestamp such as `24:30.000` in **Jump to** and press Enter. A jump
pauses playback and keeps existing marks. During a passage you can jump
from its start through its end limit. Choose **Start passage** and use
the audio controls to play. Tap **B** for a beat,
**D** for a bar start and **P** for a drop. You can also mark while paused.
For optional checks, tap **U** inside a build and **K** inside a breakdown.
The local scorer compares the estimated look at those timestamps with
Rise and Break respectively. The marker lists are `builds` and `breaks`.
These checks measure the scene at that moment. Unmarked builds and breaks
do not count against the score or affect drop matching.

For beat practice alone, select **Skip drop scoring for this passage**
before starting. This disables Drop and the P shortcut. Add at least one
other mark. The export keeps these intervals under `timingReview` and
excludes them from drop precision and recall. You can mix both kinds of
passage in one review. Reopening a passage restores its original setting.

With drop scoring enabled, listen to the entire passage and mark every drop. Choose **End passage**
after the final marker, then **Save all markers**. Move the downloaded
`markers.json` into `.local-mix/`. Back up any existing markers first.
To review multiple passages, repeat Start and End before saving. You can
review them in any order. Completed intervals cannot overlap. Undo all taps
in an unfinished passage to cancel it without losing completed work.
**Reopen last passage** pauses at the start of the passage you finished
most recently on this page. It keeps your marks so you can undo a tap or
add a missed drop. Choose **End passage** again before saving. Imported
passages stay locked. Saving exports all completed passages in chronological order.

The listening page requests a browser warning when leaving an open passage
or unexported review. Browsers can skip this prompt. The warning clears
when a download is requested, so check that the file arrived. The page
keeps your edits in memory only.

To continue another day, open a fresh listening page and choose **Resume
from markers** before starting a passage. Select your previous export from
the same mix. Undo applies only to new taps. Save again to download a combined
copy. The page checks passage boundaries and marker order. New exports also
record the preview duration to help catch a wrong recording. Older exports
lack this check and equal lengths cannot establish track identity.
The scorer also checks the exported duration against the analysis, allowing
up to 250 ms difference as in the player. A passage ending in preview padding
is trimmed to the analysed interval. Markers beyond it are rejected.
Keystroke and playback latency can affect your measurements.

You can also mark beats by ear before viewing the predicted timeline. Put the times in
seconds in `.local-mix/markers.json`. Use increasing times measured from the
start of the recording. Include any combination of the three lists. Example format

```json
{"beats":[1.0,1.345,1.69,2.035],"downbeats":[1.0,2.38],"drops":[12.4,56.7]}
```

Run `npm run score:beats` after generating the rehearsal. It reports median
and 95th-percentile absolute distance to the nearest estimated beat or
four-beat bar start in milliseconds. The signed median shows direction.
Negative means the estimated grid arrived early, positive means late.
The **tracked** and **held** rows split those statistics by the tempo
state at each marker. Compare their counts and offsets to check whether
drift concentrates in passages where the clock fell back to a held tempo.
A state with no markers is omitted. Each report lists up to three marks
with the largest absolute offsets.
Use the marker column in **Review a timestamp** to replay them. A held
tempo means the analysis relied on a previous tempo or the fallback.
Opposite errors can cancel in the signed median, so compare it with the
absolute errors before trying a constant trim. This checks the original analysis
before manual timing adjustments. It cannot detect missing beats or prove
the tempo is correct. The marker file stays in the ignored local folder.

For a full set of drop markers, the same command pairs each estimated
Peak entry with the nearest marked drop within one estimated beat either
way. It counts early and late lighting changes, matches within the same
rounded millisecond, missed drops and extra Peaks. An opening Peak has no
preceding transition and is excluded. By default the scorer assumes you reviewed
the whole recording.

The local report lists drop and Peak times in minutes, seconds and
milliseconds. Negative offsets mean the lighting cue came early. Use the
timestamps to replay a mismatch. Precision measures the share of scored
Peaks that matched a drop. Recall measures the share of marked drops that
had a matching Peak. A rate with no examples shows as `n/a`. Extra Peaks
per hour uses only reviewed time, so short excerpts can give extreme rates.
Keep the terminal report private along with the markers.

For a partial review, supply the start and end times of each passage you
listened to. For example, this scores the first minute and minute three.

```json
{"dropReview":[[0,60],[120,180]],"drops":[12.4,56.7,141.9]}
```

Intervals include the start and exclude the end. List every drop inside
them, using an empty list if you heard none. A Peak just outside can still
match a marked drop within one beat. Only unmatched Peaks inside the
review count as extras. Beat and downbeat scoring use their own lists.
