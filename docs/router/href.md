# Links

`href!` gives the address of a page or route by the name of its function. When the address changes, or the file moves, links follow.

## Link to a page

Give the name of the function, and use the result in an attribute such as `href` or `action`:

```blood
#[page("/")]
fn home() -> View {
    view! { <a href=(href!(about))>"About"</a> }
}

#[page("/about")]
fn about() -> View {
    view! { <h1>"About"</h1> }
}
```

For a page of another namespace, write that in front: `href!(settings.profile.page)`. The end of the namespace is enough when only one page fits. A name that doesn't exist is a mistake the compiler reports.

Write the address of another website, or of a place on the same page such as `href="#details"`, as plain text.

## Path parameters

Give each [part of the address](path_param.md) by its name, in any order. One that is missing, or that the address doesn't have, is a mistake the compiler reports.

```blood
#[page("/teams/{team}/posts/{post_id}")]
fn post(team: str, post_id: u64) -> View {
    // /teams/tea/posts/43
    view! { <a href=(href!(post, team: team, post_id: post_id + 1))>"Next post"</a> }
}

#[page("/docs/{*doc_path}")]
fn document(doc_path: Vec<str>) -> View {
    // /docs/guides/links
    view! { <a href=(href!(document, doc_path: ["guides", "links"]))>"About links"</a> }
}
```

A value stays inside its part: `"a/b"` becomes `a%2Fb`. A value that would lead to another address, such as `".."` or an empty text, makes the link `about:invalid`, which leads nowhere.

## Queries and fragments

| Write | To add |
|---|---|
| `.with("page", "2")` | One value to the query: text, a number such as `2u64`, or a `bool` |
| `.query(filter)` | The fields of a struct with [`#[query_params]`](query_params.md) or `@derive(http.Query)` |
| `.fragment("archive")` | The part after `#` |

```blood
#[query_params]
struct Filter { page: Option<u32>, q: Option<str> }

#[page("/posts")]
fn posts(filter: Filter) -> View {
    view! {
        // The same search, but on page 2
        <a href=(href!(posts).query(Filter { page: .Some(2), ..filter.clone() }))>"Next page"</a>
        // /posts?sort=new#archive
        <a href=(href!(posts).with("sort", "new").fragment("archive"))>"Archive"</a>
    }
}
```

`.query` and `.with` can be used several times. Each adds to what is there.

## Whole addresses

A link starts with `/`, as in `/posts/42`. `.absolute()` puts the address of the app in front, for a link that is read elsewhere, such as in a mail:

```blood
#[page("/posts/{post_id}")]
fn post(post_id: u64) -> View { view! { <h1>"Post " (post_id)</h1> } }

// https://example.com/posts/42
fn link_for_mail(post_id: u64) -> str needs { BaseUrl } {
    href!(post, post_id: post_id).absolute().resolve()
}
```

`main.blood` says what that address is: `clotweb.BaseUrl.Is("https://example.com")`. See [metadata](../metadata.md).

## The address as text

A view takes a link as it is, and so do `redirect`, `see_other` and `rewrite`. Anywhere else, `.resolve()` gives the text.

```blood
#[page("/posts")]
fn posts() -> View { view! { <h1>"Posts"</h1> } }

#[route(POST "/posts")]
fn publish() -> Error { see_other(href!(posts)) }

#[route(GET "/api/start")]
fn start() -> str { href!(posts).resolve() }
```

## Mark the page that is shown

`.is_current(req)` says whether a link leads to the page that was asked for:

```blood
#[page("/posts")]
fn posts() -> View { view! { <h1>"Posts"</h1> } }

#[component]
fn posts_link(req: Request) -> View {
    let link = href!(posts)
    let current = link.is_current(req)
    view! {
        <a
            href=(link)
            aria-current=(then_some(current, "page"))
            class=(class!("nav-link", "active" if current))
        >
            "Posts"
        </a>
    }
}
```

A link without a query fits whatever the query is, so it stays marked while a list is filtered. A link with a query needs the same one. The fragment doesn't count.

## A list of links

Every link has the type `Href`, so links to different pages can be in one list:

```blood
#[page("/")]
fn home() -> View { view! { <h1>"Home"</h1> } }

#[page("/posts")]
fn posts() -> View { view! { <h1>"Posts"</h1> } }

#[component]
fn nav(req: Request) -> View {
    let links: Vec<(str, Href)> = [("Home", href!(home)), ("Posts", href!(posts))]
    view! {
        <nav>
            for (label, link) in links {
                <a href=(link) aria-current=(then_some(link.is_current(req), "page"))>(label)</a>
            }
        </nav>
    }
}
```

## Load a page ahead

`link_attrs` gives the attributes of a link that clot's browser script loads before it's clicked. See [links in the browser](../runtime/link.md).

## Different from Topcoat

A link that can't be made is `about:invalid` or a mistake the compiler reports, where Topcoat panics. A query is added value by value or as a struct, not as a list of pairs.
