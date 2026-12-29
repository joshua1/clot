# Cookies

You read and write cookies through a jar, which every part of a request shares. What you add or remove goes out with the answer as `Set-Cookie` headers, also when that answer is an error or a redirect.

A function that uses cookies has `Cookies` in its `needs`. clot provides it for each request, so plain cookies take no setup.

## Reading and writing

`clotweb.cookies()` gives the jar:

```blood
#[route(POST "/theme")]
fn toggle_theme() -> str needs { Cookies } {
    let jar = clotweb.cookies()
    let dark = if jar.get("theme") is .Some(theme) { theme.value == "dark" } else { false }
    let next = if dark { "light" } else { "dark" }
    jar.add(Cookie.new("theme", next).with_path("/"))
    next
}

#[route(POST "/theme/reset")]
fn reset_theme() needs { Cookies } { clotweb.cookies().remove(Cookie.new("theme", "").with_path("/")) }
```

- `get(name)` gives the cookie, with the changes made so far, or `None`.
- `add(cookie)` sends one with the answer.
- `remove(cookie)` has the browser forget one. Give it the path and domain the cookie was set with, or the browser keeps it.

`add` and `remove` also take a name and value: `jar.add(("theme", "dark"))`. A value can be any text. clot writes letters that a cookie can't hold as `%XX`, and reads them back.

## Write before the answer is sent

Cookies go out with the first bytes of the answer. A component in a `suspense` or with a `live!` is rendered after that, so it can't have `Cookies` in its `needs`: such an app doesn't compile. Read what it needs in the page, and pass that on:

```blood
#[page("/report")]
fn report() -> View needs { Cookies } {
    let theme = if clotweb.cookies().get("theme") is .Some(c) { c.value } else { "light" }
    clotweb.cookies().add(("last_report", "sales"))
    view! {
        suspense(
            fallback: view! { <p>"Loading..."</p> },
            figures(theme: theme)
        )
    }
}

#[component]
fn figures(theme: str) -> View { view! { <p class=(theme)>"42"</p> } }
```

In a route with an [event stream](router/content/sse.md) or a [WebSocket](router/content/websocket.md), you can read cookies at any time. Changes are lost once the stream has begun, and in a WebSocket always.

## Attributes

```blood
#[route(POST "/token/{token}")]
fn keep_token(token: str) needs { Cookies } {
    clotweb.cookies().add(
        Cookie.new("token", token)
            .with_path("/")
            .with_max_age(std.time.seconds(60 * 60))
            .with_secure(true)
            .with_http_only(true)
            .with_same_site(.Lax)
    )
}
```

There are also `with_domain`, `with_expires` and `with_partitioned`. Without `with_max_age` or `with_expires`, a cookie lasts until the browser is closed.

## Attributes for a whole jar

A jar can set attributes on every cookie that goes through it. Write one function for that, so that the whole app uses the same:

```blood
fn cookies() -> CookieJar {
    clotweb.cookies()
        .default_path("/")
        .default_http_only(true)
        .default_same_site(.Lax)
        .override_secure(true)
}

#[route(POST "/language/{code}")]
fn pick_language(code: str) needs { Cookies } { cookies().add(Cookie.new("language", code)) }
```

- `default_...` is for cookies that don't say it themselves.
- `override_...` is for all of them, whatever they say.

Both exist for `path`, `domain`, `max_age`, `secure`, `http_only`, `same_site` and `partitioned`.

## Names that browsers protect

A browser accepts a cookie whose name starts with `__Host-` only from this very host, over HTTPS and for every path. With `__Secure-` it only asks for HTTPS. A jar can add such a prefix and what belongs to it, and your code goes on using the name without it:

```blood
#[route(POST "/basket/{id}")]
fn keep_basket(id: str) -> str needs { Cookies } {
    let jar = clotweb.cookies().override_prefix_host()
    // Sent as `__Host-basket`, with `Secure` and `Path=/`, and without a domain.
    jar.add(Cookie.new("basket", id))
    if jar.get("basket") is .Some(basket) { "basket ${basket.value}" } else { "no basket" }
}
```

