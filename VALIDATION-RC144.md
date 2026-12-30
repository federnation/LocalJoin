# LocalJoin RC144 validation

| Gate | Result |
| --- | --- |
| Native Windows x64 launcher | PASS. Authenticated loopback launch, approval and rejection, restart before and after approval, persistence of completed output and concurrent dispatch refusal. |
| Debian 13 under WSL2 | PASS. Same workflow checks through the protected launcher. The private network namespace exposes only loopback to LocalJoin. |
| Windows desktop controls | PASS. Opened Jobs, created a draft, approved it, ran the local checklist and verified the displayed result in Edge. No page errors, horizontal overflow or off-origin page requests were recorded in the 1366×768 test. |
| Workflow network access | PASS in the exercised flows. The Windows test process rejects DNS resolution and non-loopback connections, and no outbound attempts were recorded with tracing environment flags enabled. Debian was checked through its private namespace. The build used npm to fetch dependencies separately. |
| Existing routing policy | PASS. The real LocalJoin router used synthetic peers. Verified exact recipient and payload, no dispatch before approval, revoked-route refusal and no replay after process exit at dispatch. A physical remote Cell and Claudia were not exercised. |
| Existing runtime and routing source | PASS. SHA-256 comparison matched RC143 for the TRIA entry point and Windows and Linux TRIA binaries, core routing, federation, privacy and project dispatch. RC95, RC96, RC97 and RC143 regression tests passed. No new model-weight or GPU benchmarks were run. |
| Release ZIP | PASS. Extracted and ran the release integrity check. See the adjacent SHA-256 file. |

## Workflow details

The first workflow reviews an existing draft. Paste your own draft or copy a local model result from Compute. The offline checklist is deterministic. A model-powered review requires an already authorized Cell route. If a route expires or is lost on restart, create and approve a fresh run after pairing again. LocalJoin records dispatch before calling the router and never retries a dispatch whose delivery is uncertain.

LangGraph.js 1.8.2 is pinned. Its interrupt and resume API supplies the approval gates. The release includes the package lock and build script. Dependency downloads occurred during the build only. The public packages were checked through their Windows and Debian launchers.
