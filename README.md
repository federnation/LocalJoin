# LocalJoin RC143 Preview

**Run models locally. Share access across approved computers.**

LocalJoin lets approved computers send inference requests to a configured host. The host runs the model and keeps its weights. LocalJoin also includes a model manager, resource monitoring, and project design tools. **Local AI for Everyone.**

## Download RC143 Preview

| Platform | Download |
| --- | --- |
| Windows x64 | [Windows package](https://github.com/federnation/LocalJoin/releases/download/rc143/LocalJoin-RC143-Windows-x64.zip) |
| Linux x64 | [Linux package](https://github.com/federnation/LocalJoin/releases/download/rc143/LocalJoin-RC143-Linux-x64.tar.gz) |

Both packages include the **compiled native TRIA executable**, desktop, and documentation. Install Node.js and obtain compatible model weights separately. See the [release notes and downloads](https://github.com/federnation/LocalJoin/releases/tag/rc143), [SHA-256 checksums](https://github.com/federnation/LocalJoin/releases/download/rc143/SHA256SUMS.txt), and [setup guide](HOW-TO.md).

## Desktop preview

![LocalJoin RC143 Compute workspace with Cells and routes, Model Manager, and Model fit](localjoin-compute.png)

## Documentation

- [Build and use LocalJoin](HOW-TO.md)
- [Architecture](ARCHITECTURE.md), [troubleshooting](TROUBLESHOOTING.md), and [release notes](RELEASE-NOTES.md)
- [TRIA implementation and device modes](TRIA.md)
- [RC143 Radeon benchmark](Speed143.md)

This source preview includes the desktop, native TRIA source, and tests. The optional managed GGUF path requires the pinned llama.cpp build. The private DEE and Claudia runtimes, legacy provider, and split-demo binary are outside the source preview. Windows Radeon and Debian CPU were used for qualification. See the [setup guide](HOW-TO.md) for what is available in this preview.

## License

LocalJoin-owned code is licensed by **Privacy&Compliance OU** under [PolyForm Noncommercial 1.0.0](LICENSE.md), with [separate commercial licensing](LICENSING.md). The MIT terms apply to the components identified in [third-party notices](THIRD-PARTY-NOTICES.md), including llama.cpp and the QR code library.

