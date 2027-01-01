# blood-rpc

[blood-rpc](https://github.com/kulterryan/blood-rpc) describes procedures that other programs can call. With `clotrpc`, your pages call the same ones. When only your own pages call a function, use a [`#[procedure]`](runtime/procedure.md), which needs less.

## Setup

```sh
clot add rpc
```

This copies `clotrpc` into your project, and adds it and blood-rpc to `package.blood`.

## Describe the procedures

A constant describes each call, for the server and for whoever calls it. This goes in a `.blood` file:

```blood ignore
pub type Title = str where self.len() >= 1 && self.len() <= 100

@derive(std.Json, rpc.Type, clotweb.Js)
pub struct Todo { pub id: u64, pub title: Title, pub done: bool }

@derive(std.Json, rpc.Type)
pub struct NewTodo { pub title: Title }

@derive(Copy, std.Json, rpc.Type)
pub struct ById { pub id: u64 }

pub const LIST: rpc.Proc<rpc.Empty, Vec<Todo>> = rpc.query("todos.list", "Lists the todos.")
pub const ADD: rpc.Proc<NewTodo, Todo> = rpc.mutation("todos.add", "Adds a todo.")
pub const FINISH: rpc.Proc<ById, Todo> = rpc.mutation("todos.finish", "Marks a todo as done.")
```

- `rpc.query` is for what only reads, and `rpc.mutation` for what changes something.
- Every type in a call has `std.Json` and `rpc.Type`. What a page gets back has `clotweb.Js` too, so that the browser can hold it.
- A type with a rule, such as `Title`, is checked before your code runs.

## Answer them

Put `#[rpc]` on the layer that answers the calls. An app has one of these:

```blood ignore
#[rpc]
pub layer Api: rpc.App needs { Todos } {
    fn routes(mut r: rpc.Router, _req: http.Request) fails { rpc.Error } {
        r.on(LIST) { _none => Todos.all() }?
        r.on(ADD) { input => Todos.add(input.title.clone()) }?
        r.on(FINISH) { input => Todos.finish(input.id) ?? fail rpc.not_found("no todo ${input.id}") }?
    }
}
```

`Todos` is a service of the app, provided in `main`. There is nothing to add to `main` for the calls themselves. Don't provide blood-rpc's `rpc.Http` there: the app then refuses to start.

## Call them from a page

Use `rpc.call` in a [`$(...)`](runtime/expr.md) that is `async`:

```blood ignore
#[page("/")]
fn home() -> View needs { Todos } {
    let title = signal("")
    let answer: Signal<Option<Result<Todo, clotrpc.Failure>>> = signal(.None)
    let last = answer.get()

    view! {
        <input aria-label="Title" :value=$(title.get()) @input=$(|e: Event| title.set(e.target.value))>
        <button
            @click=$(async |_e| {
                let added = rpc.call(ADD, NewTodo { title: Title(title.get()) }).await;
                if added.is_ok() { title.set(""); }
                answer.set(Some(added));
            })
        >
            "Add"
        </button>
        if last is .Some(.Err(failure)) {
            <p role="alert">(failure.message)</p>
        }
        <ul>for todo in Todos.all() { todo_item(title: todo.title) }</ul>
    }
}

// A `Title` can't be shown as it is, and it fits a `str` parameter.
#[component]
fn todo_item(title: str) -> View {
    view! { <li>(title)</li> }
}
```

The answer is a `Result`. Its error is a `clotrpc.Failure`, with a `code` such as `not_found` or `invalid_input`, and a `message`. The page reads `answer` while it's made, so it's made again after each call and shows the new list.

## Calls from other programs

**`#[rpc]` also opens these procedures to other programs**, at these addresses:

| Address | |
|---|---|
| `POST /rpc/todos.add` | One procedure, with its input as JSON |
| `GET /rpc/todos.list?input=...` | The same, for a query |
| `POST /rpc` | JSON-RPC 2.0 |
| `GET /openapi.json` | A description of them all |

Check in the procedure who may call it. A [`#[layer]`](router/layer.md) doesn't run for these addresses, and an `#[rpc]` layer can't use [cookies](cookie.md) or [sessions](session.md). `routes` gets the request, so you can read a header there.

These calls have [threads](threads.md) of their own, so slow ones never hold up a page.

To let pages of another website call, name it:

```blood ignore
#[rpc(origins = ["https://shop.example"])]
```

Failures are reported in the terminal. `#[rpc(observer = MyObserver)]` sends them to your own `rpc.Observer`.

blood-rpc 0.2.0 was made for Blood 0.0.23. Its queries and mutations work with 0.0.29, but its streams (`rpc.stream`) don't compile.

## Tests

A test can call the procedures the way another Blood program does, without a server:

```blood ignore
test "adds a todo" {
    provide { Todos.Memory, std.sys.Stdio.Capture } {
        provide { APP.clotapp.Live, Api, rpc.Observer.Noop, rpc.Http } {
            provide { rpc.Call.Loopback } {
                let api = rpc.Client.new("http://local")
                let milk = api.call(ADD, NewTodo { title: Title("Buy milk") })?
                assert api.call(FINISH, ById { id: milk.id })?.done
            }
        }
    }
}
```

In this code, `APP` is the name of your app. [examples/rpc](../examples/rpc) is a complete one.
