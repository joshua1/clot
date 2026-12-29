# Props

The properties of a component are its [parameters](component.md). When several components take the same ones, or a function has to put them together, give them a struct:

```blood
@derive(Copy, Eq)
pub enum ButtonKind { Primary, Plain }

pub struct ButtonProps {
    pub label: str
    pub kind: ButtonKind
    pub disabled: bool = false
}

#[component]
fn button(props: ButtonProps) -> View {
    view! {
        <button disabled=(props.disabled) class=(class!("btn", "btn-primary" if props.kind == ButtonKind.Primary))>
            (props.label)
        </button>
    }
}

#[component]
fn toolbar() -> View {
    let save = ButtonProps { label: "Save", kind: .Primary }
    view! {
        button(props: save)
        button(props: ButtonProps { label: "Undo", kind: .Plain, disabled: true })
    }
}
```

- A field without a value of its own has to be there. Blood reports one that is missing when you build.
- A field with `= value` may be left out, and has that value then.
- `ButtonProps { disabled: true, ..save }` takes the rest from another one.

## Different from Topcoat

There is no `#[derive(Props)]` and no builder, because a struct in Blood checks its fields and has defaults by itself.
