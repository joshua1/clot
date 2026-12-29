# #[component]

A component is a function that gives a piece of a page, for use in the [`view!`](view.md) of others. Put `#[component]` on it and let it return a `View`:

```blood
#[component]
fn badge(label: str, is_success: bool) -> View {
    view! {
        <span class=(class!("badge", "badge-success" if is_success))>(label)</span>
    }
}
```

Its parameters are what a caller can set. Before the view there can be any Blood code, such as a query, and a component may choose between several views with `if`, or `return` one early:

```blood
#[component]
fn stock(count: u64) -> View {
    if count == 0 { return view! { <p>"Sold out"</p> } }
    let word = if count == 1 { "piece" } else { "pieces" }
    view! { <p>(count) " " (word) " left"</p> }
}
```

## Call a component

Call it in a view, with the name of each argument:

<!-- hidden
#[component]
fn badge(label: str, is_success: bool) -> View { view! { <span data-ok=(is_success)>(label)</span> } }
-->
```blood view
<header>
    badge(label: "New", is_success: true)
</header>
```

An argument that is missing, misspelled or of the wrong type is a mistake when you build.

A component of another file has the namespace of that file. With `pub` in front of `fn`, it can be called from there as `ui.badge(...)`. The short name works too, as long as only one component in the app is called that. One in the file's own namespace, or in a namespace around it, goes before the others.

## Content

A parameter called `child` of type `Child` takes what a caller puts after the arguments. With `#[default]`, a call can also go without.

```blood
#[component]
fn panel(title: str, #[default] child: Child) -> View {
    view! {
        <section class="panel">
            <h2>(title)</h2>
            <div class="panel-body">(child)</div>
        </section>
    }
}

#[component]
fn profile() -> View {
    view! {
        panel(
            title: "Profile",
            <p>"Account details"</p>
            <a href="/account">"Edit"</a>
        )
    }
}
```

`child: view! { ... }` among the arguments does the same. Other parameters can be of type `Child` too, for a component with several places to fill. Those are given by name:

```blood
#[component]
fn dialog(title: str, footer: Child, child: Child) -> View {
    view! {
        <dialog>
            <h2>(title)</h2>
            (child)
            <footer>(footer)</footer>
        </dialog>
    }
}

#[component]
fn confirm() -> View {
    view! {
        dialog(
            title: "Delete this post?",
            footer: view! { <button>"Delete"</button> },
            <p>"This can't be undone."</p>
        )
    }
}
```

The content is rendered where the component shows it. If it never does, the code in the content doesn't run.

## Arguments that may be left out

`#[default]` gives a parameter the empty value of its type when a call leaves it out: `""`, `0`, `false`, `None`, an empty list, no attributes or no content. For an enum of your own, that is the variant with `#[default]` on it. `#[default(...)]` names another value.

```blood
@derive(Copy, Eq)
pub enum Tone {
    #[default]
    Plain,
    Loud,
}

#[component]
pub fn notice(
    text: str,
    #[default] tone: Tone,
    #[default("Note")] title: str,
    #[default(80)] max_length: u64,
) -> View {
    view! {
        <aside class=(class!("notice", "loud" if tone == Tone.Loud)) data-max=(max_length)>
            <b>(title)</b> " " (text)
        </aside>
    }
}
```

To give several components the same set of parameters, see [Props](props.md).

## Parameters that change in the browser

A component can take a [signal](../runtime.md#signals), to read and change it:

```blood
#[component]
fn stepper(value: Signal<i64>) -> View {
    view! {
        <button @click=$(|_e| value.decrement())>"-"</button>
        $(value.get())
        <button @click=$(|_e| value.increment())>"+"</button>
    }
}

#[component]
fn order_form() -> View {
    let quantity = signal(1)
    view! { stepper(value: quantity) }
}
```

Or an `Expr<T>`: a value that the browser keeps up to date. The caller gives it as `$(...)`, or as a plain value when it doesn't change.

```blood
#[component]
fn drawer(open: Expr<bool>, child: Child) -> View {
    view! { <div :hidden=$(!open)>(child)</div> }
}

#[component]
fn menu() -> View {
    let open = signal(false)
    view! {
        <button @click=$(|_e| open.toggle())>"Menu"</button>
        drawer(open: $(open.get()), <p>"Settings"</p>)
    }
}
```

To take attributes and handlers from the caller, use [`Attributes`](attributes.md).

## What it needs, and what can fail

A component names the services it uses, and what it can fail with, after its return type:

```blood
pub service Quotes { fn by(author: str) -> str fails { Error }; }

#[component]
fn quote(author: str) -> View needs { Quotes } fails { Error } {
    let text = Quotes.by(author)?
    view! { <blockquote>(text)</blockquote> }
}
```

Whatever shows the component has to name them as well. So a component loads its own data, and a page only passes on what tells it which. See [context](../context.md) for services, and [errors](../router/error.md) for what happens to a failure.

## Recursive components

A component can call itself:

```blood
#[component]
fn countdown(n: u64) -> View {
    view! {
        <li>(n)</li>
        if n > 0 {
            countdown(n: n - 1)
        }
    }
}
```

## Different from Topcoat

There are no type parameters: a component is written for one type. `#[into]` isn't needed, because Blood has one type for text.
