# `messages!`

`messages!` brings the [Fluent](https://projectfluent.org) files of your app into the program, and gives its namespace a `t!` that shows them. [Translations](../../l10n.md#texts) shows how to use it.

<!-- file src/l10n/en.ftl
hello = Hello, world!
greeting = Hello, { $user-name }!
login-input = Log in
    .placeholder = Your name
-->
```blood
messages!("./l10n/{locale}.ftl")

#[component]
fn welcome(name: str) -> View needs { l10n.Here } {
    view! {
        <h1>(t!(hello))</h1>
        <p>(t!(greeting, user-name: name))</p>
        <input placeholder=(t!("login-input.placeholder"))>
    }
}
```

It goes outside functions, once in a namespace. To use its messages from a namespace that isn't below this one, write `messages!(pub "./l10n/{locale}.ftl")` here and the name in front there: `admin.t!(title)`.

## `t!`

First comes the name of a message, or of an attribute after a dot: `t!(login-input.placeholder)`. Quotes around it are fine, and needed when the name isn't a word that Blood can read, as in `t!("item-1e")`.

The arguments follow, as `name: value`. A variable with the same name can stand alone, as in `t!(greeting, name)`. A value is text, a number, a date or time, a `l10n.Number` or `l10n.DateTime`, or an `Option` of one of them, where `None` shows nothing.

The result is the text in the current language, which `needs { l10n.Here }`. Two methods give something else:

| You write | You get |
|---|---|
| `t!(hello).resolve_in(locale)` | The text for another locale |
| `t!(hello).translation()` | A `l10n.Translation`, which you can keep and turn into text later |

A name or argument that isn't in the files doesn't stop the build. The page then shows the name, and `clot l10n check` reports it.

## `t.locales()`

`t.locales()` lists the locales that have files, in the order of their names. Pass it to `l10n.negotiate`.

## The path

The path has `{locale}` in it once, where the files have the name of their language. It can be a whole name or part of one, of a file or of a folder.

| It starts with | The files are looked for |
|---|---|
| `./` or `../` | From the folder of the `.clot` file |
| `{mod}/` | In the folder beside the file with its name: `src/about/` for `src/about.clot` |
| `/` | From the root of the computer |
| Anything else | From the app's folder, which has `package.blood` in it |

Two signs stand for more than one name:

- `*` is any text in the name of one file or folder. It can't be in the same name as `{locale}`.
- `**` is any number of folders, also none. It stands alone between slashes.

So `"./l10n/{locale}/**/*.ftl"` finds `l10n/en/home.ftl` and `l10n/en/forms/login.ftl`, and puts all files of a language together. `?`, `[` and `]` can't be used. A name that starts with a dot is found only if the path has that dot too.

## What stops the build

- The path finds no files.
- What stands in place of `{locale}` isn't a locale.
- Two names are the same locale, such as `DE` and `de`.
- A file has a mistake in its Fluent syntax. The message says where.
- A language has the same message twice.

`clot dev` builds again when you change, add or remove a file.
