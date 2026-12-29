#!/bin/sh
# Runs Topcoat's own benchmark suite on clot's storefront beside Topcoat's and the reference app:
#   benchmarks/run.sh verify              check that every page and answer is what the suite asks for
#   benchmarks/run.sh run --only clot     measure (needs oha: cargo install oha)
# TOPCOAT is Topcoat's repository, ../topcoat unless said otherwise.
set -eu
here="$(cd "$(dirname "$0")" && pwd)"
topcoat="$(cd "${TOPCOAT:-$here/../../topcoat}" && pwd)"
root="$here/../.stage/bench"
mkdir -p "$root/apps" "$root/results"
root="$(cd "$root" && pwd)"
cp "$topcoat/benchmarks/bench.toml" "$root/bench.toml"
ln -sfn "$topcoat/benchmarks/data" "$root/data"
for app in axum-maud topcoat; do ln -sfn "$topcoat/benchmarks/apps/$app" "$root/apps/$app"; done
ln -sfn "$here/apps/clot" "$root/apps/clot"
(cd "$topcoat" && cargo build --release --package bench-runner)
PATH="$HOME/.blood/bin:$PATH" BENCH_ROOT="$root" "$topcoat/target/release/bench-web" "$@"
