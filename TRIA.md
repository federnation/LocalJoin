# LocalJoin RC143 • TRIA local completion

Open Start LocalJoin.cmd, then Compute → Model Manager → TRIA · Local completion. Unload other models first. Select Load model, type “The capital of France is” without quotes, choose 3 output tokens and select Generate. Count tokens also starts the worker. Use Unload before changing engines or projects. Cancel stops the worker. The model is released after ten idle minutes or on exit.

## Adaptive GPU scheduling

On Windows Radeon, choose Auto matrices. TRIA measures CPU and GPU projections separately by phase, projection direction, batch width and CPU thread count. Once it has a stable choice, it normally keeps using that device. A periodic probe measures the alternate device and requires two wins before switching. Sustained slowdown triggers fresh measurements on both devices.

When a follow-up extends the same conversation and the matrix cache is still resident, TRIA can reuse completed timing plans. New conversations, worker restarts and releasing the matrix cache start with fresh calibration. Timing plans exist only in the worker's memory. The result line reports reused plans, trials and preference changes. Fixed matrices still forces the GPU where that path is available.

## Confidence-gated expert prefetch

On Windows Radeon, select Auto matrices or Fixed matrices in TRIA. During prompt processing, a background thread can prepare the next layer's predicted expert while inference continues. Before scheduling, two consecutive batches must confirm the same forecast, each routing at least half its positions and at least two positions to that expert. A failed confirmation clears the streak. A matching conversation may carry confidence forward. Clearing memory or starting a fresh conversation clears it. The worker prepares at most one candidate at a time and makes at most one attempt per layer per request. A prepared pair is uploaded only when the model routes to that expert and the cache admits it. The queue retains the host buffers until the corresponding GPU work completes. The CPU verifies the routed result through the existing cache checks.

The result line reports how many preparations were used out of those scheduled. A miss or late preparation uses the existing weight path. The cache keeps the same 46 GPU slots. The CPU preparation buffer adds about 3 MiB. This feature targets prompt processing. Single-token decode keeps its existing path.

## Persistent GPU expert residency

In Windows Preview choose TRIA → Compute → Auto matrices, then enable **Remember turns**. The first turn fills the cache. For a follow-up that extends the same token prefix, the worker can reuse packed experts without uploading them again. Memory off, Clear memory, a changed prefix, a new conversation or project, a worker restart and switching to CPU invalidate routed reuse. The cache uses the same 46 GPU slots as RC139. No routing data is written to disk.

**Expert reuse** counts distinct retained slots used this turn. **Next-batch hits** shows how often the top predicted expert appeared in the next eligible layer batch. The forecast gives 25% weight to the latest observation. The cache ranks candidates using recent demand and current-turn frequency. Only the model selects the actual routes. Every retained expert is checked against CPU on its first use each turn.

## Adaptive multi-expert GPU caching

Open Windows Preview → Compute → Model Manager → TRIA. Select Radeon adaptive, Auto matrices or Fixed matrices before loading. CPU only remains the default. Linux and Protected workers keep CPU execution.

During prompt batches of two to eight positions, each layer counts expert selections. The first slot requires four selections. The second requires twelve selections with at least two in the current batch. Counts halve every sixteen visits. A challenger needs a twelve-point lead to replace a weaker expert after sixteen visits, or four visits for a slot inherited from the last turn. Each layer allows one replacement per request. The GPU executes both projections and the squared ReLU for matching positions while CPU workers handle the other routes. There are 46 slots using 136.79 MiB in total, an increase of 68.39 MiB from RC138. Single-token and speculative routes retain their CPU path. The model file is unchanged.

Expert balance shows batches that used two experts, visits with a reduced GPU budget and cache replacements. Two consecutive routed waits above both 0.15 ms and one quarter of CPU job time trigger four visits with routed work on CPU and four with at most one GPU expert. Shared expert processing continues. Normal admission then resumes.

