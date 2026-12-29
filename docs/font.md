# Fonts

Declare a web font in your code, and clot writes its stylesheet when the app is built. The font can come from the Fontsource catalog, from a file in your app, or from any address.

## Declare a font

[`font!`](font/font.md) takes the name of the font and its `@font-face` rules, written as in CSS. Put `font.link` in the `<head>`, and use the name in your CSS:

```blood
const ORBITRON: Font = font! {
    "Orbitron",
    @font-face {
        src: url(
            "https://cdn.jsdelivr.net/fontsource/fonts/orbitron:vf@latest/latin-wght-normal.woff2"
        ) format("woff2") tech("variations");
        font-weight: 100 900;
        font-display: swap;
    }
}

#[page("/")]
fn home() -> View {
    view! {
        <!DOCTYPE html>
        <html>
            <head>
                font.link(font: ORBITRON)
            </head>
            <body>
                <h1 style="font-family: 'Orbitron'">"Hello!"</h1>
            </body>
        </html>
    }
}
```

`ORBITRON.family()` gives the name, for when you'd rather not write it twice.

`font.link` also tells the browser to load the font files right away, rather than when it finds text that needs them. That is good for a font with one or two files. If a page uses only some of the files, write `font.link(font: ORBITRON, preload: false)`, and the browser loads what it needs.

### Files your app serves

Put an [`asset!`](asset.md) in `url(...)`, and the font file goes into your program. It can be a file of your own, such as `asset!("./fonts/inter-400.woff2")`, or one that is downloaded when the app is built:

```blood
const INTER: Font = font! {
    "Inter",
    @font-face {
        src: url(asset!(
            "https://cdn.jsdelivr.net/fontsource/fonts/inter@latest/latin-400-normal.woff2"
        )) format("woff2");
        font-weight: 400;
    }
}
```

The browsers of your visitors then connect to nobody else for it.

## Fontsource

[Fontsource](https://fontsource.org) is a catalog of open-source fonts. clot knows what is in it, so a name takes the place of the rules:

```blood
const ROBOTO: Font = fontsource_font!(ROBOTO)
```

That is every weight and style of Roboto, for the usual letters of the font. Browsers load the files from [jsDelivr](https://www.jsdelivr.com).

### Weights, styles and subsets

Each weight, style and subset is a file of its own, so name the ones you use. One value or a list both work:

```blood
const ROBOTO: Font = fontsource_font!(
    ROBOTO,
    weight: [400, 700],
    style: Normal,
    subset: [Latin, Cyrillic],
)
```

[`fontsource_font!`](font/fontsource/fontsource_font.md) has more about each of these.

### Serve the files yourself

With `host: Asset`, the files are downloaded when the app is built, and your app serves them:

```blood
const INTER: Font = fontsource_font!(INTER, weight: [400, 700], style: Normal, host: Asset)
```

[examples/font](../examples/font) shows both kinds of font.

## Different from Topcoat

A font needs no registration. Everything about it has to be known when the app is built, so the values in `font!` can't come from code that runs later.
