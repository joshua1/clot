#!/bin/sh
# Compiles the app to build/app.wasm, which the Worker loads. `wrangler` runs this.
set -eu
cd "$(dirname "$0")"
PATH="$HOME/.blood/bin:$PATH"
clot="${CLOT:-../../bin/clot}"
[ -x "$clot" ] || clot=clot
"$clot" build --in .
app="$(sed -n 's/^ *name: "\(.*\)".*/\1/p' package.blood | head -1)"

# Blood links WebAssembly with wasm-ld. LLVM has one, and so does Rust.
linker="$(command -v wasm-ld || echo "$(rustc --print sysroot)/lib/rustlib/$(rustc -vV | sed -n 's/^host: //p')/bin/gcc-ld/wasm-ld")"
mkdir -p build
# The functions of worker.mjs are there only when the app runs.
printf '#!/bin/sh\nexec "%s" --allow-undefined "$@"\n' "$linker" > build/wasm-ld
chmod +x build/wasm-ld
BLOOD_WASM_LD="$PWD/build/wasm-ld" blood build "$app.fetch" --target wasm32-unknown-unknown --emit cdylib -o build/app.wasm