Routed vectors count expert evaluations. A CPU check covers one complete vector on the first use in each layer and every 16 matching batches thereafter. A transfer failure, nonfinite result or sampled mismatch disables offload and replays the batch on CPU before combining outputs. Staging, verification counters, timing data and raw votes reset every turn. Only expert tags and decayed demand estimates persist for a matching conversation. The device allocation can retain model weights until unload. See Speed143.md for the measured impact including packing time.

## Faster prompt processing

Choose **Auto matrices** or **Fixed matrices** in Windows Preview before loading TRIA. Both modes use the paired Radeon kernel for attention query and output projections during prompt batches of two to eight positions. The CPU prepares keys and values during query processing. The existing attention scheduler still chooses the score and softmax device. Single-position and speculative decoding retain their prior paths. DEE is independent.

The additional packed weights use 36.91 MiB. The result shows projected vectors across all six layers. A projection failure releases the matrix cache and replays the uncommitted batch on CPU. CPU history advances only after successful output. See Speed143.md for warm first-token timings.

## GPU-resident attention

Open Windows Preview → Compute → Model Manager → TRIA and choose Radeon adaptive, Auto matrices or Fixed matrices before loading. CPU only remains the default. The scheduler retains its existing thresholds. Single-position decoding is eligible starting at 2,048 positions. Linux and Protected use CPU.

For eligible GPU tiles the in-order OpenCL queue uploads changed keys and values and the query without blocking. Scores stay on the Radeon through softmax and value aggregation. Only the final vector read blocks the host. The counter estimates two avoided FP64 score transfers per tile from the actual row count and context length. It excludes cache uploads, checks and cleanup.

OpenCL exponential and division rounding can differ from host math. Each sampled component must be finite and within 1e-12 × (1 + absolute CPU value). A failed check triggers CPU replay. Unsampled vectors can still differ. The CPU retains the history for rollback and all attention buffers are request-local. See Speed143.md for the paired long-prompt results.

## Fused projections

RC143 evaluates two adjacent token positions per GPU work item, reading the packed codes, lookup vectors and scale once per block. A single position or the final odd position reads only its own inputs. The order of double-precision accumulation for each token is unchanged. The result line reports fused pairs across GPU projection tiles including speculative work. A pair is two positions in one projection.

The matrix cache omits the rows computed by CPU workers. All rows still undergo validation. The state-space portion of each cache upload saves 16.51 MiB (6.22%). Warm requests already reuse these weights. The saving applies to loading and resident storage, with no change to the model on disk.

## Parallel projections

On each Radeon projection, the GPU evaluates the leading rows across all positions. CPU workers handle the final sixteenth of the rows (rounded down to groups of eight) and recompute an eight-row sample of the GPU portion. The in-order queue schedules upload, kernel and readback without blocking the CPU. A read event protects the merge. Dependent layers still run in order. A failed transfer drains the queue before fallback or stops the worker if draining fails.

Overlap counts successful split tiles. Residual wait measures how much time the CPU spent waiting for completion after its own work. Neither metric measures simultaneous hardware activity directly. See Speed143.md for the paired comparison.

## GPU matrix projections

Under TRIA → Compute in Windows Preview, choose **Auto matrices** before Load model or Generate. This adds 46 state-space and 12 attention weight matrices to Radeon adaptive on the tested RX 7600M XT. The new packed weights take 285.73 MiB plus staging and driver overhead. Allow about 288 MiB beyond the shared experts and attention buffers. The first upload takes additional time. No model download is needed. CPU only remains the default. Radeon adaptive retains the previous execution path. Protected and Linux workers use the CPU.

**Fixed matrices** keeps the RC132 policy of using GPU projections whenever available. Both modes use the same GPU cache. Auto matrices measures CPU and Radeon execution separately for input versus output projections, prompt versus generation, batch width and thread count. Samples are shared across the 23 layers of the same shape. All timing history resets on each request.

