# Links between pages

`link` makes a link that opens a page without loading the whole document. The browser asks the server for the next page and changes the one that is there.

```blood
#[page("/")]
fn home() -> View {
    view! { link(href: href!(about), "About") }
}

#[page("/about")]
fn about() -> View {
    view! { <h1>"About"</h1> }
}
```

[`href!`](../router/href.md) gives the address of a page. The layout needs [`runtime.script()`](../runtime.md#setup) in its `<head>`.

`link` writes a plain `<a>`, so it also works without JavaScript. For a normal page load, write `<a href=(href!(about))>` yourself.

## Load it early

A link starts loading its page when the visitor points at it for a moment, touches it or moves the focus to it. A click then uses that answer, also while it's still arriving. `prefetch` changes this:

```blood
#[page("/products")]
fn products() -> View { view! { <h1>"Products"</h1> } }

#[page("/reports")]
fn reports() -> View { view! { <h1>"Reports"</h1> } }

#[component]
fn menu() -> View {
    view! {
        <nav>
            link(href: href!(products), prefetch: .Viewport, "Products")
            link(href: href!(reports), prefetch: .Never, "Reports")
        </nav>
    }
}
```

| `prefetch` | The page is loaded |
|---|---|
| `.Intent` | as described above; this is what you get without it |
| `.Viewport` | when the link comes into view |
| `.Never` | after the click |

The browser may leave it out, for example when it's set to save data or other pages are still loading. A loaded page is used for 30 seconds.

The server renders a page that is loaded early, even when the visitor never opens it. So a page shouldn't change anything. Do that in a form's [route](../router/route.md) or in a [procedure](procedure.md).

## Your own `<a>`

`attrs` adds attributes to the link:

```blood
#[page("/products")]
fn products() -> View { view! { <h1>"Products"</h1> } }

#[component]
fn menu() -> View {
    view! { link(href: href!(products), attrs: attributes! { class="nav-link" }, "Products") }
}
```

To write the whole element yourself, put `link_attrs(...)` in it. It takes the address and when to load it:

```blood
#[page("/products")]
fn products() -> View { view! { <h1>"Products"</h1> } }

#[component]
fn product_card() -> View {
    view! {
        <a class="card" (link_attrs(href!(products), .Intent))>
            <strong>"Products"</strong>
            <span>"See what's new"</span>
        </a>
    }
}
```

## What happens on a click

- The page stays until the HTML of the next one arrives. Then the browser changes the document and its title, the address and the history.
- A [signal](../runtime.md#signals) that both pages have keeps its value, for example the one of an open menu in the layout.
- A new page starts at the top, or at the `#...` in its address. Back and forward return to where the visitor was.
- A click with Ctrl, Cmd or Shift, a download, a link to another website, a `#...` on the same page and a link for another window work as in any page.
- When the next page needs scripts that aren't loaded yet, or something is wrong with the answer, the browser loads it the normal way.

## Different from Topcoat

There is no default for a whole app or part of a page: give `prefetch` on the links that need another.
