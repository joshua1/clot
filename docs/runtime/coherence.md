# The same on both sides

A [runtime expression](expr.md) is written once and worked out twice: by Blood on the server, for the HTML it sends, and by JavaScript in the browser, whenever a signal changes. This page says what keeps the two the same, and where they aren't.

## What keeps them the same

- Both come from the same source text, when clot compiles the app.
- A number travels with its type. `$(count.get() / 2)` on a `u64` drops the rest on both sides, and a sum that doesn't fit the type is an error on both.
- `len()` counts the bytes of a text on both sides, and `<` compares texts in the same order.
- `trim` removes the same white space, and an `f64` is written with the same digits, never with an exponent.
- What the compiler knows it can't do in the browser, such as `match`, `&&` or `unwrap_or`, it refuses.

## Where they differ

- **A method of another type.** The compiler refuses a method that isn't on [the list](expr.md#types-and-what-they-can-do), but it doesn't know what each value is. `contains` works on a `str`. On a `Vec`, the page shows the right value at first, and in the browser the expression fails.
- **A `Vec`** shows its items on the server and `[object Object]` in the browser. Use a `for` in a [shard](shard.md), or show its `len()`.
- **Errors.** In the browser, a sum that doesn't fit or a position past the end stops one expression. On the server it fails the whole page, or the shard that is asked for again. [Numbers](expr.md#numbers) says more.
- **`raw!`** is JavaScript and Blood that you write yourself. clot doesn't compare them.

## Test an expression

[Tests](../../README.md#tests) of a page see what the server makes of an expression, with the first value of each signal. They don't run the browser's side. So for an expression that matters, change the signal in a browser and see whether it shows the same as a page that starts with that value:

```blood
#[component]
fn half(start: u64) -> View {
    let count = signal(start)
    view! {
        <button @click=$(|_e| count.increment())>"+1"</button>
        <p>$(count.get() / 2)</p>
    }
}
```

`half(start: 7)` has to show the same as `half(start: 6)` after a click.
