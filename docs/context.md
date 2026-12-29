# Context

While it handles a request, your code needs things it didn't make itself: a database, who is signed in, which part of the site the page belongs to. In Blood a function says so with `needs`, and something around it provides them. That is checked when the app is compiled, so nothing can be missing when a visitor comes.

There are two kinds:

- **Services** do something, such as asking a database. `main` provides them to every request, or a [layer](router/layer.md) to some.
- **Values** say something about a page, such as its place in the menu. A page or layout gives them with `with(...)`.

## Services

A service is a list of functions. A `layer` implements it. Both are written in a `.blood` or `.clot` file:

```blood
pub service Products {
    fn all() -> Vec<str>;
}

pub layer Products.Few: Products {
    fn all() -> Vec<str> { ["Tea", "Coffee"] }
}

#[page("/products")]
fn products() -> View needs { Products } {
    view! {
        <ul>
            for name in Products.all() { product(name: name) }
        </ul>
    }
}

#[component]
fn product(name: str) -> View { view! { <li>(name)</li> } }
```

A function that calls another one with `needs` has to say the same, or provide it. So a page's own `needs` lists everything that is used in it.

`main` provides the layer. In this code, `APP` is the name of your app:

<!-- clot
pub service Products { fn all() -> Vec<str>; }
pub layer Products.Few: Products { fn all() -> Vec<str> { ["Tea"] } }
#[page("/products")]
fn products() -> View needs { Products } { view! { for name in Products.all() { <p>(name)</p> } } }
-->
```blood main
pub fn main() fails { std.sys.IoError, http.RouteConflict } {
    provide { std.sys.Host, std.tasks.PoolTasks, APP.Products.Few, APP.clotapp.Live } { clotweb.start(3000)? }
}
```

If you leave it out, the app doesn't compile. A test can provide another layer for the same service, such as one with fixed data.

## Sharing state between requests

What a layer holds is there for as long as the app runs, and every request uses the same. Several threads do so at once, so keep it in an `Atomic` or a `Mutex`:

```blood
pub service PageViews { fn count() -> u64; }

pub layer PageViews.Counted: PageViews {
    let seen: std.sync.Atomic<u64> = std.sync.Atomic.new(0u64)
    fn count() -> u64 { seen.fetch_add(1, std.sync.Ordering.Relaxed) + 1 }
}

#[page("/")]
fn home() -> View needs { PageViews } {
    view! { <p>"This page was viewed " (PageViews.count()) " times."</p> }
}
```

## Services for some requests

A `#[layer]` goes around what is below its address, and can provide a service there. `Next<CurrentMember>` says which:

```blood
pub service Members { fn named(token: str) -> Option<str>; }

pub service CurrentMember { fn name() -> str; }
pub layer CurrentMember.Is(member: str): CurrentMember { fn name() -> str { member.clone() } }

#[layer("/members")]
fn members_only(req: Request, next: Next<CurrentMember>) -> Response needs { Members } fails { Error } {
    let token = (req.header("authorization") ?? "").replace("Bearer ", "")
    let member = Members.named(token) ?? fail unauthorized()
    provide { CurrentMember.Is(member) } { next.run(req)? }
}

#[page("/members")]
fn members() -> View needs { CurrentMember } { view! { <h1>"Welcome back, " (CurrentMember.name())</h1> } }
```

A page outside `/members` that needs `CurrentMember` doesn't compile, so no page can forget the check.

When `main` provides the service too, the closest one counts: pages below the layer's address get the layer's, and all others get the one from `main`.

## Values from pages and layouts

A layout often shows something that only the page knows, such as which entry of the menu is current. The page gives a value, and the layout reads it by its type:

```blood
@derive(Eq)
enum Section { Products, Orders }
fn Section.label(s: Section) -> str { match s { .Products => "Products", .Orders => "Orders" } }

#[layout("/shop", with(Section.Products))]
fn shop(slot: Slot) -> View needs { Context<Section> } {
    view! {
        <nav>
            for section in [Section.Products, Section.Orders] {
                <a aria-current=(then_some(context<Section>() == section, "page"))>(section.label())</a>
            }
        </nav>
        (slot)
    }
}

#[page("/shop")]
fn products() -> View { view! { <h1>"Products"</h1> } }

#[page("/shop/orders", with(Section.Orders))]
fn orders() -> View { view! { <h1>"Orders"</h1> } }
```

