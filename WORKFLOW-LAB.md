# LocalJoin RC144 Workflow Lab

Open **Jobs → Workflow Lab**. Paste a non-sensitive draft or copy a response from Compute. Select the local checklist for an offline rehearsal. Check the storage consent and choose **Start review**. Read the review request and reviewer, then choose **Approve draft** or **Reject**. **Run approved review** is a separate action. To pick up after a restart, go back to the same project and select the run from **Saved run**. Use **Refresh** after pairing or changing routing modes.

For model-powered review, open a shared project, configure its existing privacy and approval controls, pair the intended route and set routing to **Cluster**. LocalJoin sends the reviewed text only through that explicitly selected, live route. Existing privacy controls can redact or refuse the request. Route grants expire with their session. If the route is no longer available, pair again and approve a fresh run. The local checklist is deterministic and does not call an inference engine.

A dispatch recorded without a result has an unknown outcome. LocalJoin never automatically repeats that dispatch. If the process stops after it records the dispatch, check what the reviewer received before starting a replacement run.

Runs are stored as local files in the Windows account's LocalAppData under LocalJoin/WorkflowLab144 or Linux under ~/.local/share/localjoin-workflow144. The files are readable to the owning account and contain draft, approval, destination and result. This preview keeps up to 24 runs. Delete its dedicated data folder with LocalJoin closed if you want to erase the history. No data migration is required. Linux defaults to the existing private network sandbox.

LangGraph.js 1.8.2 runs the approval and dispatch checkpoints locally. The bundle disables automatic LangChain tracing and verbose callbacks. It carries no credentials and has no cloud provider configuration. See WORKFLOW-THIRD-PARTY.txt for bundled dependencies.
