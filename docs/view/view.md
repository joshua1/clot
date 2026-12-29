# view!

`view! { }` holds HTML, with Blood in the places where something changes. It works in `.clot` files, and clot compiles it to Blood that writes the page.

```blood
#[page("/")]
fn home() -> View {
    view! {
        <!DOCTYPE html>
        <html>
            <head>
                <meta charset="utf-8">
                <link rel="stylesheet" href="/app.css">
            </head>
            <body>
                <label for="email">Email</label>
                <input type="email" id="email" aria-label="Email address">
                <hr>
            </body>
        </html>
    }
}
```

It is HTML with a few rules:

- Every element is closed, except the ones that HTML never closes, such as `<br>`, `<hr>` and `<img>`. A tag that is missing or closes the wrong element is a mistake when you build.
- Names can have `-`, `:` and `.` in them: `data-post-id`, `aria-label`, `xmlns:xlink`, `hx-get`. So can the names of elements, for custom elements such as `<my-widget>`.
- Blood's keywords are ordinary names there, so `type="button"` and `for="email"` work.
- `// a comment` and `<!-- a comment -->` don't reach the browser.
- The text of a `<script>` or `<style>` is copied as it is.

## Text

Text can stand as it is, or in quotes:

```blood view
<p>Don't panic: this is <em>just</em> HTML &amp; Blood</p>
<p>"Total (with tax): " <b>"12"</b></p>
```

- **Without quotes,** white space counts as it does in HTML, and `&amp;` is an entity. A `(`, `{` or `}` ends the text, because Blood starts or ends there.
- **In quotes,** every character is text, and so is each space. White space outside the quotes is dropped, so put the space in them: `"Hello, " (name)`.

A `$` is only a dollar in both. To put a value in the page, use brackets.

## Values

`(value)` puts a Blood expression in the page and makes it safe: `<`, `>` and `&` in it are shown, and never read as HTML.

```blood
struct User { name: str }

#[component]
fn greeting(user: User) -> View {
    let sidebar = view! { <aside>"News"</aside> }
    view! {
        <h1>"Hello, " (user.name) "!"</h1>
        (sidebar)
    }
}
```

Text, numbers, `bool`, a `View` and an `Html` can be shown. So can an `Option`, which shows nothing for `None`, and a `Vec`, which shows its items one after another. What is in the brackets is ordinary Blood, so `("Hello, ${user.name}!")` works too.

As an attribute's value:

```blood
#[component]
fn open_link(url: str, is_current: bool) -> View {
    view! { <a href=(url) data-current=(if is_current { "yes" } else { "no" })>"Open"</a> }
}
```

The names of attributes and elements can be values as well:

```blood
#[component]
fn loaded(tag: str) -> View {
    let attr = "data-state"
    view! { <(tag) (attr)="ready">"Loaded"</(tag)> }
}
```

A name that isn't a plain one can't break out of its place: such an element becomes a `div`, and such an attribute is left out.

Several values make up one attribute when they stand in a second pair of brackets:

```blood
#[component]
fn step(number: u64, of: u64) -> View {
    view! { <li title=(("Step ", number, " of ", of))>(number)</li> }
}
```

`(unescaped(html))` puts HTML in the page as it is. Use it only for text you trust, because anything a visitor typed could run code in other visitors' browsers.

## Control flow

### `if`

```blood
struct User { name: str }

#[component]
fn account(user: Option<User>) -> View {
    view! {
        if let Some(user) = user {
            <a href="/account">(user.name)</a>
        } else {
            <a href="/login">"Sign in"</a>
        }
    }
}
```

`if user is .Some(user)`, as Blood writes it, does the same. `else if` works too.

In a tag, each branch holds attributes:

```blood
#[component]
fn posts_link(current: bool) -> View {
    view! {
        <a
            href="/posts"
            if current {
                aria-current="page"
                class="active"
            }
        >
            "Posts"
        </a>
    }
}
```

### `for`

```blood
struct Post { url: str, title: str }

#[component]
fn post_list(posts: Vec<Post>) -> View {
    view! {
        <ul>
            for post in posts {
                <li><a href=(post.url)>(post.title)</a></li>
            }
        </ul>
    }
}
```

`break;` and `continue;` work in it, with their `;`. In a tag, a loop adds attributes:

```blood
#[component]
fn box(attrs: Vec<(str, str)>) -> View {
    view! {
        <div
            for (name, value) in attrs {
                (name)=(value)
            }
        ></div>
    }
}
```

### `match`

