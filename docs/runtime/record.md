# Records

`#[record]` makes a struct of your own usable in [runtime expressions](expr.md). An expression can make one, read its fields, keep it in a signal or give it to a [procedure](procedure.md).

```blood
#[record]
pub struct Todo { pub title: str, pub done: bool }
```

The fields have names, and each has a [type that expressions know](expr.md#types-and-what-they-can-do). That can be another record, also in a `Vec` or an `Option`. A record can't have type parameters.

In a `.blood` file, write `@derive(clotweb.Js)` above the struct. It does the same.

## Use one

```blood
#[record]
pub struct Todo { pub title: str, pub done: bool }

#[component]
fn first_todo() -> View {
    let todo = signal(Todo { title: "Write docs", done: false })
    view! {
        <p>$(todo.get().title)</p>
        <button @click=$(|_e| todo.set(Todo { title: todo.get().title, done: true }))>"Done"</button>
        <p>$(if todo.get().done { "Finished" } else { "Not yet" })</p>
    }
}
```

- Write all the fields. `..` doesn't work in an expression.
- A bare number takes the type of its field.
- An expression can't show a whole record or compare two. Use their fields.

To change one field, set a new record with the others as they were. Several signals are often easier than one with a big record.

## What the browser sees

**Every field goes to the browser, `priv` ones too.** Don't send a record that has a secret in it. `$(user.name)` sends only the name.

A record that comes back can hold anything of the right types, whatever your page does. Check it before you use it:

```blood
#[record]
pub struct Order { pub item: str, pub quantity: u32 }

#[procedure]
fn place_order(order: Order) -> Result<str, str> {
    if order.quantity == 0 || order.quantity > 10 { return .Err("Orders are for 1 to 10 items.") }
    .Ok("${order.quantity} x ${order.item}")
}
```

A field can also have a type with a rule of its own. clot checks that rule when the record arrives, and refuses a value that breaks it:

```blood
pub type Title = str where self.len() >= 1 && self.len() <= 80

#[record]
pub struct NewTodo { pub title: Title }

pub shareable service Todos { fn add(title: Title); }

#[procedure]
fn add(todo: NewTodo) needs { Todos } { Todos.add(todo.title) }

#[component]
fn new_todo() -> View {
    let title = signal("")
    view! {
        <input :value=$(title.get()) @input=$(|e: Event| title.set(e.target.value))>
        <button @click=$(async |_e| { add(NewTodo { title: Title(title.get()) }).await; })>"Add"</button>
    }
}
```

`Title(...)` works only in an event handler.
