# `font!`

`font!` declares a font: the name of its family, and a face for each file. The result is a `Font`, which you keep in a constant and load with `font.link`. [Fonts](../font.md) shows how to use it.

## Faces as CSS

After the name come one or more `@font-face` blocks. They take the name of the family from the font, so they have no `font-family`. [`font_face!`](font_face.md) lists what goes in them.

```blood
const INTER: Font = font! {
    "Inter",
    @font-face {
        src: url("/inter-400.woff2") format("woff2");
        font-weight: 400;
    }
    @font-face {
        src: url("/inter-700.woff2") format("woff2");
        font-weight: 700;
    }
}
```

## Faces in a list

A list can hold faces of both kinds: [`font_face!`](font_face.md) and [`fontsource_font_face!`](fontsource/fontsource_font_face.md). This suits a font with one file from the catalog and one of your own:

```blood
const INTER: Font = font!("Inter", [
    fontsource_font_face!(INTER, weight: 400, style: Normal),
    font_face! {
        font-family: "Inter";
        src: url("/inter-heavy.woff2") format("woff2");
        font-weight: 900;
    },
])
```

Here each face has a family of its own, which has to be the name of the font.

## What it gives

- `INTER.family()` is the name, for `font-family` in CSS.
- `(INTER)` in an attribute is the address of the stylesheet. `font.link(font: INTER)` writes the tag for you.

clot makes the stylesheet when the app is built, and its address changes when the font does. So browsers can keep it, as they do with an [`asset!`](../asset.md).
