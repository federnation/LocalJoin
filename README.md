# LocalJoin RC144 Preview

**Run models locally. Share access across approved computers.**

LocalJoin lets approved computers send inference requests to a configured host. The host runs the model and keeps its weights. LocalJoin also includes a model manager, resource monitoring, and project design tools. **Local AI for Everyone.**

## Download RC144 Preview

| Platform | Download |
| --- | --- |
| Windows x64 | [Windows package](https://github.com/federnation/LocalJoin/releases/download/rc144/LocalJoin-RC144-Windows-x64.zip) |
| Linux x64 | [Linux package](https://github.com/federnation/LocalJoin/releases/download/rc144/LocalJoin-RC144-Linux-x64.tar.gz) |

Both packages include the **compiled native TRIA executable**, desktop, and documentation. Install Node.js and obtain compatible model weights separately. See the [release notes and downloads](https://github.com/federnation/LocalJoin/releases/tag/rc144), [SHA-256 checksums](https://github.com/federnation/LocalJoin/releases/download/rc144/SHA256SUMS.txt), and [setup guide](HOW-TO.md).

## New in RC144

**Workflow Lab** adds locally saved approvals and restart recovery to the Jobs workspace. Review a draft on this computer or prepare a review for an explicitly approved Cell. The local checklist is available offline. Routed review was tested with synthetic peers. Physical Cell-to-Cell validation is pending.

[Use Workflow Lab](WORKFLOW-LAB.md) · [RC144 validation](VALIDATION-RC144.md)

## Desktop preview

![LocalJoin RC143 Compute workspace with Cells and routes, Model Manager, and Model fit](localjoin-compute.png)

![LocalJoin Workflow Lab showing a draft ready for approval](localjoin-workflow-lab.png)

## Documentation

- [Build and use LocalJoin](HOW-TO.md)
- [Architecture](ARCHITECTURE.md), [troubleshooting](TROUBLESHOOTING.md), and [release notes](RELEASE-NOTES.md)
- [TRIA implementation and device modes](TRIA.md)
- [RC143 Radeon benchmark](Speed143.md)

This source preview includes the desktop, native TRIA source, and tests. The optional managed GGUF path requires the pinned llama.cpp build. The private DEE and Claudia runtimes, legacy provider, and split-demo binary are outside the source preview. Windows Radeon and Debian CPU were used for qualification. See the [setup guide](HOW-TO.md) for what is available in this preview.

## License

LocalJoin-owned code is licensed by **Privacy&Compliance OU** under [PolyForm Noncommercial 1.0.0](LICENSE.md), with [separate commercial licensing](LICENSING.md). The MIT terms apply to the components identified in [third-party notices](THIRD-PARTY-NOTICES.md), including llama.cpp and the QR code library.
