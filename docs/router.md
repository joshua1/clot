# Routing and serving

Attributes on functions say which requests they answer: `#[page]`, `#[layout]`, `#[layer]` and `#[route]`. Addresses come from where your files are, or you write them out. clot finds these functions in every `.clot` file below `src`, so nothing has to be registered.

## Module routing

With `module_router!()` in `src/app.clot`, that file is `/`, and the files in the folder `src/app` are the addresses below it. A `#[page]` in `src/app/about.clot` is at `/about`, and one in `src/app/settings/profile.clot` at `/settings/profile`.

```blood
module_router!()

#[page]
fn page() -> View {
    view! { <h1>"Home"</h1> }
}
```

This is what `clot new` suggests. See [module routing](router/module.md) for parts that vary, groups and other names.

## Addresses written out

Without `module_router!()`, every handler has its address. Then it doesn't matter which file it's in:

```blood
#[layout("/")]
fn root_layout(slot: Slot) -> View {
    view! {
        <!DOCTYPE html>
        <html>
            <body>
                <nav>
                    <a href=(href!(home))>"Home"</a>
                    <a href=(href!(users))>"Users"</a>
                </nav>
                (slot)
            </body>
        </html>
    }
}

#[page("/")]
fn home() -> View { view! { <h1>"Welcome"</h1> } }

#[page("/users")]
fn users() -> View { view! { <h1>"All users"</h1> } }

#[page("/users/{id}")]
fn user(id: u64) -> View { view! { <h1>"User " (id)</h1> } }

#[route(GET "/api/health")]
fn health() -> str { "ok" }
```

Both ways work in one app: an address that starts with `/` always stands alone. The examples [module-router](../examples/module-router) and [manual-router](../examples/manual-router) show the two.

## Path syntax

An address starts with `/`, and has parts with a `/` between them:

| Part | What it answers |
|---|---|
| `users` | That text |
| `{id}` | Any one part that isn't empty |
| `{*path}` | One or more parts, up to the end. It comes last |
| `(marketing)` | Nothing: a group isn't in the address that visitors see, but layouts and layers count it |

The names in braces are those of [parameters](router/path_param.md). When several addresses fit a request, text goes before `{id}`, and `{id}` before `{*path}`.

A slash at the end belongs to the address. A request for `/users/` is sent on to `/users` with a 308 when only that one exists, and the other way round.

Two pages at one address, or two routes with the same method there, don't compile.

## The parts of an app

- **[Pages](router/page.md)** answer `GET` with a view.
- **[Layouts](router/layout.md)** wrap the pages below their address.
- **[API routes](router/route.md)** answer any method, with JSON, text, a file or a redirect. [Request and response bodies](router/content.md) lists what they take and return.
- **[Layers](router/layer.md)** go around everything below their address. They can refuse a request, change an answer, or provide something.
- **[`not_found!()`](router/not_found.md)** answers every address that nothing else does.

Functions take what they need from a request as parameters: [parts of the address](router/path_param.md), [the query](router/query_params.md), a body, or `req: Request` itself.

[`href!`](router/href.md) makes links by the name of a page or route, so they follow when an address changes.

## Status and headers

A page is a 200. A status or a header in its view changes the answer:

```blood
#[page("/teapot")]
fn teapot() -> View {
    view! {
        (StatusCode.IM_A_TEAPOT)
        (("Cache-Control", "no-store"))
        <h1>"Short and stout"</h1>
    }
}
```

A page that can't answer fails with an [error](router/error.md), such as `fail not_found()`. An `error_boundary` in a layout can show those in your own style.

## Requests from other websites

A page on another website can have a visitor's browser send a request to your app, along with the visitor's cookies. clot refuses such a request with a 403 before any of your code runs, unless it only reads: `GET`, `HEAD` and `OPTIONS` are fine. WebSockets from other websites are refused too. Programs that aren't browsers can send what they like.

An `OriginPolicy` changes this for one route:

```blood
// Also takes requests that pages on this website send.
#[route(POST "/api/orders", with(OriginPolicy.trust_origins(["https://shop.example"])))]
fn order() -> str { "ordered" }

// Takes requests from anywhere, and checks a signature itself.
#[route(POST "/hooks/paid", with(OriginPolicy.dangerous_disable()))]
fn paid(body: str) -> StatusCode fails { Error } {
    if body.is_empty() { fail bad_request("nothing was paid") }
    StatusCode.ACCEPTED
}
```

## Files

[`asset!`](asset.md) puts a file into the program and gives its address. For a file that needs a fixed address, write a route that returns it:

```blood
#[route(GET "/robots.txt")]
fn robots() -> str { "User-agent: *\nAllow: /\n" }
```

## Serving

`main.blood` starts the app. `APP` stands for the name of yours:

```blood main
pub fn main() fails { std.sys.IoError, http.RouteConflict } {
    provide { std.sys.Host, std.tasks.PoolTasks, APP.clotapp.Live } { clotweb.start(3000)? }
}
```

