# Layers

`#[layer]` makes a function go around everything below an address: pages, routes, shards and procedures. It can answer by itself, change the answer, or provide something to what is inside it.

```blood
#[layer("/api")]
fn no_store(req: Request, next: Next) -> Response fails { Error } {
    let answer = next.run(req)?
    answer.with_header("Cache-Control", "no-store")
}

#[route(GET "/api/time")]
fn time() -> str needs { std.sys.Clock } { "${std.time.wall_ns()}" }
```

`next.run(req)` runs the next layer, or the page or route itself, and gives its answer as a `Response`. A layer that doesn't call it answers alone:

```blood
#[layer("/admin")]
fn only_with_key(req: Request, next: Next) -> Response fails { Error } {
    if req.header("x-admin-key").is_none() { fail unauthorized() }
    next.run(req)?
}
```

## The address

The address of the layer is compared with the address of the page or route as they are written, part by part. The address that a visitor asks for doesn't count. So a layer at `/docs/admin` goes around neither a page at `/docs/{name}` nor one at `/docs/{*path}`, although both also answer `/docs/admin`. A part in braces only fits one of the same name.

Several layers nest, with the shortest address on the outside. There can be one layer at an address. To do two things there, call one function from the other.

With [module routing](module.md), leave the address out. In `src/app/api.clot`, `#[layer]` goes around everything below `/api`, and `#[layer("./v1")]` around everything below `/api/v1`. A [group](module.md#groups) counts as a part of the address here, so a layer in `_members.clot` only goes around what is in that group.

A layer only runs for an address that has something. A request that ends as `404 Not Found` or `405 Method Not Allowed` doesn't reach it, unless [`not_found!()`](not_found.md) answers there.

## Parameters

A layer takes the request and `Next`, and can take the parts of its own address by name. It returns a `Response`, and can have `needs { ... }` and `fails { Error }` like any function. What it changes in an answer:

| Write | To |
|---|---|
| `answer.with_header("Name", "value")` | Set a header, in place of one with that name |
| `answer.with_added_header("Name", "value")` | Add one beside it |
| `answer.status` | Read the status |

To answer with something else, make a `Response`, such as `Response.text(200, "closed today")`.

An error comes out of `next.run(req)` as a failure, not as an answer. The `?` passes it on. To change it, catch it:

```blood
#[layer("/api")]
fn say_who_answers(req: Request, next: Next) -> Response fails { Error } {
    let answer = next.run(req) catch { e => clotweb.respond(e) }
    answer.with_header("X-Served-By", "shop")
}

#[route(GET "/api/orders/{id}")]
fn order(id: u64) -> str fails { Error } { fail not_found() }
```

`clotweb.respond` makes a `Response` of anything a route can return, such as an error.

## Provide something

A layer can look something up once, and give it to everything inside. What it gives is a service: `Next<CurrentMember>` names it, and `provide` around `next.run(req)` fills it.

<!-- hidden
pub service Members { fn named(token: str) -> Option<str>; }
-->
```blood
pub service CurrentMember { fn name() -> str; }
pub layer CurrentMember.Is(member: str): CurrentMember { fn name() -> str { member.clone() } }

#[layer("/members")]
fn members_only(req: Request, next: Next<CurrentMember>) -> Response needs { Members } fails { Error } {
    let token = (req.header("authorization") ?? "").replace("Bearer ", "")
    let member = Members.named(token) ?? fail unauthorized()
    provide { CurrentMember.Is(member) } { next.run(req)? }
}

#[page("/members")]
fn members() -> View needs { CurrentMember } {
    view! { <h1>"Welcome back, " (CurrentMember.name())</h1> }
}
```

A page outside `/members` that needs `CurrentMember` doesn't compile, because nothing provides it there. So no page can forget to check who is asking. Separate several services with commas: `Next<CurrentMember, Locale>`.

[Context](../context.md) has more about services.

## What a layer doesn't cover

- **Shards and procedures** have addresses of their own, which start with `/_clot/`, so only a layer at `/` goes around them. Give one an address inside the layer to have it covered: `#[procedure("/members/rename")]`.
- **What a `suspense` or `live!` shows** is rendered after the layer is done, so it can't use what the layer provides. Pass it what it needs as arguments.
- **Calls from other programs** through blood-rpc, at `/rpc`. Check those in the procedure.

The compiler reports the first two when something needs a service it can't have there. The example [context](../../examples/context) has a layer that provides a greeting, and one that lets only members in.

## Different from Topcoat

There are no layers without an address, and a layer has no `with(...)` for values: `provide` gives them.
