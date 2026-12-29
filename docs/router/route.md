# API routes

`#[route]` makes a function answer requests with something other than a page, such as JSON.

```blood
#[route(GET "/api/health")]
fn health() -> str { "ok" }
```

A route has no layouts around it. [Layers](layer.md) do go around it.

## Methods

A route starts with its method:

- One: `GET`, `POST`, `PUT`, `DELETE`, `PATCH`, `OPTIONS` or `HEAD`. A `GET` route also answers `HEAD`.
- Several: `[PUT, PATCH]`.
- `*` for every method that nothing else answers at that address.

```blood
@derive(std.Json)
struct Note { id: u64, text: str }

#[route(GET "/api/notes/{id}")]
fn note(id: u64) -> Json<Note> { Json(Note { id, text: "Milk" }) }

#[route([PUT, PATCH] "/api/notes/{id}")]
fn change_note(id: u64, text: str) -> str { "note $id is now $text" }

#[route(* "/api/notes/{id}")]
fn other_note(id: u64) -> (StatusCode, str) { (StatusCode.NOT_IMPLEMENTED, "note $id stays as it is") }
```

A [page](page.md) answers `GET` at its address, so a route there can have the other methods, such as the `POST` of its form. When two functions answer the same method at the same address, the app doesn't compile.

A request with a method that nothing takes is answered with `405 Method Not Allowed`, and an `Allow` header with the ones that work.

## The address

An address that starts with `/` is the whole address. See [path syntax](../router.md#path-syntax).

With [module routing](module.md), leave it out. In `src/app/api/health.clot`, this is `GET /api/health`:

<!-- hidden
module_router!()
-->
```blood
#[route(GET)]
fn health() -> str { "ok" }
```

An address that starts with `./` continues that of the file. In `src/app/api.clot`, this is `GET /api/health` too:

<!-- hidden
module_router!()
-->
```blood
#[route(GET "./health")]
fn health() -> str { "ok" }
```

## Parameters

The parameters say what the route takes from the request: parts of the address by their name, a [`#[query_params]`](query_params.md) struct, a body such as `Json(x): Json<T>`, or `req: Request` for the request itself. There can be several, in any order.

```blood
@derive(std.Json)
struct NewUser { name: str }

@derive(std.Json)
struct User { name: str, team: str }

#[route(POST "/api/teams/{team}/users")]
fn create_user(team: str, Json(input): Json<NewUser>) -> (StatusCode, Json<User>) fails { Error } {
    if input.name.is_empty() { fail bad_request("a user needs a name") }
    (StatusCode.CREATED, Json(User { name: input.name, team: team.clone() }))
}
```

[Request and response bodies](content.md) lists every type a route can take and return, and how to write your own.

## The answer

What the function returns becomes the answer. A value in front of the body sets the status or headers, as above. A route that returns nothing answers with an empty 200.

A route that can go wrong says `fails { Error }`, and answers with that error: see [errors](error.md). Redirects are errors too, so a route that always sends the browser on can return one:

```blood
#[page("/posts")]
fn posts() -> View { view! { <h1>"Posts"</h1> } }

#[route(POST "/posts")]
fn publish() -> Error {
    // Save the post, then show the list.
    see_other(href!(posts))
}
```

## Settings of one route

`with(...)` after the address changes how the route is served:

| Setting | What it does |
|---|---|
| `with(BodyLimit.max(8 * 1024 * 1024))` | Takes a [body](content.md#the-body-limit) of up to 8 MB, instead of 2 |
| `with(OriginPolicy.trust_origins(["https://shop.example"]))` | Takes requests that [another website](../router.md#requests-from-other-websites) had a browser send |
| `with(WebSocketUpgrade.protocols(["chat"]))` | Names the subprotocols of a [WebSocket](content/websocket.md) |
| `with(openapi.Operation.new()...)` | Describes the route for [OpenAPI](../openapi.md) |

Separate several with commas: `#[route(POST "/upload", with(BodyLimit.max(100)), with(OriginPolicy.dangerous_disable()))]`.

The example [routes](../../examples/routes) has a route of each kind.
