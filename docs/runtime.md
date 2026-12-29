# Interactive pages

The server renders the page. For what should react right away in the browser, you write state and expressions in Blood next to your markup, and clot turns those parts into JavaScript.

- [Runtime expressions](#runtime-expressions), `$(...)`, run on the server first and then in the browser.
- [Signals](#signals) hold what can change.
- [Procedures](#procedures) let the browser call a function on the server.
- [Shards](#shards) are parts of a page that the server renders again.
- [Links](runtime/link.md) open the next page without loading the whole document.

This part is new, and it may change. Expressions know a limited set of types and operations, listed [here](runtime/expr.md).

## Setup

Interactive pages need one script. Put `runtime.script()` in the `<head>` of your layout:

```blood
#[layout("/")]
fn document(slot: Slot) -> View {
    view! {
        <!DOCTYPE html>
        <html lang="en">
            <head>
                <title>"My app"</title>
                runtime.script()
            </head>
            <body>(slot)</body>
        </html>
    }
}
```

`clot new` has done this. There is nothing else to add: clot finds your procedures and shards when it compiles the app.

## Runtime expressions

`$(...)` in a view shows a value:

```blood view
<p>"The answer: " $(1 + 2)</p>
```

The server works it out for the HTML it sends. An expression that has to follow changes is also sent as JavaScript, and runs again in the browser without asking the server.

This one never changes. For that, it has to read a signal.

## Signals

A **signal** holds state for the browser. Make one with `signal(...)` and its first value. Read it in an expression with `.get()`:

```blood
#[component]
fn counter() -> View {
    let count = signal(0u64)
    view! { <p>"Count: " $(count.get())</p> }
}
```

An expression runs again whenever a signal it reads changes.

A signal holds a number, text, a `bool`, an `Option`, a `Result`, a `Vec` or a [record](runtime/record.md). When its first value doesn't say what type it has, write the type: `let names: Signal<Vec<str>> = signal([])`. A component takes one from its caller with a parameter of the type `Signal<T>`.

The browser holds the signal from then on, and sends it back when the server needs it. **So a visitor can put any value of that type in it.** Check it before you use it on the server.

In a loop, each `signal(...)` needs a [key](view/view.md#keys) around it.

## Event handlers

An attribute that starts with `@` handles an event. Its value is an expression with a closure:

```blood
#[component]
fn counter() -> View {
    let count = signal(0u64)
    view! {
        <button @click=$(|_e| count.set(count.get() + 1))>"+1"</button>
        <p>"Count: " $(count.get())</p>
    }
}
```

A click runs the closure, the closure changes the signal, and the text follows. All of that happens in the browser.

Signals have shorter ways to write common changes:

| Signal of | |
|---|---|
| any type | `get()`, `set(value)` |
| `bool` | `toggle()` |
| a number | `increment()`, `decrement()` |
| `str` | `push_str("...")` |

The closure gets the event, with what the browser knows about it:

```blood
#[component]
fn search_box() -> View {
    let query = signal("")
    view! {
        <input @input=$(|e: Event| query.set(e.target.value))>
        <p>"You search for " $(query.get())</p>
    }
}
```

`e.target` has `value`, `checked`, `id`, `name` and `text_content`. The event itself has fields such as `key`, `ctrl_key`, `button`, `client_x` and `delta_y`, whose numbers are `f64`, and the methods `prevent_default()`, `stop_propagation()` and `stop_immediate_propagation()`.

For what an expression can't do, write JavaScript in quotes:

```blood view
<button @click="window.print()">"Print"</button>
```

## Bind attributes

An attribute that starts with `:` follows an expression:

```blood
#[component]
fn question() -> View {
    let open = signal(false)
    view! {
        <button @click=$(|_e| open.toggle())>"What is clot?"</button>
        <p :hidden=$(!open.get())>"A web framework for Blood."</p>
    }
}
```

`:value` and `@input` together keep a field and a signal the same. The one shows the signal, the other writes back what is typed:

```blood
#[component]
fn greeting() -> View {
    let name = signal("")
    view! {
        <input :value=$(name.get()) @input=$(|e: Event| name.set(e.target.value))>
        <p>"Hello, " $(name.get()) "!"</p>
    }
}
```

A plain `value="..."` is only what the field starts with. What the visitor typed stays when that part of the page is rendered again.

## Procedures

A **procedure** is a function on the server that an expression can call, for example for something in the database:

```blood
#[procedure]
fn double(value: u32) -> u64 { value.to_u64() * 2 }

#[component]
fn doubler() -> View {
    let input = signal(1u32)
    let answer = signal(0u64)
    view! {
        <button @click=$(|_e| input.increment())>$(input.get())</button>
        <button @click=$(async |_e| answer.set(double(input.get()).await))>"Double it"</button>
        <p>$(answer.get())</p>
    }
}
```

The browser sends the values and waits for the answer. **Check in the procedure whether this visitor may do this, with these values**, because anyone can send a request to it. More in [Procedures](runtime/procedure.md).

## Shards

A **shard** is a component that the server renders again when what it was given changes. Use one for markup that depends on data the server has:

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
        <input @input=$(|e: Event| query.set(e.target.value))>
        results(query: $(query.get()))
    }
}
```

A shard has an address of its own, and the guards of the page and its layouts don't run for it. **So check in the shard, too, who may see what.** More in [Shards](runtime/shard.md).

## Reading signals on the server

Read a signal outside `$(...)`, and the server renders that part of the page again whenever the signal changes in the browser. In a page, that part is the whole page:

```blood
pub shareable service Shop { fn find(query: str) -> Vec<str>; }

#[page("/search")]
fn search() -> View needs { Shop } {
    let query = signal("")
    let products = Shop.find(query.get())
    view! {
        <input :value=$(query.get()) @input=$(|e: Event| query.set(e.target.value))>
        <ul>for product in products { <li>(product)</li> }</ul>
    }
}
```

The browser asks for the page with the values its signals have now, and `signal(...)` gives that value in place of the first one. Then it changes only what is different, so the field keeps its focus and other signals keep their values. When the items of a list can change places, give each an `id`, so that each element follows its item.

In a shard, only the shard is rendered again:

```blood
pub shareable service Shop { fn products(page: u32) -> Vec<str>; }

#[shard]
fn products() -> View needs { Shop } {
    let page = signal(1u32)
    let shown = std.num.clamp(page.get(), 1, 50)
    view! {
        <ul>for product in Shop.products(shown) { <li>(product)</li> }</ul>
        <button @click=$(|_e| if page.get() > 1 { page.decrement() })>"Previous"</button>
        <button @click=$(|_e| page.increment())>"Next"</button>
    }
}
```

- `.read()` is like `.get()`, without copying the value.
- `.get_untracked()` reads the signal and doesn't render anything again when it changes.
- clot finds these reads when it compiles. So a signal in a struct needs a name first: `let open = row.open`, then `open.get()`. In a function that isn't a component, page or shard, only `get_untracked()` works.

**Limit a number from a signal before you calculate with it on the server**, as `clamp` does above. In Blood, a sum that doesn't fit its type or an index past the end of a list stops the whole program. In `$(...)` you needn't: there it only fails the request.

The [runtime example](../examples/runtime) shows each of these on a page of its own.

## Different from Topcoat

- No layer to add and nothing to register.
- `signal(...)` takes the value, not a closure.
- A bare whole number is an `i64`, not a `usize`.
