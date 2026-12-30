# Third-party notices

| Component | Status in this draft | Terms or provenance |
|---|---|---|
| QRCode for JavaScript, by Kazuhiko Arase | Vendored source in vendorindex.js and vendorQR*.js | MIT notice in [QR-LICENSE.txt](QR-LICENSE.txt). |
| llama.cpp b13665 (868803eb5) | Optional runtime downloaded separately by the operator | [Upstream release](https://github.com/ggml-org/llama.cpp/releases/tag/b13665) and [MIT text](third-party/llama.cpp-MIT.txt). Review the selected binary’s other dependency notices before redistributing it. |
| Node.js, platform compilers, system OpenCL, OpenSSL and Bubblewrap | Runtime or build prerequisites supplied separately | Refer to supplier terms. Review linked and bundled runtimes before shipping compiled releases. |
| Model files and tokenizers | Weights and tokenizer tables are obtained separately. TRIA loads the vocabulary and merge rules from GGUF metadata. | See the [pinned model and license](https://huggingface.co/boro64/Ternary-Nemotron-3.5-Lightning-30B-A3B-GGUF/tree/570610701b08e16ffcfaa899a0bdec94f0cda819) and the [publisher checksum](https://huggingface.co/boro64/Ternary-Nemotron-3.5-Lightning-30B-A3B-GGUF/commit/5017e578de2291eb892faa908942b20382006ebd). |
| DEE, external Claudia and legacy engine | External runtimes excluded from this source preview | Any separately distributed integration retains its own terms. |

The TRIA source has no build dependency on the earlier external CPU provider. The project still needs an origin and rights review covering its native code and other contributed source. The FederNation logos are included for brand review pending confirmation of the rights holder’s publication approval.



## Workflow Lab

[Workflow Lab dependency notices](WORKFLOW-THIRD-PARTY.txt) lists the versions and license notices for the bundled LangGraph.js 1.8.2 dependency and its bundled dependencies. The release license applies to LocalJoin-owned code.
