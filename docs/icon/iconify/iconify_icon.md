# `iconify_icon!`

`iconify_icon!` gives one icon of an [Iconify](https://icon-sets.iconify.design) set as an `IconData`. Write the set and the icon, with a colon in between:

```blood
const CHECK: IconData = iconify_icon!("lucide:check")

#[component]
fn done() -> View {
    view! {
        <p>icon(data: CHECK) " Saved"</p>
        <p>icon(data: iconify_icon!("lucide:sun")) " Light"</p>
    }
}
```

The name has to be text in quotes, because the icon is fetched when the app is built. It can also be another name that the set has for the icon.

An icon that doesn't exist stops the build, which suggests names that look like it. Icons that a set makes by turning or mirroring another one can't be used, and the build says so.

[Icons](../../icon.md#where-they-are-kept) says where clot keeps what it downloads. To use many icons of one set, [`iconify.include!`](include.md) is shorter.
