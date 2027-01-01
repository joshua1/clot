#!/usr/bin/env python3
"""Compiles the code in the documentation: scripts/check_docs.py [FILE.md ...], or all of docs/ and README.md.

Every ```blood block is an app of its own, so each has to make sense by itself. What comes after `blood` says how:

    ```blood            a .clot file, without its `namespace`
    ```blood view       what goes inside `view! { }`
    ```blood code       what goes inside a function
    ```blood main       a .blood file, such as main.blood, without its `namespace`
    ```blood ignore     shown, but not compiled

What a reader doesn't need to see goes in a comment before the block. Its lines come first in the file:

    <!-- hidden
    struct Post { title: str }
    -->

`<!-- file src/l10n/en.ftl ... -->` adds a file, and `<!-- main ... -->` or `<!-- clot ... -->` a second part in main.blood
or in the .clot file. In all of them, `APP` stands for the namespace. Needs bin/clot. Blocks are checked in
.stage/docs-NAME, each document apart, so several can be checked at once.
"""
import os, pathlib, re, shutil, subprocess, sys, textwrap

root = pathlib.Path(__file__).resolve().parent.parent
toolchain = re.search(r'toolchain: "(.*)"', (root / "workspace.blood").read_text())[1]
CAPS = "caps: [.Clock, .Env, .Fs, .Net, .Process, .Random, .Scheduler]"
OWN = {"web": "clotweb", "htmx": "htmx", "datastar": "datastar", "alpine_ajax": "alpine_ajax", "openapi": "openapi", "l10n": "l10n", "mail": "mail"}
SAMPLES = {"ferris.png": root / "examples/asset/src/ferris.png", "logo.svg": None, "photo.jpg": None, "app.css": None}

def blocks(text):
    """(line, kind, code, hidden parts) for each block."""
    parts, out = [], []
    lines, i = text.split("\n"), 0
    while i < len(lines):
        if m := re.match(r"<!-- (hidden|main|clot|file (\S+))$", lines[i]):
            j = i + 1
            while lines[j] != "-->": j += 1
            parts.append((m[1].split()[0], m[2], "\n".join(lines[i + 1:j]))); i = j + 1; continue
        if m := re.match(r"( *)```(\w*) ?(.*)$", lines[i]):
            j = i + 1
            while lines[j].strip() != "```": j += 1
            code = textwrap.dedent("\n".join(lines[i + 1:j]))
            if m[2] == "blood" and m[3] != "ignore": out.append((i + 1, m[3] or "clot", code, parts))
            parts = []; i = j + 1; continue
        i += 1
    return out

