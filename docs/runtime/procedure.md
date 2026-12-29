# Procedures

A procedure is a function on the server that the browser can call. Use one when a click needs something only the server has, such as the database.

```blood
#[procedure]
fn double(value: u32) -> u64 { value.to_u64() * 2 }
```

**Anyone can send a request to a procedure**, with any values of the right types. So check in it who is asking, and what they may do.

## Call it

Call a procedure in a [runtime expression](expr.md) like any function, with `.await` after it. The closure around it has to be `async`:

```blood
#[procedure]
fn double(value: u32) -> u64 { value.to_u64() * 2 }

#[component]
fn doubler() -> View {
    let input = signal(1u32)
    let answer = signal(0u64)
    view! {
        <button @click=$(async |_e| {
            let doubled = double(input.get()).await;
            answer.set(doubled);
        })>"Double it"</button>
        <p>$(answer.get())</p>
    }
}
```

The browser sends the values, waits for the answer and goes on. clot refuses a call without `.await`, with too few values or outside an `async` closure when it compiles.

This works only in an event handler, because a page is rendered without waiting for the browser.

## What goes in and out

Parameters and the result are of the [types an expression knows](expr.md#types-and-what-they-can-do), such as numbers, `str`, `Vec` and [records](record.md). A procedure that gives nothing back is fine too.

Ask for services with `needs`, as in a page. A parameter `req: Request` gets the request, and isn't part of the call:

```blood
pub shareable service Users { fn signed_in(session: TokenHash) -> Option<str>; }
pub shareable service Notes { fn add(user: str, text: str) fails { Error }; }

fn require_user() -> str needs { Sessions, Users } fails { Error } {
    let session = Sessions.token_hash()? ?? fail unauthorized()
    Users.signed_in(session) ?? fail unauthorized()
}

#[procedure]
fn add_note(text: str) -> bool needs { Sessions, Users, Notes } fails { Error } {
    let user = require_user()?
    if text.trim().is_empty() || text.len() > 1000 { return false }
    Notes.add(user, text)?
    true
}
```

## When it fails

What a procedure `fails` with becomes the status of the answer: that of an [`Error`](../router/error.md), or a 500 for anything else, which tells the visitor nothing more. In the browser, the handler stops at the `.await`. It can't see what went wrong.

If the page should say something about it, give it back as data, in a `Result`:

```blood
#[procedure]
fn book(seats: u32) -> Result<str, str> {
    if seats == 0 || seats > 10 { return .Err("You can book 1 to 10 seats.") }
    .Ok("Booked: $seats")
}

#[component]
fn booking() -> View {
    let seats = signal(1u32)
    let message = signal("")
    view! {
        <button @click=$(|_e| seats.increment())>$(seats.get())</button>
        <button @click=$(async |_e| {
            let answer = book(seats.get()).await;
            message.set(if answer.is_ok() { "Done" } else { "You can book 1 to 10 seats." });
        })>"Book"</button>
        <p>$(message.get())</p>
    }
}
```

To show the text that is in the `Result`, keep it in a signal and read it in the view's Blood code, as the [runtime example](../../examples/runtime) does with its orders.

## Its address

clot makes an address for each procedure, which starts with `/_clot/`. It changes when you rename or move the function. To choose one:

```blood
#[procedure("/api/double")]
fn double(value: u32) -> u64 { value.to_u64() * 2 }
```

This one answers a `POST` to `/api/double`. The values are in the body, so the address has no `{...}` parts.

A [layer](../router/layer.md) goes around the procedures below its address. So `#[procedure("/members/rename")]` is inside a layer at `/members`, and a procedure without an address of its own is only inside a layer at `/`.

clot turns away calls that a browser makes from another website.

For calls from other programs, use [blood-rpc](../rpc.md) or write a [route](../router/route.md).
