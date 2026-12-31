"""Writes Topcoat's browser script into pkg/web/topcoat_js.blood, because Blood can't embed files.

Run it from the clot folder after updating Topcoat: python3 scripts/embed_runtime.py
It needs the `brotli` command (brew install brotli), for the copy that browsers which take Brotli get.
"""
import base64
import hashlib
import pathlib
import subprocess

root = pathlib.Path(__file__).resolve().parent.parent
js = (root.parent / "topcoat/crates/topcoat-runtime/browser/dist/index.js").read_text(encoding="utf-8")
target = root / "pkg/web/topcoat_js.blood"

escapes = {"\\": "\\\\", '"': '\\"', "$": "$$", "\n": "\\n", "\r": "\\r", "\t": "\\t"}
literal = '"' + "".join(escapes.get(c, c) for c in js) + '"'
small = subprocess.run(["brotli", "--best", "--stdout"], input=js.encode(), stdout=subprocess.PIPE, check=True).stdout
digest = hashlib.sha256(js.encode()).hexdigest()[:16]

head = target.read_text(encoding="utf-8").split("priv const RUNTIME_PATH")[0]
target.write_text(
    f'{head}priv const RUNTIME_PATH: str = "/_clot/runtime-{digest}.js"\npriv const RUNTIME_JS: str = {literal}\n'
    f'/// The same in Brotli, as base64.\npriv const RUNTIME_BR: str = "{base64.b64encode(small).decode()}"\n',
    encoding="utf-8",
)
print(f"wrote {target.relative_to(root)} ({len(js)} characters, {len(small)} bytes in Brotli, {digest})")
