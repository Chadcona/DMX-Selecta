# Blood stereo filter experiment

Run `./experiments/blood-audio/run.sh` on Apple Silicon macOS with Node 24, its headers, Xcode command line tools and Blood 0.0.29 on PATH or in the Selecta user cache. Set NODE_INCLUDE if needed. The script builds a temporary native Node addon. No recording, playback, network output or desk changes.

Blood handles ten stereo biquads and accumulated power. A disposable copy of reactive.js replaces only the add function, so all variants share JavaScript onset decisions. The adapter assumes stereo Int16 and ten bands. Check the adapter if the detector changes.

The benchmark uses silent synthetic tests at 44.1 and 48 kHz, compares spectrum and hit history with production, checks changed future input and times 4,000 warmed hops per variant in each of three rounds, rotating execution order. Stereo JS uses the same interleaved recurrence and state layout as Blood. Compare these two to isolate the practical effect of moving that loop across the native boundary. Current JS is the shipping baseline. The final five six-second runs simulate 480-frame callbacks at 48 kHz and compare 512 and 128 frames at both rates. A negative p99 change means the smaller buffer delivered decisions sooner at that percentile. Check missed deadlines alongside it because smaller buffers also leave less time per callback. The runs are sequential and timer load can vary. Each run checks all 600 decisions against the JavaScript replay. Maximum buffering measures how long a completed 10 ms analysis window waits for its callback. The 99th percentile from window end to detector read also includes Node timer jitter and processing. It excludes the analysis window itself and downstream lighting output. These results cannot establish hardware latency or musical accuracy.

## Decision from the first stereo prototype

Keep JavaScript in the live desk for now. In this experiment the Blood filter plus the JavaScript bridge took slightly longer per hop in all six comparisons. That result covers this filter and bridge on one machine. A native engine handling a larger portion of the pipeline could behave differently.

A standalone synthetic run on Apple Silicon with Node 24.22.1 and Blood 0.0.29 produced the following timings. Each cell is the median of three round medians in microseconds per 10 ms analysis hop. The benchmark includes the detector read.

| Sample rate | Shipping JS | Stereo JS | Blood + JS |
| --- | ---: | ---: | ---: |
| 44.1 kHz | 10.71 | 10.38 | 12.63 |
| 48 kHz | 10.29 | 10.04 | 12.12 |

The hit histories agreed and maximum spectrum error stayed below 7 × 10⁻¹⁶. Both rates detected a hit in the first 10 ms window after an explicitly simulated mute. The tests also changed future samples, varied callback sizes and alternated independent detector instances. These checks establish agreement with the reference detector. Musical accuracy still needs independently labelled recordings.

**Buffering had the larger timing effect.** On the paced Blood path, switching from 512 to 128 frames reduced the 99th percentile delay from analysis window end to read by 9.70 ms at 44.1 kHz and 9.22 ms at 48 kHz. Neither size missed a callback deadline in this short run. Timing varies with system load.

To see what reaches simulated lights, open the [Timing lab](../../timing.html) locally and compare 512, 256 and 128 frames at the same rate with all other settings fixed. The lab uses the JavaScript detector and a 30 Hz simulated lighting update. A faster audio read can still land on the same lighting frame. Live input remains at 256 or 512 frames. Measure physical output separately before changing defaults.