```blood
enum Status { Draft, Published { title: str }, Archived }

#[component]
fn status_label(status: Status, show_archived: bool) -> View {
    view! {
        match status {
            .Draft => <span>"Draft"</span>,
            .Published { title } => {
                <a href="/posts">(title)</a>
                " is online"
            }
            .Archived if show_archived => <span>"Archived"</span>,
            _ => "",
        }
    }
}
```

An arm holds one node, or a block with several. In a tag, an arm holds attributes:

```blood
enum State { Open, Closed }

#[component]
fn ticket(state: State) -> View {
    view! {
        <article
            match state {
                .Open => class="open",
                .Closed => aria-disabled="true",
            }
        ></article>
    }
}
```

### `let`

`let` names a value for what follows it, up to the end of the element it's in. In a tag, that is for the attributes after it.

```blood
struct Post { title: str, slug: str }

#[component]
fn teaser(post: Post) -> View {
    view! {
        <article>
            let title = post.title.trim();
            <h1>(title)</h1>
            <a
                let href = "/posts/${post.slug}";
                href=(href)
                data-slug=(post.slug)
            >
                "Read"
            </a>
        </article>
    }
}
```

## Components

A [component](component.md) is called with `name: value` arguments and commas between them. What comes after those is its content, without commas:

<!-- hidden
#[component]
fn panel(title: str, #[default] child: Child) -> View { view! { <section><h2>(title)</h2>(child)</section> } }
#[component]
fn badge(label: str, tone: str) -> View { view! { <span class=(tone)>(label)</span> } }
-->
```blood view
panel(
    title: "Profile",
    <p>"Account details"</p>
    badge(label: "Active", tone: "success")
)
```

A word with a bracket straight after it is always a component. Write text such as `"item(s)"` in quotes.

### Keys

A [signal](../runtime.md#signals), a [shard](../runtime/shard.md), a [live part](live.md) and an element id each belong to the place where the component stands in the page. That is how the browser knows them again when the page is rendered once more. In a loop, every turn has the same place, so say with `#[key(...)]` what tells the turns apart:

```blood
struct Post { id: u64, title: str }

#[component]
fn post_card(title: str) -> View {
    let open = signal(false)
    view! {
        <article>
            <h2>(title)</h2>
            <button @click=$(|_e| open.toggle())>"More"</button>
        </article>
    }
}

#[component]
fn all_posts(posts: Vec<Post>) -> View {
    view! {
        #[key(post.id)]
        for post in posts {
            post_card(title: post.title)
        }
    }
}
```

Choose something that stays with the item when the list changes, such as its id in the database. A loop needs a key only when something in it keeps state, and then the compiler asks for it.

### Element ids

`element_id()` gives an id that no other element on the page has, for when one element has to name another. It stays the same when the component is rendered again.

```blood
#[component]
fn email_field() -> View {
    let id = element_id()
    view! {
        <label for=(id)>"Email"</label>
        <input id=(id) type="email" name="email">
    }
}
```

In a loop, call it in the body and give the loop a key:

```blood view
#[key(name)]
for name in ["email", "phone"] {
    let id = element_id();
    <label for=(id)>(name)</label>
    <input id=(id) name=(name)>
}
```

## Views as values

At the end of a component, `view! { }` writes straight to the page. Anywhere else it's a value of type `View`, which is made at once and can be shown later, more than once, or not at all:

```blood
#[component]
fn article(title: str) -> View {
    let line = view! { <hr> }
    view! {
        (line)
        <h1>(title)</h1>
        (line)
    }
}
```

An ordinary function can return one too, and `.html` gives its text. The example [routerless](../../examples/routerless) makes a whole document that way, without a server.

```blood
fn price_tag(price: u64) -> str {
    let tag = view! { <b>"$" (price)</b> }
    tag.html
}
```

## Several slow things

The components of a view are rendered one after another, in the order they stand. When a page needs several slow things, Blood's `all { }` gets them at the same time:

<!-- hidden
pub shareable service Shop { fn orders() -> u64; fn products() -> u64; }
-->
```blood
#[page("/")]
fn dashboard() -> View needs { Shop, std.tasks.Tasks } {
    let (orders, products) = all { Shop.orders(), Shop.products() }
    view! {
        <p>(orders) " orders"</p>
        <p>(products) " products"</p>
    }
}
```

To send the page before a slow part is ready, use [`suspense`](live.md#suspense). Those parts are rendered at the same time as each other.

## Attributes that may be missing

An attribute with a `bool` is there when it's `true`, and left out when it's `false`. With an `Option`, `None` leaves it out.

```blood
#[component]
fn save_button(is_disabled: bool, is_current: bool, hint: Option<str>) -> View {
    view! {
        <button disabled=(is_disabled) aria-current=(then_some(is_current, "page")) title=(hint)>"Save"</button>
    }
}
```

- `<input disabled>` is always disabled. So is `<input disabled="false">`, because HTML only looks at whether it's there.
- `aria-expanded` and a few others want the words `true` and `false`. Give them text: `aria-expanded=(if open { "true" } else { "false" })`.
- When a tag gets an attribute twice, through [`(attrs)`](attributes.md) for example, the last one wins.
- An address, as in `href`, `src` or `action`, can't be a `javascript:` link. It becomes `about:invalid`.

For a class list with parts that may be missing, use [`class!`](class.md).

## Status and headers

A page can say which status and headers it's sent with. These show nothing themselves:

```blood
#[page("/old")]
fn gone() -> View {
    view! {
        (StatusCode.GONE)
        (("Cache-Control", "no-store"))
        <h1>"This page is gone"</h1>
    }
}
```

The first one in the order of the page counts, for the status and for each header. So a layout that names a header before its `(slot)` overrides its pages, and after it, gives them a default:

```blood
#[layout("/docs")]
fn docs_layout(slot: Slot) -> View {
    view! {
        <main>(slot)</main>
        (("Cache-Control", "max-age=60"))
    }
}
```

To stop a page and show another answer, such as a 404, [fail with an error](../router/error.md).

## What a view needs

A component asks for what it uses from the rest of the app with `needs { ... }`, and whatever shows that component has to ask for it too. A component that can fail says so with `fails { ... }`, and so does what shows it. Its failure is passed on by itself, without a `?`.

```blood
pub service Weather { fn today(city: str) -> str fails { Error }; }

#[component]
fn forecast(city: str) -> View needs { Weather } fails { Error } {
    view! { <p>(Weather.today(city)?)</p> }
}

#[page("/weather")]
fn weather_page() -> View needs { Weather } fails { Error } {
    view! {
        <h1>"Weather"</h1>
        forecast(city: "Oslo")
    }
}
```

[Context](../context.md) is about where these services come from. To show something in place of a part that failed, use an [`error_boundary`](live.md#error_boundary).

## Types of your own

Write `clotweb.Node` for a type to show it with `(value)`, and `clotweb.Attr` to use it as an attribute's value:

```blood
struct Money { cents: u64 }

impl clotweb.Node for Money {
    fn put(v: Self, mut o: clotweb.Out) { clotweb.node(mut o, "€ ${v.cents / 100}") }
}
impl clotweb.Attr for Money {
    fn attr(v: Self, mut o: clotweb.Out, open: str) { clotweb.attr(mut o, open, v.cents) }
}

#[component]
fn price(amount: Money) -> View {
    view! { <data value=(amount)>(amount)</data> }
}
```

`clotweb.node` and `clotweb.attr` make what they write safe. `o.raw(...)` writes HTML as it is, so give it only text you trust.

## HTML strings

Blood has HTML strings of its own, `html"..."`. They work wherever Blood does, also in plain `.blood` files, and a page can return one:

```blood
#[page("/about")]
fn about() -> View {
    let name = "Ada & Bob"
    html"<h1>About</h1><p>Written by $name</p>"
}
```

`$name` and `${...}` put a value in and make it safe. The rest is a Blood string, so a `"` in it is written `\"`, or the whole string goes between `"""`.

| | `view! { }` | `html"..."` |
|---|---|---|
| Values are made safe | Yes | Yes |
| Tags are checked | When you build | When it runs, and only with `html.strict"..."?` |
| Components, signals, `$(...)`, shards, `suspense`, `live!` | Yes | No |

Each can hold the other: `(some_html)` in a view, and `$some_view` in a string.

```blood
fn signature(name: str, site: str) -> html.Html { html"<a href=\"$site\">$name</a>" }

#[component]
fn footer() -> View {
    view! { <footer>(signature("Ada", "https://ada.example"))</footer> }
}
```

A view with a `suspense` or a `live!` in it can't go in a string. Nothing is shown there then, and `html.strict` fails.

The app needs `html` among the `deps` in its `package.blood`:

```blood ignore
Dep { name: "html", source: .Blood }
```

## Different from Topcoat

- Views aren't lazy: what is in a `view! { }` runs where it stands.
- Components are rendered one after another. Use `all { }` or `suspense` for things that should run at the same time.
