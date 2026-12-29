# Tailwind CSS

[Tailwind CSS](https://tailwindcss.com) makes a stylesheet from the classes in your pages, such as `flex` and `text-center`. clot runs it for you when it builds the app. You don't need Node.

## Set up

Link the stylesheet in your layout:

```blood
#[layout("/")]
fn layout(slot: Slot) -> View {
    view! {
        <!DOCTYPE html>
        <html>
            <head>
                <link rel="stylesheet" href=(tailwind.stylesheet!())>
            </head>
            <body class="mx-auto max-w-2xl p-8">
                (slot)
            </body>
        </html>
    }
}
```

That's all. `tailwind.stylesheet!()` gives the address of the stylesheet, which is part of your program like any other [asset](asset.md). `clot dev` makes it again when a page changes.

`clot new --tailwind` starts an app that has this already.

## Which classes it finds

Tailwind reads your files as text and looks for whole class names. It finds them in `view!`, in `class!` and in any other text in your code. It can't find a name that is put together when the program runs:

```blood
#[component]
fn status(ok: bool) -> View {
    // Tailwind finds both of these. It wouldn't find "text-${color}-600".
    let color = if ok { "text-green-600" } else { "text-red-600" }
    view! { <p class=(color)>"Status"</p> }
}
```

Without a `styles.css`, it looks in the folder `src`. With one, it looks in the whole folder of the app, apart from what `.gitignore` names and what clot made itself.

## Your own CSS

To set colors and fonts, or to add CSS of your own, make a file `styles.css` beside `package.blood`. clot gives it to Tailwind, so it starts with an import:

```css
@import "tailwindcss";

@theme {
  --font-sans: Inter, sans-serif;
}

a {
  text-decoration: underline;
}
```

The file can also say where to look for classes:

```css
@import "tailwindcss" source(none);

@source "./src/**/*.clot";
```

Without Tailwind, a plain stylesheet is an asset: `<link rel="stylesheet" href=(asset!("styles.css"))>`.

## Tailwind's program

The first build downloads Tailwind's own program, version 4.3.2, and checks that it's the file clot expects. It's kept in `~/.cache/clot` for all your apps.

To use another version, or on a computer that Tailwind has no download for, set `CLOT_TAILWIND` to the path of the program:

```sh
CLOT_TAILWIND=/usr/local/bin/tailwindcss clot build
```

[examples/tailwind](../examples/tailwind) is a page styled this way.
