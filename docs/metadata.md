# Titles and link previews

Metadata is what a page says about itself to browsers, search engines and the apps where people share links: its title, a description, a picture for the preview. Layouts say what holds for every page, and pages replace what they need to.

## Set it

Put a `Metadata` in the `with(...)` of a layout or a page:

```blood
#[layout("/", with(
    Metadata.new()
        .title("Acme")
        .description("Everything you need for tea.")
))]
fn shell(slot: Slot) -> View {
    view! {
        <!DOCTYPE html>
        <html>
            <head>metadata.tags()</head>
            <body>(slot)</body>
        </html>
    }
}

#[page("/products", with(Metadata.new().title("Products")))]
fn products() -> View {
    view! { <h1>"Products"</h1> }
}
```

The products page has the title "Products" and the description of the layout.

Each field comes from the page, or else from the closest layout that says something about it. A page can also take a field away: `.no_description()` leaves out the description, whatever a layout says. The settings inside `robots`, `open_graph` and `twitter` are combined one by one in the same way. Only the pictures of a preview go together: those of a page replace all those of its layouts.

## Show it

`metadata.tags()` writes the tags. Put it first in the `<head>`, because it starts with `<meta charset="utf-8">`, which browsers look for at the start of a page. It also writes a viewport and a kind of page for previews when nobody sets them. Other fields without a value give no tag.

A `Metadata` that no layout or page shows this way is a mistake, and the build says so.

To write some of the tags yourself, use the ones you want from `metadata.tag`:

```blood
#[layout("/", with(Metadata.new().title("Acme")))]
fn shell(slot: Slot) -> View {
    let page = metadata()
    view! {
        <!DOCTYPE html>
        <html>
            <head>
                metadata.tag.charset()
                metadata.tag.viewport(metadata: page)
                <title>(page.title() ?? "Acme") " | Tea"</title>
                metadata.tag.open_graph(metadata: page)
            </head>
            <body>(slot)</body>
        </html>
    }
}
```

There are `charset`, `viewport`, `title`, `description`, `canonical`, `robots`, `theme_color`, `open_graph` and `twitter`.

## Read it

`metadata()` gives what the page and its layouts say together. It works in a page, a layout and a component. Here a component uses the title as a heading:

```blood
#[component]
fn page_heading() -> View {
    view! {
        if let Some(title) = metadata().title() {
            <h1>(title)</h1>
        }
    }
}
```

## Load it for each request

What is in `with(...)` runs for each request, before the page. In a block it can use the parameters of the page and its services, and it can fail as the page can:

<!-- hidden
struct Product { name: str, description: str }

fn find_product(id: u64) -> Product fails { Error } {
    if id != 1 { fail not_found() }
    Product { name: "Teapot", description: "Holds six cups." }
}

#[layout("/")]
fn shell(slot: Slot) -> View { view! { <html><head>metadata.tags()</head><body>(slot)</body></html> } }
-->
```blood
#[memoize]
fn product(id: u64) -> Product needs { Memo } fails { Error } {
    find_product(id)?
}

#[page("/products/{id}", with({
    let p = product(id)?
    Metadata.new().title(p.name).description(p.description)
}))]
fn product_page(id: u64) -> View needs { Memo } fails { Error } {
    view! { <h1>(product(id)?.name)</h1> }
}
```

[`#[memoize]`](context/memoize.md) keeps the product, so it's loaded once for the metadata and the page together.

When a parameter of the page doesn't fit its type, the metadata says nothing, and the page answers with its own error.

A title can be a [translation](l10n.md): write `.title(t!(title))`.

## Fields

### Title and description

`title` is the text of `<title>`. `description` is a short summary that search engines may show below it. Neither has a value of its own. `.no_description()` takes the description away.

### Canonical address

`canonical` says which address is the right one when a page has several. `Url.Current` is the address of the request without its query, which suits a layout:

