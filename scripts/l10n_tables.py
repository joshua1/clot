#!/usr/bin/env python3
"""Writes pkg/l10n/{numbers,dates,plurals}_data.blood and pkg/fluent/tags_data.blood.

The data comes from ICU4X, through the small Rust program in scripts/l10n-data.
Run it again after changing the version there:

    python3 scripts/l10n_tables.py            # builds and runs the Rust program
    python3 scripts/l10n_tables.py data.json  # uses what it printed earlier
"""

import json
import re
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / "pkg"
SEP = "|"
DIGITS = "".join(chr(48 + i) for i in range(64))


def number(value, width):
    """`value` in base 64, with the digits '0' to 'o'."""
    out = ""
    for _ in range(width):
        out = DIGITS[value % 64] + out
        value //= 64
    assert value == 0
    return out


class Pool:
    """Texts that are kept once and found by number."""

    def __init__(self):
        self.rows = []
        self.index = {}

    def add(self, text):
        assert '"' not in text and "\n" not in text, text
        if text not in self.index:
            self.index[text] = len(self.rows)
            self.rows.append(text)
        return self.index[text]

    def consts(self, name):
        at, starts = 0, []
        for row in self.rows:
            starts.append(at)
            at += len(row.encode())
        starts.append(at)
        return constant(name, "".join(self.rows)) + constant(
            name + "_AT", "".join(number(s, 3) for s in starts)
        )


def constant(name, text):
    assert '"' not in text and "\n" not in text
    return f'priv const {name}: str = r"{text}"\n'


def table(rows, width):
    """Sorted rows of the same length: the key, filled up with spaces, and the value."""
    out = []
    for key in sorted(rows):
        assert len(key) <= width, key
        out.append(key.ljust(width) + rows[key])
    assert len({len(r) for r in out}) <= 1
    return "".join(out)


def by_locale(rows, chains):
    """Leaves out each locale that has the same row as the one tried after it."""
    kept = {}

    def found(chain):
        for tag in chain:
            if tag in kept:
                return kept[tag]
        return None

    for tag in sorted(rows, key=lambda t: len(chains[t])):
        if found(chains[tag][1:]) != rows[tag]:
            kept[tag] = rows[tag]
    for tag, row in rows.items():
        assert found(chains[tag]) == row, tag
    return kept


# Fields of a date pattern. Everything else in a pattern is text.
FIELDS = {
    "EEEE": "E", "cccc": "C", "MMMM": "L", "MMM": "A", "MM": "2", "M": "1",
    "dd": "D", "d": "d", "yy": "Y", "y": "y",
    "G": "G", "GGG": "G", "GGGG": "W", "GGGGG": "N",
    "HH": "H", "H": "h", "hh": "K", "h": "k", "mm": "m", "ss": "s", "a": "a", "B": "B",
}  # fmt: skip


def pattern(text):
    """ICU's pattern with each field as `{` and one letter, and without quotes."""
    out, i = "", 0
    while i < len(text):
        c = text[i]
        if c == "'":
            if text[i + 1 : i + 2] == "'":
                out, i = out + "'", i + 2
                continue
            i += 1
            while True:
                if text[i] == "'":
                    if text[i + 1 : i + 2] != "'":
                        break
                    i += 1
                out, i = out + text[i], i + 1
            i += 1
        elif c.isascii() and c.isalpha():
            j = i
            while j < len(text) and text[j] == c:
                j += 1
            out, i = out + "{" + FIELDS[text[i:j]], j
        else:
            assert c not in "{" + SEP
            out, i = out + c, i + 1
    return out


def one(values):
    (value,) = values
    return value


