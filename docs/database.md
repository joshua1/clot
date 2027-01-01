# Databases

clot uses Blood's own `sql` package, with SQLite or PostgreSQL. A function that has `sql.Db` in its `needs` can ask the database, wherever it is: a page, a component, a `suspense`, a route, a layer or a procedure.

## Asking the database

```blood
@derive(sql.Row)
pub struct Post { pub id: i64, pub title: str, pub likes: i64 }

#[page("/posts")]
fn posts() -> View needs { sql.Db } fails { sql.Error } {
    let posts = sql"SELECT id, title, likes FROM posts ORDER BY id DESC".query_as<Post>()?
    view! {
        <ul>
            for post in posts { <li>(post.title) ", " (post.likes) " likes"</li> }
        </ul>
    }
}

#[route(POST "/posts/{id}/like")]
fn like(id: i64) -> str needs { sql.Db } fails { Error, sql.Error } {
    let likes = sql"UPDATE posts SET likes = likes + 1 WHERE id = $id RETURNING likes".scalar_opt<i64>()? ?? fail not_found()
    "$likes likes"
}
```

What goes into `sql"…"` with a `$` is sent beside the SQL as a value. It never becomes part of the SQL, so a visitor can't change the query.

`@derive(sql.Row)` fills a struct from a row, by the names of its columns. An `Option<T>` holds a column that can be `NULL`.

| Method | Gives |
|---|---|
| `.query_as<Post>()` | Every row |
| `.query_one<Post>()`, `.query_opt<Post>()` | One row, or a failure or `None` when there isn't one |
| `.scalar<i64>()`, `.scalar_opt<i64>()` | A single value, such as a count |
| `.exec()` | How many rows changed |
| `.returning_one<Post>()` | The row that an `INSERT … RETURNING` made |

A `sql"…"` can also be a piece of a query. Put it in another one with `${...}`, and its values go along:

```blood
fn count_posts(search: str) -> i64 needs { sql.Db } fails { sql.Error } {
    let matching = if search.is_empty() { sql"" } else { sql" WHERE title LIKE ${"%$search%"}" }
    sql"SELECT COUNT(*) FROM posts${matching}".scalar<i64>()?
}
```

## Set it up

`clot new` asks whether an app should have a database. In an app that has none, add the packages to `package.blood`. The grant goes in the same file, or in `workspace.blood` if you have one:

```blood ignore
deps: [
    Dep { name: "sql", source: .Blood, caps: [.Clock] }
    Dep { name: "sql.sqlite", source: .Blood, caps: [.Clock, .Fs, .Random, .Stdio] }
]
grants: [
    Grant { source: .Blood, via: ["sql.sqlite", "bsqlite"], caps: [.Clock, .Fs, .Random, .Stdio] }
]
```

Then run `blood pkg lock`.

`main` opens the database and brings its tables up to date. In this code, `APP` is the name of your app:

```blood main
/// One change after another. Never edit a change that has run: add the next one below it.
pub fn migrations() -> Vec<sql.Migration> { [
    sql.Migration { version: 1, name: "posts", up: "CREATE TABLE posts(id INTEGER PRIMARY KEY, title TEXT NOT NULL, likes BIGINT NOT NULL DEFAULT 0)" },
    sql.Migration { version: 2, name: "sessions", up: "CREATE TABLE sessions(token_hash TEXT PRIMARY KEY, name TEXT NOT NULL, expires_at BIGINT NOT NULL)" },
] }

pub fn main() fails { sql.Error, std.sys.IoError, http.RouteConflict } {
    provide { std.sys.Host, std.tasks.PoolTasks, sql.sqlite.Open("app.db", readers: 4), APP.clotapp.Live } {
        sql.migrate(migrations())?
        clotweb.start(3000)?
    }
}
```

`sql.migrate` runs the changes that this database hasn't had yet, each in a transaction. It keeps a checksum of those that ran, and refuses to start when one was edited.

`readers: 4` lets four queries read at the same time. SQLite writes one at a time, and the others wait up to 5 seconds for their turn.

## Several changes at once

In a transaction, all changes happen or none does:

```blood
#[route(POST "/posts/{id}/rename/{title}")]
fn rename(id: i64, title: str) -> str needs { sql.Db } fails { sql.Error } {
    let likes = sql.tx_write(|mut tx: sql.Tx| -> i64 {
        tx.exec(sql"UPDATE posts SET title = $title WHERE id = $id")?
        tx.scalar<i64>(sql"UPDATE posts SET likes = 0 WHERE id = $id RETURNING likes")?
    })?
    "$title has $likes likes"
}
```

When something in it fails, everything is undone and the failure is passed on. Send every query in it through `tx`. One that goes around it isn't part of the transaction. In SQLite such a query reads what was there before, and one that writes waits 5 seconds and fails with `sql.Error.Busy`.

## When a query fails

A page or route that fails with a `sql.Error` is answered with a 500 that tells the visitor nothing. The terminal says which one it was: `the page /posts failed: sql.Error.Busy`.

