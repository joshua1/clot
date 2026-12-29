# `iconify.include!`

`iconify.include!` gives the icons of an [Iconify](https://icon-sets.iconify.design) set names in your code. It goes outside functions:

```blood
iconify.include!("feather")

#[component]
fn goal() -> View {
    view! { <p>icon(data: feather.TARGET) " Goal"</p> }
}
```

Only the icons that you use go into your program.

## What to include

| You write | You get |
|---|---|
| `iconify.include!("feather")` | Every icon of the set, as `feather.TARGET`. One such line is enough for the whole app |
| `iconify.include!("feather:*")` | The same icons without the name of the set, as `TARGET`, in this file's namespace |
| `iconify.include!("feather:target")` | Only the constant `TARGET` |

The last two make constants for their own namespace. Write `iconify.include!(pub "feather:target")` to use them in others too.

## Names

The name of an icon in code has capitals, and `_` in place of `-`: `trash-2` is `TRASH_2`. A name that starts with a digit gets a `_` in front, so `2fa` is `_2FA`. Other names that a set has for an icon work too.

The name of a set has `_` in place of `-`: `simple-icons` is `simple_icons`.

If the set has no such icon, the build stops and suggests names that look like it. [Icons](../../icon.md#where-they-are-kept) says where clot keeps what it downloads. For one icon, there is also [`iconify_icon!`](iconify_icon.md).
