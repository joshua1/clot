# `font_face!`

`font_face!` is one `@font-face` rule, in the words of CSS. It goes in the list of a [`font!`](font.md):

```blood
const INTER: Font = font!("Inter", [
    font_face! {
        font-family: "Inter";
        src: url("/fonts/inter.woff2") format("woff2");
        font-weight: 400;
    },
])
```

The `@font-face { ... }` blocks of `font!` take the same lines, without `font-family`. A line is `name: value;`, and the order is up to you. `src` always has to be there, and so does `font-family` in a `font_face!`.

clot checks the values when it builds the app. A weight that is too high or a format that doesn't exist is reported where you wrote it.

## `font-family`

The name of the font, as text: `font-family: "Inter";`. More on [MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/@font-face/font-family).

## `src`

Where the font comes from. The browser takes the first source it can use:

```blood
const INTER: Font = font! {
    "Inter",
    @font-face {
        src: local("Inter"), url("/fonts/inter.woff2") format("woff2") tech("variations");
    }
}
```

- `local("Inter")` is a font on the visitor's computer.
- `url("...")` is a file to download. An [`asset!`](../asset.md) can stand in place of the text: `url(asset!("./inter.woff2"))`.
- `format("...")` and `tech("...")` say what kind of file it is, so a browser skips what it can't read. The formats are `woff2`, `woff`, `truetype`, `opentype`, `collection`, `embedded-opentype` and `svg`.

More on [MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/@font-face/src).

## `font-weight`

A number from 100 to 900, `normal` for 400 or `bold` for 700. A variable font has a range, such as `100 900`:

```blood
const INTER: Font = font! {
    "Inter",
    @font-face {
        src: url("/fonts/inter.woff2") format("woff2");
        font-weight: 100 900;
    }
}
```

More on [MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/@font-face/font-weight).

## `font-style`

`normal`, `italic` or `oblique`. After `oblique` you can say the angle, or two angles for a variable font. They go from `-90deg` to `90deg`:

```blood
const INTER: Font = font! {
    "Inter",
    @font-face {
        src: url("/fonts/inter-slanted.woff2") format("woff2");
        font-style: oblique 0deg 12deg;
    }
}
```

More on [MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/@font-face/font-style).

## `font-display`

What the page shows while the font loads: `auto`, `block`, `swap`, `fallback` or `optional`. With `swap`, visitors can read the text in another font until this one is there. More on [MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/@font-face/font-display).

## `unicode-range`

The letters that this file has. The browser downloads it only when the page uses one of them:

```blood
const INTER: Font = font! {
    "Inter",
    @font-face {
        src: url("/fonts/inter-latin.woff2") format("woff2");
        unicode-range: U+0000-00FF, U+0131, U+20??;
    }
}
```

`U+0131` is one letter, `U+0000-00FF` a range, and in `U+20??` each `?` stands for any digit. More on [MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/@font-face/unicode-range).

## Different from Topcoat

The values are always written out. An expression can't stand in their place, because clot writes the stylesheet when the app is built.