To answer one kind of failure yourself, catch it:

```blood
#[route(POST "/names/{name}")]
fn take_name(name: str) -> StatusCode needs { sql.Db } fails { Error, sql.Error } {
    sql"INSERT INTO names(name) VALUES($name)".exec() catch {
        sql.Error.UniqueViolation => fail bad_request("that name is taken"),
        e => fail e,
    }
    StatusCode.CREATED
}
```

## Signing in

[Sessions](session.md) leave it to you where they are kept. In a database, that is one table and three queries:

```blood
@derive(http.Query)
struct LoginForm { name: str }

#[route(POST "/login")]
fn login(Form(form): Form<LoginForm>) needs { Sessions, sql.Db } fails { Error, sql.Error } {
    // Check who this is first.
    let session = Sessions.start()?
    let hash = "${session.token_hash}"
    sql"INSERT INTO sessions(token_hash, name, expires_at) VALUES($hash, ${form.name}, ${session.expires_at.ns})".exec()?
    fail see_other("/")
}

#[memoize]
fn signed_in() -> Option<str> needs { Sessions, sql.Db, std.sys.Clock, Memo } fails { Error, sql.Error } {
    let hash = Sessions.token_hash()? ?? return .None
    let now = std.sys.Clock.wall().ns
    sql"SELECT name FROM sessions WHERE token_hash = ${"$hash"} AND expires_at > $now".scalar_opt<str>()?
}

#[route(POST "/logout")]
fn logout() needs { Sessions, sql.Db } fails { Error, sql.Error } {
    if Sessions.stop()? is .Some(hash) { sql"DELETE FROM sessions WHERE token_hash = ${"$hash"}".exec()? }
    fail see_other("/")
}
```

`main` then also provides `clotweb.SessionOptions.Usual`.

## Tests

A test can have a database of its own, in memory:

<!-- hidden
pub fn migrations() -> Vec<sql.Migration> { [sql.Migration { version: 1, name: "posts", up: "CREATE TABLE posts(id INTEGER PRIMARY KEY, title TEXT NOT NULL)" }] }
-->
<!-- clot
#[page("/posts")]
fn posts() -> View needs { sql.Db } fails { sql.Error } { view! { for title in sql"SELECT title FROM posts".query_as<Title>()? { <p>(title.title)</p> } } }
@derive(sql.Row)
struct Title { title: str }
-->
```blood main
test "the posts are listed" {
    provide { std.sys.Stdio.Capture, std.sys.Clock.Live, std.sys.Random.Live, sql.sqlite.MemoryWith(migrations: migrations()), APP.clotapp.Live } {
        sql"INSERT INTO posts(title) VALUES('Hello')".exec()?
        assert clotweb.ask(http.TestReq.get("/posts")).body_text()?.contains("Hello")
    }
}
```

## PostgreSQL

Use the package `sql.pg` instead of `sql.sqlite`. It signs in and connects with the cryptography and TLS that you choose. In `package.blood`:

```blood ignore
Dep { name: "sql.pg", source: .Blood, caps: [.Clock, .Fs, .Net, .Random] }
Dep { name: "crypto", source: .Blood }
Dep { name: "tls", source: .Blood, caps: [.Fs] }
```

In `workspace.blood`, these take the place of the grants for `http` and `tls`:

```blood ignore
Grant { source: .Blood, via: ["sql.pg", "pg"], caps: [.Clock, .Fs, .Net, .Random] }
Grant { source: .Blood, via: ["sql.pg", "pg", "tls.io"], caps: [.Fs, .Net] }
```

`main` opens a pool of connections:

```blood ignore
pub fn main() fails { sql.Error, std.sys.IoError, http.RouteConflict } {
    provide { std.sys.Host, std.tasks.PoolTasks, crypto.Unaudited, tls.Unaudited } {
        let pool = sql.pg.Pool.open_url("postgres://ada:secret@127.0.0.1:5432/app")?
        defer pool.close()
        provide { sql.pg.Pooled(pool), APP.clotapp.Live } {
            sql.migrate(migrations())?
            clotweb.start(3000)?
        }
    }
}
```

- **Your pages stay as they are,** as long as their SQL works in both. Tables often differ: where SQLite numbers rows with `id INTEGER PRIMARY KEY`, PostgreSQL has `id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY`.
- **The pool has 10 connections.** A request waits up to 5 seconds for one, then fails with `sql.Error.Timeout`. `sql.pg.Open(config)` changes both.
- **Not for production yet:** Blood's cryptography, which signs in to PostgreSQL, hasn't been audited.

## Waiting for the database

A query holds its thread until the answer is there. For how many can wait at once, see [threads](threads.md). In a `live!`, an event stream or a WebSocket, finish the query before you wait for anything else, and never wait inside a transaction.

The example [sql-todo](../examples/sql-todo) is a small app with a database, and [demos/admin](../demos/admin) a larger one. The [sql package](https://github.com/anomalyco/blood/tree/v0.0.29/pkg/sql) has more, such as many rows at once and partial updates.
