# UI components

clot has a set of components, such as buttons, cards, dialogs and tabs, that you copy into your app. After that they are your own code, to change as you like.

They are written with `#[component]` and `view!`, and styled with Tailwind classes. Their colors come from a theme in `styles.css`.

## Set up

The components need [Tailwind CSS](tailwind.md). `clot new --ui` starts an app that has everything. In an app you already have, add a component:

```sh
clot ui add button
```

This copies the component to `src/ui/button.clot`. The first time, it also writes the theme to `styles.css`, unless that file is there already. `clot-ui.json` remembers what was copied. Keep all of these with your code.

Then load the stylesheet in your layout. The theme uses the font Geist, which you load too:

```blood
const GEIST: Font = fontsource_font!(GEIST, weight: [400, 500, 600, 700], style: Normal)

#[layout("/")]
fn layout(slot: Slot) -> View {
    view! {
        <!DOCTYPE html>
        <html>
            <head>
                font.link(font: GEIST)
                <link rel="stylesheet" href=(tailwind.stylesheet!())>
                runtime.script()
            </head>
            <body>(slot)</body>
        </html>
    }
}
```

`runtime.script()` is for components that do something in the browser, such as a dialog.

If you had a `styles.css` of your own, `clot ui add` leaves it alone, and the components have no colors yet. `clot ui theme neutral --force` puts the theme in its place, so copy your own rules back in afterwards.

## Add components

```sh
clot ui list                     # what there is, and what each one needs
clot ui add card field input     # copies these, and the components they use
```

A component that you have and changed is left as it is. `--force` replaces it.

## Use them

The components are in the namespace `ui` of your app, and you use them like your own:

<!-- file src/ui/all.clot
namespace APP.ui

@derive(Copy, Eq)
pub enum ButtonVariant { #[default] Primary, Outline, Destructive }
@derive(Copy, Eq)
pub enum ButtonSize { Sm, #[default] Md }

#[component]
pub fn button(#[default] variant: ButtonVariant, #[default] size: ButtonSize, #[default] mut attrs: Attributes, #[default] child: Child) -> View { let _ = (variant, size); view! { <button (attrs)>(child)</button> } }
#[component]
pub fn card(#[default] mut attrs: Attributes, #[default] child: Child) -> View { view! { <div (attrs)>(child)</div> } }
#[component]
pub fn card_header(#[default] mut attrs: Attributes, #[default] child: Child) -> View { view! { <div (attrs)>(child)</div> } }
#[component]
pub fn card_title(#[default] mut attrs: Attributes, #[default] child: Child) -> View { view! { <div (attrs)>(child)</div> } }
#[component]
pub fn card_description(#[default] mut attrs: Attributes, #[default] child: Child) -> View { view! { <div (attrs)>(child)</div> } }
#[component]
pub fn card_content(#[default] mut attrs: Attributes, #[default] child: Child) -> View { view! { <div (attrs)>(child)</div> } }
#[component]
pub fn card_footer(#[default] mut attrs: Attributes, #[default] child: Child) -> View { view! { <div (attrs)>(child)</div> } }
#[component]
pub fn field(#[default] mut attrs: Attributes, #[default] child: Child) -> View { view! { <div (attrs)>(child)</div> } }
#[component]
pub fn field_label(#[default] mut attrs: Attributes, #[default] child: Child) -> View { view! { <label (attrs)>(child)</label> } }
#[component]
pub fn field_description(#[default] mut attrs: Attributes, #[default] child: Child) -> View { view! { <p (attrs)>(child)</p> } }
#[component]
pub fn input(#[default] mut attrs: Attributes) -> View { view! { <input (attrs)> } }
-->
```blood
#[component]
fn sign_in() -> View {
    // Elements that refer to each other share these ids.
    let form = element_id()
    let email = element_id()
    let hint = element_id()

    view! {
        card(
            card_header(
                card_title("Sign in")
                card_description("Use your work email to continue.")
            )
            card_content(
                <form id=(form) method="post" action="/login">
                    field(
                        field_label(attrs: attributes! { for=(email) }, "Email")
                        input(
                            attrs: attributes! {
                                id=(email)
                                name="email"
                                type="email"
                                aria-describedby=(hint)
                            }
                        )
                        field_description(
                            attrs: attributes! { id=(hint) },
                            "The address of your account."
                        )
                    )
                </form>
            )
            card_footer(
                button(
                    variant: ui.ButtonVariant.Outline,
                    attrs: attributes! { class="w-full" type="submit" form=(form) },
                    "Sign in"
                )
            )
        )
    }
}
```

- **What goes inside** a component comes last: text, HTML or other components.
- **Variants and sizes** are enums, written with their namespace: `ui.ButtonVariant.Outline`.
- **More attributes** go in `attrs`. Classes are added to those the component has. When two of them set the same thing, such as two heights, the stylesheet decides which one wins, so change the component instead.

For the look of a component on another element, some files have a function that gives the classes. Here a link looks like a button:

<!-- file src/ui/variants.clot
namespace APP.ui

@derive(Copy, Eq)
pub enum ButtonVariant { Primary, Outline }
@derive(Copy, Eq)
pub enum ButtonSize { Sm, Md }
const BORDER: str = "border"
pub fn button_variants(variant: ButtonVariant, size: ButtonSize) -> Class { let _ = (variant, size); class!(BORDER) }
-->
```blood view
<a href="/login" class=(ui.button_variants(ui.ButtonVariant.Outline, ui.ButtonSize.Md))>
    "Sign in"
</a>
```

The comments in each file say what the component takes. [examples/ui](../examples/ui) shows all of them.

## The theme

`styles.css` holds the theme as CSS variables. `--background` is the color of the page, `--primary` that of the main buttons, and the comment at the top of the file lists the others. The components use them through classes such as `bg-primary`. So a new value changes the whole app.

- **Dark mode:** put the class `dark` on `<html>`, or on a part of the page. Its colors are under `.dark`.
- **Shadows** are off. To turn them on, use the values that stand in a comment beside `--shadow-xs` and `--shadow-sm`.
- **Other themes:** `clot ui theme zinc --force` writes another one. There are `neutral`, `shadcn`, `stone`, `zinc`, `mauve`, `olive`, `mist`, `taupe` and `blood`. This replaces `styles.css`, with everything you changed in it.

## Update them

The components come with the `clot` command, so a newer clot can have newer ones:

```sh
clot ui update
```

This replaces the components that you never changed. It leaves the others alone and says which they are. To take the new version of one anyway, and lose your changes, write `clot ui add button --force`. The theme isn't updated.

To remove a component, delete its file. Its line in `clot-ui.json` has to go too, or the next update brings it back.

## Different from Topcoat

There is no `clot ui init`: the first `clot ui add` does its work. Changes that both you and clot made aren't merged, and there are no registries of other people's components.
