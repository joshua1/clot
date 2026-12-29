# `fontsource_font!`

`fontsource_font!` declares a font from the [Fontsource](https://fontsource.org) catalog, without its `@font-face` rules. [Fonts](../../font.md) shows how to load one in a page.

```blood
const ROBOTO: Font = fontsource_font!(ROBOTO)
```

The name of the font comes first, in capitals and with `_` for a space: `ROBOTO`, `OPEN_SANS`. If you misspell it, the build suggests the names that look like it.

After that you say which files you want. Every combination of a weight, a style and a subset is a file:

```blood
const ROBOTO: Font = fontsource_font!(
    ROBOTO,
    weight: [400, 700],
    style: Normal,
    subset: [Latin, Cyrillic],
    display: Optional,
)
```

| Argument | Value | Without it |
|---|---|---|
| `weight` | A number from 100 to 900, or a list of them | Every weight of the font |
| `style` | `Normal`, `Italic` or a list | Every style of the font |
| `subset` | Letters, such as `Latin`, `LatinExt` or `Cyrillic`, or a list | The usual subset of the font |
| `display` | `Auto`, `Block`, `Swap`, `Fallback` or `Optional`: what shows [while the font loads](../font_face.md#font-display) | `Swap` |
| `host` | `JsDelivr` or `Asset`: who serves the files | `JsDelivr` |

If the font doesn't come in a weight, style or subset you name, the build tells you so.

## Serve the files yourself

By default the browsers of your visitors load the files from [jsDelivr](https://www.jsdelivr.com). With `host: Asset` they are downloaded when the app is built, and your app serves them like any other [asset](../../asset.md):

```blood
const INTER: Font = fontsource_font!(INTER, weight: 400, style: Normal, host: Asset)
```

For a single file in a font you put together yourself, see [`fontsource_font_face!`](fontsource_font_face.md).