`APP.clotapp.Live` is what clot makes of your pages. [Services](context.md) that they need stand beside it. The app listens on `127.0.0.1`, so only programs on the same machine reach it. `HOST` and `PORT` in the environment go before what `main` says: `HOST=0.0.0.0 PORT=80 ./myapp`.

### Options

```blood main
pub fn main() fails { std.sys.IoError, http.RouteConflict } {
    let options = clotweb.Options { workers: 32, shutdown_ms: 30_000 }
    provide { std.sys.Host, std.tasks.PoolTasks, APP.clotapp.Live } { clotweb.start(3000, options)? }
}
```

| Option | What it sets | Usually |
|---|---|---|
| `public` | Listen beyond this machine | `false` |
| `workers` | How many pages, routes, shards and procedures run at once. The rest wait their turn | 128, or 64 in an app that keeps things open |
| `region_workers` | The same for what is in a `suspense` | 64, or 24 |
| `max_in_flight` | How many requests can run or wait. The next one is answered with a 503 | 1024 |
| `max_connections` | How many connections can be open | 65,536 |
| `max_headers` | How many headers a request can have. One with more is answered with a 431 | 100 |
| `max_head` | How many bytes its address and headers can have together. One with more is answered with a 431, or a 414 if the address alone is that long | 65,536 |
| `max_live`, `live_workers` | How many [`live!`](view/live.md), event streams and WebSockets can be open, and the threads they share | 65,536 on about 90 threads |
| `shutdown_ms` | How long answers get to finish after Ctrl-C | 5000 |
| `compression` | See below | gzip |

Blood has no `async`, so a page that waits for a database holds one of the `workers`. An app that waits a lot needs more of them. One program can have about 254 threads in all.

### Compression

Answers are compressed with gzip when the browser takes it, and clot's own browser script with Brotli. These go as they are:

- answers with fewer than 256 bytes
- types that are compressed already, such as photos, videos, fonts and zip files
- answers that have a `Content-Encoding`
- event streams

A page with a `suspense` or a `live!` is compressed part by part, so each part still shows as soon as it is there.

`Compression` changes this:

```blood main
pub fn main() fails { std.sys.IoError, http.RouteConflict } {
    let options = clotweb.Options { compression: clotweb.Compression { level: .Balanced, min_size: 1024 } }
    provide { std.sys.Host, std.tasks.PoolTasks, APP.clotapp.Live } { clotweb.start(3000, options)? }
}
```

The levels are `.Fastest`, which is the usual one, `.Balanced` and `.Best`. A slower one makes answers a little smaller. `clotweb.Compression.disable()` leaves compressing to a proxy.

### Body limits

A request body can be 2 MB. `with(BodyLimit.max(8 * 1024 * 1024))` changes that for one route. See [the body limit](router/content.md#the-body-limit).

### The address of a visitor

clot doesn't know the IP address that a request comes from. A proxy in front of the app does, and can send it along in a header:

```blood
/// The address that the proxy saw.
fn visitor_address(req: Request) -> Option<str> {
    let sent = req.header("x-forwarded-for") ?? return .None
    let all = sent.split(",")
    .Some(all[all.len() - 1].trim())
}

#[route(GET "/api/whoami")]
fn whoami(req: Request) -> str { visitor_address(req) ?? "unknown" }
```

A proxy adds the address it saw at the end, and a visitor can send this header too, so only the last one counts. Rely on it only when every request comes through your proxy. With several proxies in a row, the last address is that of a proxy.

### Beside another server

Blood's `http` package calls something that answers requests an `http.Exchange`. `clotweb.start_with` serves your app and one of those on the same port:

```blood main
/// Answers `GET /version`.
pub layer Version: http.Exchange {
    fn routes(mut b: http.RouterBuilder) fails { http.RouteConflict } { b.add(.Get, "/version", 0)? }
    fn handle(meta: http.RequestMeta, mut _req: http.Request, _body: http.CompletedBody) -> http.Outcome {
        // Requests that nothing else answers come here too, with another number.
        let answer = if meta.route_id == 0 { http.Response.text(200, "1.4.0") } else { http.Response.text(404, "not found") }
        http.Outcome.Reply(answer)
    }
}

pub fn main() fails { std.sys.IoError, http.RouteConflict } {
    provide { std.sys.Host, std.tasks.PoolTasks, APP.clotapp.Live, Version } {
        clotweb.start_with(clotweb.Options { port: 3000 })?
    }
}
```

The app's own addresses go to the app, and everything else to the exchange. The app doesn't start when both have the same address. `0` is the number of the route, by which `handle` knows it. Any number below a million will do. A route added with `b.add` runs on the thread that serves all connections, so it has to be quick.

Layers and `OriginPolicy` don't cover the exchange, and its answers aren't compressed.

To answer requests without a server, such as in a Cloudflare Worker, see [going live](going_live.md#a-cloudflare-worker).

## Different from Topcoat

There is no router to build: no `Router::builder()`, `discover()` or tower services. `OriginPolicy` and `BodyLimit` are set for one route at a time. clot has no way to serve a folder of files.
