# Views

A view is a piece of HTML with Blood in it. Pages, layouts and components all return one.

```blood
#[component]
fn greeting(name: str) -> View {
    view! { <h1 class="title">"Hello, " (name) "!"</h1> }
}

#[page("/")]
fn home() -> View {
    view! {
        <main>
            greeting(name: "Ada")
            for topic in ["Views", "Components"] { <p>(topic)</p> }
        </main>
    }
}
```

What stands in brackets or `$(...)` is made safe for HTML, so text from a visitor can't add tags or scripts.

Start with these two:

- [Writing views](view/view.md): elements, text, values, `if`, `for` and `match`, and HTML strings.
- [Components](view/component.md): your own building blocks, with [parameters](view/props.md) that can have a default.

Then, when you need them:

- [Attributes](view/attributes.md): pass attributes on with `attributes!`.
- [Classes](view/class.md): put classes together with `class!`. For a list that never changes, `class="..."` is enough.
- [Later parts of a page](view/live.md): `suspense` for what is slow, `error_boundary` for what can fail, and `live!` for what goes on changing.
- [Interactive pages](runtime.md): what reacts in the browser.
