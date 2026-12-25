# Troubleshooting

| Symptom | Check |
|---|---|
| Windows launcher cannot find Node | Run node --version in the same terminal. Install a supported x64 Node.js release and ensure it is on PATH. |
| Release integrity check fails | For an extracted platform package, extract a fresh copy. For an edited local source checkout, rebuild the local manifest with node prepare-source.cjs. |
| Linux worker cannot start | Check that loader-linux is executable and ldd reports no missing libraries. Use the x64 build and the OpenSSL 3 runtime. |
| Protected Linux launcher fails | Check user namespaces and Bubblewrap with bash start-linux.sh --self-test. Run as a desktop user. |
| Model loader rejects Nemotron | Verify the exact file size and SHA-256 in the build guide, available RAM, and the TRIA model path. The pin accepts one distribution revision. |
| Radeon choices are unavailable or fall back | Verify that a compatible Windows Radeon OpenCL driver is installed and that another GPU workload has left room. Retest on CPU to isolate a runtime problem. |
| First token takes longer than expected | Check model load state, prompt length, device mode and timing trials. Compare results with the same model, prompt, context and thread budget. |
| A remembered turn starts fresh | Enable Remember turns before generation and keep the same session and model. Unload, clear memory or a changed prefix can invalidate reuse. |
| Managed GGUF fails before loading | Check the pinned llama.cpp build and archive name in native83.cjs. The platform packages include TRIA and require a separately sourced managed GGUF runtime. |

A report should include OS, GPU and driver, engine mode, model checksum, input and output token counts, thread settings, and timing or error text. Remove private prompts, paths, IPs, invitation payloads and credentials before attaching logs.
