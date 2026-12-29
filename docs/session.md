# Sessions

With a session, a visitor signs in once and is known on every request after that. clot makes the session's token and carries it. Your app keeps whose session it is, in its own database.

## How it works

A token is 32 random bytes, which the browser sends with each request. By default it's in a cookie that scripts can't read and that is only sent over HTTPS.

Your app never stores the token itself. It stores the token's hash, with the user and the time the session ends. Somebody who reads your database can't sign in with a hash.

A function that uses the session has `Sessions` in its `needs`:

| | |
|---|---|
| `Sessions.start()?` | Starts a session with a new token, and gives what to store. For signing in |
| `Sessions.token_hash()?` | The hash of the token that came with this request, or `None`. Look it up in your database |
| `Sessions.stop()?` | Has the browser drop its token, and gives the hash to delete. For signing out |
| `Sessions.refresh()?` | Lets the session last its whole time again |
| `Sessions.rotate()?` | Goes on under a new token |

The token is read once for a request. After a change, the rest of the request sees the new session.

The session travels in a [cookie](cookie.md), so what holds for cookies holds here too: a component in a `suspense` or with a `live!` can't use it.

## Setup

`main` says how sessions work. In this code, `APP` is the name of your app:

```blood main
pub fn main() fails { std.sys.IoError, http.RouteConflict } {
    provide { std.sys.Host, std.tasks.PoolTasks, clotweb.SessionOptions.Usual, APP.clotapp.Live } {
        clotweb.start(3000)?
    }
}
```

`Usual` is 30 days, in a cookie called `__Host-session`. `clotweb.SessionOptions.With("id", std.time.seconds(14 * 24 * 60 * 60))` makes that two weeks, in `__Host-id`.

## Signing in

Check who it is first. Then start a session, and store what `start` returns:

<!-- hidden
@derive(std.Json)
pub struct User { pub name: str }
pub service Database { fn checked(name: str, password: str) -> Option<User>; fn keep(session: clotweb.Session, user: User); }
#[page("/account")]
fn account() -> View { view! { "Account" } }
-->
```blood
@derive(http.Query)
struct LoginForm { name: str, password: str }

#[route(POST "/login")]
fn login(Form(form): Form<LoginForm>) needs { Sessions, Database } fails { Error } {
    let user = Database.checked(form.name, form.password) ?? fail unauthorized()
    let session = Sessions.start()?
    Database.keep(session, user)
    fail see_other(href!(account))
}
```

`session.token_hash` is the key to store it under. Written as text, `"${session.token_hash}"`, it has 64 hexadecimal digits. `session.expires_at` is when the session ends.

`start` makes a new token every time. So nobody can have a visitor sign in with a token they know already.

## Who is signed in

Look the hash up, and refuse one that is missing or over. Write one function for it, and [memoize](context/memoize.md) it so that the database is asked once for a request:

<!-- hidden
pub struct User { pub name: str }
pub service Database {
    /// Whose session it is, if it isn't over.
    fn signed_in(session: TokenHash) -> Option<User>;
}
#[page("/login")]
fn login() -> View { view! { "Sign in" } }
-->
```blood
#[memoize]
fn current_user() -> Option<User> needs { Sessions, Database, Memo } fails { Error } {
    let hash = Sessions.token_hash()? ?? return .None
    Database.signed_in(hash)
}

#[page("/account")]
fn account() -> View needs { Sessions, Database, Memo } fails { Error } {
    let user = current_user()? ?? fail see_other(href!(login))
    view! { <h1>"Account of " (user.name)</h1> }
}
```

**That there is a hash doesn't say anything yet.** Anyone can send a token they made up. Only your database knows which ones are real.

To guard everything below an address, do this in a [layer](router/layer.md) that gives its pages the user.

## Signing out

`stop` gives the hash of the session it ended, to delete:

<!-- hidden
pub service Database { fn forget(session: TokenHash); }
-->
```blood
#[route(POST "/logout")]
fn logout() needs { Sessions, Database } fails { Error } {
    if Sessions.stop()? is .Some(hash) { Database.forget(hash) }
    fail see_other("/")
}
```

This ends one session. To sign someone out everywhere, delete all their sessions from your database.

## Lasting longer, and a new token

A session ends after its time, also for someone who visits every day. To let it go on for those, call `refresh` once you have checked it, and store the new time:

<!-- hidden
pub service Database { fn extend(session: clotweb.Session); fn replace(old: TokenHash, new: clotweb.Session); }
-->
```blood
fn stay_signed_in() needs { Sessions, Database } fails { Error } {
    if Sessions.refresh()? is .Some(session) { Database.extend(session) }
}

/// For when someone may do more from now on, such as after asking for the password again.
fn raise_rights() needs { Sessions, Database } fails { Error } {
    if Sessions.rotate()? is .Some(rotation) { Database.replace(rotation.revoked, rotation.session) }
}
```

`rotate` gives the session a new token. Store `rotation.session` in place of what you have under `rotation.revoked`, and the old token is worth nothing.

## Another way to carry the token

A program that calls your API may send its token in a header. Write a layer for `clotweb.TokenStore`, and have a `#[layer]` give `Sessions` made with it:

```blood
pub layer BearerToken(req: view Request): clotweb.TokenStore {
    fn read() -> Option<clotweb.Token> fails { Error } {
        let sent = req.header("authorization") ?? return .None
        if !sent.starts_with("Bearer ") { return .None }
        (try clotweb.Token.decode(sent[7..sent.len()])).ok()
    }
    // Clients got their token in another way, so there is nothing to send them.
    fn write(_token: clotweb.Token, _lasts: std.time.Duration) fails { Error } {}
    fn delete() fails { Error } {}
}

#[layer("/api")]
fn bearer(req: Request, next: Next<Sessions>) -> Response needs { clotweb.SessionOptions, std.sys.Random, std.sys.Clock } fails { Error } {
    provide { BearerToken(req), clotweb.Sessions.Of } { next.run(req)? }
}
```

Everything below `/api` now uses the header, and the rest of the app the cookie. `clotweb.Token.new(bytes)` makes a token of 32 random bytes, `encode()` writes it as text and `hash()` is what to store.

## Security

- **The cookie** is called `__Host-...` and has `Secure`, `HttpOnly`, `SameSite=Lax` and `Path=/`. Chrome and Firefox also accept it on `http://localhost`.
- **Change things in `POST` routes,** not in pages. A link on another website can open a page in your visitor's name. A form there can't: clot refuses requests from other websites that change something.
- **Don't store or log a token.** Printing one only shows `Token`.
- **Not for real accounts yet:** Blood's cryptography hasn't been audited.

The example [session](../examples/session) is a complete app that keeps its sessions in memory. [Databases](database.md#signing-in) has the queries to keep them in SQL.