`override_prefix_secure` does it for `__Secure-`. With `default_prefix_host` and `default_prefix_secure`, a cookie keeps the attributes it has itself, also where a browser then refuses it.

## Signed and private cookies

A visitor can change their cookies. Two jars protect against that:

- `clotweb.signed_cookies()` signs each value. The browser can read it, but not change it.
- `clotweb.private_cookies()` encrypts it. The browser can't read it either.

A cookie that was tampered with counts as missing: `get` gives `None`.

```blood
#[route(POST "/discount")]
fn give_discount() needs { Cookies, CookieKey } { clotweb.signed_cookies().add(("discount", "10")) }

#[page("/checkout")]
fn checkout() -> View needs { Cookies, CookieKey } {
    let discount = clotweb.signed_cookies().get("discount")
    view! { if let Some(discount) = discount { <p>(discount.value) "% off"</p> } }
}
```

Read a cookie with the kind of jar that wrote it. All the settings above work on these jars too.

### The key

Both take the app's key from `CookieKey`, which `main` provides. In this code, `APP` is the name of your app:

```blood main
pub fn main() fails { std.sys.IoError, std.Malformed, clotweb.WeakKey, http.RouteConflict } {
    provide { std.sys.Host, std.tasks.PoolTasks } {
        let secret = std.enc.base64_decode_vec(std.sys.Env.var("COOKIE_KEY") ?? "", .Standard)?
        let key = clotweb.Key.from_bytes(secret)?
        provide { clotweb.CookieKey.Is(key), APP.clotapp.Live } { clotweb.start(3000)? }
    }
}
```

`Key.from_bytes` takes at least 64 random bytes. This makes some:

```sh
openssl rand -base64 64 | tr -d '\n'
```

Whoever has the key can make any cookie, so keep it out of your code. Use the same one after a restart and on every server, or older cookies count as missing. For trying things out, `clotweb.Key.generate()` makes a new key at each start. `clotweb.Key.derive_from(secret)` makes one from a secret of 32 random bytes or more.

For a key of your own beside the app's, use `clotweb.cookies().signed(key)` or `.private(key)`.

Blood's cryptography hasn't been audited yet.

## Typed values

A cookie store keeps a value of your own type in one cookie, as JSON:

```blood
@derive(std.Json, Default)
struct Cart { items: Vec<str> }

#[route(POST "/cart/{item}")]
fn add_item(item: str) -> str needs { Cookies, CookieKey } {
    let cart = clotweb.cookie_store<Cart>(clotweb.private_cookies(), "cart")
        .parse_or_default()
        .update { mut cart => cart.items.push(item.clone()) }
        .commit()
    "${cart.items.len()} items in the cart"
}
```

The store reads and writes through the jar you give it, with everything that jar does.

First say what to do when the cookie is missing, or holds something that isn't a `Cart`:

- `parse_or_default()` takes the type's default value.
- `parse_or(value)` takes the value you give.
- `parse()?` gives `None` for a missing cookie, and fails with `std.json.Bad` for one that doesn't fit. Use it when an old cookie must not be lost by accident.
- `set(value)` doesn't look at the cookie at all.

Then `read()` gives the value, `update` changes it and `set` replaces it. **Nothing is sent before `commit()`**, which also returns the value. Without it, the changes are gone. So do the work that can fail first, and commit last.

`remove()` has the browser forget the cookie. It works before and after reading it.

Write one function for each store, so that its name and jar are the same everywhere:

```blood
@derive(std.Json, Default)
struct Cart { items: Vec<str> }

fn cart() -> CookieStore<Cart> needs { Cookies, CookieKey } {
    clotweb.cookie_store<Cart>(clotweb.signed_cookies().default_path("/"), "cart").parse_or_default()
}

#[page("/cart")]
fn show_cart() -> View needs { Cookies, CookieKey } {
    view! { <ul>for item in cart().read().items { <li>(item)</li> }</ul> }
}

#[route(POST "/cart/empty")]
fn empty_cart() needs { Cookies, CookieKey } { let _ = cart().remove() }
```

The example [cookie](../examples/cookie) counts visits this way. To know who somebody is, use [sessions](session.md).

## Different from Topcoat

There is no `CookieLayer` to add. A jar has a function for each attribute, and no `map`.
