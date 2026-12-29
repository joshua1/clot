# htmx

[htmx](https://htmx.org) changes parts of a page with HTML from the server. Attributes such as `hx-get` say what to ask for, and where the answer goes. The package `htmx` reads what htmx says about a request, and tells it what to do with an answer:

```sh
clot add htmx
```

`clot new --interaction htmx` starts an app with it.

## Load htmx

htmx itself is a script in your layout. As an [asset](asset.md), your app serves it:

```blood
#[layout("/")]
fn root(slot: Slot) -> View {
    view! {
        <!DOCTYPE html>
        <html>
            <head>
                <script src=(asset!("https://cdn.jsdelivr.net/npm/htmx.org@2.0.10/dist/htmx.min.js"))></script>
            </head>
            <body>(slot)</body>
        </html>
    }
}
```

## Answer with a part of a page

A [route](router/route.md) can answer with a `View`, which htmx puts in the page:

```blood
#[page("/")]
fn home() -> View {
    view! {
        <ul id="items"></ul>
        <button hx-post=(href!(add)) hx-target="#items" hx-swap="beforeend">"Add"</button>
    }
}

#[route(POST "/items")]
fn add() -> View {
    view! { <li>"A new item"</li> }
}
```

## What a request says

`htmx.hx_request(req)` tells the requests of htmx from the others. Here a page has its layout around it only when a browser asks for the whole page:

```blood
#[layout("/")]
fn root(req: Request, slot: Slot) -> View {
    view! {
        if htmx.hx_request(req) {
            (slot)
        } else {
            <!DOCTYPE html>
            <html>
                <body>
                    <nav>"The menu"</nav>
                    <main>(slot)</main>
                </body>
            </html>
        }
    }
}
```

If a cache stands between your app and its visitors, let a [layer](router/layer.md) add `Vary: HX-Request` to such answers, because one address now has two.

There is a function for each [header that htmx sends](https://htmx.org/reference/#request_headers):

| Function | What it gives |
|---|---|
| `hx_request` | Whether htmx makes the request |
| `hx_boosted` | Whether it comes from a link or form under `hx-boost` |
| `hx_history_restore_request` | Whether htmx wants back a page that left its history cache |
| `hx_current_url` | The address the browser shows |
| `hx_target` | The `id` of the element that the answer is for |
| `hx_trigger`, `hx_trigger_name` | The `id` and the `name` of the element that asks |
| `hx_prompt` | What the visitor typed in an `hx-prompt` |

The last five give an `Option<str>`.

## Tell htmx what to do

Put these in front of the answer, in brackets. This one goes to another element than the page says:

```blood
#[route(POST "/save")]
fn save() -> (htmx.HxRetarget, htmx.HxReswap, View) {
    (
        htmx.HxRetarget("#status"),
        htmx.HxReswap(.InnerHtml),
        view! { <div>"Saved!"</div> },
    )
}
```

| Type | What htmx does |
|---|---|
| `HxRetarget("#status")` | Puts the answer in this element |
| `HxReswap(.InnerHtml)` | Swaps it in this way |
| `HxReselect(".item")` | Takes only this part of the answer |
| `HxPushUrl("/items")` | Shows this address, as a new step in the history |
| `HxReplaceUrl("/items")` | Shows this address in place of the current one |
| `HxRedirect("/login")` | Goes to another page |
| `HxRefresh(true)` | Loads the whole page again |
| `HxLocation.new("/home").target("#main")` | Gets another page and swaps that in |

`HxPushUrl.prevent()` and `HxReplaceUrl.prevent()` leave the address alone, whatever the page's attributes say.

### Events

`HxResponseTrigger` sets off events in the browser, which other elements can wait for with `hx-trigger="item-saved from:body"`. An event can bring data along:

```blood
#[route(POST "/items")]
fn add() -> (htmx.HxResponseTrigger, View) {
    (htmx.HxResponseTrigger.receive(["item-saved"]), view! { <li>"A new item"</li> })
}

#[route(DELETE "/items/{id}")]
fn remove(id: u64) -> (htmx.HxResponseTrigger, View) {
    (htmx.HxResponseTrigger.after_swap([htmx.HxEvent.with_data("show-toast", "Item $id is gone")]), view! {})
}
```

`receive` does it as soon as the answer is there, `after_swap` once it's in the page, and `after_settle` once the page has settled.

## The names of the headers

For a header that you want to read or set yourself, there are constants such as `htmx.HX_REQUEST` and `htmx.HX_TRIGGER`.

[examples/htmx](../examples/htmx) is a counter made with htmx.
