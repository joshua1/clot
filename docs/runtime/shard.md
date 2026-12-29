# Shards

A shard is a component that the server renders again when what it depends on changes in the browser. The rest of the page stays as it is.

```blood
pub shareable service Shop { fn find(query: str) -> Vec<str>; }

#[shard]
fn results(query: str) -> View needs { Shop } {
    view! { <ul>for product in Shop.find(query) { <li>(product)</li> }</ul> }
}

#[component]
fn search() -> View needs { Shop } {
    let query = signal("")
    view! {
        <input :value=$(query.get()) @input=$(|e: Event| query.set(e.target.value))>
        results(query: $(query.get()))
        results(query: "shoes")
    }
}
```

Use a shard like a [component](../view/component.md). An argument is a value, or a [runtime expression](expr.md) that follows its signals. The page is sent with the shard in it. When `query` changes, the browser asks the server for the first shard alone, and changes what is different in it. The second has nothing that changes.

- Fields keep their focus and what is typed in them.
- Changes at the same moment make one request. When a newer one starts, the older one is dropped.
- Elements are matched by their place, or by their `id`. When the items of a list can change places, give each an `id`.
- In a loop, a shard needs a [key](../view/view.md#keys).

**A shard has an address of its own.** Anyone can ask for it, with any arguments and signal values of the right types.

## Signals in a shard

A shard can have signals of its own. When it reads one outside `$(...)`, it's rendered again when that signal changes, and not the whole page:

```blood
pub shareable service Shop { fn products(page: u32) -> Vec<str>; }

#[shard]
fn products() -> View needs { Shop } {
    let page = signal(1u32)
    // The number comes from the browser, so keep it within limits.
    let shown = std.num.clamp(page.get(), 1, 50)
    view! {
        <ul>for product in Shop.products(shown) { <li>(product)</li> }</ul>
        <button @click=$(|_e| if page.get() > 1 { page.decrement() })>"Previous"</button>
        <button @click=$(|_e| page.increment())>"Next"</button>
    }
}
```

The browser sends the values of the shard's signals along, so they stay when an argument changes.

A shard can also take a signal from its caller. Then it can change the signal too, and only a read in the shard makes it depend on it:

```blood
pub shareable service Shop { fn find(query: str, limit: u64) -> Vec<str>; }

#[shard]
fn results(query: str, limit: Signal<u64>) -> View needs { Shop } {
    // A new limit counts from the next time on. By itself it renders nothing.
    let most = std.num.min(limit.get_untracked(), 100)
    view! { <ul>for product in Shop.find(query, most) { <li>(product)</li> }</ul> }
}

#[component]
fn search() -> View needs { Shop } {
    let query = signal("")
    let limit = signal(10u64)
    view! {
        <input @input=$(|e: Event| query.set(e.target.value))>
        <button @click=$(|_e| limit.set(50))>"Longer lists"</button>
        results(query: $(query.get()), limit: limit)
    }
}
```

[Reading signals on the server](../runtime.md#reading-signals-on-the-server) has the rules for these reads.

## Check who is asking

When the browser asks for a shard, its page and layouts don't run, and neither do the checks in them. So check in the shard:

```blood
pub shareable service Users { fn signed_in(session: TokenHash) -> Option<str>; }
pub shareable service Ledger { fn rows(user: str, account: str) -> Vec<str> fails { Error }; }

fn require_user() -> str needs { Sessions, Users } fails { Error } {
    let session = Sessions.token_hash()? ?? fail unauthorized()
    Users.signed_in(session) ?? fail unauthorized()
}

#[shard]
fn ledger(account: str) -> View needs { Sessions, Users, Ledger } fails { Error } {
    let user = require_user()?
    let rows = Ledger.rows(user, account)?
    view! { <ul>for row in rows { <li>(row)</li> }</ul> }
}
```

Also check whether this user may see what the arguments ask for. `Ledger.rows` gets the user for that.

## What it takes

- Parameters are of the [types an expression knows](expr.md#types-and-what-they-can-do), or a `Signal` of one. A shard can't take content or attributes.
- A parameter `req: Request` gets the request, and isn't an argument.
- What the page put in its [context](../context.md) isn't there when the browser asks for the shard. Pass it as an argument, or let the shard find it.
- A shard can hold a [`live!`](../view/live.md) or a [`suspense`](../view/live.md#suspense). It can't be the component in a `suspense` itself.

## Its address

clot makes an address that starts with `/_clot/` and changes when you rename or move the function. To choose one:

```blood
#[shard("/search/results")]
fn results(query: str) -> View { view! { <p>"Results for " (query)</p> } }
```

The arguments are in the body of a `POST`, so the address has no `{...}` parts. A [layer](../router/layer.md) goes around the shards below its address. A shard without an address of its own is only inside a layer at `/`.
