# Icons

clot writes icons into the page as `<svg>` elements. They are as large as the text around them and take its color, and the browser needs no extra request for them.

## Show an icon

An icon is an `IconData`: a view box, and what goes inside the `<svg>`. Declare one as a constant, and show it with the `icon` component:

```blood
const TRASH: IconData = IconData.unescaped_unchecked(
    ViewBox.new(0.0, 0.0, 24.0, 24.0),
    r#"<path fill="currentColor" d="M19,4H15.5L14.5,3H9.5L8.5,4H5V6H19V4M6,19A2,2 0 0,0 8,21H16A2,2 0 0,0 18,19V7H6V19Z"/>"#,
)

#[page("/")]
fn home() -> View {
    view! {
        <p>"Move to " icon(data: TRASH, label: "trash")</p>
        <button>icon(data: TRASH, size: 48) " Delete"</button>
    }
}
```

`currentColor` in the icon is what gives it the color of the text. The SVG goes into the page as it is, so never build one from what a visitor sent.

| Argument | What it is | Without it |
|---|---|---|
| `data` | The icon | It has to be there |
| `size` | Its width and height: a number of pixels, or a `Length` such as `Length.rem(1.5)` | `1em`, the size of the text |
| `label` | What it means, for people who can't see it | The icon is hidden from screen readers |
| `attrs` | More attributes for the `<svg>`, from `attributes!` | None |

Give an icon a `label` when it stands alone. The one in the button above has none, because the text beside it says the same.

## Iconify

[Iconify](https://icon-sets.iconify.design) has more than a hundred sets of open-source icons, all in one format. [`iconify_icon!`](icon/iconify/iconify_icon.md) takes one of them by name:

```blood view
<button>icon(data: iconify_icon!("lucide:check")) " Done"</button>
```

For several icons of a set, name the set once with [`iconify.include!`](icon/iconify/include.md):

```blood
iconify.include!("feather")

#[component]
fn actions() -> View {
    view! {
        <button>icon(data: feather.EDIT, label: "Edit")</button>
        <button>icon(data: feather.TRASH_2, label: "Delete")</button>
    }
}
```

An icon that doesn't exist stops the build, which suggests names that look like it.

### Where they are kept

The first time you use an icon, the build downloads its set. It writes the icons you use to `icons.json`, beside `package.blood`. Keep that file with your code: later builds take the icons from there, need no network for them, and always give the same ones.

A set of your own, or a fixed version of one, goes in `icons/NAME.json`, in the format of Iconify. clot then reads that file and downloads nothing.

[examples/icon](../examples/icon) shows icons in text of different sizes and colors.