The first six matching operations alternate between CPU and GPU. Median times include transfers and CPU spot checks, excluding initial cache setup and final cleanup. The scheduler selects GPU only if it is more than 5% faster. It retains a GPU preference within 3% of the CPU time to avoid frequent changes. After 128 matching operations it probes the alternate device and confirms a win before switching. Three consecutive measurements above 135% of the baseline after at least 12 operations restart full calibration. Invalid timing data locks that group to CPU for the remainder of the request.

The result line counts timed trials and changes in preference. Decode projections counts CPU and GPU vectors for generation, including speculative work. Shared experts and attention have separate counters. The GPU can still be active when the scheduler chooses CPU for projections.

The GPU can evaluate input and output projections for up to eight positions at once. The recurrent update is on CPU. A single position with one CPU thread uses the original scalar control path. Other projections, including attention K/V and vocabulary scoring, remain on the existing paths. The counter reports projected vectors, including speculative work. All components are checked for finite output and a rotating stripe of eight elements per vector is compared with CPU before committing each projection. This is a sample, not exhaustive verification at runtime.

An unavailable cache, device error or mismatch routes the affected projection and the remainder to CPU. Input and output buffers are cleared after generation. Counting tokens preserves resident weights. Generating outside both matrix modes or unloading releases the matrix cache. See Speed143.md before selecting a mode for throughput.

## Attention and long prompts

In the Windows Preview select Radeon adaptive. TRIA can run causal query-key products and weighted value sums on the Radeon across six layers. The GPU computes the scaled maximum and exponentials for each causal row. The weighted sum and denominator accumulate in position order. Short batches stay on CPU. The 4,096-position limit includes generated tokens. Count tokens before reserving output. A cached prefix still counts toward the limit.

The device uses up to 105 MiB of additional buffers per request, plus driver overhead. It uploads the required prefix and then changed rows, including replacements after speculative rollback. CPU history remains authoritative. The result reports attention layer positions, including any speculative work, and CPU comparisons. These are not token counts. The first 48 layer positions trigger one full reference vector per batch, then another when crossing each 128-position interval. Device setup failure, a detected mismatch or a nonfinite result switches attention to CPU for the rest of the request. Attention buffers are cleared and released on normal completion. Use CPU only for the reference path.

## Adaptive scheduling

Radeon adaptive keeps shared experts on the GPU and chooses where each attention batch runs. Timing history is private to the current request, batch width and thread count. Eligibility starts at 512 positions for widths 4–8, 1,024 for widths 2–3 and 2,048 for single positions. Before those thresholds only attention stays on the CPU. Request length includes a reused prefix.

After three eligible CPU batches, three GPU trials measure transfers, computation, softmax and any CPU comparisons. Times are normalized by the number of attended positions. The decision excludes setup, cleanup and projections common to both paths. The GPU must be more than 5% faster to remain selected. A CPU check every 48 batches updates the baseline. Three consecutive estimates more than 8% slower trigger a return to CPU. After a failed trial or slowdown, 96 matching batches stay on CPU before rechecking. A cooldown is a scheduling decision. A numerical mismatch or driver failure disables GPU attention for the remainder of the request.

The result line distinguishes CPU and GPU layer positions from trial and cooldown batch counts. Key and value updates queue together before the blocking query transfer. Resuming GPU work uploads any missing CPU positions. A speculative rollback invalidates the discarded suffix.

## GPU prompt processing and generation

In Compute → Model Manager → TRIA, open the Compute menu next to Nemotron 30B. CPU only is the default. Choose Radeon adaptive before Load model to prepare the GPU cache, or enable it before Generate on an already loaded worker. Radeon scoring is the separate vocabulary option. Switching modes takes effect on the next generation. Unload releases both the GPU allocations and the CPU worker.

