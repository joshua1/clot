# Pages

`#[page]` makes a function answer `GET` requests for an address with a view.

```blood
#[page("/about")]
fn about() -> View {
    view! { <h1>"About"</h1> }
}
```

clot finds the pages in all your `.clot` files, so there is no list of them to keep. The name of the function isn't part of the address. You use it to [link](href.md) to the page.

## The address

An address that starts with `/` is the whole address. See [path syntax](../router.md#path-syntax) for what it can hold, such as `/users/{id}`.

With [module routing](module.md), leave the address out. The page then gets that of its file. In `src/app/about.clot`, this is the page at `/about`:

<!-- hidden
module_router!()
-->
```blood
#[page]
fn page() -> View {
    view! { <h1>"About"</h1> }
}
```

An address that starts with `./` continues that of the file. In `src/app/settings.clot`, this is `/settings/export`:

<!-- hidden
module_router!()
-->
```blood
#[page("./export")]
fn export() -> View {
    view! { <h1>"Export"</h1> }
}
```

## Parameters

A page takes what it needs from the request as parameters, in any order:

| Parameter | What it holds |
|---|---|
| `id: u64` | The part `{id}` of the address. See [path parameters](path_param.md) |
| `filter: Filter`, a struct with `#[query_params]` | The query. See [query parameters](query_params.md) |
| `Form(input): Form<T>` | The query too, as a form with `method="get"` sends it. `T` has `@derive(http.Query)` |
| `req: Request` | The request itself, with its headers |

```blood
@derive(http.Query)
struct Search { q: str }

#[page("/{lang}/search")]
fn search(lang: str, Form(input): Form<Search>, req: Request) -> View {
    let agent = req.header("user-agent") ?? "an unknown browser"
    view! {
        <main lang=(lang)>
            <h1>"Results for " (input.q)</h1>
            <p>"Shown in " (agent)</p>
        </main>
    }
}
```

A value that doesn't fit its type is answered with a 400, and the page doesn't run.

A page returns a `View`. If something can go wrong in it, it says so with `fails { Error }`, and what it needs from the app stands in `needs { ... }`:

<!-- hidden
pub service Posts { fn title(id: u64) -> Option<str>; }
-->
```blood
#[page("/posts/{id}")]
fn post(id: u64) -> View needs { Posts } fails { Error } {
    let title = Posts.title(id) ?? fail not_found()
    view! { <h1>(title)</h1> }
}
```

See [errors](error.md) and [context](../context.md).

## Forms that are sent with POST

A page only answers `GET`, and `HEAD` along with it. For any other method, put a [route](route.md) at the same address. It can send the browser on, or show the page again when something is wrong:

```blood
@derive(http.Query)
struct Signup { email: str }

/// What the page is shown again with.
@derive(std.Json)
struct Refused { email: str, why: str }

#[page("/signup")]
fn signup() -> View needs { Context<Option<Refused>> } {
    let refused = try_context<Refused>()
    view! {
        if refused is .Some(r) {
            (StatusCode.UNPROCESSABLE_ENTITY)
            <p role="alert">(r.why)</p>
        }
        <form method="post">
            <input name="email" value=(refused.map { move r => r.email })>
        </form>
    }
}

#[route(POST "/signup")]
fn sign_up(Form(input): Form<Signup>) fails { Error } {
    if !input.email.contains("@") {
        fail rewrite(href!(signup)).method(.Get).with(Refused { email: input.email, why: "This isn't an email address." })
    }
    // Save it, then show another page.
    fail see_other(href!(welcome))
}

#[page("/welcome")]
fn welcome() -> View { view! { <h1>"Welcome"</h1> } }
```

[Rewrites](error.md#rewrites) explains `rewrite`.

## Values for the layouts

`with(...)` gives a value to the page and to the layouts around it. They read it before the page itself has run:

```blood
enum Section { Products, Orders }

fn Section.label(s: Section) -> str {
    match s { .Products => "Products", .Orders => "Orders" }
}

#[layout("/")]
fn frame(slot: Slot) -> View needs { Context<Section> } {
    view! {
        <header>(context<Section>().label())</header>
        (slot)
    }
}

#[page("/orders", with(Section.Orders))]
fn orders() -> View {
    view! { <h1>"All orders"</h1> }
}
```

A page can have several `with(...)`, separated by commas. A block gives the value it ends in and can use the page's parameters: `with({ let name = find(id)?; Crumb { label: name } })`. The values are made once for each request. See [context](../context.md).

`with(Metadata.new()...)` gives the page its title and description. See [metadata](../metadata.md).

## Pages as components

A page is also a [component](../view/component.md), so another view can show it. Its parameters become arguments:

```blood
@derive(http.Query)
struct Search { q: str }

#[page("/search")]
fn search(Form(input): Form<Search>) -> View {
    view! { <p>"Searching for " (input.q)</p> }
}

#[page("/preview")]
fn preview() -> View {
    view! { search(input: Form(Search { q: "clot" })) }
}
```

## Different from Topcoat

There is no `#[page(POST)]`. A route at the page's address answers the other methods.
