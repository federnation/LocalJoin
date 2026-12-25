# LocalJoin RC143

LocalJoin is FederNation’s local AI desktop for managing models, measuring local compute and coordinating approved Cells. This source preview contains the desktop, the native TRIA C worker, tests and the Radeon benchmark.

- [Build and use LocalJoin](HOW-TO.md)
- [Architecture](ARCHITECTURE.md), [troubleshooting](TROUBLESHOOTING.md) and [release notes](RELEASE-NOTES.md)
- [TRIA implementation and device modes](TRIA.md)
- [RC143 Radeon benchmark](Speed143.md)
- [Licensing status](LICENSING.md) and [third-party notices](THIRD-PARTY-NOTICES.md)

The checkout includes no weights or prebuilt runtimes. Build TRIA locally or connect an explicitly trusted loopback provider. The optional managed GGUF path requires the pinned llama.cpp build. The private DEE and Claudia runtime, legacy provider and split-demo binary are outside the source preview. GPU scheduling in RC143 was qualified on Windows Radeon. Debian was qualified on CPU. Review the build guide for the scope of the source preview.

LocalJoin-owned code is licensed under [PolyForm Noncommercial 1.0.0](LICENSE.md). See the [copyright and commercial licensing notice](NOTICE.txt).

