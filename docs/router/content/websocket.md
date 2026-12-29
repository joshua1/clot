# WebSockets

A WebSocket is a connection that stays open, on which the browser and the server send each other messages. A [route](../route.md) takes one with a `WebSocketUpgrade` parameter.

`main` provides `clotweb.Stacks.Small`, as for [event streams](sse.md#setup).

## Taking a connection

`on_upgrade` runs your code with the open socket. When that code ends, the connection closes:

```blood
#[route(GET "/echo")]
fn echo(upgrade: WebSocketUpgrade) -> Response fails { Error } {
    upgrade.on_upgrade() { mut socket =>
        while socket.recv() is .Some(message) {
            if message is .Text(_) | .Binary(_) { socket.send(message)? }
        }
    }?
}
```

`recv` waits for the next message, and gives `.None` once the connection is closed. `send` fails then, and the `?` ends your code. That isn't reported as an error.

The route is a `GET` route. A request that doesn't ask for a WebSocket is answered with a 400 that says what is missing. A page on another website can't connect, unless the route has `with(OriginPolicy.trust_origins(["https://shop.example"]))`.

## Refusing a visitor

Fail before `on_upgrade`, or in a [layer](../layer.md) around the route:

<!-- hidden
pub service Rooms { fn is_open(room: str) -> bool; }
-->
```blood
#[route(GET "/rooms/{room}/socket")]
fn room_socket(room: str, upgrade: WebSocketUpgrade) -> Response needs { Rooms, Sessions } fails { Error } {
    if Sessions.token_hash()?.is_none() { fail unauthorized() }
    if !Rooms.is_open(room) { fail not_found() }
    upgrade.on_upgrade() { mut socket => socket.send_text("welcome to $room")? }?
}
```

By then the connection is open already, so the browser doesn't see a status. It sees the socket close with the code 4000 plus the status: 4401 for `unauthorized()`, 4404 for `not_found()`.

For the same reason a route with a WebSocket can read cookies and the session, but not change them.

## Messages

| Message | What it is |
|---|---|
| `.Text(str)`, `.Binary(Vec<u8>)` | What the other side sends. `send_text("hi")` is short for `send(.Text("hi"))` |
| `.Ping(data)`, `.Pong(data)` | For checking whether anyone is there. clot answers a ping by itself |
| `.Close(frame)` | The other side is done. Nothing comes after it |

`socket.close()` closes the connection. With `socket.close(.Some(CloseFrame { code: 4001, reason: "the room is full" }))` the browser also learns why. The codes 4000 to 4999 are for your app.

What your code can use is the same as in the route: its parameters, and its services for as long as the connection is open.

## Waiting for two things at once

A chat waits for what its visitor says and for what others say. `recv_or` waits for a message or for news on a topic, whichever comes first:

<!-- hidden
pub service Board { fn since(n: u64) -> Vec<str>; fn add(text: str); }
-->
```blood
#[route(GET "/chat")]
fn chat(upgrade: WebSocketUpgrade) -> Response needs { Board, Topics } fails { Error } {
    let news = Topics.subscribe("board")
    upgrade.on_upgrade() { mut socket =>
        let seen: u64 = 0
        loop {
            for text in Board.since(seen) {
                socket.send_text(text)?
                seen += 1
            }
            match socket.recv_or(mut news) {
                .Message(.Text(text)) => {
                    Board.add(text)
                    Topics.publish("board")
                }
                .Closed => break
                _ => {}
            }
        }
    }?
}
```

It gives `.Message(message)`, `.Changed` when something was published on the topic, or `.Closed`. `recv_within(std.time.seconds(5))` gives `.TimedOut` when no message came in that time. `main` provides `clotweb.Topics.Memory` for topics.

Wait with `recv` and these two. Anything else that waits holds up other connections. See [threads](../../threads.md).

## Subprotocols

List the ones your route knows, the best first. clot chooses the first that the browser asks for too:

```blood
#[route(GET "/feed", with(WebSocketUpgrade.protocols(["feed.v2", "feed.v1"])))]
fn feed(upgrade: WebSocketUpgrade) -> Response fails { Error } {
    upgrade.on_upgrade() { mut socket =>
        match socket.protocol() {
            Some("feed.v2") => socket.send_text("{\"version\":2}")?
            _ => socket.send_text("version 1")?
        }
    }?
}
```

## Limits

A message can be 64 MB, and one frame of it 16 MB. A larger one closes the connection with the code 1009. When the other side is slow, `send` waits until there is room.

`max_live` in `clotweb.Options` is how many streams and sockets can be open at once.

The example [websocket](../../../examples/websocket) is a complete app. For a page that updates itself you don't need a socket of your own: see [live pages](../../view/live.md).

## Different from Topcoat

A socket isn't split into a half that reads and one that writes. `recv_or` takes the place of that.