<!-- hidden
#[layout("/", with(
    Metadata.new().canonical(Url.Current)
))]
fn shell(slot: Slot) -> View { view! { <html><head>metadata.tags()</head><body>(slot)</body></html> } }
-->
```blood
#[page("/tea", with(Metadata.new().canonical(href!(products))))]
fn tea() -> View { view! { <h1>"Tea"</h1> } }

#[page("/products")]
fn products() -> View { view! { <h1>"Products"</h1> } }
```

It also takes text, such as `"/products"` or a whole address. `.no_canonical()` takes it away.

Search engines want whole addresses, and an app can't know its own. Say it in `main.blood`:

<!-- clot
#[page("/", with(Metadata.new().canonical(Url.Current)))]
fn home() -> View { view! { <html><head>metadata.tags()</head></html> } }
-->
```blood main
pub fn main() fails { std.sys.IoError, http.RouteConflict, clotweb.BadBaseUrl } {
    provide {
        std.sys.Host, std.tasks.PoolTasks
        clotweb.BaseUrl.Is("https://example.com")
        APP.clotapp.Live
    } { clotweb.start(3000)? }
}
```

Write the name of your app in place of `APP`. `/products` then becomes `https://example.com/products`. An app that uses `canonical`, or an address or picture in `open_graph`, needs this line, and doesn't compile without it. If the base address isn't a whole one, the app stops when it starts and says why.

### Viewport

`viewport` tells phones how wide to make the page. Without it, that is `width=device-width, initial-scale=1`. `.no_viewport()` leaves out the tag.

### Search engines

`robots` says whether search engines may show the page and follow its links:

<!-- hidden
#[layout("/")]
fn shell(slot: Slot) -> View { view! { <html><head>metadata.tags()</head><body>(slot)</body></html> } }
-->
```blood
#[page("/drafts", with(Metadata.new().robots(Robots.new().index(false).follow(false))))]
fn drafts() -> View {
    view! { <h1>"Drafts"</h1> }
}
```

Both are allowed unless you say otherwise. A page can set one of them and keep what its layout says about the other.

### Theme color

`theme_color("#0f766e")` is the color that some browsers give the bar around the page. `.no_theme_color()` takes it away.

### Open Graph

`open_graph` is what a link to the page looks like in a chat or a post:

<!-- hidden
#[layout("/")]
fn shell(slot: Slot) -> View { view! { <html><head>metadata.tags()</head><body>(slot)</body></html> } }
-->
```blood
#[page("/brewing", with(
    Metadata.new().title("Brewing tea").open_graph(
        OpenGraph.new()
            .site_name("Acme")
            .kind(.Article)
            .image(
                Image.new(asset!("./photo.jpg"))
                    .size(1200, 630)
                    .alt("A teapot beside two cups of tea")
            )
    )
))]
fn brewing() -> View {
    view! { <h1>"Brewing tea"</h1> }
}
```

| Method | What it sets | Without it |
|---|---|---|
| `title` | The title of the preview | The title of the page |
| `description` | The text of the preview | The description of the page |
| `url` | The address of the page | The canonical address |
| `site_name` | The name of the website | Nothing |
| `kind` | `.Website` or `.Article` | `.Website` |
| `image` | A picture | No picture |

An Open Graph title in a layout goes before the titles of the pages. Leave it out there if each preview should show the title of its own page.

`image` takes an address, an [`asset!`](asset.md) or an `Image` with a size and a text for people who can't see it. Call it again for more pictures. `.no_images()` takes away those of a layout.

### X

`twitter` sets what only X uses. The title, text and pictures come from Open Graph:

<!-- hidden
#[layout("/")]
fn shell(slot: Slot) -> View { view! { <html><head>metadata.tags()</head><body>(slot)</body></html> } }
-->
```blood
#[page("/news", with(
    Metadata.new().twitter(
        Twitter.new()
            .card(.SummaryLargeImage)
            .site("@acme")
            .creator("@ada")
    )
))]
fn news() -> View {
    view! { <h1>"News"</h1> }
}
```

`card` is `.Summary`, with a small picture beside the text, or `.SummaryLargeImage`. Without it, a page with pictures gets the large one. `site` is the account of the website, and `creator` that of the author.

[examples/metadata](../examples/metadata) is an app that uses most of this.