Radeon experts requires the Windows Preview on the Windows test host with the AMD Radeon RX 7600M XT and OpenCL double precision. The first expert load or generation packs the 46 verified shared matrices into about 137 MiB of device buffers plus driver overhead. Allow extra startup time. Admission checks 1,536 MiB free before setup and 1,024 MiB before a request. No extra weights are downloaded. The optional CPU expert cache is separate.

For prompt batches of two to eight positions and each eligible single-token step the GPU runs both projections and the squared ReLU of the shared expert in each of 23 layers. The CPU runs the remaining routed experts concurrently and merges results in their original order. Speculative groups, attention, recurrent state and vocabulary scoring stay on CPU in this mode. A cached prefix skips computation. One GPU prompt layer batch handles multiple positions together. One pass means one shared expert in one layer.

GPU prompt reports completed layer batches and shared passes across all their positions. The result line shows whether the GPU cache was uploaded or reused. Counting tokens preserves the weights. Generating in a different mode releases them. Each layer batch or single-token pass queues the input, both kernels and output read together. Transfer wait is the average remaining event wait at merge time after CPU work, including any unfinished GPU computation. It excludes weight preparation and is not a bandwidth measurement.

The result line reports GPU passes and CPU comparisons. During batched prompt processing TRIA compares one rotating position per layer for the first 23 layer batches and then samples every 32 batches. A failed batch is recomputed on CPU before merging. For single positions TRIA separately checks the first 23 passes, then every 32 passes. Other passes are checked for finite output. A detected disagreement uses the CPU result and disables GPU execution for that request. An unavailable device or reported OpenCL error also falls back to CPU. Driver crashes can require a worker restart. Reusable activation buffers are cleared after generation. Linux and the protected WSL2 launcher use CPU execution.

Run the Windows numeric test with TRIA_QUALIFY_GPU=1 for all 2,688 output values and the injected mismatch test. See Speed143.md for throughput and QA143.txt for coverage.

## Adaptive expert prefetching

TRIA scores four router rows together and keeps each row in the same arithmetic order. After selection, CPU workers issue bounded cache hints for the start of the selected matrices. They overlap the next routed expert with current work and request the down projection while computing the up projection. Batch workers use the queue of already selected experts. Hints can be ignored by the CPU.

The maximum per hint is 128 cache lines of 64 bytes. Divide by the active thread count and the number of vectors in a grouped job. Enabling the shared expert cache halves that budget. This is a workload heuristic, with no hardware cache counters or retained route histories. No extra model download is needed. The fallback without AVX2 skips hints. See Speed143.md for the same-machine comparison.

## Adaptive Radeon assist

Open Compute → Model Manager → TRIA. On Windows, select Radeon scoring before Generate. CPU scoring is the default. The first assisted request builds a local OpenCL program and uploads a copy of the verified Q8 vocabulary matrix. This can add several seconds. The GPU buffers use about 359 MiB plus driver overhead. Select CPU only for CPU scoring on the next generation. Unload to release the entire worker immediately.

RC143 targets the AMD Radeon RX 7600M XT on the Windows test host. The worker checks the board name, double precision features and at least 1,536 MiB of free VRAM before allocating. It checks for at least 1,024 MiB remaining at the start of scoring and every 16 projections. Other GPUs, Debian WSL2 and missing OpenCL support use CPU scoring. No model or driver downloads are required. No change to DEE, shared jobs or system settings.

TRIA keeps attention, expert selection and execution, recurrent state, tokenization and speculative batch verification on the CPU. Only single-vector vocabulary projection is eligible. The Radeon scores 131,072 tokens with FP64 arithmetic. The CPU recalculates the winning score on every assisted projection. It also checks the full winner on the first and every 32nd projection, and after two consecutive slow passes. If the third pass is over 25% slower than the fresh CPU check, scoring switches to CPU for the remainder of the request. The next request recalibrates. A detected numerical mismatch, insufficient VRAM or reported OpenCL failure disables assist until a CPU request or unload. A driver crash may require a new worker.

