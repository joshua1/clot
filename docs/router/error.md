# Errors

A function that can go wrong says `fails { Error }`. It ends with an answer such as a 404 or a redirect when it writes `fail` with one of clot's errors.

```blood
#[page("/posts/{id}")]
fn post(id: u64) -> View fails { Error } {
    if id > 100 { fail not_found() }
    view! { <h1>"Post " (id)</h1> }
}
```

This works in pages, layouts, components, routes and layers, and in the functions they call. `?` passes an error on to the caller: `let post = find_post(id)?`.

## The errors

| Write | Answer |
|---|---|
| `bad_request("a post needs a title")` | 400, with that text. Visitors see it, so write it for them |
| `unauthorized()` | 401 |
| `forbidden()` | 403 |
| `not_found()` | 404 |
| `too_many_requests(30)` | 429. The visitor can try again after 30 seconds |
| `internal_server_error()` | 500 |
| `service_unavailable(30)` | 503, with the same |
| `see_other(href!(posts))` | 303: go there with a `GET`, as after a form |
| `redirect("/login")` | 307: go there with the same method |
| `redirect_permanent("/new")` | 308: the same, for good |
| `rewrite(href!(posts))` | What another address of the app answers. See [rewrites](#rewrites) |

For any other status, make an `Error` yourself: `fail Error { status: StatusCode.CONFLICT, message: "this name is taken" }`.

clot uses the same errors. An address that nothing answers is a 404, and one that takes other methods a 405. A value or body that doesn't fit is a 400, and a body that is too large a 413.

## When something is missing

`??` gives another value when an `Option` is `None` or a call fails. With `fail` after it, the function ends there:

<!-- hidden
struct Post { title: str }
pub service Posts { fn find(id: u64) -> Option<Post>; }
-->
```blood
#[page("/posts/{id}")]
fn post(id: u64) -> View needs { Posts } fails { Error } {
    let post = Posts.find(id) ?? fail not_found()
    view! { <h1>(post.title)</h1> }
}

#[route(GET "/double/{text}")]
fn double(text: str) -> str fails { Error } {
    let n = std.num.parse_u64(text) ?? fail bad_request("this isn't a number")
    "${n * 2}"
}
```

`catch` tells several failures of a call apart. See [the database](../database.md) for an example.

For values from the address and the query, the parameter can name its error: see [path parameters](path_param.md#when-a-value-doesnt-fit) and [query parameters](query_params.md#when-a-query-doesnt-fit).

## Catching an error

An `error_boundary` shows something else when what is in it fails. Around the slot of a layout, it gives every page your own error page:

```blood
#[layout("/")]
fn root_layout(slot: Slot) -> View fails { Error } {
    view! {
        <html>
            <body>
                error_boundary(
                    fallback: |error| {
                        let heading = match error.status.code {
                            404 => "Page not found"
                            403 => "Access denied"
                            // Pass any other error on.
                            _ => fail error
                        }
                        view! {
                            (error.status)
                            <h1>(heading)</h1>
                        }
                    },
                    (slot)
                )
            </body>
        </html>
    }
}
```

- `error` has a `status` and a `message`. `(error.status)` in the view keeps the status of the answer. Without it the page would be a 200.
- `fail error` passes the error on to the next boundary, or to the visitor.
- What the page had written until it failed isn't shown.
- Redirects and rewrites are errors too, so a boundary gets them as well. Pass on what you don't know, as above, or visitors stay where they are.

A boundary can go around any part of a view, not only the slot. It also catches a [`suspense`](../view/live.md#suspense) that fails after the page was sent. The fallback can only use `error` then, and the compiler says so when it uses more.

An address that nothing answers has no layout, so no boundary sees it. [`not_found!()`](not_found.md) changes that.

## Rewrites

A rewrite answers with another address of the app. The browser keeps the address it asked for, and sends no second request.

```blood
#[page("/dashboard")]
fn dashboard(req: Request) -> View fails { Error } {
    if (req.header("cookie") ?? "").contains("beta=1") { fail rewrite(href!(new_dashboard)) }
    view! { <h1>"Dashboard"</h1> }
}

#[page("/dashboard-beta")]
fn new_dashboard() -> View { view! { <h1>"The new dashboard"</h1> } }
```

The other page gets the request as if it had been for its own address, with the same method, headers and body. Its layers and layouts run, and the first page's status, headers and cookies are dropped. The address can have a query: `rewrite(href!(posts).with("page", "2"))`.

`.method(.Get)` changes the method, and leaves the body behind. `.with(...)` hands a value to the page. Together they show a form again after it was sent:

```blood
/// What the page is shown again with.
@derive(std.Json)
struct Saved { name: str }

@derive(http.Query)
struct Settings { name: str }

#[page("/settings")]
fn settings() -> View needs { Context<Option<Saved>> } {
    let saved = try_context<Saved>()
    view! {
        if saved is .Some(s) { <p>"Saved as " (s.name)</p> }
        <form method="post"><input name="name"><button>"Save"</button></form>
    }
}

#[route(POST "/settings")]
fn save(Form(input): Form<Settings>) fails { Error } {
    fail rewrite(href!(settings)).method(.Get).with(Saved { name: input.name })
}
```

The type of the value needs `@derive(std.Json)`, and the page asks for it as [context](../context.md) that may be missing. Several values of different types can go along. A visitor can't send such a value.

The value only reaches the page that the rewrite leads to. If that page rewrites again, hand it on again.

A rewrite that comes back to an address it was at, with the same method, ends in a 500, and so does a chain of more than 8. The terminal says which addresses they were.

## Everything else that fails

A function can also fail with other types, such as those of a database: `fails { Error, sql.Error }`. The visitor then gets a 500 that says no more than "internal server error". The terminal says where it was, and what:

```text
clot: the page /posts failed: sql.Error.Busy
```

For a type of your own, or when a function can fail with several other types, the terminal only shows the names of the types.

`fail clotweb.broken("the shop is offline")` is a 500 with a reason of your own. That text is for the terminal too, and visitors don't see it.

A crash is something else. An index out of range, for example, ends the program, so have [something start it again](../going_live.md).

The example [error](../../examples/error) has an error page, a page for every other address, and a rewrite.
