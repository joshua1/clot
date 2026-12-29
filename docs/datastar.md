# Datastar

[Datastar](https://data-star.dev) keeps signals in the browser, and changes the page and its signals with answers from the server. `data-*` attributes tie signals to elements, and actions such as `@post` send requests. The package `datastar` reads the signals and makes the answers:

```sh
clot add datastar
```

`clot new --interaction datastar` starts an app with it.

## Load Datastar

Datastar itself is a script in your layout. As an [asset](asset.md), your app serves it:

```blood
#[layout("/")]
fn root(slot: Slot) -> View {
    view! {
        <!DOCTYPE html>
        <html>
            <head>
                <script
                    type="module"
                    src=(asset!("https://cdn.jsdelivr.net/gh/starfederation/datastar@1.0.2/bundles/datastar.js"))
                ></script>
            </head>
            <body>(slot)</body>
        </html>
    }
}
```

## Read signals

Datastar sends its signals along with each request. `datastar.Signals<T>` gives them to you as a struct:

```blood
@derive(std.Json)
struct Counter { count: u64 }

#[route(POST "/increment")]
fn increment(datastar.Signals(counter): datastar.Signals<Counter>) -> datastar.PatchSignals {
    datastar.PatchSignals.json(Counter { count: counter.count + 1 })
}

#[page("/")]
fn home() -> View {
    view! {
        <div data-signals:count="0">
            <p>"Count: " <span data-text="$count"></span></p>
            <button data-on:click=(("@post('", href!(increment), "')"))>"Add one"</button>
        </div>
    }
}
```

Two pairs of brackets join several values into one attribute, as in `data-on:click` here.

`Option<datastar.Signals<T>>` also takes requests that Datastar didn't make, as `None`. A request from Datastar whose signals don't fit is still an error. `datastar.datastar_request(req)` says who is asking.

## Change elements

`PatchElements` puts HTML in the page. Each element takes the place of the one with the same `id`, unless you name another place with `selector` and `mode`:

```blood
#[route(POST "/entries")]
fn create() -> datastar.PatchElements {
    let entry = view! { <li>"A new entry"</li> }
    datastar.PatchElements.new(entry.html).selector("#feed").mode(.Prepend)
}

#[route(DELETE "/entries/{id}")]
fn remove(id: u64) -> datastar.PatchElements {
    datastar.PatchElements.remove("#entry-$id")
}
```

The modes are `.Outer`, `.Inner`, `.Replace`, `.Prepend`, `.Append`, `.Before`, `.After` and `.Remove`. `use_view_transition(true)` lets the browser animate the change.

## Change signals

`PatchSignals.json` takes a struct, and sets the signals with the names of its fields. Others stay as they are. `PatchSignals.new` takes the JSON as text, where `null` removes a signal. With `only_if_missing(true)`, signals that the page has already keep their value.

## Several changes at once

A list of events is an answer too. `event()` makes one of each change:

```blood
@derive(std.Json)
struct Counter { count: u64 }

#[route(POST "/increment")]
fn increment(datastar.Signals(counter): datastar.Signals<Counter>) -> Vec<SseEvent> {
    let count = counter.count + 1
    let entry = view! { <li>"Counted to " (count)</li> }
    [
        datastar.PatchSignals.json(Counter { count }).event()
        datastar.PatchElements.new(entry.html).selector("#log").mode(.Append).event()
    ]
}
```

## Changes over time

To send changes as they happen, send their events from an [event stream](router/content/sse.md):

```blood
@derive(std.Json)
struct Progress { percent: u64 }

#[route(GET "/progress")]
fn progress(sse: Sse) -> Response fails { Error } {
    sse.keep_alive(KeepAlive.new()).stream() { mut events =>
        for step in 0..=5 {
            events.send(datastar.PatchSignals.json(Progress { percent: step * 20 }).event())?
            events.pause(std.time.seconds(1))?
        }
    }?
}
```

On the page, `data-init="@get('/progress')"` opens the stream, and Datastar applies each event when it comes.

## Run JavaScript

`ExecuteScript` runs code in the page. Its `<script>` element goes away again when it's done, unless you add `.auto_remove(false)`. Never put into it what a visitor typed.

```blood
#[route(POST "/save")]
fn save() -> datastar.ExecuteScript {
    datastar.ExecuteScript.new("console.log('saved')")
}
```

## Plain answers

Datastar also takes an ordinary answer: HTML goes into the page, and JSON into the signals. To say where it goes, put these in front of it:

```blood
#[route(POST "/save")]
fn save() -> (datastar.DatastarSelector, datastar.DatastarMode, View) {
    (
        datastar.DatastarSelector("#status"),
        datastar.DatastarMode(.Inner),
        view! { <p>"Saved!"</p> },
    )
}
```

`DatastarUseViewTransition(true)` and `DatastarOnlyIfMissing(true)` do what the methods above do. `DatastarScriptAttributes.new(...)` sets attributes for an answer that is JavaScript.

For a header that you want to read or set yourself, there are constants such as `datastar.DATASTAR_REQUEST`.

[examples/datastar](../examples/datastar) is a counter made with Datastar.