def dates(locales):
    pools = {n: Pool() for n in ("DAYS", "CLOCKS", "MONTHS", "WEEKDAYS", "ERAS", "PERIODS")}
    rows = {}
    for tag, loc in locales.items():
        cals = {}
        joins = {"L": set(), "M": set(), "S": set()}
        clock = {t: pattern(loc["gregory"]["pats"][t]) for t in "ms"}
        for cal in ("gregory", "buddhist", "persian"):
            pats, names = loc[cal]["pats"], loc[cal]["names"]
            assert clock == {t: pattern(pats[t]) for t in "ms"}
            found = {"months": {}, "eras": {}, "days": {}, "pats": []}
            for style in "FLMS":
                # The years are -500, 500, 1500, 1949, 1950, 2024, 2049, 2050, 2100, 9999.
                era, _, full, _, near, _, _, late, _, _ = shapes = [pattern(p) for p in pats[style]]
                assert shapes == [era] * 2 + [full] * 2 + [near] * 3 + [late] * 3 and late == full
                found["pats"].append([near, full, era])
                for t in "ms":
                    for i, day in enumerate((era, full, near)):
                        both = pattern(pats[style + t][i])
                        assert both.count(day) == 1
                        both = both.replace(day, "{#")
                        assert both.count(clock[t]) == 1
                        joins["L" if style == "F" else style].add(both.replace(clock[t], "{@"))
                for field in re.findall(r"\{(.)", near + full + era):
                    if field in "LA":
                        found["months"].setdefault(field, set()).add(tuple(names[style + "month"]))
                    if field in "GWN":
                        eras = names[style + "era"]
                        if cal != "gregory":
                            assert len(set(eras)) == 1
                        found["eras"].setdefault(field, set()).add(tuple(eras[: 2 if cal == "gregory" else 1]))
                    if field in "EC":
                        found["days"].setdefault(field, set()).add(tuple(names["days"]))
            if cal != "gregory":
                assert all(len(set(p)) == 1 for p in found["pats"])
            cals[cal] = found
        greg, budd, pers = (cals[c] for c in ("gregory", "buddhist", "persian"))

        def months(cal):
            wide, short = (one(cal["months"].get(f, {("",) * 12})) for f in "LA")
            return pools["MONTHS"].add(SEP.join(wide + short))

        days = {}
        for cal in cals.values():
            for field, value in cal["days"].items():
                days.setdefault(field, set()).update(value)
        eras = [
            name
            for cal, count in ((greg, 2), (budd, 1), (pers, 1))
            for field in "GWN"
            for name in one(cal["eras"].get(field, {("",) * count}))
        ]
        period = loc["gregory"]["names"]["mperiod"]
        assert period == loc["gregory"]["names"]["speriod"] == loc["persian"]["names"]["mperiod"]
        if "{B" not in clock["m"]:
            assert len(set(period[:12])) == len(set(period[12:])) == 1
            period = [period[0], period[12]]
        row = [
            pools["DAYS"].add(SEP.join(p for style in greg["pats"] for p in style)),
            pools["DAYS"].add(SEP.join(style[0] for style in budd["pats"])),
            pools["DAYS"].add(SEP.join(style[0] for style in pers["pats"])),
            pools["CLOCKS"].add(SEP.join([clock["m"], clock["s"]] + [one(joins[k]) for k in "LMS"])),
            months(greg),
            months(budd),
            months(pers),
            pools["WEEKDAYS"].add(SEP.join(n for f in "EC" for n in one(days.get(f, {("",) * 7})))),
            pools["ERAS"].add(SEP.join(eras)),
            pools["PERIODS"].add(SEP.join(period)),
        ]
        rows[tag] = "".join(number(i, 2) for i in row)
    return pools, rows


def numbers(locales):
    pool, rows = Pool(), {}
    for tag, loc in locales.items():
        _, n1234, n12345, big, minus, _, _ = loc["n"]
        digits = {}
        for want, got in zip("12345", re.findall(r"\w", n12345)):
            digits[want] = got
        nines = re.findall(r"\w", big)
        digits = nines[9] + "".join(nines[:9])
        value = lambda text: "".join(str(digits.index(c)) if c in digits else c for c in text)
        plain = value(big)
        group = re.search(r"\D", plain)[0]
        sizes = [len(p) for p in plain.split(group)]
        first, second = sizes[-1], sizes[-2]
        least = 1 if len(value(n1234)) == 5 else 2 if len(value(n12345)) == 6 else 3
        before, decimal, after = re.fullmatch(r"(\D*)1(\D)5(\D*)", value(minus)).groups()
        assert len(decimal) == len(group) == 1
        rows[tag] = number(
            pool.add(SEP.join([digits, decimal, group, before, after, f"{first}{second}{least}"])), 1
        )
    return pool, rows


