# `fontsource_font_face!`

`fontsource_font_face!` is one face from the [Fontsource](https://fontsource.org) catalog. It goes in the list of a [`font!`](../font.md). For a whole font from the catalog, [`fontsource_font!`](fontsource_font.md) is shorter.

```blood
const ROBOTO: Font = font!("Roboto", [
    fontsource_font_face!(ROBOTO, weight: 400, style: Normal),
    fontsource_font_face!(
        ROBOTO,
        weight: 700,
        style: Italic,
        subset: Cyrillic,
        display: Optional,
    ),
])
```

The name of the font comes first, in capitals. Then come the arguments, in any order, each with one value:

| Argument | Value |
|---|---|
| `weight` | One of the weights of the font. It has to be there |
| `style` | `Normal` or `Italic`. It has to be there |
| `subset` | The letters, such as `Latin` or `Cyrillic`. Otherwise the usual ones of the font |
| `display` | `Auto`, `Block`, `Swap`, `Fallback` or `Optional`. Otherwise `Swap` |
| `host` | `JsDelivr`, or `Asset` to have [your app serve the file](fontsource_font.md#serve-the-files-yourself). Otherwise `JsDelivr` |

The name in `font!` is the one that people read, such as `"Roboto"` or `"Open Sans"`. If the face belongs to another font, the build says which.
