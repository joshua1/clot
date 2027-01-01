<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/logo/logo-dark.svg">
    <img alt="Clot" src="docs/logo/logo-light.svg" height="80">
  </picture>
</h1>

Clot is a web framework for [Blood](https://blood-lang.org), modelled on [Topcoat](https://github.com/tokio-rs/topcoat). You write HTML directly in Blood, and clot compiles it ahead of time.

```blood
#[page("/")]
fn home() -> View {
    let count = signal(0)
    view! {
        <!DOCTYPE html>
        <html>
            <head><title>Hello</title> runtime.script()</head>
            <body>
                greeting(name: "World")
                <button @click=$(|_e| count.increment())>Clicked $(count.get()) times</button>
            </body>
        </html>
    }
}

#[component]
fn greeting(name: str) -> View {
    view! { <h1>"Hello, " (name) "!"</h1> }
}
```

This is early work on a pre-alpha language. [PLAN.md](PLAN.md) says what is done, what is next and where clot differs from Topcoat.

## What it has

- **Pages rendered on the server.** Components, layouts and links are checked when you build, and a component can ask the database itself. See [views](docs/view.md) and [routing](docs/router.md).
- **Interaction without writing JavaScript.** `$(...)` is Blood that runs on the server and in the browser. A [shard](docs/runtime/shard.md) is rendered again on the server when what it depends on changes, and a [procedure](docs/runtime/procedure.md) is a server function the browser can call. See [interactive pages](docs/runtime.md).
- **Parts that arrive later or keep changing.** [`suspense` and `live!`](docs/view/live.md) send them over the same response. There are also [event streams](docs/router/content/sse.md) and [WebSockets](docs/router/content/websocket.md).
- **The rest of an app:** [databases](docs/database.md), [cookies](docs/cookie.md), [sessions](docs/session.md), [forms and JSON](docs/router/content.md), [translations](docs/l10n.md), [mail](docs/mail.md), [titles and link previews](docs/metadata.md).
- **The look of it:** 34 [UI components](docs/ui.md) that you copy into your app, [Tailwind CSS](docs/tailwind.md) without Node, [icons](docs/icon.md) and [fonts](docs/font.md).
- **One program to copy to a server,** with the pages, styles, images and fonts in it. See [going live](docs/going_live.md).

If you know Topcoat: the guides have the same names as its own, and many end with what is different here.

## Start an app

You need Blood 0.0.29. clot isn't published yet, so build its command first:

```sh
git clone https://github.com/joshua1/clot.git
cd clot
./scripts/dev.sh                 # makes bin/clot; put that folder on your PATH
cd ..
clot new my-app                  # asks what the app should have
cd my-app
clot dev                         # http://127.0.0.1:3000
```

[Getting started](docs/getting_started.md) goes on from here, and [creating an app](docs/cli/new.md) has all the options.

For colours, suggestions and mistakes while you type in `.clot` files, [set up your editor](docs/editors.md). There is an extension for VS Code.

The app gets its own copy of the packages it needs, in its folder `clot`. `clot add` brings the ones that not every app needs:

```sh
clot add                         # what there is
clot add l10n mail               # copies them and names them in package.blood
```

`clot help` lists the other commands.

## Guides

**First steps:** [getting started](docs/getting_started.md) · [manual setup](docs/manual_setup.md) · [creating an app](docs/cli/new.md) · [editors](docs/editors.md) · [formatting](docs/cli/fmt.md) · [going live](docs/going_live.md)

**Views:** [overview](docs/view.md) · [`view!`](docs/view/view.md) · [`#[component]`](docs/view/component.md) · [props](docs/view/props.md) · [`class!`](docs/view/class.md) · [`attributes!`](docs/view/attributes.md) · [`live!`, `suspense` and `error_boundary`](docs/view/live.md)

**Routing:** [overview](docs/router.md) · [pages](docs/router/page.md) · [layouts](docs/router/layout.md) · [layers](docs/router/layer.md) · [API routes](docs/router/route.md) · [errors](docs/router/error.md) · [not-found pages](docs/router/not_found.md) · [links](docs/router/href.md) · [path parameters](docs/router/path_param.md) · [query parameters](docs/router/query_params.md)

**Addresses from files:** [module routing](docs/router/module.md) · [`module_param!`](docs/router/module_param.md) · [`segment!`](docs/router/segment.md)

**What goes in and out:** [request and response bodies](docs/router/content.md) · [forms with files](docs/router/content/multipart.md) · [event streams](docs/router/content/sse.md) · [WebSockets](docs/router/content/websocket.md) · [OpenAPI](docs/openapi.md) · [blood-rpc](docs/rpc.md)

**Interaction:** [overview](docs/runtime.md) · [runtime expressions](docs/runtime/expr.md) · [shards](docs/runtime/shard.md) · [procedures](docs/runtime/procedure.md) · [records](docs/runtime/record.md) · [links between pages](docs/runtime/link.md) · [the same on both sides](docs/runtime/coherence.md) · [htmx](docs/htmx.md) · [Datastar](docs/datastar.md) · [Alpine AJAX](docs/alpine_ajax.md)

**Data and visitors:** [context](docs/context.md) · [memoize](docs/context/memoize.md) · [databases](docs/database.md) · [cookies](docs/cookie.md) · [sessions](docs/session.md) · [threads](docs/threads.md)

**Look and text:** [UI components](docs/ui.md) · [Tailwind CSS](docs/tailwind.md) · [icons](docs/icon.md) · [fonts](docs/font.md) · [files and images](docs/asset.md) · [titles and link previews](docs/metadata.md) · [translations](docs/l10n.md) · [mail](docs/mail.md)

The same guides are a website with a search: <https://clot-docs.vercel.app>. It is written in Clot too, in [site](site). After `scripts/dev.sh`, `blood run site.main` shows it on http://127.0.0.1:4700.

For coding agents, [llms.txt](llms.txt) has the whole API on one page.

## Examples

```sh
./scripts/dev.sh                 # builds bin/clot and compiles every example's pages
blood run uidemo.main            # the UI components, on http://127.0.0.1:4720
```

| Example | Entry | Port | Shows |
|---|---|---|---|
| [slice](examples/slice) | `slice.main` | 4700 | Layout, component, counter, a slow region streamed in, a page written as an HTML string |
| [runtime](examples/runtime) | `runtimedemo.main` | 4710 | Topcoat's runtime example: signals, shards, procedures and records |
| [ui](examples/ui) | `uidemo.main` | 4720 | Every UI component |
| [rpc](examples/rpc) | `tododemo.main` | 4730 | [blood-rpc](https://github.com/kulterryan/blood-rpc) procedures, called from the page and by other programs |
| [routes](examples/routes) | `routesdemo.main` | 4740 | API routes, forms, uploads, and values from the address and the query |
| [error](examples/error) | `errordemo.main` | 4750 | Error pages, a page for every other address, and a rewrite |
| [context](examples/context) | `contextdemo.main` | 4760 | Layers, and pages for members only |
| [suspense](examples/suspense) | `suspensedemo.main` | 4770 | Slow parts of a page that arrive later, fail, or redirect |
| [module-router](examples/module-router) | `modulesdemo.main` | 4780 | Addresses from where files are |
| [cookie](examples/cookie) | `cookiedemo.main` | 4790 | A visit counter in a signed cookie |
| [session](examples/session) | `sessiondemo.main` | 4800 | Signing in and out |
| [metadata](examples/metadata) | `metadatademo.main` | 4810 | Titles, descriptions and link previews |
| [sql-todo](examples/sql-todo) | `sqltodo.main` | 4820 | A todo list in a SQLite database |
| [live](examples/live) | `livedemo.main` | 4830 | A chat and a todo list that update in every open tab, and progress shown as it happens |
| [sse](examples/sse) | `ssedemo.main` | 4840 | Events sent to the browser, which goes on where it left off |
| [websocket](examples/websocket) | `websocketdemo.main` | 4850 | A WebSocket that sends back what it gets |
| [asset](examples/asset) | `assetdemo.main` | 4860 | An image built into the program |
| [font](examples/font) | `fontdemo.main` | 4870 | A font from Fontsource that the app serves itself, and one written by hand |
| [icon](examples/icon) | `icondemo.main` | 4880 | Icons in the text |
| [tailwind](examples/tailwind) | `tailwinddemo.main` | 4890 | A page styled with Tailwind CSS |
| [htmx](examples/htmx) | `htmxdemo.main` | 4900 | A counter with htmx |
| [alpine-ajax](examples/alpine-ajax) | `alpinedemo.main` | 4910 | The same with Alpine AJAX, which works without JavaScript too |
| [datastar](examples/datastar) | `datastardemo.main` | 4920 | The same with Datastar, which keeps the count in the browser |
| [openapi](examples/openapi) | `openapidemo.main` | 4930 | An API that describes itself |
| [mail](examples/mail) | `maildemo.main` | 4940 | A welcome mail with a picture and an attachment, written to a file |
| [l10n](examples/l10n) | `l10ndemo.main` | 4950 | A page in three languages |
| [cloudflare-worker](examples/cloudflare-worker) | `edgedemo.main` | 4970 | An app that runs in a Cloudflare Worker, compiled to WebAssembly |
| [hello-world](examples/hello-world) | `hello.main` | 4980 | A good first read: a greeting for the name you type and a small todo list, with UI components |
| [manual-router](examples/manual-router) | `manual.main` | 4990 | Every address written out |
| [routerless](examples/routerless) | `routerless.main` | | Views made into text, without a server |

Two larger apps are ports of Topcoat's own: the [admin panel](demos/admin) of a shop, and the storefront of its [benchmark suite](benchmarks), where you find how the two compare in speed, size and memory.

## Tests

```sh
blood test pkg examples site     # everything, after scripts/dev.sh
python3 scripts/check_docs.py    # compiles the code in the guides
```

In your own app's tests, `clotweb.ask` answers a request without opening a port:

```blood ignore
test "the home page greets" {
    provide { std.sys.Stdio.Capture, hello.clotapp.Live } {
        assert clotweb.ask(http.TestReq.get("/")).body_text()?.contains("Hello")
    }
}
```

To test a function that takes a `Request`, make one: `htmx.hx_request(clotweb.request_of(http.TestReq.get("/"))?)`.

An app with something live provides `clotweb.Stacks.Threads` and `clotweb.Topics.Memory` there as well. A `live!` ends at its first `emit!` in such a test.

## Credits

The browser script and the UI components come from Topcoat (MIT, © 2026 Julien Scholz; [licence](pkg/web/LICENSE-topcoat)). The extra themes come from shadcn/ui by way of [bloodcn](https://github.com/dazacode/bloodcn) (MIT; the notice is in each theme file). The SMTP client is adapted from [vein](https://github.com/igbanam/vein) (MIT; [licence](pkg/mail/LICENSE-vein)). What `l10n` knows about languages, numbers and dates is from the Unicode CLDR, by way of ICU4X ([licence](pkg/l10n/LICENSE-UNICODE)). The VS Code extension's grammar builds on Blood's (MIT, © 2026 Anomaly; [licence](editors/vscode/syntaxes/LICENSE-blood)).

## Licence

[MIT](LICENSE). What comes from others keeps its own licence, which is next to it and named under Credits.
