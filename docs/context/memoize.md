# Memoize

`#[memoize]` on a function keeps its result for the rest of the request. Another call with the same arguments gets that result, and the function doesn't run again. The next request starts with nothing kept.

Use it for what several parts of a page need and what takes time, such as looking up who is signed in.

## Setup

Put the attribute on a function in a `.clot` file, and add `Memo` to its `needs`:

```blood
struct User { name: str }
pub service Users { fn find(id: u64) -> Option<User>; }

#[memoize]
fn find_user(id: u64) -> Option<User> needs { Users, Memo } { Users.find(id) }

#[page("/users/{id}")]
fn user(id: u64) -> View needs { Users, Memo } fails { Error } {
    let user = find_user(id) ?? fail not_found()
    view! {
        <h1>(user.name)</h1>
        greeting(id: id)
    }
}

#[component]
fn greeting(id: u64) -> View needs { Users, Memo } {
    view! { if let Some(user) = find_user(id) { <p>"Hello, " (user.name)</p> } }
}
```

Here `Users.find` runs once. The page and the component each get a copy of the result.

What calls such a function needs `Memo` as well, up to the page. clot provides it, so `main` has nothing to do for it.

## What is kept

Each function has its own results, one for each set of arguments:

```blood
#[memoize]
fn sum(x: i64, y: i64) -> i64 needs { Memo } { x + y }

#[route(GET "/sums")]
fn sums() -> str needs { Memo } {
    let first = sum(1, 2)  // runs
    let again = sum(1, 2)  // doesn't
    let other = sum(1, 3)  // runs
    "$first $again $other"
}
```

Of a function that can fail, only a result is kept. After a failure, the next call runs it again.

A function can call itself, with other arguments:

```blood
#[memoize]
fn factorial(n: u64) -> u64 needs { Memo } { if n <= 1 { 1 } else { n * factorial(n - 1) } }
```

**Only the arguments count.** If a [layer](../router/layer.md) provides another `Greeting` for part of a request, a function that was called before still gives what it made of the first one. Pass what makes a difference as an argument.

## What it takes

- The arguments are plain data that can be compared, such as numbers, `str`, and structs with `@derive(Eq, Hash)`. A `Request` or an `f64` isn't. Take what you need out of the request and pass that.
- The function returns something.

The compiler says so when one of these doesn't fit.

## Where it works

Pages, layouts, components, shards, routes, procedures and layers can all call such a function, and share what is kept during a request.

What is in a `suspense` or a `live!` is rendered on its own, and starts with nothing kept. Pass it what the page has looked up already, as an argument.

In a test of the function itself, provide `APP.clotapp.Memo.Fresh`, with the name of your app in place of `APP`. `clotweb.ask` does it for you.

To keep results for longer than a request, keep them in a [layer](../context.md#sharing-state-between-requests) of the service that has the data.

## Example: who is signed in

The layout shows the visitor's name, and the page greets them. The database is asked once:

```blood
struct User { name: str }
pub service Users { fn signed_in(session: TokenHash) -> Option<User>; }

#[memoize]
fn current_user() -> Option<User> needs { Users, Sessions, Memo } fails { Error } {
    let session = Sessions.token_hash()? ?? return .None
    Users.signed_in(session)
}

#[layout("/")]
fn root(slot: Slot) -> View needs { Users, Sessions, Memo } fails { Error } {
    let user = current_user()?
    view! {
        <header>
            match user {
                Some(user) => { "Hello, " (user.name) }
                None => <a href="/login">"Sign in"</a>,
            }
        </header>
        (slot)
    }
}

#[page("/")]
fn dashboard() -> View needs { Users, Sessions, Memo } fails { Error } {
    let user = current_user()? ?? fail see_other("/login")
    view! { <h1>"Welcome, " (user.name)</h1> }
}
```

## Different from Topcoat

Callers get a copy instead of a reference, so there is no `as_ref`. What a function reads from its surroundings isn't tracked: see [what is kept](#what-is-kept).
