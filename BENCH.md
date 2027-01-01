# First camera and DMXking test

This supervised prototype can output one real Art-Net universe. The normal desk, mix and streaming pages remain simulated. The bench combines Setup, Rig and Live. Live can optionally time the mapped chase to microphone or line audio. Full show banks and drum routing remain in the simulator.

Returning with a mapped rig? [Preview and restore the saved patch](#reuse-a-camera-patch), then follow the [three-light playback checklist](#three-light-playback-checklist).

## Rehearse a look without hardware

Open the local [bench.html](bench.html) file in Chrome. Keep **Demo** selected. This walkthrough uses no camera, microphone or controller.

1. In **Setup**, choose **Scan demo & open Live**. This shortcut is available for the default unscanned demo only. It stops before playback. To walk through the scan yourself instead, open **Rig**, choose **Arm in dark** and **Scan**. Expect three simulated lights ordered 4, 7, 1 from left to right.
2. In **Live**, keep timing on **Free**. Open **Chase presets**, choose **Preview all chases** and tick **Use mapped positions**. Compare Glide and Close in. The previews run independently. Clicking a card applies it.
3. Choose **Glide**, then **Duo → Red · Blue**. In the palette’s **Fine tune**, leave the hold off and set a 10-second fade. Press **Play mapped lights**.
4. Near purple, press **Lock colour**. Try **Close in**. The ends should peak together before the centre while purple holds. Press **Resume colour**.
5. Open **Beam effects**. Set **Preview brightness** to **Steady · all beams** so the chase leaves every virtual head visible. Tap **Canopy**, then **Lattice**. Use **Swap back** to compare them. The three demo spots should keep chasing.
6. Press **Escape**. Confirm the status reads **Demo · disarmed**. The beam illustration can remain visible after playback stops.

## Try the palette builder and room map together

Use a fresh browser profile for this walkthrough so recalled favourites and saved room positions stay separate. Open **Demo → Scan demo & open Live** and wait for **3 mapped**. Leave playback stopped. You can check both the colours and the chase order before pressing Play.

1. Choose **Single → Blue → Explore blends from Blue**. Pick **Blue · Red** to set the active palette.
2. Choose **Add a third colour to Blue + Red**, then **+ Purple**. Choose **Try White** to compare the two accents at the same preview position. The button should read **Apply Blue → Red → White** while the active palette still reads **Blue → Red**. Leave the draft unapplied.
3. Open **Room map · demo → Mount positions · left to right**. Tap **Light 4** beside its slider to select it without moving it. Choose **Even depth spacing · 4 → 6 m**. The middle mount moves halfway between the stage and the light at 12 m.
4. Choose **Match depth · 6 m**, then **Line up across · 2 m**. All three now share one floor position. Switch to **Height** to see the tower. **Match height** is disabled because it would put all three mounts at the same point.
5. Choose **Rise**. Expect **7 → 1 → 4**, from the lowest mount to the highest. Use **Undo** three times to return to the original layout. Press **Escape** and check for **Demo · disarmed**.

If the spacing button is missing, check that the room is on **Example**. Spacing appears only when one middle light can move to an exact midpoint on the 0.5 m grid. The button names the light that will move, even when a different light is selected.

## Check audio routing in Demo

Use the three simulated spots from the walkthrough above. Stay in **Demo** and leave timing on **Free** for the first pass. You can check the assignments without audio. To see the beams react, connect your own mixer or microphone in **Setup** and select the appropriate tempo range. No camera or DMX controller is needed.

| In Live | What to check |
| --- | --- |
| Open **Timing → Drums & spectrum** | Ten relative levels run from bass to treble. The drum counters show estimated hits. These meters work independently of chase playback. |
| Choose **Preview drums** | The default row assigns kick to 4, snare to 7 and hi-hat to 1. Follow the camera order across the screen. |
| Set **Drums from left to right** to **Hi-hat · Kick · Snare** | The centre head, 7, follows the kick. The left follows hi-hat and the right follows snare. |
| Choose **Preview brightness → Audio spectrum**, then **Spectrum layout → Bass centre · highs at edges** | Both outside heads should match. A bass-heavy passage should favour the centre. For more frequency detail, try **7 virtual heads**. |
| Choose **Follow playback again** | The heads return to chase brightness. A dark cone can still show a colour chip above it. |

For a second pass, open Rig. If disarmed, choose **Arm in dark** and **Scan** again. Return to Live, start a demo chase and select **Beat sync**. Once the beat is tracking, change from 16 to 32 beats and press **Cancel change** before the countdown ends. The next cycle should still last 16 beats. If the countdown expires first, select 16 again for the next cycle.

Press **Escape** to disarm. Choose **Disconnect audio** in Setup to stop capture. This exercise checks software routing. It cannot measure physical light latency or establish drum detection accuracy.

## Compare a long colour change on the mapped rig

In a fresh Demo session, choose **Scan demo & open Live** and wait for **3 mapped**. Leave playback stopped. This walkthrough compares an 18-minute Trio loop with a 12-minute Duo in seconds.

1. Choose **Single → Blue → Explore blends from Blue → Blue · Red**. This sets the active palette.
2. Choose **Add a third colour to Blue + Red**. Check **Keep endpoints**, then choose **+ Purple**. The draft now travels from blue through purple to red.
3. Set the draft layout to **Fade · left to right** and **Sample lights** to **Mapped row**. The demo addresses run **4 → 7 → 1**. Open **Preview colours by address** to see each screen colour as you move the slider.
4. Set **Compare timing** to **Linger**. Tap the **Purple** stop. The marker lands at **6:00 of 18:00** after five minutes of blue and a one-minute fade. Solid stretches on the timeline represent holds.
5. Choose **Skip Purple · Blue → Red**. The marker now shows **5:30 of 12:00**, halfway through the direct fade. **Undo edit** restores the Trio and its marker.

The active palette stays **Blue → Red** throughout steps 2–5. **Apply palette** changes the colours. To use the previewed pace during playback, select **Linger** separately in **Fine tune**.

## Live quick reference

For a silent rehearsal, open [Camera Bench](bench.html) in Chrome, keep **Demo** selected and choose **Scan demo & open Live**. Wait for **3 mapped**. These exercises use simulated fixtures. **Escape** stops output and disarms the bench.

### Hold a mood while changing the chase

1. Choose **Horizontal**, then **Duo → Red · Blue**. In the palette’s **Fine tune**, choose **Quick** for a ten-second fade. Keep timing on **Free** and press **Play mapped lights**.
2. As the fade reaches purple, press **Shift + L**. The palette freezes and the chase keeps travelling. Look for the mint pause mark on the Palette navigation button.
3. Press **Shift + D** once. The chase reverses with its timing and width intact. Press it again to go back. This shortcut only works for patterns with an opposite direction.
4. Press **Shift + L** to resume the fade. Choose a different palette. To keep the red and blue combination, open **Build a palette → Save previous**. This saves the colour order and leaves the active palette and draft alone.

### Compare virtual beams without losing a look

1. Open **Beam effects → Canopy**. In **Fine tune beams**, choose **Tight** for width and **Pin beam look**. Close Fine tune.
2. Try **Lattice**, then **Recall** beside the quick looks. Check that the fan returns with tight beams. Use **Swap back** to compare it with Lattice. The pin stores shape, width and colour layout. Motion timing and brightness source stay under separate control.
3. Replacing or removing a pin reveals **Undo** in Fine tune until the next pin change or reload. Browser storage keeps the pin across reloads when available. Recall is always manual. These controls affect virtual heads only.

### Keyboard shortcuts

Turn on **Help** in Live to see available shortcuts. Move focus out of text fields, sliders and menus before using Shift shortcuts.

| Action | Keys |
| --- | --- |
| Stop and disarm | Escape |
| Lock or resume colour | Shift + L |
| Flip chase direction | Shift + D |
| Jump to Palette, Chases or Beams | Shift + P, C or B |
| Jump to Timing or the demo Room | Shift + M or R |
| Tap tempo when enabled in Demo | Shift + T |
| Browse cards without applying them | Arrows, Home or End |
| Toggle a favourite on a focused Single, Duo or Trio card | F |

## Live rehearsal reference

Stay in **Demo** for these exercises. In the palette and chase grids, use the arrow keys to browse without changing playback. Home and End jump to the first and last cards. Enter or Space applies the focused card. In Single, Duo or Trio, press **F** on a focused card to save or unsave its exact colour order without applying it. The Saved bank disables this shortcut to keep the list stable. You can try each independently after the demo scan. The numbers below are simulated addresses.

| Try this | Controls | What to look for |
| --- | --- | --- |
| Check the chase order | In **Chase presets**, enable previews and mapped positions. Pause the previews and drag **Preview cycle** to 0%. | Glide peaks at 4, Pinpoint at 1 and Breath on all three. The cards show brightness before the master level. Scrubbing leaves playback alone. |
| Compare the same moment across chases | In Demo, play Horizontal with Classic travel. Enable mapped previews. Choose **Capture live position**, then **Jump to travel end · 65%**. | At 65%, Pinpoint peaks at 4 and Ripple at 1. **Back to capture** restores the sampled percentage after you scrub. The desk samples its last rendered frame while playback continues. It cannot measure physical lamp delay. |
| Reverse the chase | Choose **Glide**, then **Flip direction**. | The sweep runs the other way with the same width, background and timing. **Faster** and **Slower** in Timing change the chase independently of the palette. |
| Contrast two colours | **Duo** covers all 28 pairs. Try **Blue · Amber**, **Red · Cyan**, **Green · Pink** or **Purple · Green**. | To reverse the order, filter by the second colour and tick **Start with** before selecting the pair. |
| Keep a blue mood | Choose **Single → Blue → Explore blends from Blue**. Switch to **Trio**. | Both banks offer blends beginning with blue. **Clear filters** restores the full bank. Choosing a card applies it immediately when unlocked. |
| Plan the next fade | Set **Hold last colour** for Red → Blue. Tap **Browse from final colour · Blue** in Duo or Trio. | Browse blends starting in blue while the original fade continues. Wait for **Holding Blue** before tapping a card for a seamless handoff. |
| Audition an accent | Choose **Single → Blue**, then **Duo → Browse from Blue → Blue · Red**. Open **Build a palette → Copy active** and tap **+ Purple**. | The draft previews the third stop. **Undo edit** returns to the duo. Save a draft without applying it, even while colour is locked. |
| Fade out and back | In palette **Fine tune**, choose **Quick** and **Hold last colour**. Choose a duo and press **Play mapped lights** if stopped. Let it run for 10 seconds. | At the final colour, **Fade back** retraces the palette. It skips the first hold and leaves the chase running. |
| Test room symmetry | In **Room map · demo → Try a room layout**, choose **Stage row**, then **To walls**. Switch to **To centre**. | Address 7 peaks first, followed by 1 and 4 together. The reverse starts with the pair. **Undo** restores your previous layout if it changed. |

### Switch between two chases while holding a colour

After **Scan demo & open Live**, leave timing on **Free**. This exercise uses the same horizontal path twice so you can see how pulse width and background change the mood.

1. Select **Single → Blue** and press **Lock colour**.
2. Open **Chase presets**, choose **Glide**, then **Pin current chase**. Choose **Ripple** and close **Chase presets**.
3. Press **Play mapped lights**. The shortcut below the closed drawer shows what will change. Tap **Recall pinned · Glide** for a wide pulse with a 15% background.
4. Tap **Return to chase · Ripple** for a narrow pulse with a 12% background. Switch back and forth. Blue should stay locked and playback should continue.
5. Press **Escape** and check for **Demo · disarmed**.

The return shortcut lasts until you change the chase or pin. To keep Glide available, use **Recall**. **Replace pin** stores the current chase over Glide. **Undo replacement** restores the earlier pin without switching the playing chase. Reloading or changing test mode clears the pin.

### Virtual beams

Focus a **Quick looks** or **Shape** button. Browse with the arrow keys, or jump to the first or last button with Home or End. Press Enter or Space to try the focused option. Moving focus alone keeps the current preview running.

All ten quick looks keep the brightness source, motion timing and active palette. The wall spots share one colour even when the virtual heads show several.

| Look | Motion and colour layout |
| --- | --- |
| Canopy | Wide fan with mirrored colours |
| Lattice | Narrow crosses with alternating colours |
| Tide | Breathing wave with a left-to-right fade |
| Ebb | Breathing reverse wave with a right-to-left fade |
| Curtain | Broad sweep with a right-to-left fade |
| Prism | Tight moving focus with colours flowing inward |
| Bloom | Breathing wings with colours spreading from the centre |
| Weave | Tight opposing sweeps with alternating colours |
| Outflow | Broad wave and colour fade from the centre to both edges |
| Vortex | Narrow wave and colour fade from both edges inward |

- To compare opposite waves, choose **7 virtual heads**, then **Tide** and **Ebb**. Use **Swap back** to alternate between them. **Capture position** freezes virtual aim and width. Step by a quarter cycle in either direction, then choose **Resume motion**. Colour and brightness continue to follow their sources.
- Under **Shape**, try **Scissor** for alternating sweeps. Choose **7 virtual heads** or more to compare **Surge** moving outward with **Echo** moving inward. With three heads, the centre stays fixed and only the outer pair moves.
- **Trio boost** repeats three solid colours across the heads. **Save trio colours** stores their order as a sequential palette. Tap the boost again to reveal the ongoing palette. Selecting another palette, layout or quick look clears the boost, as does Blackout.
- **Preview row** compares 1, 2, 3, 5, 6, 7, 10, 12, 20 or 24 virtual heads. In Audio spectrum, use **Separate bands** on small rigs to see all ten bands individually or as ten mirrored pairs. During **Separate bands** or **Separate drums**, switching mirroring on or off resizes the preview to keep each band or drum distinct. Manually chosen row sizes stay fixed. **Return to mapped row** restores the original mapped layout. With a pair, try **Wave** and **Reverse wave** to switch which head leads by a quarter cycle. With **Split drums** and **Mirror from centre**, try five for a solo centre kick with paired snares and hats, or six for three symmetrical pairs in the default drum order. **Follow playback** spreads camera patterns across the row. Vertical sweeps run horizontally in this view. Room effects repeat the nearest mapped brightness. Return to **Mapped lights** to see addresses.
- **Fine tune beams** keeps your settings when closed. Try **Wings**, **Fade · edges inward**, **Breathe** and **Once per chase**. Choose **Manual position** under Beam motion to inspect aim and width with the slider, even with reduced motion enabled. Colour and brightness keep updating.

## One desk, three tabs

1. **Setup** selects Demo or Art-Net, camera and optional audio. Demo and Art-Net each have a separate saved rig. Select the matching mode before using Restore rig or Forget. Saving a demo leaves your physical patch intact. Restore recalls the controller, universe and patch for review, including older saves from the same mode. First-time users with an older JSON file should select the matching mode, enter the verified controller details and use Load patch in Rig.
2. **Rig** arms, scans and checks positions. Save patch downloads a JSON file and stores the latest setup locally in this browser. Forget clears that local copy. A restored patch always needs a fresh position check before playing.
3. **Live** shares the mapped rig. On phones, the shortcuts below Blackout jump to Palette, Chases, Beams or Timing without changing playback. Top returns to the workspace tabs. In Live, use **Shift + P** for Palette, **Shift + C** for Chases, **Shift + B** for Beams, **Shift + M** for Timing and **Shift + R** for the demo Room. Shortcuts pause while editing a field or selection. Start with Horizontal and select Duo, then Red · Blue. Single holds a solid colour. Duo and Trio loop by default. Fine tune shows the planned duration from the start, including holds. Pausing or skipping a hold changes the actual time. Under Fine tune, choose **Hold last colour** to finish on the final stop while the chase continues. Choose Loop to resume from there or select the palette again to restart. Browsing banks leaves the current look playing. After switching palettes, **Return to** resumes the previous colour position, remaining hold and fade settings without restarting the chase. Tap again to swap back. This history lasts until reload. Star the active palette to keep it under Saved in this browser. In Duo, Trio or Saved, use **Any colour** to find palettes containing a particular colour in any position. In Duo or Trio, tick **Start with** to rotate each matching card to begin on that colour. Tap a card to play the displayed order. In Saved, **Only favourites starting with** filters by first colour while preserving the original order of each palette. Combine it with the size filter to find matching duos or trios. Switching banks clears the filters. Open **Organise Saved** to move a favourite to the top or remove it without applying it, even while colour is locked. In **Organise Saved**, select a favourite and choose **Copy to builder** to replace the draft without changing the original or interrupting a locked colour. **Undo removal** restores consecutive removals in reverse order, each to its original position. Other Saved changes or a reload clear this history. Under **Saved → Transfer palettes**, export the whole bank or import a Selecta palette file. Use size and colour filters, then **Export matches** to share just the visible subset. **Export all Saved** always includes the whole bank. New entries are appended in file order. Existing favourites keep their positions. **Undo import** removes just the new entries until the next Saved change or reload. The star preserves the palette name only. Choosing it later starts the blend from its first colour without changing the chase, brightness or arming state. Under Fine tune choose **Quick** for 10-second fades, **Drift** for one-minute fades, **Balance** for a 30-second hold followed by a 30-second fade or **Linger** for a five-minute hold before each one-minute fade. These keep your palette ending and chase speed. For a longer mood, set **Hold before each fade** to 5 minutes before selecting a Duo or Trio. Each colour stays solid for five minutes, then fades over the chosen fade time. Changes during a fade take effect at the next colour. Use **Start fade** to leave the current hold early without changing the next hold or chase timing. Resume a locked colour first. Off restores continuous blending. The label above the colour strip shows the active transition, including the return to the first colour. Seconds left count down during active playback. Lock colour protects a solid colour or pauses a blend and its countdown while the chase continues. Fade time, hold and ending stay locked together. You can browse banks and star the current palette while locked. Use Unlock colour for solids or Resume colour for blends before choosing another palette. Selecting a solid swatch exits the blend. **Playback brightness** above Palette scales playback within the test limit. Zero leaves the chase running and the desk armed. Scan levels stay fixed. Use Blackout to disarm.
   **Build a palette** lets you arrange any two or three distinct colours. Use **Copy active** to edit a preset or favourite without re-entering colours. A single colour becomes the first stop of a duo. **Rotate** moves the first stop to the end so you can start with another colour. For trios, **Reverse** swaps the first and last colours. Combine it with Rotate to try all six orders without changing playback. Drag **Preview only** to inspect each fade, even while locked. The slider ends on the final colour for Hold last colour or returns to the first colour for Loop. Choose a layout under Preview only to compare alternating, mirrored or travelling colours on seven sample lights. Select **Use layout on virtual beams** to copy just the layout to Beam effects with the current live palette. You can do this while colour is locked. Further draft edits stay separate. Apply and Save use the palette alone. The slider shows fade progress and skips holds. The screen sample uses the playback blend before brightness scaling. Fixture colours may differ. Choose None for the third stop to make a duo. Edit while locked, then unlock and press Apply to start from the first colour. Choose **Save without applying** to add the draft to Saved while the current look continues, even during colour lock. The star beside Palette still controls the active palette.

4. **Patterns and beams** — use Vertical for a top-to-bottom chase or Upward for bottom-to-top. These follow the mapped camera spots. For left-to-right and right-to-left use Horizontal and Reverse. Open Chase presets to apply a pattern, width and background in one click. Choose **Preview all chases** to compare the cards on seven simulated lights without changing playback. Use **Pause previews** and drag **Preview cycle** to compare every card at the same instant while playback continues. Previews start paused with reduced motion enabled. After scanning, tick **Use mapped positions** to compare patterns on miniature camera maps. Step counts show how many distinct groups will pulse. Amber marks a chase that cannot travel on this layout. Close spots may overlap at this scale. In Free timing the cards match Seconds per chase, with their own start point. With a usable beat, **Beats per chase** shows the approximate duration of each option at the displayed BPM. In Music timing the cards follow the displayed BPM and current beats per chase, with an independent start point. While waiting for a usable beat they show a labelled five-second sample. Click a card to apply it. Use **Pin current chase** to keep your pattern, width and background while trying other looks. **Recall** restores those settings plus travel for directional chases. Pulse, Alternating and Wash leave travel unchanged. **Replace pin** overwrites the slot. **Undo replacement** restores the previous pin without changing playback. Reloading or changing test mode clears it. Try Glide for overlapping sweeps, Breath for a soft full-rig pulse or Split for alternating columns. These leave the colour lock, timing and master setting untouched. Open Fine tune chase to narrow or widen the pulse without changing its timing. Set Background to zero for dark troughs or raise it for a continuous glow. If a chase groups every mapped light into one pulse, Live explains why and suggests another axis when possible. It leaves the pattern unchanged. The mapped list shows the predicted brightness peak as a percentage of the cycle. This describes software timing only. A single group peaks at the start even in Reverse or Inward. Chase travel spaces the first and last peaks over 35%, 65% or 85% of the cycle. Quick leaves more time before the next wave. Long stretches it across the rig. Travel stays with timing when choosing or recalling presets. Pulse, Alternating and Wash ignore travel. Reset chase restores Classic travel, Classic width and 8% background. Wash stays steady and hides these controls. Expand Beam effects to preview Fan, Cross, Sweep and Focus on virtual heads. Wings opens and crosses mirrored pairs around a steady centre. Wave sends a ripple of movement from left to right. Set **Beam motion** to once or twice per chase to align moving previews with playback, including Beat sync. Motion waits for a running chase and a valid clock. Fan and Cross hold their aim. For an audio-reactive visual, select **Preview brightness → Audio spectrum**. By default, virtual heads show bass on the left and highs on the right, independently of playback and master brightness. Short rows use the strongest band in each group. Choose Kick, Snare or Hi-hat to pulse all virtual beams on that estimated hit. **Split drums** initially assigns kick, snare and hi-hat from left to right, repeating every three lights. Smaller rows combine hits using the stronger pulse. Blackout returns the preview to Follow playback. **Beam colours** previews the active Duo or Trio across the virtual row. Alternate repeats the colours from the left. Mirror starts at both edges and works inward. Choose **Fade · left to right**, **right to left**, **edges inward** or **centre out** to introduce the next colour gradually across the row. Each head blends for 40% of the fade time. They all reach the destination together by the next hold. Lock colour freezes the whole arrangement. Physical playback keeps one shared colour. **Beam width** starts Open. Choose Tight for narrow shafts or Breathe to open the beams halfway through each motion cycle and narrow them again at the end. Width is illustrative and sends no zoom commands. Independent keeps the original free-running preview. Before scanning, the preview shows seven sample heads. After scanning, one virtual head per mapped spot follows playback brightness in camera order. Addresses appear for up to ten heads. The preview uses an evenly spaced row, not measured mounting positions. It sends no movement data.
5. **Optional audio** — in Setup, select a tempo range and connect a microphone or line input. The desk shows left and right input peaks in dBFS. FULL means a sample reached the digital limit. A sustained quiet-side warning can also reflect deliberate panning. A delivery gap of 350 ms or more disconnects the desk input so queued beats cannot restart a chase after a browser stall. Reconnect in Setup. Silent packets still count as deliveries. In Live → Timing, open **Drums & spectrum** to see estimated kick, snare and hi-hat pulses and counts since connection. It works before playback and independently of beat lock. The estimates can mistake other instruments for drums and do not drive output. In Live choose Beat sync for a chase every 8, 16 (default), 32 or 64 beats. Choose 64 for a slow sweep over 16 bars in 4/4. At 120 BPM it takes 32 seconds. In Demo, **Lock BPM** becomes available once the beat aligns. It holds the current tempo and phase progression through a break. Silence still suppresses playback. Release to follow the latest estimate, or switch to Free to clear the lock. Changing test mode also clears it. During tracking, changing length finishes the current cycle first. The counter shows the active length and the queued choice. After signal loss the chase rejoins the current beat grid at the selected length. Playback is dark without a recent aligned tempo, including during silence or input loss. Free runs independently of the audio. Pick 3, 5, 10 or 20 seconds per chase. The bar beneath Play shows the current chase position with seconds to the next cycle in Free or the active beat in Beat sync. It hides during Wash, blackout or loss of beat sync. Changing this speed preserves chase position and leaves the palette timer alone. Switching back to Free during playback can immediately relight the rig. Wash stays steady while the beat is available. Disconnect audio explicitly when finished.
   - **Demo only** — With audio connected and Beat sync selected, press **Tap tempo** or **Shift + T** in Live on at least three consecutive beats. Keep tapping to refine the estimate. If the measured taps fall outside 60–200 BPM, the hint shows both the measured rate and the limit applied to the chase. The chase may go dark briefly while the clock aligns. Choose **Release** to return to automatic tracking. Tap tempo needs fresh input and does not bypass the silence gate.

Internal tabs keep the show running. Hiding the browser tab disarms output. Escape and Blackout disarm from any workspace. Never restart a sender until all fixtures are dark.

For a separate mixer and music timing check, use the [first mixer rehearsal](AUDIO_CHECK.md).

Turn on **Help** and hover over a control or use Tab to read its description. During a scan, watch the progress bar below the preview. Once playback starts, select a pattern or colour to change the look. **Blackout** stays at the top as you scroll.

## Room map rehearsal in Demo

Open Live → Room map in Demo. Under **Try a room layout**, pair **Stage row** with To right, **Rear pair** with To rear or **Tower** with Rise. Choose **Staggered** to compare three distinct orders on the same rig. To rear runs 1 → 4 → 7, To right runs 4 → 7 → 1 and Rise runs 7 → 1 → 4. Each layout is one undoable edit.

Before scanning, the order below the map uses example lights. After a scan it uses the mapped lamps. Arrows show which addresses peak next. A plus sign groups simultaneous peaks. Move a marker to check the order before pressing Play. Depth shows a floor plan and Height shows a front view. Use Rise or Fall to sweep between mounting heights from floor to ceiling. Choose **Expand** for a wave from the mount nearest stage centre at floor level to the farthest. **Contract** reverses it. The wave uses straight-line distance across all three axes, so equally distant mounts pulse together. Choose a direction in the floor grid to switch to Depth and sweep toward that destination. The top row points toward the stage. **Rear right** and **Stage left** follow one diagonal. **Rear left** and **Stage right** follow the other. Left and right refer to the floor plan as shown. Each metre across and each metre of depth count equally. Try **Rear climb** for a diagonal sweep from low at the stage to high at the rear. **Stage dive** reverses it. Each metre of height counts the same as a metre of depth, so a lamp 3 m high at the stage pulses with one 1 m high and 2 m back. Editing height preserves depth and camera coordinates. Switching views alone leaves the chase playing. Try To rear during playback. The floor plan shows the simulated light levels with the stage at the top. Drag a numbered light in either view or use the arrow keys in half-metre steps. Left and right set lateral position in both views. Up and down change only the selected depth or height. Open **Mount positions** to set lateral distances across a simulated 10 m room, measured from the left wall as you face the stage. **To right** and **To left** follow mounts while Horizontal and Reverse follow camera spots. Older rooms retain their height and depth and start with example lateral distances. If markers overlap, use the sliders. Under Mount positions, **Left → right** or **Right → left** mirrors the outer lamp across the centreline and centres the middle lamp. Try Expand to see the outer pair peak together. Revert restores the saved room or example. The example places light 1 at the stage, 4 four metres back and 7 twelve metres back. The second gap takes twice as long as the first. Select To stage to reverse the wave or drag the sliders to group lights at the same distance. The step labels follow depth while the camera view keeps its original geometry. Save room remembers the three demo lights’ lateral positions, heights and depths locally and restores them on the next visit. Undo steps back through the last 20 room edits in this session. A drag counts as one edit. Redo reapplies an undone move until you make a new edit. Both leave the saved copy intact. Revert discards unsaved edits. Example previews the original geometry without replacing the saved room. These coordinates stay out of camera patch files. Switching to physical mode removes the demo controls and resets any room chase to Horizontal.

## Before connecting lights

1. Double-click **Start Camera Bench.command** on the Mac or run `npm run bench` from this folder with Node 24. Keep the Terminal open. Use [the local bench](http://127.0.0.1:8794) in Chrome. A file URL cannot arm network output.
2. Stay in **Demo**, open **Rig → Arm in dark → Scan** and check that three lamps appear. Slot 4 should be on the left, 7 near the middle and 1 on the right. Choose **Live → Play mapped lights** and press **Esc** to disarm.
3. Confirm the hardware model. For the [DMXking eDMX2 PRO](https://dmxking.com/downloads/eDMX2%20PRO%20User%20Manual%20%28EN%29.pdf), use Ethernet on an isolated local network. Confirm the node IP, subnet and output settings in the DMXking utility. The factory IP is 192.168.0.112/24. Use the actual address. A Mac on 192.168.1.x/24 alone cannot reach that default directly. Put the node and Mac on the same subnet with distinct addresses. The bench does not reconfigure devices.
4. Verify Port A is **DMX OUT**, offset 0, and enter the same DMXking universe number in the bench. Universe 1 maps to Art-Net 0. Use a single source. Close other lighting apps and configuration tools that occupy UDP 6454. The sender assumes a manually verified subscription and sends unicast ArtDmx. It has no node discovery or delivery confirmation. See the [Art-Net specification](https://art-net.org.uk/downloads/art-net.pdf).
5. **Check an independent way to extinguish the lamps.** The eDMX2 PRO manual lists Hold Last by default. Confirm timeout and failsafe behaviour on the actual unit, including Timeout All Sources if using a different failsafe. A crashed sender or broken network cannot deliver blackout. Keep the test separate from emergency lighting, audience areas, moving heads, lasers, strobes, foggers and other devices. Use only an isolated line of fixed LED lights confirmed safe and dark with all 512 channels zero. Test one fixture first.

## Camera setup

Choose **DMXking · Art-Net unicast**. Click **Start camera** and grant access. To change the camera, stop it, refresh devices and select the desired input. The bench requests video only. Frames are processed in the browser. No camera images are uploaded to the sender.

For an iPhone, follow [Apple's Continuity Camera instructions](https://support.apple.com/en-gb/guide/mac-help/mchl77879b8a/mac). Use the same Apple Account, Wi-Fi and Bluetooth on both devices, and a stable landscape mount near the Mac. Enable Continuity Camera on the iPhone. Choose it in the camera list if offered by Chrome. A USB cable or external webcam is a fallback. There is no separate phone streaming app.

Aim at separate spots on a matte wall. Keep the camera still, avoid saturated white centres and reflections, and disable automatic framing. Space the spots apart. The detector uses two dark-to-lit comparisons at 160 × 90 resolution per test. It finds a dominant bright region, checks position consistency and rejects ambiguous or weak changes. It measures two-dimensional spot positions, not fixture bodies or physical depth.

## Choose how to patch

- **Find direct colour channels** needs a verified interval of 1–25 slots. Every connected channel in that interval must be a zero-off direct RGB, RGBW or white intensity channel. Gaps are fine when unpatched. No per-lamp start address or channel order is needed. The bench tests one slot at a time at 38/255, groups adjacent slots whose responses land in the same place and estimates the RGB order and white channel. It skips incomplete or unclear groups. It cannot tell a master from a white dimmer, identify the model, or prove that an unknown slot is safe. If the mode includes control functions, do not scan the unknown range.
- **Locate known fixtures** takes one starting address and channel map per line, such as `1 RGB` and `4 DRGBW`. D means dimmer, W white, A amber and a dash means a channel verified to stay at zero. Each letter occupies one slot. A separate master opens to **255** during a test or look. RGB emitters or a single intensity channel stay at or below 38. In an RGB fixture, W and A stay at zero. The camera finds positions using the supplied channel map. No shutter, colour selector, motion, program or reset control is supported.

## Run the test

Confirm the patch and select **Arm in dark**. Confirm that the lamps are actually dark. **Test first · 2 s** briefly drives the first slot or first known fixture. If the response differs from the manual, disarm. **Scan** takes about 3.6 seconds per tested slot or known fixture. Keep the tab visible. Inspect each proposed label and position before choosing **Play mapped lights**. Try Horizontal, Vertical, Pairs or Wash. The camera coordinates determine the order.

Before pressing Play, choose a pattern and read the **Step** labels under
the preview. Matching numbers peak together. In Demo, Horizontal should
show slots 4 → 7 → 1. Pairs starts with slot 7, then slots 1 and 4 together.
Wash shows **Steady**. The labels describe the planned order. They cannot
confirm the actual timing of a lamp.

**Pairs** starts at the centre and moves outward one column pair at a time.
On four columns the middle two pulse together even when the camera sees
uneven gaps. One or two columns pulse together. Spots less than five pixels
from a column’s leftmost spot in the 160-pixel analysis view share its timing.
If two intended columns pulse as one, give them more horizontal separation
in the camera view and rescan. Horizontal and Vertical use the distance between
column or row centres. Each group spans less than five pixels from its
first spot along that axis. This keeps a small camera offset from turning
a single row into a full vertical sweep. Use Horizontal for a single row
or Vertical for a single column.

Press **Esc** or **Blackout** and verify darkness before closing the tab or stopping the server. The bench disarms on a hidden tab or stale video. The local sender requests dark output after 400 ms without browser updates and rejects expired control keys. It normally sends at 25 Hz. These are software checks, not guarantees on wire timing or optical blackout. Restart the sender after a UDP fault. To stop the server, use Control-C in its Terminal after blackout.

## Diagnose a first scan

Before changing the setup, disarm and check that every lamp is dark.
If a lamp stays lit, use the independent blackout verified before the
test. Keep the bench disarmed until the cause is understood.

| What you observe | What to check next |
| --- | --- |
| Demo works, but the physical bench will not arm | Check the local bench address, live video, visible tab and approval checkbox. Demo never tests the node. |
| Test first produces no visible light | Check whether the first slot is an unpatched gap. Compare the verified fixture mode, start slot, node universe and output port with the bench. A separate dimmer needs a known fixture map. |
| A lamp responds but the scan omits slots | Check the two camera samples have a clear, isolated spot. For direct discovery, check that the verified interval contains the whole contiguous RGB, RGBW or single white group. Leave unknown channels out. |
| Camera frames are arriving unevenly | Wait for the warning to clear before scanning. A gap over 350 ms can miss the sampling window. The warning clears after two seconds of steady frames. The bench uses browser timestamps, so this check cannot establish physical light latency. |
| Only one pulse detected | Check whether both flashes reached the preview. If only one appeared there, check frame delivery. If both appeared, watch for automatic exposure changes or moving reflections. |
| Both pulses failed | Read the reason beside the fixture or slot number. If the spot fills more than 18% of the view, frame more wall. If the spot is faint, reduce ambient light. |
| Unclear colour | Check the coloured edges of the wall spot. If it appears solid white on camera, lower camera exposure if available. Fully clipped pixels still contribute to position but provide no colour information. |
| Ambiguous spot or combined spots overlap | Check the listed slots against the fixture modes. Separate wall spots and reflections. The detector checks all colour positions in a group before averaging them, then checks separation between the resulting centres. |
| The bench reports a slow camera | Check that the image is still updating. Compare with a wired camera in the same position if available. The scan needs fresh frames for each probe. |
| One label covers two lamps | Check for overlapping reflections or duplicated starting addresses. The bench cannot control two lamps independently when they share slots. |
| Positions look right but colours are wrong | Check channel order against the fixture manual. A saved position check lights the fixture as a unit and cannot validate RGB order. |
| The wrong lamps peak together | Compare Step labels with the spots in the preview. Check for merged rows or columns. Matching labels describe software timing only. |

### Keep a local test record

Copy this table into private notes. Use one row per attempt and change
one variable at a time. Keep the exact on-screen message for any failed
scan. A saved patch omits rejected slots, so note those separately.

| Attempt | Camera and connection | Mode and verified slots | Expected lamps | Mapped lamps and omitted slots | Pattern and observed order | All dark after disarm? |
| --- | --- | --- | --- | --- | --- | --- |
| Demo | Simulated | Direct RGB 1–9 | 3 | 3, none | Horizontal 4 → 7 → 1 | |
| First fixture | | | | | | |
| Full test rig | | | | | | |
| Reload and check positions | | | | | | |

## Reuse a camera patch

After a successful scan, check the labels, press **Blackout** and choose **Save patch** before stopping the camera. The JSON file contains the mode, starting slots, channel maps and 2D positions of confirmed fixtures. It excludes skipped slots, images, network settings, approval and playback state. Keep it local. Demo and physical patches are separate.

### Check what you saved

While disarmed, select the original test mode in **Setup**. Under **Saved rig**, open **Preview saved channels**. The list shows the DMX range and channel order for each light. A dash marks a slot held at zero.

For two or more lights, **Saved camera order** shows how the last scan grouped spots for horizontal and vertical chases. A plus sign means lights move together. In the default demo, addresses 1, 4 and 7 appear **4 → 7 → 1** from left to right. The order describes the saved image. Moving the camera or re-aiming a fixture can change it.

| What you want to do | Where to go | What changes |
| --- | --- | --- |
| Back up the previous scan before replacing it | Setup → Preview saved channels → Download saved patch | Downloads the saved map. Your current patch stays in place. |
| Reuse the last setup in this browser | Setup → Restore rig | Replaces the current patch and recalls the saved controller address and universe for a physical rig. Output stays disarmed. |
| Use a downloaded JSON file | Rig → Load patch | Loads the saved map. Enter or check the controller settings separately. |
| Remove the local copy | Setup → Forget | Removes the saved rig for the selected mode. Downloaded files remain available. |

If another tab changes the saved rig, check the updated preview before retrying an action. If the saved rig is missing, check the test mode and browser profile or load your downloaded file.

### Recheck the rig

1. After restoring or loading, check the amber boxes in **Rig**. For a physical rig, verify the node and universe against the controller before continuing.
2. Check the channel list against the current rig. Use a fresh discovery scan if channel order, mode or addressing changed. A position check cannot verify individual colour channels.
3. Start the camera, approve the physical setup, then choose **Arm in dark → Check positions**. The bench now tests each mapped fixture as a unit. Three RGB fixtures need three checks instead of nine individual slot probes.
4. Review the new green labels before pressing **Play mapped lights**. Movement over five pixels on the 160 × 90 analysis grid is flagged by starting slot. The new positions determine the chase order. Save again to keep them.

## Three-light playback checklist

Run each pass with an isolated, supervised LED rig and separated wall spots. Keep an independent cutoff within reach. Check [controller settings and blackout](#before-connecting-lights) first. If any lamp stays lit after blackout, use the cutoff. A UDP fault means delivery is uncertain. Stop the test, verify physical darkness, then restart the sender and recheck the rig. Never assume a disarmed badge proves the lights are off.

### Pass 1 — restore and check the chase

1. In **Setup**, restore the rig and verify the controller, universe and camera. For a downloaded file, use [Reuse a camera patch](#reuse-a-camera-patch). In **Rig**, check the addresses and channel modes before confirming the setup.
2. Choose **Arm in dark**. Look at all three lights. If all are dark, choose **Check positions**. Expect two pulses per fixture. Confirm three distinct positions and review any movement warnings.
3. In **Live**, choose **Free**, five seconds, **Single → Red** and **Horizontal**. Review the step labels and start **Play mapped lights**. Expect left, centre, right in camera order. Select **Pairs** and expect the centre first, then both ends together.
4. Press **Esc**. Verify darkness at all three lamps. Save the checked patch in **Rig**.

### Pass 2 — hold a mood across a pattern change

Re-arm in **Rig** after checking the setup again. Verify darkness. In **Live**, open Palette → **Fine tune**. Set **Palette ending** to **Loop**, **Hold before each fade** to **Off · continuous** and **Fade time** to **10 seconds · test**. In Duo, clear the filter with **Any colour**. Select **Red · Blue** and play Horizontal. Near purple, press **Lock colour**. Switch to Inward and browse Trio. The colour and countdown should hold while the chase continues. Press **Resume colour**. Confirm the fade continues from purple, reaches blue and returns toward red. Black out and verify all lamps are dark.

#### Optional rehearsal in Demo — finish on blue

With the physical sender disarmed, use Demo and repeat the same setup. Choose **Hold last colour** before starting playback. After ten seconds the desk should read **Holding Blue** and **Done**. Watch another full chase cycle. All three spots should stay blue as their brightness changes. Switch to **Loop** and check that blue fades toward red without restarting the chase. Black out before leaving Demo.

### Pass 3 — mixer timing

While disarmed, connect a known mixer signal in **Setup**. Match the tempo range and check both meters. In **Live**, select **Beat sync**, 16 beats, Horizontal and a solid colour. Recheck the rig and arm in darkness before starting playback.

- Compare consecutive peaks of the **same lamp** to the music. At 120 BPM a 16-beat cycle takes eight seconds. At 174 BPM it takes about 5.5 seconds. This checks cycle length only. It does not measure the delay between a kick and visible light.
- Select eight beats mid-cycle. The counter should finish the current 16 before switching. Verify the same lamp now peaks twice as often.
- Disconnect audio in Setup while still on Beat sync. Confirm the lamps go dark. Press **Blackout** and verify darkness before changing timing modes. Switching to Free while playing can immediately restore output.

Record which pass failed, the selected pattern, tempo, actual order, any visible lag and whether all lamps went dark. Keep observations in the [local test record](#keep-a-local-test-record).

### Checking a manual patch

In Locate known fixtures, the desk lists occupied slots in entry order, including reserved zero channels. For identical fixtures, enter one verified line, then open **Add matching fixtures** and enter the other start addresses separated by commas or spaces. For mixed rigs, select the matching channel order using the example address. The desk checks the entire batch before adding it. Adding fixtures clears mapped positions and requires a new scan. Overlap errors identify the slot and both lines. This checks the typed map only. Verify the mode and address on each fixture separately.

#### Practise a mixed patch without output

Stay in **Demo**, disarmed. In **Rig → Locate known fixtures**, paste these fictional fixtures into **Start and channel order**.

```text
1 RGBWA-
25 GRB
```

1. Open **Add matching fixtures** and enter `7, 13`. Choose **RGBWA- · address 1** to copy the six-slot mode. The dash reserves the last slot at zero.
2. Check the preview for **7–12, 13–18**. Choosing **GRB · address 25** instead would use only **7–9, 13–15**. This is why the mode matters even when neither choice overlaps.
3. Try `6, 13` with **RGBWA-**. The desk should flag slot 6, even though it stays at zero. **Clear pending** leaves both original lines intact.
4. Re-enter `7, 13` with **RGBWA-** and choose **Add to patch**. Expect four ranges in entry order, **1–6, 25–27, 7–12, 13–18**.

Stop before arming. This exercise checks the patch editor only. The built-in Demo lamps have a different channel layout.
