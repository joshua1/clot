# Runtime expressions

`$(...)` holds an expression that runs on the server and in the browser. You write it once, in Blood. clot also turns it into JavaScript, which does the same.

```blood
#[component]
fn example() -> View {
    let show = signal(false)
    view! {
        <button @click=$(|_e| show.toggle())>"Change"</button>
        <p>$(if show.get() { "shown" } else { "hidden" })</p>
    }
}
```

The server uses the value for the HTML it sends. In the browser the expression runs again whenever a [signal](../runtime.md#signals) it reads changes. An expression that reads no signal is sent as plain HTML. The body of an event handler runs only in the browser.

Expressions know a part of Blood, listed below.

## Names from outside

An expression can use the names around it. The browser gets a copy of what they were when the page was rendered:

```blood
#[component]
fn stepper(step: u64) -> View {
    let count = signal(0u64)
    view! { <button @click=$(|_e| count.set(count.get() + step))>$(count.get())</button> }
}
```

`user.name` sends only that field. `user` sends all of it, and **anyone can read what is sent**.

Give an expression a name with `$(...)` or `expr!(...)`. In another expression that name still follows its signals:

```blood
#[component]
fn tab() -> View {
    let selected = signal("overview")
    let active = $(selected.get() == "overview")
    let label = expr!(if active { "Selected" } else { "Select" })
    view! { <button :aria-pressed=$(if active { "true" } else { "false" })>(label)</button> }
}
```

## Types and what they can do

| Type | In an expression |
|---|---|
| `i8` to `i64`, `u8` to `u64` | `+` `-` `*` `/` `%`, comparisons, `-x` when it has a sign |
| `f64` | `+` `-` `*` `/`, comparisons, `-x` |
| `bool` | `!`, `==`, `!=`, `then_some(x)`, `then(\|\| x)` |
| `str` | `len`, `is_empty`, `trim`, `trim_start`, `trim_end`, `starts_with`, `ends_with`, `contains`, `to_owned`, comparisons |
| `Option` | `is_some`, `is_none` |
| `Result` | `is_ok`, `is_err`, `ok`, `err` |
| `Vec` | `len`, `is_empty`, `list[i]`, `clone` |
| tuples | written in the expression, such as `(count.get(), " items")`, and `pair.0` |
| [records](record.md) | written with all their fields, and `order.item` |
| `Signal` | `get`, `read`, `set`, `toggle`, `increment`, `decrement`, `push_str` |

**Use only these.** clot refuses a method that isn't in the table, such as `unwrap_or` or `replace`. It can't always tell what type a value has, though. `contains` on a `Vec`, or `==` between two `Option`, `Vec` or record signals, may compile and show the right value at first. In the browser that expression then fails, with a message in the console.

An expression can show text, numbers, a `bool`, an `Option` of those (nothing for `None`) and a tuple, whose parts follow each other. Work out anything else in the view's Blood code, or in a [shard](shard.md).

### Numbers

Both sides of a sum or comparison have the same type. A bare whole number takes the type it needs, from the other side, the signal it's put in, or the parameter or field it's for. When nothing says so, it's an `i64`. When clot asks for a type, write one, such as `1u32`.

`len()` gives a `u64`, and a position in a list is a `u64` too.

Whole numbers keep their exact value in the browser, also large ones. A sum that doesn't fit its type, a division by zero and a position past the end of a list are errors on both sides. In the browser that expression or handler stops. On the server the page fails with a 500, the terminal says why, and the app goes on. A visitor can cause that by sending a signal any value of its type. Where it can also happen in normal use, check first.

**One case still ends the app:** `list[i]` on an empty list of records, when a field of the record has a type of yours that refuses an empty value. For such a list, always check `len()` first, as here:

```blood
#[component]
fn picked(names: Vec<str>) -> View {
    let at = signal(0u64)
    view! {
        <button @click=$(|_e| at.increment())>"Next"</button>
        <p>$(if at.get() < names.len() { names[at.get()] } else { "That was the last one" })</p>
    }
}
```

## Syntax

- Text, whole numbers, `f64` numbers, `true` and `false`. Text has no `$name` in it here: write a tuple, such as `("Hi ", name.get())`.
- `Some(x)`, `None`, `Ok(x)` and `Err(x)`, also with a dot in front.
- `if`, `else if` and `else` as a value. An `if` that sometimes shows nothing ends with `else { None }`.
- Blocks with `let name = ...`. The last line is the value.
- Closures: `|e| ...`, `|e: Event| { ... }` or `e => ...`. With `async` in front, they can use `.await` to call a [procedure](procedure.md).

These don't work in an expression, and clot says so when it compiles: `&&` and `||` (write `if a { b } else { false }`), `??`, `match`, `for`, `while`, `loop`, `break`, `continue`, `return`, and `..` in a record.

```blood
#[component]
fn sign_up() -> View {
    let name = signal("")
    let agreed = signal(false)
    view! {
        <input :value=$(name.get()) @input=$(|e: Event| name.set(e.target.value))>
        <input type="checkbox" @change=$(|e: Event| agreed.set(e.target.checked))>
        <button :disabled=$({
            let named = !name.get().trim().is_empty();
            if named { !agreed.get() } else { true }
        })>"Sign up"</button>
    }
}
```

## Your own JavaScript

`raw!` puts JavaScript in an expression. In an event handler, that is all it needs:

```blood
#[component]
fn copy_button(code: str) -> View {
    view! {
        <button @click=$(|_e| raw!("navigator.clipboard.writeText(String(${code}))"))>"Copy"</button>
    }
}
```

`${code}` stands for a name from outside or from a `let` in the expression.

In a value the page shows, the server needs one too. Give the same in Blood as the second argument:

```blood
#[component]
fn shout() -> View {
    let name = signal("")
    view! {
        <input @input=$(|e: Event| name.set(e.target.value))>
        <p>$({
            let n = name.get();
            raw!("String(${n}).toUpperCase()", std.text.upper(n))
        })</p>
    }
}
```

- Seeing to it that the two agree is up to you. These two do, but for a few letters such as `ß`, which JavaScript makes `SS`.
- Read the signals in the expression's Blood, as `name.get()` does here. That is how clot knows what to follow.
- What `${n}` gives is a value of clot's browser script, not one of JavaScript. `String(...)` makes text of it, and `Number(String(...))` a number.

## Different from Topcoat

- A bare whole number is an `i64` and not a `usize`, and there are no 128-bit numbers.
- `unwrap`, `expect`, `first`, `last`, `get` on a list and loops aren't there.
