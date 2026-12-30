#!/bin/sh
# Builds the clot command, then compiles the views of the website and of every example, demo and benchmark.
#
# They are members of the workspace, and Blood can't load one whose views haven't been
# compiled, so the command is built from a copy that holds only the compiler and the command.
#
# `scripts/dev.sh site` leaves out the examples, demos and benchmarks.
set -eu
cd "$(dirname "$0")/.."
export PATH="$HOME/.blood/bin:$PATH"
stage=.stage
mkdir -p "$stage" bin
python3 scripts/embed_library.py
mkdir -p "$stage/pkg"
rsync -a --delete pkg/compiler pkg/cli pkg/fluent "$stage/pkg/"
printf 'Workspace {\n    members: ["pkg/*"]\n    toolchain: "%s"\n}\n' "$(sed -n 's/.*toolchain: "\(.*\)".*/\1/p' workspace.blood)" > "$stage/workspace.blood"
(cd "$stage" && blood build clotcli.main -o ../bin/clot)
if [ "${1:-}" = site ]; then exec ./bin/clot build --in site; fi
# The demos keep the components of the registry, except for what they changed themselves.
./bin/clot ui update --in demos/admin
cmp registry/themes/neutral.css demos/admin/styles.css || echo "demos/admin/styles.css isn't the registry's neutral theme any more"
# Four at a time.
for app in site/ examples/*/ demos/*/ benchmarks/apps/*/; do if [ -d "$app/src" ]; then echo "$app"; fi; done | xargs -P 4 -n 1 ./bin/clot build --in
