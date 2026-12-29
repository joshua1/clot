#!/usr/bin/env python3
"""Translates Topcoat's UI components (Rust) into clot's (`.clot`).

    scripts/port_ui.py TOPCOAT_FOLDER OUT_FOLDER

The views, class lists and comments are Topcoat's own and stay as they are: only the Rust around
them changes. Run it again after updating Topcoat to pick up its changes. What a rule can't
translate is in `BY_HAND`, and a text there that no longer matches stops the script.
"""
import pathlib, re, sys

BY_HAND = {
    "select": [(re.compile(r"/// [^\n]*\n(?:///[^\n]*\n)*fn checkmark_style\(\) -> str \{.*?\n\}\n", re.S), '''/// Inlines the checkmark icon as an SVG data URL, for the picker's mask.
fn checkmark_style() -> str {
    let svg = "<svg xmlns=\\"http://www.w3.org/2000/svg\\" viewBox=\\"${SELECT_CHECKMARK.view_box}\\">${SELECT_CHECKMARK.body}</svg>"
    let safe = svg.replace("%", "%25").replace("\\"", "%22").replace("#", "%23")
    "--select-checkmark: url(\\"data:image/svg+xml,$safe\\")"
}
''')],
    "dropdown_menu": [('close.map(|_| "hide")', 'then_some(close.is_some(), "hide")')],
    "sidebar": [("let open = if collapsible == SidebarCollapsible.None {\n        true\n", "let open: Expr<bool> = if collapsible == SidebarCollapsible.None {\n        Expr.of(true)\n")],
}

def closing(s, i):
    """The offset of the bracket that closes the one at `i`, skipping strings and comments."""
    pairs, depth = {"(": ")", "[": "]", "{": "}"}, 0
    while i < len(s):
        c = s[i]
        if s.startswith("//", i): i = s.index("\n", i); continue
        if c == '"':
            i += 1
            while s[i] != '"': i += 2 if s[i] == "\\" else 1
        elif c in pairs: depth += 1
        elif c in ")]}":
            depth -= 1
            if depth == 0: return i
        i += 1
    raise SystemExit("unbalanced brackets")

def unwrap(s, word):
    """`word(inner)` -> `inner`."""
    while (i := s.find(word)) >= 0:
        o = i + len(word) - 1
        e = closing(s, o)
        s = s[:i] + s[o + 1:e] + s[e + 1:]
    return s

def methods(s):
    """`impl X { fn f(self) }` -> `fn X.f(self: X)`."""
    while m := re.search(r"^impl (\w+) \{\n", s, re.M):
        e = closing(s, m.end() - 2)
        body = re.sub(r"^    ", "", s[m.end():e], flags=re.M)
        body = re.sub(r"^((?:pub )?fn )(\w+)\(self", rf"\1{m[1]}.\2(self: {m[1]}", body, flags=re.M)
        # `self` is a keyword in Blood.
        body = re.sub(r"\bself\b", "this", body)
        s = s[:m.start()] + body.rstrip("\n") + s[e + 1:]
    return s

def rust_to_blood(s):
    s = re.sub(r"^use [^;]*;\n", "", s, flags=re.M)
    s = re.sub(r"^#\[(?:allow\(dead_code\)|must_use)\]\n", "", s, flags=re.M)
    s = re.sub(r"^#\[derive\([^)]*\)\]", "@derive(Copy, Eq)", s, flags=re.M)
    s = re.sub(r"^(\s*(?:pub )?)async fn", r"\1fn", s, flags=re.M)
    s = methods(s)
    s = unwrap(s, "Ok(view!") if False else re.sub(r"\bOk\(view!", "OK_VIEW(view!", s)
    s = unwrap(s, "OK_VIEW(")
    s = s.replace("Result<impl View>", "View")
    s = re.sub(r"Class<\((?:StaticClass(?:, )?)+\)>", "Class", s)
    s = re.sub(r"\bStaticClass\b", "str", s)
    s = re.sub(r"&'static str\b|&str\b|(?<!:)\bString\b(?!::)", "str", s)
    s = s.replace("Child<'_>", "Child").replace("Slot<'_>", "Slot")
    s = re.sub(r"\bf32\b", "f64", s)
    s = re.sub(r"\busize\b", "u64", s)
    s = re.sub(r'String::from\(("[^"]*")\)', r"\1", s)
    s = re.sub(r"\b(true|false)\.into\(\)", r"\1", s)
    s = re.sub(r"\bSelf::(\w+)", r".\1", s)
    s = re.sub(r"\bif let Some\((\w+)\) = (\w+)", r"if \2 is .Some(\1)", s)
    s = re.sub(r"(?<![\w.:`])(Some\(|None\b)(?!,\n\})", r".\1", s)
    s = re.sub(r"\b([A-Z]\w*)::(\w+)", r"\1.\2", s)
    s = re.sub(r"\b[a-z_]+::(?=[a-z_]+\()", "", s)
    # Blood has no `then_some` on `bool`. In `$(...)` it's JavaScript, and stays.
    s = re.sub(r'(?<!\$)\(([\w.]+)\.then_some\(("[^"]*")\)\)', r"(then_some(\1, \2))", s)
    # Blood ends a statement at the end of its line.
    s = re.sub(r";$", "", s, flags=re.M)
    s = re.sub(r"^\s*cx: &Cx,\n", "", s, flags=re.M)
    s = re.sub(r"\(cx: &Cx(?:, )?", "(", s)
    return s

def port(name, s):
    s = rust_to_blood(s)
    # Every component is in one namespace, so what's private to a file carries the file's name.
    for c in re.findall(r"^const (\w+)", s, re.M):
        s = re.sub(rf"(?<![\w.]){c}\b", f"{name.upper()}_{c}", s)
    s = re.sub(r"^const ", "priv const ", s, flags=re.M)
    for old, new in BY_HAND.get(name, []):
        s, n = old.subn(lambda _m: new, s) if hasattr(old, "subn") else (s.replace(old, new), s.count(old))
        if n != 1: raise SystemExit(f"{name}: a change made by hand matched {n} times, not once")
    if left := re.search(r"^.*(?:::|\bimpl\b|&'|\basync\b).*$", re.sub(r"^\s*///.*$|\"(?:[^\"\\]|\\.)*\"", "", s, flags=re.M | re.S), re.M):
        print(f"{name}: left as Rust: {left[0].strip()}", file=sys.stderr)
    return "namespace ui\n\n" + s.strip() + "\n"

if __name__ == "__main__":
    source, out = pathlib.Path(sys.argv[1]) / "crates/topcoat-ui/registry", pathlib.Path(sys.argv[2])
    (out / "components").mkdir(parents=True, exist_ok=True)
    (out / "themes").mkdir(exist_ok=True)
    files = sorted((source / "src/components").glob("*.rs"))
    for f in files: (out / "components" / f"{f.stem}.clot").write_text(port(f.stem, f.read_text()))
    for f in (source / "themes").glob("*.css"):
        css = f.read_text().replace("built-in Topcoat theme", "built-in theme, from Topcoat").replace("the project's Rust sources", "the project's views")
        (out / "themes" / f.name).write_text(css.replace("the crate's source", "the app's source").replace("./src/**/*.rs", "./src/**/*.clot").replace("provide it with topcoat-font", "add it to the page yourself"))
    print(f"{len(files)} components")
