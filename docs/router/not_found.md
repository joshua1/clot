# Not-found pages

`not_found!()` adds a page for every address that nothing else answers. It fails with [`not_found()`](error.md), so the layouts around it can show a page of your own.

Without it, such a request is answered with a bare `404 Not Found`, and no layout or layer runs.

```blood
not_found!()

#[layout("/")]
fn root_layout(slot: Slot) -> View fails { Error } {
    view! {
        <html>
            <body>
                error_boundary(
                    fallback: |error| {
                        if error.status != StatusCode.NOT_FOUND { fail error }
                        view! { (error.status) <h1>"Page not found"</h1> }
                    },
                    (slot)
                )
            </body>
        </html>
    }
}
```

The same `error_boundary` shows a page that fails with `not_found()` itself, such as one for a post that isn't there. See [catching an error](error.md#catching-an-error).

## Part of the site

An address in quotes covers only what is below it:

```blood
not_found!("/admin")
```

With [module routing](module.md), `not_found!()` covers what is below its file. In `src/app.clot` that is everything, and in `src/app/admin.clot` everything below `/admin`.

The address itself, `/admin` here, isn't covered. Give it a page of its own. Any other page or route goes before the not-found page, and the page answers every method.
