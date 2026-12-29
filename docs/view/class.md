# class!

`class!( )` makes a class list out of parts, some of which may be missing. It puts the spaces between them.

```blood
#[component]
fn save_button(is_active: bool) -> View {
    view! {
        <button class=(class!("btn", "btn-lg", "active" if is_active))>"Save"</button>
    }
}
```

For a list that never changes, write `class="btn btn-lg"`.

## What goes in it

The parts have commas between them. Each is a Blood expression, and may have a condition after it:

- `value` is always there.
- `value if condition` is there when the condition is true.
- `value if condition else other` is one or the other.

```blood
#[component]
fn choice(variant: Option<str>, enabled: bool) -> View {
    view! {
        <button
            class=(class!(
                "btn",
                variant,
                "cursor-pointer" if enabled else "opacity-50",
            ))
        >
            "Save"
        </button>
    }
}
```

A part is a `str`, an `Option` of one, or another `class!`. An empty text and `.None` add nothing. When nothing is left, there is no `class` attribute at all.

## Classes from a caller

When a component takes [attributes](attributes.md), take their class out and join it to your own. Then add the rest:

```blood
#[component]
fn panel(#[default] mut attrs: Attributes, #[default] child: Child) -> View {
    view! {
        <section class=(class!("panel", attrs.remove("class"))) (attrs)>
            (child)
        </section>
    }
}
```

## A class list with a name

A list without conditions is a `str`, so it can be a constant. A list with conditions has the type `Class`, and so has any list that is the result of a function with `-> Class`:

```blood
const BUTTON: str = class!("btn btn-lg rounded")

fn button_class(is_active: bool) -> Class { class!(BUTTON, "active" if is_active) }

#[component]
fn tab(is_active: bool) -> View {
    view! { <button class=(button_class(is_active))>"Overview"</button> }
}
```

`StaticClass` is another name for that `str`.