def write(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")

def check(doc):
    name = re.sub(r"\W+", "_", str(doc.relative_to(root).with_suffix(""))).lower()
    found = blocks(doc.read_text(encoding="utf-8"))
    if not found: return True
    space = root / ".stage" / f"docs-{name}"
    for old in space.glob("apps/*"): shutil.rmtree(old)
    (space / "pkg").mkdir(parents=True, exist_ok=True)
    subprocess.run(["rsync", "-a", "--delete", "--delete-excluded", "--exclude=*_tests.blood", *(f"{root}/pkg/{p}" for p in [*OWN, "fluent"]), f"{space}/pkg/"], check=True)
    write(space / "workspace.blood", f'Workspace {{\n    members: ["pkg/*", "apps/*"]\n    toolchain: "{toolchain}"\n    grants: [\n        Grant {{ source: .Blood, via: ["http", "schedule"], caps: [.Clock] }}\n        Grant {{ source: .Blood, via: ["sql.sqlite", "bsqlite"], caps: [.Clock, .Fs, .Random, .Stdio] }}\n    ]\n}}\n')
    ok = True
    for line, kind, code, parts in found:
        app = f"{name}_{line}"
        place = space / "apps" / app
        deps = [f'Dep {{ name: "{n}", {CAPS}, allow_ffi: true }}' for n in OWN.values()]
        deps += ['Dep { name: "html", source: .Blood }', 'Dep { name: "tls", source: .Blood, caps: [.Fs] }', 'Dep { name: "http", source: .Blood, caps: [.Clock, .Fs, .Net, .Process, .Random, .Scheduler] }',
                 'Dep { name: "sql", source: .Blood, caps: [.Clock] }', 'Dep { name: "sql.sqlite", source: .Blood, caps: [.Clock, .Fs, .Random, .Stdio] }']
        write(place / "package.blood", f'Package {{\n    name: "{app}"\n    deps: [\n' + "".join(f"        {d}\n" for d in deps) + "    ]\n}\n")
        clot, blood = [t for k, _, t in parts if k in ("hidden", "clot")], [t for k, _, t in parts if k == "main"]
        if kind == "main":
            # What is hidden before a .blood file belongs to it.
            clot, blood = [t for k, _, t in parts if k == "clot"], [t for k, _, t in parts if k in ("hidden", "main")] + [code]
        elif kind == "view": clot.append("#[component]\npub fn shown() -> View {\n    view! {\n" + textwrap.indent(code, "        ") + "\n    }\n}")
        elif kind == "code": clot.append("pub fn shown() {\n" + textwrap.indent(code, "    ") + "\n}")
        else: clot.append(code)
        if not clot: clot = ['#[page("/")]\nfn home() -> View { view! { <p>"home"</p> } }']
        write(place / "src/app.clot", f"namespace {app}\n\n" + "\n\n".join(clot).replace("APP", app) + "\n")
        if blood: write(place / "main.blood", f"namespace {app}\n\n" + "\n\n".join(blood).replace("APP", app) + "\n")
        for k, path, text in parts:
            if k == "file": write(place / path, text.replace("APP", app) + "\n")
        for sample, source in SAMPLES.items():
            if source: (place / "src").mkdir(parents=True, exist_ok=True); shutil.copy(source, place / "src" / sample)
            else: write(place / "src" / sample, "<svg xmlns=\"http://www.w3.org/2000/svg\"></svg>\n")
        made = subprocess.run([str(root / "bin/clot"), "build", "--in", str(place)], capture_output=True, text=True, stdin=subprocess.DEVNULL)
        if made.returncode != 0:
            ok = False
            print(f"{doc.relative_to(root)}:{line}: clot refuses it\n{textwrap.indent((made.stdout + made.stderr).replace(str(place) + '/', ''), '    ')}")
            shutil.rmtree(place)
    env = {**os.environ, "PATH": f"{pathlib.Path.home()}/.blood/bin:{os.environ['PATH']}"}
    # Blood's packages are the same for every document, so one lock file, for this version of Blood, serves them all.
    shared = root / ".stage" / f"docs-{toolchain}.lock"
    if not shared.exists():
        (space / "package.lock").unlink(missing_ok=True)
        subprocess.run(["blood", "pkg", "lock"], cwd=space, env=env, capture_output=True, stdin=subprocess.DEVNULL)
        if (space / "package.lock").exists(): shutil.copy(space / "package.lock", shared)
    else: shutil.copy(shared, space / "package.lock")
    done = subprocess.run(["blood", "check", "--all-errors"], cwd=space, env=env, capture_output=True, text=True, stdin=subprocess.DEVNULL)
    if done.returncode != 0:
        ok = False
        print(f"{doc.relative_to(root)}: Blood refuses some of it. The number after the name of an app is the line of its block.\n{textwrap.indent((done.stdout + done.stderr).strip(), '    ')}")
    if ok: print(f"{doc.relative_to(root)}: {len(found)} blocks compile")
    return ok

docs = [pathlib.Path(a).resolve() for a in sys.argv[1:]] or [root / "README.md", *sorted((root / "docs").rglob("*.md"))]
sys.exit(0 if all([check(d) for d in docs]) else 1)