# Languages that ICU has no rule for, or whose rule is "other" for every number.
# `intl_pluralrules`, which Topcoat uses, knows these too; the rules are CLDR's.
MORE_CARDINAL = {
    "n = 1": "an asa bem bez ce cgg dv fur gsw haw jgo jmc kaj kcg kkj kl ksb lg mas mgo nah nb nd nn nnh"
    " nr ny nyn os pap rof rwk saq sdh seh sn ss ssy teo tig ts ve vo vun wae xog",
    "": "bm bo dz id ig ii ja jbo jv kde kea km ko lkt lo ms my nqo osa sah ses sg su th to wo yo yue zh",
    "i = 0, 1": "ff kab",
    "n = 0..1": "guw ln mg wa",
    "i = 1 and v = 0": "io yi",
    "n = 1|n = 2": "iu naq se sma smi smj smn sms",
    "v = 0 and i % 10 = 1|v = 0 and i % 10 = 2|v = 0 and i % 100 = 0, 20, 40, 60, 80|v != 0": "gv",
    "i = 0, 1 and n != 0||||n = 0": "lag",
    "i = 0 or n = 1||n = 2..10": "shi",
    "n = 0..1 or n = 11..99": "tzm",
    "n = 1|n % 100 = 2, 22, 42, 62, 82 or n % 1000 = 0 and n % 100000 = 1000..20000, 40000, 60000, 80000"
    " or n != 0 and n % 1000000 = 100000|n % 100 = 3, 23, 43, 63, 83"
    "|n != 1 and n % 100 = 1, 21, 41, 61, 81|n = 0": "kw",
}  # fmt: skip
MORE_ORDINAL = {
    "": "am an ar bs ce cs da de dsb el et eu fa fi fy gl gsw he hr hsb ia id is ja km kn ko ky lt lv ml mn my"
    " nb nl pa pl prg ps pt ru sd si sk sl sr sw ta te th tr ur uz yue zh zu",
    "n = 1..4 or n % 100 = 1..4, 21..24, 41..44, 61..64, 81..84|||n = 5 or n % 100 = 5": "kw",
}  # fmt: skip


def plurals(data):
    pool, out = Pool(), ""
    for name, more in (("cardinal", MORE_CARDINAL), ("ordinal", MORE_ORDINAL)):
        rows = {}
        for tag, rule in data[name].items():
            if tag != "und":
                # A number written as "1c6" isn't something a Fluent message can ask for.
                parts = [(rule[k] or "").replace(" or e != 0..5", "").replace("e = 0 and ", "")
                         for k in ("one", "two", "few", "many", "zero")]  # fmt: skip
                assert not any("e " in p for p in parts), parts
                rows[tag] = parts
        for rule, tags in more.items():
            parts = (rule.split("|") + [""] * 5)[:5]
            for tag in tags.split():
                assert tag not in rows, tag
                rows[tag] = parts
        rows = {tag: number(pool.add(SEP.join(parts)), 1) for tag, parts in rows.items()}
        out += f"/// {name.capitalize()} rules by language, 8 letters for the tag and one for the row of `RULES`.\n"
        out += constant(name.upper(), table(rows, 8))
    return (
        out
        + "/// Each row holds the conditions for one, two, few, many and zero, in CLDR's notation.\n"
        + pool.consts("RULES")
    )


