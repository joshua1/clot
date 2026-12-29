# Layouts

`#[layout]` makes a function wrap every page below an address.

```blood
#[layout("/")]
fn root_layout(slot: Slot) -> View {
    view! {
        <!DOCTYPE html>
        <html>
            <body>
                <nav><a href=(href!(home))>"Home"</a></nav>
                (slot)
            </body>
        </html>
    }
}

#[page("/")]
fn home() -> View { view! { <h1>"Home"</h1> } }
```

`slot: Slot` is the page, or the next layout around it. Write `(slot)` where it goes.

## The address

A layout at `/settings` wraps `/settings` and what is below it, such as `/settings/profile`, but not `/settings-old`. One at `/` wraps every page. Layouts only wrap pages: a [route](route.md) answers without them.

The address of the layout is compared with the address of the page as they are written, part by part. So a layout at `/users/{id}` wraps `/users/{id}/posts`, but not a page at `/users/{user}` or `/users/new`.

With [module routing](module.md), leave the address out. In `src/app/settings.clot`, this wraps every page below `/settings`:

<!-- hidden
module_router!()

#[page]
fn page() -> View { view! { <h1>"Settings"</h1> } }
-->
```blood
#[layout]
fn settings_layout(slot: Slot) -> View {
    view! {
        <section>
            <nav>"Settings nav"</nav>
            (slot)
        </section>
    }
}
```

An address that starts with `./` continues that of the file. In the same file, `#[layout("./admin")]` wraps every page below `/settings/admin`.

## Nested layouts

When several layouts fit a page, the one with the shortest address is on the outside:

```blood
#[layout("/")]
fn root_layout(slot: Slot) -> View {
    view! { <html><body>(slot)</body></html> }
}

#[layout("/settings")]
fn settings_layout(slot: Slot) -> View {
    view! {
        <div class="settings-shell">
            <nav>"Settings nav"</nav>
            (slot)
        </div>
    }
}

#[page("/settings/profile")]
fn profile() -> View {
    view! { <h1>"Profile"</h1> }
}
```

A request for `/settings/profile` shows `root_layout`, with `settings_layout` in it, with `profile` in that.

## Parameters

Besides the slot, a layout takes the same parameters as a [page](page.md#parameters). The parts of the address it can take are those of its own address. With the request, a menu can mark the page that is shown:

```blood
#[layout("/teams/{team}")]
fn team_layout(slot: Slot, team: str, req: Request) -> View {
    let members = href!(team_members, team: team)
    let current = members.is_current(req)
    view! {
        <h1>(team)</h1>
        <a href=(members) aria-current=(then_some(current, "page"))>"Members"</a>
        (slot)
    }
}

#[page("/teams/{team}/members")]
fn team_members(team: str) -> View { view! { <p>"Who is in " (team)</p> } }
```

A layout can have `needs { ... }` and `fails { Error }` too. Wrap the slot in an [`error_boundary`](error.md#catching-an-error) to show something else when the page fails.

## Values for the page

`with(...)` gives a value to every page the layout wraps, and to the layouts around it. The closest one to the page counts, so a page or an inner layout can give another:

```blood
struct Title { text: str }

#[layout("/", with(Title { text: "My shop" }))]
fn frame(slot: Slot) -> View needs { Context<Title> } {
    view! {
        <head><title>(context<Title>().text)</title></head>
        <body>(slot)</body>
    }
}

#[page("/")]
fn home() -> View { view! { <h1>"Welcome"</h1> } }

#[page("/cart", with(Title { text: "Your cart" }))]
fn cart() -> View { view! { <h1>"Cart"</h1> } }
```

See [context](../context.md). For the title and description of pages there is [metadata](../metadata.md).

## Layouts as components

A layout is also a [component](../view/component.md), so a page elsewhere can use it. Give it its content as `slot`:

```blood
#[layout("/docs")]
fn docs_layout(slot: Slot) -> View {
    view! { <article>(slot)</article> }
}

#[page("/help")]
fn help() -> View {
    view! { docs_layout(slot: view! { <p>"Ask us anything."</p> }) }
}
```
