# Event streams

With server-sent events, a [route](../route.md) keeps sending to the browser over one response. The browser listens with `EventSource`, and connects again by itself when the connection is lost.

## Setup

What stays open needs `clotweb.Stacks`, which `main` provides. `clot new` has done this for you. In the code below, `APP` is the name of your app.

```blood main
pub fn main() fails { std.sys.IoError, http.RouteConflict } {
    provide { std.sys.Host, std.tasks.PoolTasks, clotweb.Stacks.Small, clotweb.Topics.Memory, APP.clotapp.Live } {
        clotweb.start(3000)?
    }
}
```

`clotweb.Stacks.Small` has a little C in it, so `package.blood` allows that:

```blood ignore
Dep { name: "clotweb", caps: [.Clock, .Env, .Fs, .Net, .Process, .Random, .Scheduler], allow_ffi: true }
```

`clotweb.Topics.Memory` is only needed to [wait for a topic](#waiting-for-news).

## Streaming events

Take an `Sse` parameter, and give `stream` the code that sends the events:

```blood
#[route(GET "/countdown")]
fn countdown(sse: Sse) -> Response fails { Error } {
    sse.stream() { mut events =>
        for left in 0..10 {
            events.send(SseEvent.new().event("left").data("${10 - left}"))?
            events.pause(std.time.seconds(1))?
        }
        events.send(SseEvent.new().event("done").data("Go!"))?
    }?
}
```

The stream ends when that code ends. When the visitor leaves, `send`, `pause` and `wait_for` fail, and the `?` after them ends the code too. Nothing is reported then. A `defer` in it runs in both cases.

An `EventSource` takes the end of a stream for a lost connection, and asks again. So send a last event that has the browser close it:

```html
<script>
  const countdown = new EventSource("/countdown");
  countdown.addEventListener("left", (event) => console.log(event.data));
  countdown.addEventListener("done", () => countdown.close());
</script>
```

An event has these parts, all optional:

| | |
|---|---|
| `.event("tick")` | Its name, to listen for in the browser. Without one it's `message` |
| `.data("text")` | What the browser gets as `event.data` |
| `.json_data(value)` | The same, with a value as JSON. Its type has `@derive(std.Json)` |
| `.id("42")` | What a browser that comes back says it got last |
| `.retry(std.time.seconds(5))` | How long the browser waits before it connects again |
| `.comment("text")` | Text that browsers ignore |

## What the code can use

The code in `stream` runs inside the route. It can use the route's parameters and services for as long as it goes on, also those that a [layer](../layer.md) gives.

The first headers are sent when `stream` begins. Before it, the route can still fail or answer with something else. After it, a header or cookie is too late, also one that a layer adds around the route.

## Waiting for news

A stream that sends whenever something changes waits for a topic. Whoever changes it publishes on that topic:

<!-- hidden
pub service Orders { fn count() -> u64; fn add(item: str); }
-->
```blood
#[route(GET "/orders/count")]
fn order_count(sse: Sse) -> Response needs { Orders, Topics } fails { Error } {
    let news = Topics.subscribe("orders")
    sse.keep_alive(KeepAlive.new()).stream() { mut events =>
        while true {
            events.send(SseEvent.new().data("${Orders.count()}"))?
            events.wait_for(mut news)?
        }
    }?
}

#[route(POST "/orders")]
fn order(item: str) -> StatusCode needs { Orders, Topics } {
    Orders.add(item)
    Topics.publish("orders")
    StatusCode.CREATED
}
```

A topic only says that something changed, not what. Subscribe first and read after that, so that you miss nothing in between.

Wait with `events.pause` and `events.wait_for`. Anything else that waits, such as `Clock.sleep`, holds up other streams. See [threads](../../threads.md).

## Keeping quiet streams alive

Proxies may close a connection that is quiet for a while. `keep_alive(KeepAlive.new())` sends an empty comment after every 15 seconds without events. `.interval(std.time.seconds(5))` changes the time, and `.text("...")` or `.event(...)` what is sent.

## Going on after a lost connection

A browser that connects again sends the `id` of the last event it got. `last_event_id(req)` reads that, so the stream can go on from there:

```blood
#[route(GET "/ticks")]
fn ticks(req: Request, sse: Sse) -> Response fails { Error } {
    let last: Option<u64> = (try std.num.parse_u64(last_event_id(req) ?? "")).ok()
    let tick = if last is .Some(n) { n + 1 } else { 0 }
    sse.stream() { mut events =>
        while true {
            events.send(SseEvent.new().id("$tick").data("$tick"))?
            events.pause(std.time.seconds(1))?
            tick += 1
        }
    }?
}
```

## Tests

In a test, provide `clotweb.Stacks.Threads`. `clotweb.ask` then gives what the route sends until it ends, or its first 64 events. `pause` doesn't wait there, and `wait_for` ends the stream.

The example [sse](../../../examples/sse) is a complete app. To change a part of a page instead of sending events to your own script, see [live pages](../../view/live.md).
