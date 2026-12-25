# LocalJoin RC143 · Adaptive GPU scheduling on Windows test host

Two paired up-to-64-token Python completions per version and turn with TRIA Nemotron 30B, Windows, Radeon RX 7600M XT, Auto matrices, four CPU threads and remembered turns. Reversed the execution order between pairs. Model warm-up excluded. All paired output token IDs matched. No reported GPU fallbacks.

Turn | RC | Mean first token s | Mean decode tok/s | Mean total s | Mean sustained tok/s | Mean timing trials | Timing plans reused across runs
---|---:|---:|---:|---:|---:|---:|---:
initial | 142 | 10.889 | 7.230 | 19.610 | 7.242 | 273.5 | 0
initial | 143 | 10.255 | 6.987 | 19.282 | 6.950 | 134.5 | 0
follow | 142 | 10.870 | 6.605 | 20.433 | 7.227 | 262.0 | 0
follow | 143 | 10.473 | 7.097 | 19.418 | 7.595 | 118.5 | 12

### Individual runs

RC | Turn | Input tokens | Cached tokens | First token s | Decode tok/s | Output tokens | Last 31 intervals tok/s | Timing plans reused | Trials
---|---|---:|---:|---:|---:|---:|---:|---:|---:
142 | initial | 109 | 0 | 11.184 | 7.192 | 64 | 7.225 | 0 | 264
143 | initial | 109 | 0 | 10.628 | 6.981 | 64 | 6.981 | 0 | 141
142 | follow | 282 | 172 | 10.396 | 6.844 | 64 | 7.442 | 0 | 270
143 | follow | 282 | 172 | 9.916 | 7.651 | 64 | 8.097 | 6 | 127
143 | initial | 109 | 0 | 9.882 | 6.994 | 64 | 6.918 | 0 | 128
142 | initial | 109 | 0 | 10.594 | 7.269 | 64 | 7.260 | 0 | 283
143 | follow | 282 | 172 | 11.031 | 6.543 | 64 | 7.092 | 6 | 110
142 | follow | 282 | 172 | 11.344 | 6.366 | 64 | 7.012 | 0 | 254

Sustained speed uses the last 31 streamed token intervals when at least 32 tokens are available. Trial counts include initial calibration and later probes. Decode timings vary with host activity and the prompt.

