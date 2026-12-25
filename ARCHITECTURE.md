# LocalJoin RC143 architecture

## Desktop and native inference

| Area | Entry points | What to inspect |
|---|---|---|
| Desktop | app.cjs, index.html, ui.js, panel83.js | Loopback HTTP server, browser app, model controls and local status. |
| Model management | manager83.cjs, catalog83.cjs, downloads.cjs, native83.cjs | File verification, model compatibility, approved downloads, and the optional managed GGUF worker. |
| TRIA controller | tria143.cjs, loader143.c | Request limits, worker lifecycle and the native model reader. The worker verifies the pinned model before inference. |
| Projection scheduling | matrix143.h, resident143.h | Separate timing plans by phase, projection, batch width and CPU thread count. Long runs probe the alternate device. A matching conversation can reuse completed plans. |
| Expert prefetch | offload143.h, batch143.h | Confidence-gated preparation and GPU uploads for experts selected by the model. |
| Network and jobs | routes.cjs, chain.cjs, core.cjs, federation.cjs, queue96.cjs | Cell consent, paired routes, transport, workload admission and orchestration. |
| Project design | architect.js, workspace.js, proposal.cjs | Visual project modeling and proposal flows. |
| Linux isolation | start-linux.sh, host98.cjs, worker99.sh | Bubblewrap profile, private or connected mode, and the worker entry point. |

The TRIA worker receives a local model file descriptor and exchanges framed requests with the controller. CPU-only runs use the same local worker interface as Windows Radeon runs. The device scheduler changes where a projection runs. The model still selects its experts.

## Sessions and sharing

TRIA uses an explicit remembered conversation when enabled. The native worker checks the input prefix before reusing state. Clearing memory invalidates conversation reuse. GPU timing plans are in memory. Model downloads and remote jobs use separate flows.

The draft exposes the stand-alone desktop and local TRIA path. The private DEE and external Claudia workers are absent. Tests cover synthetic relay behavior, including consent and revocation. A physical federated deployment requires its own platform, network and privacy qualification.

## Start a code review

1. Read [HOW-TO.md](HOW-TO.md) and run the synthetic native tests.
2. Follow the local request path from panel83.js through manager83.cjs and tria143.cjs.
3. Review the policy and telemetry in matrix143.h, then compare the four conditions in [Speed143.md](Speed143.md).
4. Exercise cancellation, fresh conversations and remembered follow-ups. A fresh request should show no reused timing plans.
