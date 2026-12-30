# Build, verify and use LocalJoin RC143

## Choose a path

| Goal | Requirements |
|---|---|
| Read the source and run JavaScript tests | Node.js 20.19+ with a supported release for your platform. |
| Open the Windows desktop | x64 Windows, Node.js on PATH and Microsoft Edge. PowerShell 7 supports Windows network and identity tools. |
| Open the protected Linux preview | x64 Linux or Debian on WSL2, Node.js available at /usr/bin/node, Bubblewrap, and a working user namespace. Use a graphical session or WSL browser integration to view the UI. |
| Build TRIA | GCC with GNU C17 and OpenSSL development headers on Linux. Use the MinGW-w64 POSIX GCC toolchain to cross-compile the Windows worker. |
| Test Windows Radeon scheduling | A compatible Radeon OpenCL driver with FP64, sufficient RAM and VRAM, and the exact supported TRIA model. |

Node uses built-in JavaScript modules. The source checkout needs no npm install. Windows Radeon and Debian CPU were used for release validation. The source-preview build runs the native test harness separately. macOS, CUDA, and a physical multi-host deployment were outside RC143 qualification.

## Start the desktop

1. Open a terminal in the checkout. Run `node prepare-source.cjs` to generate the local SHA-256 manifest.
2. On Windows run `Start LocalJoin.cmd --check`, then `Start LocalJoin.cmd`. Keep the terminal open while using the app. On Linux run `bash start-linux.sh --check`, then `bash start-linux.sh` from your desktop session.
3. For Linux isolation checks use `bash start-linux.sh --self-test`. If Bubblewrap is missing, review `install-security.sh` before using it. Distribution package commands are intended for the operator to run.
4. Regenerate the manifest after legitimate source edits or local worker builds. The manifest checks consistency with your checkout. It is not a publisher signature.

## Build and test TRIA

On Debian, install the standard distribution packages `gcc`, `libssl-dev` and `nodejs`. For Windows cross-compilation, install the POSIX variant of the x86-64 MinGW GCC toolchain, for example `gcc-mingw-w64-x86-64-posix` on Debian.

```bash
bash build-tria.sh linux
./kernel-check
node test143.cjs
```

For Windows, run `bash build-tria.sh windows` from Debian/WSL2 in a checkout available to Windows. Then run the program from Windows PowerShell, with the Radeon test enabled only on a compatible machine.

```powershell
$env:TRIA_QUALIFY_GPU = '1'
.\kernel-check.exe
node test143.cjs
```

The Windows worker is `loader.exe`; the Linux worker is `loader-linux`. Keep the worker in the checkout root. The kernel test uses synthetic weights. It needs no model download.

## Run a first local completion

1. TRIA expects the exact Ternary Nemotron build whose SHA-256 is `38854de649212dc2761006b75afbc41412e7531f763c3ff965bd31f969bb14f3` and size is 9,472,656,320 bytes. Use the [pinned model revision](https://huggingface.co/boro64/Ternary-Nemotron-3.5-Lightning-30B-A3B-GGUF/tree/570610701b08e16ffcfaa899a0bdec94f0cda819) and review the [model card and terms](https://huggingface.co/boro64/Ternary-Nemotron-3.5-Lightning-30B-A3B-GGUF). The preview does not fetch it automatically.
2. Place the verified file at `LocalJoin-Models/TRIA/nemotron.gguf` under the account’s home directory. Use enough free RAM for the entire model plus at least 3.4 GiB of reserve. Leave more headroom for GPU staging, the desktop and other applications.
3. In **Compute → Model Manager → TRIA · Local completion**, select **CPU only**, choose **Load model**, and enter `The capital of France is`. Set output tokens to **3**, then select **Generate**.
4. On a qualified Windows Radeon machine, unload and choose **Auto matrices**, then reload. Use **Remember turns** for a follow-up in the same conversation. The result line shows timing trials, reused plans and projection counts. **Clear memory** ends the conversation. **Unload** releases the model.
5. The 4,096-token context includes both prompt and generated tokens. TRIA generates up to 256 output tokens per request. A larger `GGUF context` slider applies to the managed GGUF engine.

[TRIA technical notes](TRIA.md) · [RC143 benchmark](Speed143.md)

## Use a different local model

Under **Compute → Ask a model → Connect a trusted local API**, select the port of a server you already trust on this computer and choose **Find models**. That server receives your prompt and controls its own logs.

For managed GGUF, obtain the exact runtime archive expected by `native83.cjs` from [llama.cpp b13665](https://github.com/ggml-org/llama.cpp/releases/tag/b13665). Place it beside the launcher using the filename in that module. The runtime verifies the archive digest before extracting it. Then open **Model Manager**, use **Import models** for local files, or run the Hugging Face preflight before an explicitly approved download. Models remain outside the checkout. TRIA’s fixed Nemotron model uses its own path and loader.

## Review and publish

1. Include LICENSE.md, NOTICE.txt and THIRD-PARTY-NOTICES.md with the source and platform packages. Check that the About panel and release notes refer to the same terms.
2. Start a fresh Git history from the reviewed source directory. Use the intended Git identity, then inspect `git status --short`, `git diff --cached --stat` and `git ls-files` before the first push. Keep model files, native workers, upstream archives, generated manifests and private QA logs outside the commit.
3. Create the public repository under the approved GitHub owner after sign-off. Check the GitHub-rendered README, license and third-party notices, then tag the verified source revision as RC143. Run GitHub secret scanning where available.

[GitHub repository licensing](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository)


## Workflow Lab

Open **Jobs → Workflow Lab** after the desktop starts. Follow the [Workflow Lab guide](WORKFLOW-LAB.md) to review a draft locally or to request review on an approved Cell. The packaged LangGraph.js bundle runs locally with no additional runtime installation.

To rebuild the bundle from source, run npm ci with scripts disabled and then run the build script. Review the dependency lock and notices before redistributing.

    npm ci --ignore-scripts
    node build-workflow144.cjs
    node prepare-source.cjs
