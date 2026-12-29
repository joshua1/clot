# Path parameters

A part of an address in braces, such as `{post_id}`, takes any value. A function reads it with a parameter of the same name.

```blood
#[page("/posts/{post_id}")]
fn post(post_id: u64) -> View {
    view! { <h1>"Post " (post_id)</h1> }
}
```

This works in [pages](page.md), [routes](route.md), [layouts](layout.md) and [layers](layer.md). An address can have several such parts, and the function takes those it needs, in any order. A layout or layer can only take the parts of its own address. A parameter that the address doesn't have is a mistake the compiler reports.

With [module routing](module.md), `#[page("./{post_id}")]` adds a part to the address of the file, and [`module_param!`](module_param.md) makes the file itself stand for one.

## Types

The type of the parameter says what fits:

- `str` takes any text. `%20` and the like are decoded already.
- `u8` to `u64`, `i8` to `i64`, `f64` and `bool` take a value of that type.
- An `enum` of yours with `@derive(http.ParamValue)` takes the names of its variants, in small letters or as you wrote them.

```blood
@derive(http.ParamValue)
enum Shelf { Tea, Coffee }

#[page("/shelves/{shelf}")]
fn show_shelf(shelf: Shelf) -> View {
    // /shelves/tea and /shelves/coffee, and nothing else
    let title = match shelf { .Tea => "Our tea", .Coffee => "Our coffee" }
    view! { <h1>(title)</h1> }
}
```

For another type, implement `http.ParamValue` yourself.

## When a value doesn't fit

The function doesn't run. The answer is `400 Bad Request`, with the text `bad request: invalid value for path parameter "post_id"`. `#[path_param(error = ...)]` before the parameter names another answer:

```blood
#[page("/posts/{post_id}")]
fn post(#[path_param(error = not_found)] post_id: u64) -> View {
    view! { <h1>"Post " (post_id)</h1> }
}
```

It takes any of the [errors](error.md):

- `not_found`, `unauthorized`, `forbidden` or `bad_request`
- `bad_request("a post has a number")`, with a text for the visitor
- `redirect("/posts")`, `redirect_permanent("/posts")` or `see_other("/posts")`

A number that fits its type can still be a post that isn't there. That is for the function to check: `find_post(post_id) ?? fail not_found()`.

## The rest of an address

`{*doc_path}` takes everything that is left, as a `Vec<str>` with one text for each part. It stands at the end of an address and needs at least one part, so `/docs` itself is another page.

```blood
#[page("/docs/{*doc_path}")]
fn document(doc_path: Vec<str>) -> View {
    // /docs/guides/getting%20started gives "guides" and "getting started".
    view! {
        <ul>
            for part in doc_path { <li>(part)</li> }
        </ul>
    }
}
```

## Which one answers

An address that is written out goes before one with a parameter, and a parameter before the rest of an address. With pages at `/posts/new`, `/posts/{post_id}` and `/{*path}`, a request for `/posts/new` gets the first.

## Links

[`href!`](href.md) takes the value of each part by its name:

```blood
#[page("/posts/{post_id}")]
fn post(post_id: u64) -> View { view! { <h1>"Post " (post_id)</h1> } }

#[page("/docs/{*doc_path}")]
fn document(doc_path: Vec<str>) -> View { view! { <h1>(std.text.join(doc_path, " / "))</h1> } }

#[page("/")]
fn home() -> View {
    view! {
        // /posts/1
        <a href=(href!(post, post_id: 1))>"The first post"</a>
        // /docs/guides/getting%20started
        <a href=(href!(document, doc_path: ["guides", "getting started"]))>"Guides"</a>
    }
}
```

A value stays inside its part: `"a/b"` becomes `a%2Fb`.

## Different from Topcoat

The rest of an address is always a list of `str`, not of another type. A request with an encoded slash (`%2F`) in it is answered with a 400.
