# Query parameters

`#[query_params]` on a struct makes it hold the query of an address, such as `?page=2&q=tea`. A page, route, layout or layer takes it as a parameter.

```blood
#[query_params]
struct Filter {
    page: Option<u32>
    q: Option<str>
}

// /posts, /posts?page=2, /posts?q=tea&page=3
#[page("/posts")]
fn posts(filter: Filter) -> View {
    view! {
        <p>"Page " (filter.page ?? 1)</p>
        <p>"Search: " (filter.q ?? "none")</p>
    }
}
```

Each field is the key of the same name. Keys that the struct doesn't have are left alone.

## Fields

| Type | What the query needs |
|---|---|
| `page: u32` | The key, with a value that fits |
| `page: Option<u32>` | Nothing. The field is `None` when the key is missing or empty, as in `?page=` |
| `page: u32 = 1` | Nothing. The field is 1 when the key is missing or empty |
| `tag: Vec<str>` | Nothing. The key can be there several times, as in `?tag=a&tag=b` |

Numbers, `bool`, `str` and an `enum` with `@derive(http.ParamValue)` can be values.

## When a query doesn't fit

The function doesn't run. The answer is `400 Bad Request`, with a text that names the key. `error = ...` names another answer:

```blood
#[query_params(error = not_found)]
struct Filter { page: Option<u32> }

#[page("/posts")]
fn posts(filter: Filter) -> View {
    view! { <p>"Page " (filter.page ?? 1)</p> }
}
```

It takes the same [errors](error.md) as a [path parameter](path_param.md#when-a-value-doesnt-fit).

### Clear the query with `redirect("?")`

A browser reads the address `?` as the page it's on, without a query. So this shows the page as if nobody had typed anything after it:

```blood
#[query_params(error = redirect("?"))]
struct Filter { page: Option<u32> }
```

Only use it when the page works without a query. Otherwise the browser is sent back to the same mistake again and again.

## Links

[`href!`](href.md#queries-and-fragments) takes the struct, or one value at a time:

```blood
#[query_params]
struct Filter { page: Option<u32>, q: Option<str> }

#[page("/posts")]
fn posts(filter: Filter) -> View {
    let next = Filter { page: .Some((filter.page ?? 1) + 1), q: filter.q.clone() }
    view! {
        // /posts?page=2, with the search that is there
        <a href=(href!(posts).query(next))>"Next page"</a>
        // /posts?page=1
        <a href=(href!(posts).with("page", "1"))>"First page"</a>
    }
}
```
