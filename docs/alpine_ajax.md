# Alpine AJAX

[Alpine AJAX](https://alpine-ajax.js.org) changes parts of a page with HTML from the server. `x-target` on a form or link says which elements an answer replaces. Without JavaScript, the same form or link works as an ordinary one. The package `alpine_ajax` reads what Alpine AJAX says about a request:

```sh
clot add alpine_ajax
```

`clot new --interaction alpine-ajax` starts an app with it.

## Load Alpine AJAX

Load the plugin before Alpine itself. Both need `defer`, so they start when the page is there:

```blood
#[layout("/")]
fn root(slot: Slot) -> View {
    view! {
        <!DOCTYPE html>
        <html>
            <head>
                <script defer="" src="https://cdn.jsdelivr.net/npm/@imacrayon/alpine-ajax@0.12.4/dist/cdn.min.js"></script>
                <script defer="" src="https://cdn.jsdelivr.net/npm/alpinejs@3.15.0/dist/cdn.min.js"></script>
            </head>
            <body>(slot)</body>
        </html>
    }
}
```

To serve them from your app, put each address in an [`asset!`](asset.md).

## What a request says

`alpine_ajax.ajax_request(req)` tells the requests of Alpine AJAX from the others. A route can then answer with the element alone, or send a browser without JavaScript back to the page:

```blood
#[page("/")]
fn home() -> View {
    view! {
        <p>"Count: " <span id="count">"0"</span></p>
        <form method="post" action=(href!(increment)) x-target="count">
            <button type="submit">"Add one"</button>
        </form>
    }
}

#[route(POST "/increment")]
fn increment(req: Request) -> Response {
    if alpine_ajax.ajax_request(req) {
        return clotweb.respond(view! { <span id="count">"1"</span> })
    }
    clotweb.respond(see_other(href!(home)))
}
```

A layout can use it to leave out the document around the page:

```blood
#[layout("/")]
fn root(req: Request, slot: Slot) -> View {
    view! {
        if alpine_ajax.ajax_request(req) {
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

`alpine_ajax.ajax_targets(req)` lists the ids of the elements that the answer is for. `alpine_ajax.ajax_target(req, "count")` says whether one of them is among those.

## Messages with `x-sync`

An element with `x-sync` changes whenever an answer has an element with its `id`, also when the form doesn't name it, and also when the answer is an error. That suits a place for messages:

```html
<div id="alert" x-sync role="status"></div>

<form
    id="comment_form"
    x-target="comment_form comments"
    x-target.422="comment_form"
    method="post"
    action="/comments"
>
    <textarea name="body"></textarea>
    <button type="submit">Post</button>
</form>
```

`x-target` counts for answers that went well. `x-target.422` names the elements for an answer with the status 422, so a comment that isn't accepted leaves the list alone. The route answers with one or the other:

```blood
@derive(http.Query)
struct NewComment { body: str }

#[component]
fn comment_form(body: str, message: str) -> View {
    view! {
        <form
            id="comment_form"
            x-target="comment_form comments"
            x-target.422="comment_form"
            method="post"
            action=(href!(create_comment))
        >
            <textarea name="body">(body)</textarea>
            <button type="submit">"Post"</button>
        </form>
        <div id="alert" x-sync="" role="status">(message)</div>
    }
}

#[route(POST "/comments")]
fn create_comment(Form(input): Form<NewComment>) -> (StatusCode, View) {
    if input.body.trim().is_empty() {
        return (
            StatusCode.UNPROCESSABLE_ENTITY,
            view! { comment_form(body: input.body, message: "Write something first.") },
        )
    }
    // Keep the comment here.
    let shown = view! {
        comment_form(body: "", message: "Thank you!")
        <ul id="comments"><li>(input.body)</li></ul>
    }
    (StatusCode.OK, shown)
}
```

For a header that you want to read yourself, there are the constants `alpine_ajax.X_ALPINE_REQUEST` and `alpine_ajax.X_ALPINE_TARGET`.

[examples/alpine-ajax](../examples/alpine-ajax) is a counter that also works without JavaScript.
