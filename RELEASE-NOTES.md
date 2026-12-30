# LocalJoin RC144 preview

- Jobs now includes Workflow Lab, an optional, local LangGraph.js 1.8.2 workflow.
- Start a review with a draft, approve or reject it, then explicitly run the approved review. Local checkpoints let you resume after restarting.
- The existing routing and TRIA engine are unchanged. Network review needs a currently authorized route and the existing privacy checks.
- If a dispatch was recorded and its outcome is unknown, the workflow reports that state and refuses to send it again automatically.
- Windows x64 and Linux x64 archives include the desktop, native TRIA executable, source and documentation. Node.js and model weights are separate.

See the [Workflow Lab guide](WORKFLOW-LAB.md), [validation report](VALIDATION-RC144.md) and [setup guide](HOW-TO.md).

## Previous release

# LocalJoin RC143 Preview

RC143 adds adaptive CPU/GPU projection scheduling to the TRIA worker. Healthy plans use brief probes to reassess the alternate device. Sustained slowdown restarts full calibration. A follow-up with the same conversation prefix can reuse settled timing plans.

On the Windows Radeon test host, RC143 reduced mean first-token latency from 10.89 s to 10.26 s on fresh prompts and from 10.87 s to 10.47 s on follow-ups. Sustained decode rose from 7.23 to 7.60 tokens/s on follow-ups and fell from 7.24 to 6.95 tokens/s on fresh prompts. Output token IDs matched in all paired runs. See [Speed143.md](Speed143.md) for individual timings and test settings.

The platform drafts contain a native TRIA worker built from this source, the desktop and documentation. Node.js, model files and optional inference runtimes are supplied separately. Windows Radeon and Debian CPU were used for qualification. The external DEE and Claudia processes are outside this source preview.

LocalJoin-owned code is available under [PolyForm Noncommercial 1.0.0](LICENSE.md), with separate commercial licensing. The downloads are preview builds.
