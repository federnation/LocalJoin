# Native dependency notices

The Windows worker is a native x64 PE binary. Its import table lists bcrypt.dll, KERNEL32.dll, and msvcrt.dll. The build used GCC and MinGW-w64 with static runtime linkage. See [GCC runtime terms](NOTICE-gcc-mingw-w64-base.txt) and the [MinGW-w64 common](NOTICE-mingw-w64-common.txt) and [development toolchain](NOTICE-mingw-w64-x86-64-dev.txt) notices.

The Linux worker is an x86-64 ELF binary built on Debian. It dynamically uses the platform loader, glibc, libm and OpenSSL 3 libcrypto. The resolved OpenSSL build uses the platform zlib and zstd libraries. Node.js, Bubblewrap, the Linux libraries and the graphics driver are supplied by the operating system or the operator. They are outside these archives. The workers were rebuilt from loader143.c and its accompanying headers.

