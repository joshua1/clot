# Files and images

`asset!` puts a file into your program when it's built, and gives the address where the app serves it. Use it for images, scripts, styles and anything else that a page loads.

## Name a file

Write `asset!` where you need the address, or in a constant:

```blood
const FERRIS: Asset = asset!("./ferris.png")

#[page("/about")]
fn about() -> View {
    view! {
        <img src=(FERRIS) alt="Ferris the crab">
        <img src=(asset!("./logo.svg")) alt="Our logo">
    }
}
```

The page then has an address such as this one:

```html
<img src="/_clot/files/ferris-1a2b3c4d5e6f7a8b.png" alt="Ferris the crab">
```

The part after the name comes from what is in the file. When the file changes, so does its address. That's why the app tells browsers to keep the file for a year, and they still get the new one right away.

There is nothing to copy or to set up beside the program: the files are inside it. Every file that your `.clot` files name goes in, also when no page uses it.

## Files from the internet

An `https://` address works too. The file is downloaded when the app is built, and your app serves it:

```blood view
<script src=(asset!("https://cdn.jsdelivr.net/npm/htmx.org@2.0.10/dist/htmx.min.js"))></script>
```

Downloads are kept in `~/.cache/clot`, or in the folder that `CLOT_CACHE` names, so later builds need no network. All your apps share that folder.

## Where a path starts

| Path | Starts at |
|---|---|
| `asset!("./ferris.png")` | The folder of the `.clot` file |
| `asset!("../shared/logo.png")` | The folder of the `.clot` file |
| `asset!("{mod}/logo.png")` | The folder beside the file with its name: `src/about/` for `src/about.clot` |
| `asset!("assets/logo.png")` | The app's folder, which has `package.blood` in it |
| `asset!("/opt/app/logo.png")` | The root of the computer |
| `asset!("https://example.com/logo.png")` | The internet |

Use the first three when the file should move with your code, and a path from the app's folder for files that all pages share. The path has to be text in quotes, because it's read before the program runs. A file that isn't there stops the build.

## Options

Options change what the file is called and how it's served:

```blood
const HTMX: Asset = asset!(
    "https://cdn.jsdelivr.net/npm/htmx.org@2.0.10/dist/htmx.min.js",
    rename: "htmx",
    checksum: "sha256:71ea67185bfa8c98c39d31717c6fce5d852370fcdfd129db4543774d3145c0de",
)
```

| Option | What it does |
|---|---|
| `rename: "name"` | Replaces the name in front of the hash |
| `extension: "ext"` | Replaces the ending. Write it without a dot |
| `checksum: "sha256:..."` | Stops the build if the file isn't the one you expect |
| `content_type: "text/css"` | Says what kind of file it is. Otherwise the ending decides |

Give a download a `checksum`, so nobody can change the file without you noticing.

## Use a file in your code

To read a file instead of serving it, use `include_str!` for text and `include_bytes!` for any file. Here every path starts at the `.clot` file, with or without `./`:

<!-- file src/notes.txt
Water first, then tea.
-->
```blood
const NOTES: str = include_str!("notes.txt")
const PHOTO: Vec<u8> = include_bytes!("./photo.jpg")

#[component]
fn notes() -> View {
    view! { <pre>(NOTES)</pre> <p>"The photo has " (PHOTO.len()) " bytes."</p> }
}
```

Nobody can load these files from the app.

## Commands

`clot dev` and `clot build` take care of the files, and `clot dev` builds again when one changes. Two more commands help you look at them:

```sh
clot asset list      # each file with its address, where it comes from and its size
clot asset clean     # removes what was downloaded and bundled
```

## Serve the files from somewhere else

To serve the files from a CDN, build with its address and copy the files there:

```sh
clot build --asset-host https://cdn.example.com/assets
clot asset bundle                  # writes the files to dist/assets
clot asset bundle --out public     # or to another folder
```

Each `asset!` then gives `https://cdn.example.com/assets/` and the name of the file, and the program no longer has the files in it. Copy them to the CDN before you start the new program. Their names say what is in them, so the CDN can keep each for good.

The stylesheet of a [font](font.md) isn't among these files, and `clot asset list` doesn't show it. The app always serves it itself.

## Different from Topcoat

There is no bundle to load when the app starts, because the files are in the program. `{out_dir}` doesn't exist, as clot has no build script.