def tags(data):
    out = ""

    def put(doc, name, rows, width):
        nonlocal out
        value = max(len(v) for v in rows.values())
        text = table({k: v.ljust(value) for k, v in rows.items()}, width)
        out += f"/// {doc}\n/// Each row has {width} letters for the key and {value} for the value.\n"
        out += constant(name, text)

    a = data["aliases"]
    assert a["language"] == []
    languages = dict(a["language_len2"]) | dict(a["language_len3"])
    put("Languages that have a newer tag.", "LANGUAGE_ALIASES", languages, 3)
    put("Regions that have a newer code.", "REGION_ALIASES", a["region_alpha"] | a["region_num"], 3)
    put("Sign languages that were once written as `sgn` and a region.", "SIGN_LANGUAGES", a["sgn_region"], 2)
    out += "/// Regions that were split up: the code and the regions that took its place.\n"
    out += constant("SPLIT_REGIONS", "".join(f"{k.ljust(3)}:{','.join(v)};" for k, v in sorted(a["complex_region"].items())))
    out += "/// Languages whose variants became a language of their own: language, variants, new tag.\n"
    out += constant("VARIANT_ALIASES", "".join(":".join(row) + ";" for row in a["language_variants"]))
    assert a["script"] == {"Qaai": "Zinh"}
    assert a["variant"] == {"heploc": "alalc97", "polytoni": "polyton"}

    likely, sr = data["l"], data["sr"]
    assert likely["und"] == ["en", "Latn", "US"]
    put("The script and region a language usually has.", "LIKELY",
        {k: v[0] + v[1] for k, v in likely["language"].items()}, 3)  # fmt: skip
    pairs = lambda rows: {k[0].ljust(3) + k[1]: v for k, v in rows}
    put("The script of a language in a region.", "LIKELY_SCRIPT", pairs(likely["language_region"]), 6)
    put("The region of a language in a script.", "LIKELY_REGION", pairs(likely["language_script"]), 7)
    put("The language and script of a region.", "LIKELY_IN_REGION",
        {k: v[0].ljust(3) + v[1] for k, v in sr["region"].items()}, 3)  # fmt: skip
    put("The language and region of a script.", "LIKELY_IN_SCRIPT",
        {k: v[0].ljust(3) + v[1] for k, v in sr["script"].items()}, 4)  # fmt: skip
    put("The language of a script in a region.", "LIKELY_IN_BOTH",
        {k[0] + k[1]: v for k, v in sr["script_region"]}, 7)  # fmt: skip
    put("Locales whose next locale isn't the one with a part less.", "PARENTS",
        {k: "-".join(p for p in v if p) for k, v in data["parents"]["parents"].items()}, 11)  # fmt: skip
    out += "/// Scripts that are written from right to left.\n"
    out += constant("RIGHT_TO_LEFT", " ".join(data["dir"]["rtl"]))
    return out


def main():
    if len(sys.argv) > 1:
        text = Path(sys.argv[1]).read_text()
    else:
        run = ["cargo", "run", "-j", "4", "--quiet"]
        text = subprocess.run(run, cwd=HERE / "l10n-data", check=True, capture_output=True, text=True).stdout
    data = json.loads(text)
    locales = data["locales"]
    chains = {tag: loc["chain"] for tag, loc in locales.items()}
    head = "// Written by scripts/l10n_tables.py from ICU4X's data. Don't edit it by hand.\n\n"

    pools, rows = dates(locales)
    kept = by_locale(rows, chains)
    out = "/// Rows of 31 letters: the locale, then the numbers of its rows below.\n"
    out += constant("DATES", table(kept, 11))
    for name, pool in pools.items():
        out += pool.consts(name)
        print(f"{name:9} {len(pool.rows):4} rows {sum(len(r.encode()) for r in pool.rows):7} bytes")
    write("dates", head + out)

    pool, rows = numbers(locales)
    kept_numbers = by_locale(rows, chains)
    out = "/// Rows of 12 letters: the locale and the number of its row in `STYLES`.\n"
    out += constant("NUMBERS", table(kept_numbers, 11))
    out += "/// Digits, decimal point, group separator, what stands before and after a negative\n"
    out += "/// number, and the size of the first group, the other groups and the smallest group.\n"
    write("numbers", head + out + pool.consts("STYLES"))
    write("plurals", head + plurals(data))
    write("tags", head + tags(data["tags"]), "fluent")
    print(f"locales: {len(locales)}, with dates of their own {len(kept)}, with numbers {len(kept_numbers)}")


def write(name, text, package="l10n"):
    path = OUT / package / f"{name}_data.blood"
    text = text.replace("by hand.\n\n", f"by hand.\nnamespace {package}\n\n", 1)
    path.write_text(text)
    print(f"{path.name:20} {len(text.encode()):7} bytes")


if __name__ == "__main__":
    main()
