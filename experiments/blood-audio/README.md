# Blood stereo filter experiment

Run `./experiments/blood-audio/run.sh` on Apple Silicon macOS with Node 24, its headers, Xcode command line tools and Blood 0.0.29 on PATH or in the Selecta user cache. Set NODE_INCLUDE if needed. The script builds a temporary native Node addon. No recording, playback, network output or desk changes.

Blood handles ten stereo biquads and accumulated power. A disposable copy of reactive.js replaces only the add function, so both variants share JavaScript onset decisions. The adapter assumes stereo Int16 and ten bands. Check the adapter if the detector changes.

The benchmark uses silent synthetic tests at 44.1 and 48 kHz, compares spectrum and hit history with production, checks changed future input and times 4,000 warmed hops per variant. The Blood version interleaves the channel calculations differently, so this compares implementations, not languages. The final six seconds simulate 10 ms callbacks with Node timers. Scheduling delays include timer jitter. These results cannot establish hardware latency or musical accuracy.
