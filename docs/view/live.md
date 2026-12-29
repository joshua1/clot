# live!, suspense and error_boundary

These change a part of a page after the page has reached the browser:

- [`live! { }`](#live) shows something now and something else later, as its own code decides.
- [`suspense`](#suspense) shows a fallback until a slow component is ready.
- [`error_boundary`](#error_boundary) shows a fallback when what is in it fails.

What comes later travels on the same response, and the page needs no script for that. A page that goes on changing after it has loaded uses a [connection](#stay-connected).

## live!

`live! { }` holds ordinary Blood code. Each `emit! { }` in it shows something in the page, in the place of what the one before showed.

```blood
#[component]
fn load_quote() -> View needs { std.sys.Clock } {
    view! {
        <h1>"Quote of the day"</h1>
        (live! {
            emit! { <p>"Loading..."</p> }
            let quote = fetch_quote()
            emit! { <blockquote>(quote)</blockquote> }
        })
    }
}

fn fetch_quote() -> str needs { std.sys.Clock } {
    std.sys.Clock.sleep(std.time.seconds(1))
    "Less is more."
}
```

`emit!` takes the same as [`view!`](view.md). The page waits for the first one and is sent with it, so start with something that is ready right away.

Emit as often as you like, for example to show how far a job is:

```blood
#[page("/import")]
fn import_files() -> View {
    view! {
        <h1>"Import"</h1>
        (live! {
            for percent in 0..100 {
                emit! { <p>"Working... " (percent) "%"</p> }
                pause(std.time.millis(20))
            }
            emit! { <p>"Done!"</p> }
        })
    }
}
```

`pause(...)` waits. When the visitor has left, it ends the `live!`, and nothing after it runs.

### Where it goes

A `live!` stands in brackets in a component's or page's `view!`, or is all that a component gives:

```blood
#[component]
fn clock() -> View needs { std.sys.Clock } {
    live! {
        for left in [3u64, 2, 1] {
            emit! { <p>(left)</p> }
            pause(std.time.seconds(1))
        }
        emit! { <p>"Go!"</p> }
    }
}
```

- A function has one `live!` at most, and it has to emit something.
- It can't stand in a loop, a condition, a value or the content of another component. Make it a component of its own and use that there. In a loop, that component needs a [key](view.md#keys).
- A component with a `live!` is rendered beside the page. So its parameters are plain data, not content or attributes, and it can't use cookies, sessions or what a [layer](../router/layer.md) provides. Pass it what it needs. The compiler says so when something doesn't fit.
- A signal is declared above the `live!` or in the `emit!`.

### Set it up

An app that keeps something open needs two things. `clot new` has done both.

In `package.blood`, clot may use a little C, which lets thousands of visitors wait on a few threads:

```blood ignore
Dep { name: "clotweb", caps: [.Clock, .Env, .Fs, .Net, .Process, .Random, .Scheduler], allow_ffi: true }
```

In `main.blood`, provide `clotweb.Stacks.Small` and, for [topics](#topics), `clotweb.Topics.Memory`:

```blood main
pub fn main() fails { std.sys.IoError, http.RouteConflict } {
    provide { std.sys.Host, std.tasks.PoolTasks, clotweb.Stacks.Small, clotweb.Topics.Memory, APP.clotapp.Live } {
        clotweb.start(3000)?
    }
}
```

## Stay connected

A response has to end at some point, and until then the browser shows the page as loading. For something without an end, such as a chat, ask `connected()`:

```blood
pub shareable service Board { fn add(text: str); fn all() -> Vec<str>; }

// Shows the messages, and shows them again whenever there is a new one.
#[shard]
fn messages() -> View needs { Board, Topics } {
    live! {
        let news = Topics.subscribe("board")
        while true {
            emit! { <ul>for text in Board.all() { <li>(text)</li> }</ul> }
            if !connected() { break }
            wait_for(mut news)
        }
    }
}

#[procedure]
fn say(text: str) -> bool needs { Board, Topics } {
    Board.add(text)
    Topics.publish("board")
    true
}
```

1. When the page is asked for, `connected()` is `false`. The messages are shown once, and the page finishes loading.
2. Because the code calls `connected()`, the browser then opens a WebSocket and asks for the [shard](../runtime/shard.md) again over that. Outside a shard, it asks for the whole page.
3. There `connected()` is `true`, so the loop goes on for as long as the visitor stays.

For this the page needs `runtime.script()` in its `<head>`. A browser tab has one connection, whatever is on the page. When it's lost, the browser makes a new one and the code starts from the beginning. So let it read what is there now, and start long jobs somewhere else.

`connected_untracked()` gives the same answer without having the browser connect.

### Topics

`Topics` tells everyone who waits that something changed:

- `Topics.subscribe("board")` follows a topic from that moment. Its name can be any text, such as `"order-$id"`.
- `Topics.publish("board")` wakes those who wait for it. Call it after the change, from anywhere: a procedure, a route or another `live!`.
- `wait_for(mut news)` waits until something was published since the last time. When the visitor has left, it ends the `live!`, as `pause` does.

Nothing is sent along, so subscribe first and read after that. What is published in between is then noticed by the next `wait_for`.

`clotweb.Topics.Memory` reaches the visitors of one running program. If you run several, write a layer for `clotweb.Topics` that passes the news on.

A plain `live!`, an [event stream](../router/content/sse.md) and a [WebSocket](../router/content/websocket.md) can all wait for topics.

### Waiting

Wait with `pause` and `wait_for`. The code then takes no thread while it waits, so 65,536 visitors can be connected at once. Anything else that takes time, such as `Clock.sleep` or a slow query, holds up others on the same thread until it's done. Don't wait inside a transaction or while you hold a lock.

`clotweb.Options` has the limits: `max_live` for how many can be open, after which the answer is a 503, and `live_workers` for the threads they share. [Threads](../threads.md) has more about them.

## When something fails

What fails in an `emit!` is passed on, as in a `view!`, to the [`error_boundary`](#error_boundary) around it. To go on instead, catch it:

```blood
#[component]
fn forecast() -> View fails { Error } { fail service_unavailable(60) }

#[page("/weather")]
fn weather() -> View {
    view! {
        <h1>"Weather"</h1>
        (live! {
            emit! { <p>"Loading..."</p> }
            emit! { forecast() } catch {
                error => emit! { <p>"No forecast: " (error.message)</p> }
            }
        })
    }
}
```

When something fails before the first `emit!` is shown, the page fails, with the status of the error. After that the status has been sent. Then the last thing shown stays, unless there is a boundary, and a [redirect](../router/error.md) still takes the browser along.

## suspense

`suspense` sends the page with a fallback, renders a component after that, and puts it in the place of the fallback:

```blood
pub shareable service Quotes { fn by(author: str) -> str; }

#[component]
fn quote(author: str) -> View needs { Quotes } {
    view! { <blockquote>(Quotes.by(author))</blockquote> }
}

#[page("/")]
fn home() -> View needs { Quotes } {
    view! {
        <h1>"Quote of the day"</h1>
        suspense(
            fallback: view! { <p>"Loading..."</p> },
            quote(author: "Ada")
        )
    }
}
```

- After the fallback comes one component. For more than that, make a component that holds it all.
- Its arguments are plain data, because they wait until the page is sent. A struct among them needs `@derive(std.Json)`.
- It can't use the request, cookies, sessions or what a [layer](../router/layer.md) provides, as those go with the request. The compiler says so.
- Several `suspense` parts are rendered at the same time, on threads of their own, and each is shown as soon as it's ready.

## error_boundary

`error_boundary` shows its content. When anything in it fails, all of it is replaced by the fallback:

```blood
pub shareable service Stats { fn visits() -> u64 fails { Error }; }

#[component]
fn stats() -> View needs { Stats } fails { Error } {
    view! { <p>(Stats.visits()?) " visits today"</p> }
}

#[page("/")]
fn home() -> View needs { Stats } {
    view! {
        <h1>"Welcome"</h1>
        error_boundary(
            fallback: |error| view! { <p>"No numbers now: " (error.message)</p> },
            stats()
        )
    }
}
```

The fallback gets an `Error`, with its `status` and `message`. When something failed with a type of your own, the visitor learns nothing about it: that is a 500 with the message "internal server error", and the terminal says what happened.

A boundary also catches what fails later, in a `suspense` or `live!` inside it. Then the fallback can use only the error, because the rest of the page is gone by then.

A fallback can pass on an error it isn't for, to the next boundary or the page:

<!-- hidden
pub shareable service Stats { fn visits() -> u64 fails { Error }; }
#[component]
fn stats() -> View needs { Stats } fails { Error } { view! { (Stats.visits()?) } }
-->
```blood
#[component]
fn careful_stats() -> View needs { Stats } fails { Error } {
    view! {
        error_boundary(
            fallback: |error| {
                if error.status == StatusCode.UNAUTHORIZED { fail error }
                view! { <p>"No numbers now"</p> }
            },
            stats()
        )
    }
}
```

The examples [suspense](../../examples/suspense) and [live](../../examples/live) show all of this.

## Different from Topcoat

- Code in a `live!` waits with `pause` and `wait_for` in place of `.await`, and it needs no `EmitToken` at its end.
- A topic only says that something changed. It carries no message.
- `suspense` always sends its fallback first, also when the component would be ready at once.