The page's own value goes before that of a layout, and an inner layout's before that of an outer one. Here the layout has the value for every page that doesn't say anything.

There are three ways to read, each with its own `needs`:

| Read | Needs | Gives |
|---|---|---|
| `context<X>()` | `Context<X>` | The closest value. If a page has none, the app doesn't compile |
| `try_context<X>()` | `Context<Option<X>>` | `Some` of the closest value, or `None` |
| `iter_context<X>()` | `Context<Option<X>>` | All of them, the closest first |

`iter_context` suits what every level adds something to, such as breadcrumbs. Reverse it to go from the outside in:

```blood
struct Crumb { label: str }

#[layout("/", with(Crumb { label: "Home" }))]
fn root(slot: Slot) -> View needs { Context<Option<Crumb>> } {
    let trail = iter_context<Crumb>()
    trail.reverse()
    view! {
        <ol>for crumb in trail { <li>(crumb.label)</li> }</ol>
        (slot)
    }
}

#[page("/posts/{id}", with({
    let title = title_of(id)?
    Crumb { label: title }
}))]
fn post(id: u64) -> View fails { Error } { view! { <h1>(title_of(id)?)</h1> } }

fn title_of(id: u64) -> str fails { Error } { if id == 1 { "Hello" } else { fail not_found() } }
```

As `post` shows, `with(...)` can use the parameters and the `needs` of its function, and it can fail. It's made once for a request, before the layouts and the page. When it fails, neither of them runs, and the visitor gets the error as it is. For work that the page does again, such as `title_of` here, use [`#[memoize]`](context/memoize.md).

The value has to end in a name that shows its type, such as `Section.Orders` or `Crumb { ... }`. A type of another namespace is written in full on both sides: `with(shop.Section.Orders)`.

[`Metadata`](metadata.md) is given with `with(...)` too, and has its own way to read it. A `fail rewrite(...)` can also hand on a value, which the page it leads to reads with `try_context`. See [errors](router/error.md).

## What is there when

Not everything is rendered while the page is. A `suspense` or `live!` goes on after it was sent, and the browser asks for a [shard](runtime/shard.md) again without its page:

| Where | Services from `main` | From a layer | `Context<X>` | Cookies and sessions |
|---|---|---|---|---|
| Pages, layouts and their components | Yes | Yes | Yes | Yes |
| Routes and procedures | Yes | Below its address | No | Yes |
| Shards | Yes | Below its address | Only `Option<X>`, and `None` when it's asked for again | Yes |
| In a `suspense` or `live!` | Yes | No | No | No |

The visitor's [language](l10n.md) is the exception: it reaches all of them.

The compiler says so when something doesn't fit. Read the value in the page, and pass it as an argument:

```blood
@derive(Eq)
enum Section { Products, Orders }
fn Section.label(s: Section) -> str { match s { .Products => "Products", .Orders => "Orders" } }

#[page("/orders", with(Section.Orders))]
fn orders() -> View needs { Context<Section> } {
    let name = context<Section>().label()
    view! {
        suspense(
            fallback: view! { <p>"Loading..."</p> },
            totals(section: name)
        )
    }
}

#[component]
fn totals(section: str) -> View { view! { <p>"Totals of " (section)</p> } }
```

## Functions that ask for what they need

Put the logic of a request in small functions with `needs`, which call each other. Any page, layout or component can call them:

```blood
struct User { name: str, avatar: str }
pub service Users { fn signed_in(session: TokenHash) -> Option<User>; }

/// Looked up once for a request, however many parts of the page ask.
#[memoize]
fn current_user() -> Option<User> needs { Users, Sessions, Memo } fails { Error } {
    let session = Sessions.token_hash()? ?? return .None
    Users.signed_in(session)
}

fn require_user() -> User needs { Users, Sessions, Memo } fails { Error } {
    current_user()? ?? fail unauthorized()
}

#[component]
fn user_avatar() -> View needs { Users, Sessions, Memo } fails { Error } {
    let user = require_user()?
    view! { <img src=(user.avatar) alt="${user.name}'s avatar"> }
}
```

`user_avatar` works in every page. It doesn't rely on somebody else having looked up the user, and the page doesn't have to hand the user down to it. Use a `#[layer]` when everything below an address has to pass the same check.

The example [context](../examples/context) has all of this.

## Different from Topcoat

There is no `cx` to pass along. What `Cx::with` does for a view is done with arguments, or with a service in a `#[layer]`.
