# attributes!

`attributes! { }` makes a set of attributes apart from the element that shows them. Its type is `Attributes`. Put it in a tag with `(attrs)`:

```blood
#[component]
fn save_button() -> View {
    let attrs = attributes! {
        class="button"
        type="submit"
        aria-label="Save changes"
    }
    view! { <button (attrs)>"Save"</button> }
}
```

## What goes in it

The same as in a tag of a [`view!`](view.md): values, bound attributes and handlers, and `if`, `for`, `match` and `let` around them.

```blood
#[component]
fn fancy_button(id: str, extra: Vec<(str, str)>) -> View {
    let pressed = signal(false)
    let attrs = attributes! {
        class="button"
        id=(id)
        :aria-pressed=$(if pressed.get() { "true" } else { "false" })
        @click=$(|_e| pressed.toggle())

        if id == "submit" {
            type="submit"
        } else {
            type="button"
        }

        for (name, value) in extra {
            (name)=(value)
        }
    }
    view! { <button (attrs)>"Press"</button> }
}
```

`(other)` in it takes over the attributes of another set.

## Change a set

```blood
#[component]
fn loader(#[default] mut attrs: Attributes) -> View {
    if !attrs.contains_key("role") { attrs.insert("role", "status") }
    attrs.insert("aria-busy", "true")
    let id = attrs.remove("id")
    view! { <div (attrs)><span id=(id)>"Loading..."</span></div> }
}
```

- `insert` adds an attribute, or replaces the one with that name.
- `remove` takes one out and gives its value, or `.None` when it wasn't there.
- `contains_key` says whether it's there.

A set has each name once. In a tag, the last one with a name wins, so `<div class="a" (attrs)>` uses the class in `attrs` if there is one, and `<div (attrs) class="a">` always `a`.

An attribute that is given and absent, such as `disabled=(false)`, is remembered as well: it removes a `disabled` that came before it in the tag.

## Take attributes from a caller

A component with an `Attributes` parameter lets its callers add to one of its elements:

```blood
#[component]
fn panel(#[default] attrs: Attributes, child: Child) -> View {
    view! { <section (attrs)>(child)</section> }
}

#[component]
fn settings() -> View {
    view! {
        panel(
            attrs: attributes! {
                class="panel"
                data-panel="account"
            },
            <p>"Account settings"</p>
        )
    }
}
```

To join the caller's classes to those of the component, see [`class!`](class.md#classes-from-a-caller).