The result line counts checked GPU projections, including calibration. This differs from generated tokens because speculative verification runs on CPU. After generation the worker clears reusable input and result buffers. The resident weight copy can be reused. GPU assistance is local and experimental. See Speed143.md for measurements.

For hardware qualification, build kernel143.c as described below and run the Windows test executable with TRIA_QUALIFY_GPU=1. It compares all 131,072 synthetic scores for a tie and a nonzero vector, then releases the GPU buffers. OpenCL ABI constants follow the Khronos OpenCL-Headers cl.h and cl_ext.h definitions.

## Hybrid CPU placement

In Compute → Model Manager → TRIA, use Prefer P-cores on Windows. The checkbox takes effect on the next generation without reloading. Clear it to leave placement to the OS. CPU threads still sets the worker count. A pool of six preferred cores with four threads means Windows can place those four threads across the six candidates.

The worker reads Windows CPU set information at the start of generation. It requests one logical processor per available highest-class physical core, excluding parked, allocated and real-time entries. If there are too few candidates, no class distinction, restricted affinity, a pre-existing CPU set, unsupported topology or unavailable APIs, the worker leaves placement alone. Auto releases the preference when the scheduler reduces the team under pressure. Generation ends by clearing the worker preference. The worker exits on cleanup failure. No changes are made to other applications, CPU priority or power plans.

Debian WSL2 keeps system placement and adaptive thread scheduling. the Windows test host does not expose a reliable mapping of virtual CPUs to host performance cores. The UI reports the requested pool after OS readback. This is a scheduling preference, with no guarantee of exclusive CPU use.

Windows API references
- https://learn.microsoft.com/en-us/windows/win32/api/winnt/ns-winnt-system_cpu_set_information
- https://learn.microsoft.com/en-us/windows/win32/api/processthreadsapi/nf-processthreadsapi-setprocessdefaultcpusets

## Memory bandwidth and token generation

The native CPU worker selects the four-row path automatically on AVX2 and FMA machines. Each 64-column block reuses one input vector across four packed ternary rows. Four block sums are reduced together, preserving the previous calculation order within each row. This halves explicit input-vector loads for complete four-row groups relative to two-row processing. The packed weights still have to be read. Actual system memory traffic depends on cache hits.

Single-token projections and the one-vector remainder of a prompt batch use this path. One to three leftover rows use the existing pair and single-row routines. Multi-vector tiles and the optional shared expert cache keep their own kernels. CPUs without FMA keep their previous path. No new model files, settings or permanent weight buffers are needed. See Speed143.md for the Windows test host results.

## Adaptive speculation

Use Prediction in the local TRIA panel. Auto is the default. It requires two previous examples of the same continuation following the same eight-token suffix. Eager allows a single match of at least five tokens. Off uses sequential decoding. After generating a token, the worker searches only the current token prefix, which includes retained turns when memory is on. Each request starts with up to two candidates. A fully accepted group raises the limit by one, up to three. A partial match reduces it to the number accepted. A complete miss resets it to one. The same model verifies each one using the full vocabulary. Only confirmed tokens reach the display. They can arrive together. This does not require another model, or any network or disk cache.

When a guess fails, the worker restores the recurrent state, rewinds attention and replays the confirmed prefix. It skips four steps after a partial match or 24 after a complete miss and stops speculating for that request after two rejected groups. Prediction is skipped for one- or two-token limits, on non-AVX2 hardware or with low available memory. State backup takes about 96 MiB on the first attempt and ends with the request. The 4,096-position context and 256-token reply ceiling still apply.

Try 16 consecutive digits of 1 with 32 output tokens, then repeat with Prediction set to Off. The result reports accepted and proposed tokens. Plain prose can have no matching suffix. Rates vary with workload and CPU availability.

## Vocabulary projection

