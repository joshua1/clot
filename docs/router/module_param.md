# `module_param!`

With [module routing](module.md), `module_param!` makes a file stand for a part of the address that varies. A file such as `src/app/posts/id.clot` with `module_param!(post_id)` answers `/posts/{post_id}`.

## Usage

Write it at the top of the file, and take the value as a parameter of the page:

```blood ignore
// src/app/posts/id.clot
module_param!(post_id)

#[page]
fn page(post_id: u64) -> View {
    view! { <h1>"Post " (post_id)</h1> }
}
```

The macro only gives the name. The type stands with the parameter, so the page decides what it takes. A value that doesn't fit is answered with a 400, or with what `#[path_param(error = ...)]` says: see [path parameters](path_param.md).

The name of the file doesn't matter. Name it as you like, such as `id.clot` or `post_id.clot`.

Everything in the file has this address: its layouts, layers and routes too, and `#[page("./edit")]` is at `/posts/{post_id}/edit`. Files in the folder `src/app/posts/id` are below it, and can take `post_id` as well.

## Linking

Give the value to [`href!`](href.md) by the name of the parameter:

<!-- hidden
module_router!()
-->
<!-- file src/app/posts/id.clot
namespace APP.posts.id

// src/app/posts/id.clot
module_param!(post_id)

#[page]
fn page(post_id: u64) -> View {
    view! { <h1>"Post " (post_id)</h1> }
}
-->
<!-- file src/app/docs/path.clot
namespace APP.docs.path

// src/app/docs/path.clot, for /docs/{*path}
module_param!(*path)

#[page]
fn page(path: Vec<str>) -> View {
    view! { <p>(std.text.join(path, " / "))</p> }
}
-->
```blood
// src/app/posts.clot
#[page]
fn page() -> View {
    // /posts/42
    view! { <a href=(href!(posts.id.page, post_id: 42))>"A post"</a> }
}
```

`posts.id` is the end of the namespace of the other file.

## The rest of the address

A `*` before the name takes everything that is left, which is at least one part. The parameter is a `Vec<str>`:

```blood ignore
// src/app/docs/path.clot, for /docs/{*path}
module_param!(*path)

#[page]
fn page(path: Vec<str>) -> View {
    view! { <p>(std.text.join(path, " / "))</p> }
}
```

Nothing can be below such a file.

## One for each file

A file has one `module_param!`. For a second part, add a file in the folder of that name with its own, or write the part in the address of one handler: `#[page("./{comment_id}")]`.
