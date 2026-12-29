# OpenAPI

An [OpenAPI](https://www.openapis.org) document describes an HTTP API, so that other tools can show it or make clients from it. clot makes the document from your routes and types. You add what the code doesn't say.

```sh
clot add openapi
```

## Describe a route

Give a [route](router/route.md) an `openapi.Operation` in `with(...)`, and derive `openapi.JsonSchema` for the types that it takes and gives:

```blood
@derive(std.Json, openapi.JsonSchema)
pub struct CreateUser {
    /// The name to show for the user.
    pub name: str
}

@derive(std.Json, openapi.JsonSchema)
pub struct User { pub id: u64, pub name: str }

#[route(POST "/api/users", with(
    openapi.Operation.new()
        .summary("Create a user")
        .request<Json<CreateUser>>()
        .response_with<Json<User>>(StatusCode.CREATED, "The new user.")
        .response(StatusCode.CONFLICT, "The name is taken.")
))]
fn create_user(Json(input): Json<CreateUser>) -> (StatusCode, Json<User>) {
    (StatusCode.CREATED, Json(User { id: 1, name: input.name }))
}
```

- The address, the methods and the parts of the address come from the route.
- `request` is the body it takes, and `response_with` an answer with a body. `response` is an answer without one.
- Comments with `///` on types and fields become descriptions.

clot doesn't check that the operation says what the function does. Change both together.

`description` is a longer text, and `operation_id` the name that generated clients use. `deprecated(true)` says that clients should stop using the route.

## Serve the document

A route can answer with the document:

```blood
#[route(GET "/openapi.json")]
fn spec() -> openapi.Document fails { Error } {
    openapi.OpenApi.new("Acme API", "1.0.0")
        .description("Everything you need for tea.")
        .server("https://api.example.com")
        .generate(openapi.router())?
}
```

`openapi.router()` is the list of your app's routes. Only those with an `Operation` are in the document, so this route itself isn't.

When routes contradict each other or the settings, the answer is a 500, and the terminal says why. That happens when two routes have the same `operation_id`, for example, or when one asks for a way to sign in that isn't described.

To write the document to a file instead, call `.to_json_pretty()` on it.

## For several routes at once

An `Operation` on a [layer](router/layer.md) counts for every route below it, and puts them all in the document. `hidden(true)` leaves one out:

```blood
#[layer("/api", with(
    openapi.Operation.new()
        .tag("api")
        .response(StatusCode.UNAUTHORIZED, "The token is missing or wrong.")
))]
fn api(req: Request, next: Next) -> Response fails { Error } {
    next.run(req)?
}

// In the document, with the tag and the 401 of the layer.
#[route(GET "/api/health")]
fn health() -> str { "ok" }

#[route(GET "/api/debug", with(openapi.Operation.new().hidden(true)))]
fn debug() -> str { "debug" }
```

What a route says itself goes before what its layers say. Tags, parameters and answers are added up. When a route describes the same parameter or status as its layer, its own one counts.

To say something about every route of the app, give it to the document: `openapi.OpenApi.new(...).with(openapi.Operation.new()...)`. Then every route is in it.

## Parameters

The parts of an address are in the document as text. An `openapi.Parameter` says more about one:

```blood
#[route(GET "/users/{user_id}", with(
    openapi.Operation.new()
        .parameter(
            openapi.Parameter.path("user_id")
                .schema<u64>()
                .description("The ID of the user.")
        )
))]
fn user(user_id: u64) -> str { "User $user_id" }
```

`Parameter.query`, `Parameter.header` and `Parameter.cookie` describe other values. Those may be missing, unless you add `.required(true)`.

For a [`#[query_params]`](router/query_params.md) struct, derive `openapi.JsonSchema` and pass it to `query`. Each field is a parameter then, and an `Option` one may be missing:

```blood
#[query_params]
@derive(openapi.JsonSchema)
pub struct PostsQuery {
    /// The text to search for.
    pub q: str
    /// The page to show, starting at 1.
    pub page: Option<u32>
}

#[route(GET "/posts", with(openapi.Operation.new().query<PostsQuery>()))]
fn posts(filter: PostsQuery) -> str { "Posts about ${filter.q}" }
```

## Bodies

`Json<T>` and `Form<T>` can be described when `T` has `openapi.JsonSchema`, and `str` is plain text. `Option<Json<T>>` in `request` says that a client may leave out the body.

For a body of your own, implement `openapi.Content`:

```blood
pub struct Csv { pub text: str }

impl openapi.Content for Csv {
    fn media_type() -> str { "text/csv" }
    fn required() -> bool { true }
    fn schema(mut g: openapi.SchemaGenerator) -> openapi.Schema { let _ = g; openapi.Schema.of_type("string") }
}
```

A schema follows the options of `@std.Json(...)`, such as another name for a field. A type that contains itself and also takes a type, such as `Tree<T>`, can't be described.

## Signing in

Give each way to authenticate a name in the document, and ask for it by that name with `security`. On a layer, it counts for all routes below. `no_security()` makes an exception:

```blood
#[layer("/api", with(openapi.Operation.new().security("token")))]
fn api(req: Request, next: Next) -> Response fails { Error } {
    if req.header("authorization") != .Some("Bearer secret") { fail unauthorized() }
    next.run(req)?
}

#[route(GET "/openapi.json")]
fn spec() -> openapi.Document fails { Error } {
    openapi.OpenApi.new("Acme API", "1.0.0")
        .security_scheme("token", openapi.SecurityScheme.bearer().bearer_format("JWT"))
        .generate(openapi.router())?
}
```

There are `SecurityScheme.bearer`, `basic`, `api_key_header`, `api_key_query` and `api_key_cookie`. When an operation asks for several, a client can choose one of them.

This only describes. Your layers and routes still have to check who is asking, as the one above does.

[examples/openapi](../examples/openapi) is an API that describes itself.
