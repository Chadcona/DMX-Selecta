# First mixer rehearsal

Use this check to separate input problems, missed drum hits and slow visual
response. Allow about five minutes with a familiar track. **The streaming
desk drives the on-screen rig only.** Leave Camera Bench closed for this
check. Its Blackout and the streaming desk’s Blackout are independent.

## Start with a known passage

Open [the streaming desk instructions](README.md#microphone-or-line-input).
Choose a mixer loop with a clear kick, a snare fill and a short break.
Listen through the mixer. The desk monitors the input silently.
Use the same loop and playback level for each pass.

| Check | What to watch | If it looks wrong |
| --- | --- | --- |
| Connect in blackout | Both input meters respond to a centred stereo signal. The stage stays dark. | Verify the selected input and mixer routing. Repeated **FULL** warnings warrant checking the source level. |
| Choose **Drums** and **Pulse & chase**, then **Play** | Kick pulses cover the rig, snares light the edges and hats move by column. | Check Master, Blend and Bypass. The hit meters can move while the lighting layer is bypassed. |
| Open **Fine tune drums → Preview → Kick only** | Compare the audible kick, the kick meter and the whole-rig pulse. | If the meter skips hits, return Gate to 0 dB. If it counts other sounds, try +5 dB. If the meter responds, check the route and Peak. |
| Choose **Mirror bounce** and **Snare only** | Each estimated snare advances the mirrored columns one step. | Replay the fill with **Fast snare rolls** off and on. Keep it off if single hits advance twice. |
| Restore **Full mix**, then **Pause** | The stage freezes. The input meters keep moving. | Press **Play** to rejoin the current beat. Check for **Aligning beat** before judging chase timing. |

## Compare timing on the same loop

Return to **Pulse & chase** and **Kick only**.
Under **Input timing**, try 512 frames, then 256, then 512 again. Keep
the same gate, decay and blend. Click **Reset counts** just before each
pass. Compare at least eight audible kicks against the Kick total under
**Fine tune drums**. Use the same start and end points on each pass.
If the smaller setting stutters, return to 512. A screen impression cannot
measure physical fixture latency.

| Pass | Audible kicks | Detected kicks | Visible pulses | Early, together or late | Stutters |
| --- | --- | --- | --- | --- | --- |
| 512 | | | | | |
| 256 | | | | | |
| 512 repeat | | | | | |

**Finish with Blackout.** Confirm the simulated stage goes dark and the
live input disconnects. This control cannot stop a separate Art-Net sender.

Keep notes locally. Include the input type, approximate BPM and a track
timestamp where a problem repeats. If the meter and screen agree but both
trail the music, flag input or analysis timing for investigation. If the
meter is on time and the pulse is missing, flag the lighting settings.
A travelling wave intentionally delays some columns, which is why this
check uses a whole-rig pulse.

For a separate physical fixture test, start with the [Camera Bench checklist](BENCH.md).
