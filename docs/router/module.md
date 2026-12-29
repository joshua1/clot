# Module routing

With module routing, the place of a file says which address it answers. Handlers then need no address of their own: `#[page]`, `#[layout]`, `#[layer]` and `#[route(GET)]` are enough.

## Setup

Write `module_router!()` in one file, usually `src/app.clot`. That file is `/`. The folder beside it with the same name, `src/app`, holds what comes below.

```blood
module_router!()

#[layout]
fn root_layout(slot: Slot) -> View {
    view! { <html><body>(slot)</body></html> }
}

#[page]
fn page() -> View {
    view! { <h1>"Home"</h1> }
}
```

There is nothing else to set up. clot reads every `.clot` file below `src`, so a new file is part of the app right away.

## How files map to addresses

Each folder and file adds one part to the address. An underscore becomes a hyphen.

| File | Address |
|---|---|
| `src/app.clot` | `/` |
| `src/app/about.clot` | `/about` |
| `src/app/blog_posts.clot` | `/blog-posts` |
| `src/app/settings/profile.clot` | `/settings/profile` |

A folder doesn't need a file of its own: `src/app/settings/profile.clot` works without `src/app/settings.clot`.

Neither the name of the function nor the namespace counts for the address. Give each file a namespace of its own, such as `namespace shop.settings.profile`. Then every file can have a `fn page()`, and a [link](href.md) names the page by it: `href!(settings.profile.page)`.

## Pages, layouts, layers and routes

All four work as they do with an address. A layout or layer goes around what is in its own file and in the folder of that name.

In `src/app/about.clot`, this is the [page](page.md) at `/about`:

<!-- hidden
module_router!()
-->
```blood
#[page]
fn page() -> View {
    view! { <h1>"About"</h1> }
}
```

In `src/app/api/health.clot`, this is the [route](route.md) `GET /api/health`:

<!-- hidden
module_router!()
-->
```blood
#[route(GET)]
fn health() -> str { "ok" }
```

In `src/app/api.clot`, this [layer](layer.md) goes around everything below `/api`:

<!-- hidden
module_router!()
-->
```blood
#[layer]
fn no_store(req: Request, next: Next) -> Response fails { Error } {
    next.run(req)?.with_header("Cache-Control", "no-store")
}
```

## Addresses that continue that of the file

An address that starts with `./` continues that of the file, so a small page or route needs no file of its own. In `src/app/settings.clot`:

<!-- hidden
module_router!()
-->
```blood
// GET /settings
#[page]
fn page() -> View {
    view! {
        <h1>"Settings"</h1>
        <form method="post" action=(href!(export))><button>"Export"</button></form>
    }
}

// POST /settings/export
#[route(POST "./export")]
fn export() -> str { "The export has started." }
```

`./` alone is the address of the file with a slash at the end, such as `/settings/`, and `./export/` keeps its slash too. All four attributes take such an address.

## Parts that vary

[`module_param!`](module_param.md) makes a file stand for any value in its place:

```text
src/app/posts.clot       /posts
src/app/posts/id.clot    /posts/{post_id}
```

In `src/app/posts/id.clot`:

```blood ignore
module_param!(post_id)

#[page]
fn page(post_id: u64) -> View {
    view! { <h1>"Post " (post_id)</h1> }
}
```

A link gives the part by its name:

<!-- hidden
module_router!()
-->
<!-- file src/app/posts/id.clot
namespace APP.posts.id

module_param!(post_id)

#[page]
fn page(post_id: u64) -> View {
    view! { <h1>"Post " (post_id)</h1> }
}
-->
<!-- file src/app/posts/id/edit.clot
namespace APP.posts.id.edit

#[page]
fn page(post_id: u64) -> View {
    view! { <h1>"Edit " (post_id)</h1> }
}
-->
```blood
#[page]
fn page() -> View {
    view! { <a href=(href!(posts.id.page, post_id: 42))>"The newest post"</a> }
}
```

The name comes from the macro, not from the file. Files in the folder `src/app/posts/id` are below it, such as `/posts/{post_id}/edit`, and their pages can take `post_id` as a parameter too.

A file stands for one part. For two in a row, use a folder in a folder:

| File, with its `module_param!` | Address |
|---|---|
| `src/app/teams/team.clot`, `module_param!(team)` | `/teams/{team}` |
| `src/app/teams/team/users/user.clot`, `module_param!(user)` | `/teams/{team}/users/{user}` |

`module_param!(*path)` takes the rest of the address. Nothing can be below such a file.

## Another name for a part

[`segment!`](segment.md) changes what a file adds to the address:

| In the file | What it adds |
|---|---|
| Nothing, in `blog_posts.clot` | `/blog-posts` |
| `segment!(rename: "articles")` | `/articles` |
| `segment!(kind: Group)` | Nothing |

## Groups

A file or folder whose name starts with `_` is a group. It adds nothing to the address, but its layouts and layers still go around what is in it:

```text
src/app.clot
src/app/_marketing.clot          a layout for these two
src/app/_marketing/pricing.clot  /pricing
src/app/_marketing/features.clot /features
src/app/_docs.clot               another layout
src/app/_docs/install.clot       /install
```

So pages side by side can have different layouts.

In an address that is written out, a group is a part in round brackets: `#[page("/(marketing)/pricing")]` is at `/pricing`, inside the layout at `/(marketing)`.

## Addresses of their own

A handler whose address starts with `/` is at that address, whatever file it's in. It can also be in a file outside `src/app`.

<!-- hidden
module_router!()
-->
```blood
#[page("/legacy")]
fn legacy() -> View {
    view! { <h1>"Legacy"</h1> }
}
```

## Mistakes the compiler reports

- Two pages at the same address, or two routes with the same method there. A page and a route with other methods can share a file.
- Two layouts at the same address, or two layers.
- A second `module_router!()`, and `module_param!` or `segment!` in a file that isn't below the first.
- `module_param!` and `segment!` in one file, or either of them twice.

The example [module-router](../../examples/module-router) has a group, nested layouts and a `module_param!`.