For single-token AVX2 decoding, each thread screens Q8 rows using a float dot product and a conservative rounding allowance. Only rows whose upper bound falls strictly below the current exact winner are discarded. Contenders and ties use the original double calculation. Unusually large inputs fall back to exact scoring. Batched draft verification retains its full double projection. Run the numeric regression for the screening test and see Speed143.md for paired results on the Windows test host.

## Sustained CPU generation

The native worker checks the model digest before preparing the 46 shared expert matrices for single-token execution. On AVX2 and FMA machines, each cache tile interleaves four rows of packed ternary values and stores the original half-precision scales as exact floats. Routed expert weights stay in the original buffer. The cache holds model weights only. The worker releases it on unload or process exit. Clearing chat history keeps the weights available.

The results line shows Expert cache 137 MiB or Expert cache off. The controller checks for an additional 160 MiB of headroom above the normal startup budget. Under memory pressure, on unsupported CPUs, or when cache allocation fails, generation can use the original weights. The cache is off by default. Select Expert cache before loading or counting tokens to opt in. Unload to change it. The CLI benchmark uses TRIA_CACHE=1 for its cache-on trials. Thread limits and the existing memory reserve still apply.

The older sustain119.cjs benchmark describes RC119. Use node sustain143.cjs --live for speculative decoding. It uses one local worker and prints timings for two 128-token prompts in both orders. It may take several minutes. Decode rates exclude time to first token. The last 32 tokens use 31 intervals. See Speed143.md for the paired tests on the Windows test host.

## Automatic prompt batching

The local TRIA worker chooses each batch from the remaining uncached prompt length and active thread budget. On AVX2 it uses up to two positions per thread, at most eight. Scalar mode uses one position per thread. The scheduler shortens a batch to avoid a tail of one where possible. If batch scratch space is unavailable it can fall back to single-token processing. The progress line shows each completed batch and the result shows the peak size.

Each of the 52 layers keeps attention and recurrent updates in order. Expert jobs group up to four positions that select the same weights, with separate outputs and the original per-token reduction order. AVX2 also handles squared ReLU and weighted addition. Generated tokens remain sequential. A separate batch setting is unnecessary. Thread limits still apply. The worker only accepts one request at a time. No prompts from other sessions or Cells are combined.

Prompt speed counts newly processed tokens from receipt of the token list to the last prefill event, including the first prediction calculation. It excludes previously cached positions, model loading and tokenization. Decode speed measures subsequent output tokens. Time to first token includes startup when applicable.

## Conversation memory

Enable Remember turns for a private conversation. Try “Remember my code word BLUE.” with four output tokens. Replace the prompt with “What is my code word?” and select eight output tokens. Expand Conversation in memory to review the retained turns. Choose Clear memory to start over with the same model. The editable prompt stays in the box. Switching memory off also clears the history.

Memory starts off. It is local to one private project and session. The controller builds a plain text transcript with User and Assistant labels. On each follow-up the native worker checks the input token IDs against its saved prefix. A strict prefix match reuses attention and recurrent state, so only new positions require model evaluation. The result shows the number of tokens reused. An edited or re-tokenized prefix triggers a fresh calculation. The last generated piece may still need evaluation. Count tokens includes earlier turns without adding one. A longer conversation increases latency. If the combined text exceeds the budget, shorten the prompt or clear memory. No automatic truncation or saving to disk. A model can still misremember details.

Cancellation, unload, worker shutdown, idle expiry or exit discard the session history. Previously displayed text and the editable prompt may remain visible. Clearing memory is not secure erasure.

## Reading live output

The local TRIA panel shows decode speed after at least two generated tokens. It divides the number of intervals between the first and most recent token by the elapsed seconds. The first-token figure includes prompt processing. A cached prompt can reduce first-token latency even when tokens per second remain the same. See Speed143.md for the same-model prompt comparison.

