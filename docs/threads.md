# Threads

Blood has no `async`, so a page that waits for a database holds a thread until the answer is there. This page tells how many threads there are, how to change that, and what to look out for in code that stays open for a long time.

## How many there are

Each kind of work has threads of its own, so a rush of one kind doesn't hold up the others:

| Option | For | Usually | In an app with live parts |
|---|---|---|---|
| `workers` | Pages, routes, shards and procedures | 128 | 64 |
| `region_workers` | What is in a [`suspense`](view/live.md#suspense) | 64 | 64 |
| `rpc_workers` | [blood-rpc](rpc.md) calls from other programs | 32 | 16 |
| `live_workers` | The code of every `live!`, event stream and WebSocket | None | About 90 |

When all threads of a kind are taken, the rest wait their turn.

Set them with `clotweb.Options`:

```blood main
pub fn main() fails { std.sys.IoError, http.RouteConflict } {
    provide { std.sys.Host, std.tasks.PoolTasks, APP.clotapp.Live } {
        clotweb.start(3000, clotweb.Options { workers: 32 })?
    }
}
```

In this code, `APP` is the name of your app.

- An app that never waits for anything needs no more `workers` than the machine has CPU cores.
- More `workers` don't help when they all wait for the same few [database connections](database.md).
- Blood allows about 254 threads in one program. With fewer of one kind, there is room for more of another.

## What stays open

A [`live!`](view/live.md), an [event stream](router/content/sse.md) or a [WebSocket](router/content/websocket.md) can stay open for hours. While it waits, it gives its thread to others. So 65,536 of them can be open at once, on about 90 threads.

That works when it waits with the functions made for it:

| In | Wait with |
|---|---|
| A `live!` | `pause`, `wait_for` |
| An event stream | `events.pause`, `events.wait_for` |
| A WebSocket | `recv`, `recv_or`, `recv_within` |

Anything else that waits, such as `Clock.sleep` or a slow query, keeps the thread, and holds up the others on it.

Don't wait inside a transaction or while you hold a lock. Somebody on the same thread may need it, and then neither can go on. Do the query first, then send and wait:

```blood
#[component]
fn visitors() -> View needs { sql.Db } {
    view! {
        (live! {
            for _ in 0..60 {
                let count = sql"SELECT COUNT(*) FROM visits".scalar<i64>() ?? 0
                emit! { <p>(count) " visitors"</p> }
                pause(std.time.seconds(1))
            }
        })
    }
}
```

## Stacks

An app with something that stays open provides `clotweb.Stacks` in `main`. `clot new` has done this for you.

- **`clotweb.Stacks.Small`** gives each open part a small stack of its own. It has a little C in it, so the `Dep` for `clotweb` in `package.blood` says `allow_ffi: true`. It works on arm64 and x86-64, on macOS and Linux.
- **`clotweb.Stacks.Threads`** gives each open part a thread. It has no C and works everywhere, but only about 90 fit. Use it in tests, and on other machines.

[Event streams](router/content/sse.md#setup) shows a `main` with `clotweb.Stacks.Small`.

## Limits

These are options too:

| Option | What it limits | Usually | Beyond it |
|---|---|---|---|
| `max_live` | What stays open | 65,536, or about 90 with `Stacks.Threads` | The answer is 503 |
| `max_connections` | Connections, WebSockets aside | 65,536, or what the machine allows | New ones are closed |
| `max_in_flight` | Requests taken at once | 1,024 | The answer is 503 |

Count on 25 to 100 KB of memory for each part that stays open.

A Linux server may allow a program only about 32,000 of them. `sysctl vm.max_map_count` shows the setting, and each open part uses two.

## Stopping

After Ctrl-C, answers that are under way get 5 seconds to finish. `shutdown_ms` changes that, and `shutdown_ms: 0` cuts them off.

## Different from Topcoat

Topcoat's functions are `async`, and a waiting one costs no thread. Here you choose the number of threads, and only what stays open gives its thread away.
