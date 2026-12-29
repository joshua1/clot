# Request and response bodies

The parameters of a [route](route.md) say what it reads from a request. Its return type says what it answers with. This page lists the types for both.

## Reading a request body

Take the body as a parameter. `Json<T>` turns a JSON body into your type:

```blood
@derive(std.Json)
struct CreateUser { name: str }

#[route(POST "/api/users")]
fn create_user(Json(input): Json<CreateUser>) -> str { "created ${input.name}" }
```

| Parameter | What it holds |
|---|---|
| `Json(x): Json<T>` | A JSON body. `T` has `@derive(std.Json)` |
| `Form(x): Form<T>` | The fields of a form: from the query for `GET`, and from the body otherwise. `T` has `@derive(http.Query)` |
| `RawForm(bytes): RawForm` | The same fields as they were sent |
| `form: Multipart` | A form with files. See [multipart](content/multipart.md) |
| `body: Bytes` | The body as it is |
| `text: str` | The body as text. A `str` whose name is in the route's address holds that part of the address instead |
| `req: Request` | The whole request, with its headers |

A body that doesn't fit is answered with `400 Bad Request`, and the text says what is wrong: ``bad request: invalid JSON value: missing field `name` (at `.`)``.

`Json`, `Form` and `Multipart` can be put in an `Option`. It's `None` when the request brings no such body. A body that is there but wrong is still a 400.

```blood
@derive(std.Json)
struct User { name: str }

#[route(POST "/api/maybe-user")]
fn maybe_user(user: Option<Json<User>>) -> str {
    match user {
        Some(Json(user)) => "got user ${user.name}"
        None => "no user"
    }
}
```

A page is asked for without a body, so it can't take one. It can take `Form<T>`, which reads the query.

## The body limit

A request body can be 2 MB. A larger one is answered with `413 Content Too Large`, and your function doesn't run. `BodyLimit` changes the limit of one route:

```blood
// 32 MB for this route. The others keep their 2 MB.
#[route(POST "/upload", with(BodyLimit.max(32 * 1024 * 1024)))]
fn upload(body: Bytes) -> str { "received ${body.len()} bytes" }
```

The whole body is in memory before the route runs, so `BodyLimit` is also how much memory one request can take.

## A parameter type of your own

Implement `FromRequest` for what the types above don't cover, such as a body that is checked against a header before it's read:

```blood
struct SignedJson<T> { value: T }

impl<T: std.Json> FromRequest for SignedJson<T> {
    fn from_request(req: Request) -> Self fails { Error } {
        let signature = req.header("x-signature") ?? fail bad_request("missing x-signature header")
        if !is_signed(req.body_bytes(), signature) { fail unauthorized() }
        let Json(value) = clotweb.taken<Json<T>>(req)?
        SignedJson { value }
    }
}

// Compare with an HMAC of the body here.
fn is_signed(body: [u8], signature: str) -> bool { !body.is_empty() && !signature.is_empty() }

@derive(std.Json)
struct Payment { order: u64 }

#[route(POST "/hooks/paid", with(OriginPolicy.dangerous_disable()))]
fn paid(SignedJson(payment): SignedJson<Payment>) -> str { "order ${payment.order} is paid" }
```

`clotweb.taken<T>(req)` reads a `T` the way a parameter would. `OptionalFromRequest` is the trait for a type that can be in an `Option`.

## Returning a response

A route returns its answer. `str` and `Bytes` become the body as they are, `Json(x)` and `Form(x)` write their value, and `Html(text)` and a `View` are sent as HTML. A route that returns nothing answers with an empty 200.

In a tuple, the last value is the body. What stands before it sets the status or headers:

```blood
@derive(std.Json)
struct User { id: u64, name: str }

#[route(POST "/api/users")]
fn create_user(name: str) -> (StatusCode, Vec<(str, str)>, Json<User>) {
    let user = User { id: 3, name: name.clone() }
    (StatusCode.CREATED, [("Location", "/api/users/3")], Json(user))
}
```

Implement `IntoResponse` for a type that decides its own status, headers and body:

```blood
struct Csv { text: str }

impl IntoResponse for Csv {
    fn into_response(move csv: Self) -> Response {
        Response.text(200, csv.text).with_content_type("text/csv; charset=utf-8")
    }
}

#[route(GET "/report.csv")]
fn report() -> Csv { Csv { text: "name,total\nAda,42\n" } }
```

For headers that belong together, implement `IntoResponseParts`. A value of that type can stand before the body in a tuple, as a status does.

A page sets its status and headers in its `view!` instead. See [view](../view/view.md).

## What stays open

A route's answer is sent whole. Two parameters keep the connection open instead:

- [`Sse`](content/sse.md) sends events to the browser for as long as you like.
- [`WebSocketUpgrade`](content/websocket.md) takes a WebSocket, for messages both ways.

The example [routes](../../examples/routes) has every type on this page.

## Different from Topcoat

A route can take several of these parameters, such as `req: Request` beside `Json<T>`, because the body is in memory already. There is no `Body` to read it piece by piece.