The prompt stays visible. Bold text appears as the worker generates it. The desktop checks the private stream every 300 ms and displays complete UTF-8 characters. During prompt processing, watch the input token counter. First token time includes verification if the model was cold. Cancel ends the request and frees the model. A partial reply may remain visible in the panel. Unload or start a new request to clear it.

Use Count tokens before a long run. Choose up to 256 output tokens. Keep the sum of input, remembered text and requested output within 4,096 tokens. For example, 3,840 input tokens leave room for 256 output tokens. The remaining positions shown after a reply exclude future formatting and turn labels. Count tokens again before a long follow-up. These limits apply only to the local TRIA panel. The window is fixed. The GGUF slider controls the separate managed runtime. A 60-minute safety timeout applies per request. Very long prompts can take minutes.

## What stays in memory

One local CPU process retains the checked model between requests. A single cache lives only in this process. Clear memory releases it and keeps the model loaded. With memory off, requests start fresh. Only one request runs at a time. No automatic download, network inference or provider fallback. Run TRIA.cmd remains the older synthetic benchmark.

With memory off the model performs raw sentence completion. Unicode text is split into segments in JavaScript. Native code uses the pinned GGUF byte vocabulary and merge ranks, then runs incremental greedy decoding. Special-token spellings are plain text. Combined input is limited to 24 KiB of UTF-8 text with at most 8 KiB per unbroken segment. The model can stop early. Tokenizer parity for all languages has not been established.

## Existing weights

Use the existing pinned Nemotron file. For a new setup the expected path is LocalJoin-Models/TRIA/nemotron.gguf under the user's home. This source preview checks that path. An existing verified copy can be placed there. File size is 9,472,656,320 bytes. SHA-256 is 38854de649212dc2761006b75afbc41412e7531f763c3ff965bd31f969bb14f3. Model terms apply separately.

## CPU execution

Auto checks host CPU availability before each request. Warm requests sample for about 200 ms. Below 10% idle time the worker uses one lane. At 10%, 22% and 35% it can use two, three and four lanes respectively. A missing sample defaults to one. The Resources setting and available logical CPUs cap the selection. Choose a fixed number to override Auto between requests without unloading. In Auto, RC143 samples process CPU time, elapsed time and system idle capacity at prompt and decoding boundaries, at least 500 ms apart. Two consecutive samples with less than 0.6 idle logical CPUs or less than 58% worker utilization reduce the team by one. Three consecutive samples with at least two idle logical CPUs and over 80% utilization allow one more lane. A missing host reading suppresses increases. The policy resets each request. Thread changes occur only after a completed worker barrier. Fixed settings stay fixed and the Resources ceiling always applies. No other process is paused or reprioritized.

The progress line shows current Auto threads. When the count changes, the final result reports the initial count, adjustment count and final threads. Auto aims to leave room for other applications under pressure. It can reduce throughput. The native worker uses a persistent pool. It evaluates selected experts independently, then combines their outputs in the original order. Attention heads run in parallel with sequential access to cached values. The vocabulary projection processes packed Q8 blocks using vector instructions when available. The main thread participates in the selected count. The worker selects AVX2 at runtime on supported x64 processors. It uses precomputed half-precision scales and processes packed ternary values in parallel. Other x64 CPUs use scalar projection. Floating-point addition order can change low bits. The two paths are tested for numerical agreement within a tolerance. For a synthetic comparison, build kernel143.c instead of loader143.c with the same options and run the resulting test executable without arguments.

## Verification

Run node test143.cjs for controller checks or node test143.cjs --live for a local model test. Run node bench143.cjs --live to compare cached and fresh follow-ups on an idle machine. Earlier source files and QA reports describe previous releases. Use test143.cjs with the current worker. The x64 worker uses loader143.c with GCC, GNU C17 and optimization level 3. Link with pthread, libcrypto and libm on Debian or static MinGW POSIX with bcrypt on Windows. The controller supplies an open file descriptor. See Speed143.md for benchmark results.