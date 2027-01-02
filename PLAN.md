# Clot: implementation plan

Clot is a Blood version of [Topcoat](https://github.com/tokio-rs/topcoat), a full-stack web framework for Rust. You write pages and components on the server. Small pieces of browser behaviour are written in the same file and language, and clot turns them into JavaScript.

This plan was written on 26 December 2026 against Topcoat 0.12.1 (commit `2a3ce694`) and Blood 0.0.23.

**Status, 28 December 2026:** all phases are done. clot has views, routing, interaction in the browser, live pages, cookies, sessions, a database layer, files, fonts, icons, Tailwind CSS, Topcoat's UI components, its optional packages, a Cloudflare Worker, and Topcoat's admin demo and benchmark app. Section 7 has the results of each phase, and [what is still missing](#not-there-yet). The [README](README.md) shows how to run it and lists the guides.

## 1. Can it be done?

Yes, with the same features and the same feel, but not the same internals. Topcoat is built on Rust macros, async and type-keyed maps. Blood has none of these, so clot reaches the same results another way.

I prototyped the parts most likely to fail. All of them run on Blood 0.0.23, and the code is in [spikes/](spikes/).

| Question | Result | Code |
|---|---|---|
| Can HTML with components, loops and conditions be written inline? | Yes | [view](spikes/view/main.blood) |
| Can that sit on Blood's standard HTML builder and keep its escaping? | Yes. A `javascript:` link became `about:invalid` | [html-base](spikes/html-base/main.blood) |
| Can one expression give both the server value and the JavaScript? | Yes, for `+` only so far | [view](spikes/view/clot.blood) |
| Can that happen at compile time, with typos refused? | Yes. A misspelled field and a wrong type were both refused | [compile-time-view](spikes/compile-time-view/clotlib.blood), [typo](spikes/compile-time-view-typo/main.blood) |
| Can request context, per-request caching and concurrent loading work without Topcoat's `Cx`? | Yes | [context](spikes/context/main.blood) |
| Can routes be declared with attributes and checked by the compiler? | Yes | [routes](spikes/routes/main.blood) |
| Can slow parts stream in later, out of order? | Yes. On a real socket the page arrived at 2 ms, the fast part at 54 ms and the slow part at 153 ms | [streaming](spikes/streaming/main.blood) |

Phase 0 has since proven the rest: Topcoat's browser code runs unchanged against clot's output, and streaming holds up under load.

## 2. How Topcoat works

These are the ideas clot has to keep.

1. **The server owns the page.** HTML is rendered on the server. There is no client-side app, no hydration of a component tree and no JSON API to maintain.
2. **Components load their own data.** A component can query the database. Sibling components run at the same time, and repeated calls are cached per request.
3. **Browser behaviour is written inline.** In `$(count.get() + 1)`, Topcoat compiles the expression twice: to Rust for the first render, and to JavaScript for later updates. Both must give the same answer, and Topcoat tests that against a real JavaScript engine.
4. **Escalate only as far as needed.** The order is static HTML, then signals in the browser, then procedures (call a server function), then shards (re-render one region on the server), then live regions (the server pushes changes).
5. **Everything streams.** The page is sent as soon as its first content is ready. Slower regions follow as swaps.
6. **Routing lives next to the code.** `#[page]`, `#[layout]` and `#[layer]` sit on functions, and the module tree can become the URL tree.
7. **Batteries included, but separable.** Assets, fonts, icons, Tailwind, UI components, sessions, translations and mail are separate crates.

Size: about 125,000 lines of Rust including tests and docs, plus about 9,000 lines of TypeScript.

## 3. How each idea maps to Blood

| Topcoat | Clot | Basis |
|---|---|---|
| `view! { <p>(name)</p> }` | The same `view! { <p>(name)</p> }`, in a `.clot` file compiled to Blood | Phase 0 |
| `#[component]` and its props | The same, with `#[default]` and `#[into]`: `card(title: "Hi", <p>...</p>)` | Phase 0 |
| `$(...)` expressions | One parser that produces the server value and the JavaScript | Phase 0b: conditions, methods, handlers, locals |
| `Cx` and app/request context | Blood services and layers, provided per request | Prototype |
| `#[memoize]` | The same, for functions with `Memo` in their `needs` | Phase 9, done ([guide](docs/context/memoize.md)) |
| `with(...)` on pages and layouts, `context`, `try_context`, `iter_context` | The same, checked by the compiler | Phase 9, done ([examples/context](examples/context)) |
| Concurrent siblings | An explicit `all { a(), b() }` | Prototype |
| `#[page]`, `#[layout]` | The same, on functions | Phase 0 |
| API routes: `#[route(GET "/api/users")]` | The same, on functions, with typed bodies, answers and errors. blood-rpc is an extra beside them, not a replacement | Phase 2, done ([examples/routes](examples/routes)) |
| `#[path_param]`, `#[query_params]` | The same, in pages, layouts and routes | Phase 2, done |
| `ok_or_not_found()?` and other error helpers | `value ?? fail not_found()`, with Topcoat's statuses and texts | Phase 2, done |
| `#[layer]` | The same. `Next<CurrentUser>` names what it provides, and a page that needs it elsewhere doesn't compile | Phase 2, done |
| `error_boundary`, statuses and headers in a view | The same | Phase 2, done |
| A catch-all page that fails with `not_found()` | `not_found!()` | Phase 2, done |
| `href!` | The same `href!(post, post_id: 42)`, looked up when the app is compiled | Phase 2, done |
| `module_router!`, `module_param!`, `segment!` | The same, with files in place of modules | Phase 2, done |
| `suspense` | The same. The component and its arguments are rendered by a worker after the page is sent | Phase 0 |
| Procedures and records | The same `#[procedure]`, called from `$(...)` with `.await`, and `#[record]` | Phase 3, done |
| `live!`, `emit!`, `connected()` | The same: the server pushes changes to an open page. blood-rpc has no part in this | Phase 4, done ([examples/live](examples/live)) |
| Server-sent events, WebSocket | The same `Sse` and `WebSocketUpgrade` in a route | Phase 4, done ([examples/sse](examples/sse), [examples/websocket](examples/websocket)) |
| (not in Topcoat) | blood-rpc procedures beside the app's own routes, for typed calls between services | Done, from other programs and from the page ([examples/rpc](examples/rpc)) |
| Shards, and pages that read a signal | The same `#[shard]`, with Topcoat's requests and answers | Phase 3, done |
| Signal identity from source location | The same: `signal(false)` gets an id from its place in the source and its component's key | Phase 0 |
| Browser runtime | Topcoat's own script (MIT), fed the same markers | Phase 0 |
| `asset!`, `iconify_icon!`, `stylesheet!`, `font!` | The same, built into the program by the `clot` command | Phase 6, done |
| `include_bytes!`, `include_str!` | The same | Phase 8, done |
| `topcoat ui` | `clot ui list`, `add`, `update` and `theme` | Phase 0b |
| `topcoat dev`, `new`, `fmt` | `clot dev`, `new`, `fmt` | Phase 6, done |
| Cargo features `htmx`, `datastar`, `alpine-ajax`, `openapi`, `l10n-fluent`, `mail` | Packages of the same names, which `clot add` copies into an app | Phase 8, done |
| `messages!`, `t!`, `locale!`, `topcoat l10n check` | The same, with the same Fluent files | Phase 8, done ([examples/l10n](examples/l10n)) |
| `#[route(GET, with(Operation::new()...))]`, `#[derive(JsonSchema)]` | The same `openapi.Operation` and `@derive(openapi.JsonSchema)` | Phase 8, done ([examples/openapi](examples/openapi)) |
| `Mail::builder()` and its transports | The same, with the transport as a layer in `main.blood` | Phase 8, done ([examples/mail](examples/mail)) |
| `Router` in a Cloudflare Worker | `clotweb.handle` and the package `worker` | Phase 9, done ([examples/cloudflare-worker](examples/cloudflare-worker)) |

### What will differ from Topcoat

- **Concurrency is explicit.** Topcoat runs sibling components at the same time automatically. In clot you write `all { }`.
- **Deferred regions need a name.** Blood closures can't be stored, so a slow region must be a declared function, not an inline block.
- **A crash stops the server.** Topcoat turns a panic into a 500 page. A Blood trap, such as an index out of range, ends the process. Production needs a supervisor that restarts it. In `$(...)`, where a visitor picks the values, clot checks each calculation and position in a list, and answers with a 500 instead. One case is left: `list[i]` on an empty list of records that have a field whose type refuses an empty value.
- **Waiting holds a thread.** Blood has no `async`, so a page, route, shard or procedure that waits for a database occupies one of clot's 128 workers, and the rest queue. Beyond 1,024 requests at once the answer is 503. `Options.workers` and `Options.max_in_flight` change both.
- **Not available from `pkg/http` today:**
  - the client's IP address
  - streaming uploads: a body is read in full first, up to the route's limit
  - HTTP/2 in the app server

  A reverse proxy covers HTTP/2. The IP address needs a change in Blood itself.
- **Slow regions have threads of their own**, 64 by default (`Options.region_workers`), so they never hold up a page. Blood allows about 254 threads per process.
- **What stays open waits on a small stack of its own**, which Blood doesn't have. A little C in [stacks.c](pkg/web/stacks.c) adds it, so an app allows clot to use C (`allow_ffi: true`) and provides `clotweb.Stacks.Small`. 65,536 can be open in one program (`Options.max_live`), and the next one gets a 503. Topcoat has no such limit.
- **About 500 waiting visitors share a thread at that number.** Each always goes on with the thread it began on, so code that waits for a database, a lock or `Clock.sleep` holds up the others there. In Topcoat, blocking code does the same to its workers.
- **One `live!` in a function,** and not in a loop, a condition or another component's content. It goes in a component of its own, whose arguments are plain data, because that component is rendered apart from the page.
- **Waiting in a `live!` is `pause(...)` or `wait_for(...)`.** Both notice that the visitor has left, and let others use the thread. Topcoat drops the whole task at once.
- **What is published is only that something changed.** Topcoat's chat uses a `tokio` channel. In clot, `Topics` wakes whoever waits, and they read what is there now.
- **A layer's headers come too late for an event stream,** because its head is sent before the first event.
- **A WebSocket route that fails after it accepted** closes with code 4000 plus the status, such as 4403. For a 500 that is 1011, and for a 503 it's 1013.
- **A broken WebSocket message gets a closing code.** Topcoat drops the connection.
- **After Ctrl-C, answers get 5 seconds to finish,** or what `Options.shutdown_ms` says. Topcoat gives them 30.
- **What a page follows is found when it's compiled.** Topcoat notices each signal read as it happens. clot looks for `name.get()` in the source, so a signal inside a record needs a name first: `let open = row.open`.
- **`u64` goes to the browser as Rust's `usize`.** Both are exact 64-bit integers there, and Blood uses `u64` where Rust uses `usize`.
- **`javascript:` addresses are blocked.** Topcoat puts a value in `href` or `src` as it is. clot replaces such a link with `about:invalid`. An address that the browser changes later, through `$(...)`, isn't checked.
- **A few addresses are refused earlier.** `pkg/http` answers 400 itself to a broken `%` escape such as `/a?q=%zz`, and to `%2F` inside a `{*rest}` part or in an address nothing has. Topcoat accepts both.
- **A fallback that comes late has only the error.** When a `suspense` fails after the page was sent, the `error_boundary` around it can't use the page's other values. The compiler says so.
- **A link that can't be made is `about:invalid`.** Topcoat panics when a part of an address is empty or `..`. In clot that would end the server.
- **Queries are added one value at a time**, with `.with("page", "2")`, or as a `#[query_params]` struct. Topcoat also takes a list of pairs.
- **Late parts can't use cookies or sessions.** Cookies go out with the head of the page, before a `suspense` part is ready. Topcoat fails when such a part runs. clot refuses to compile it. The same goes for services in a `#[rpc]` layer, because those calls carry no cookies.
- **A cookie jar has a function for each attribute**, such as `.default_path("/")` and `.override_secure(true)`. Topcoat also has `map`, which keeps a closure, and Blood can't store one.
- **`main` always names the session options**, for example `clotweb.SessionOptions.Usual` for 30 days. Topcoat falls back to its own.
- **Cookie names are compared as they are.** Topcoat 0.12.1 locks version 0.18.1 of the `cookie` crate, which decodes a name first and so takes `%5F%5FHost-session` for `__Host-session`. That gets around the protection browsers give such names. clot refuses it, as version 0.18.4 of the crate does.
- **The database speaks SQL.** Topcoat's example uses the Toasty ORM. In clot a query is `sql"SELECT … WHERE id = $id".query_as<Todo>()`, with values always sent apart from the SQL.
- **Failures are printed in the terminal.** Topcoat leaves that to the app: its todo example says nothing when a route fails. clot prints the page or route and the kind of failure, such as `sql.Error.UniqueViolation`. That is all Blood's packages give, and for a type of the app's own it's only the name.
- **Metadata that nothing shows doesn't compile.** Topcoat ignores a title when no layout has `metadata::tags()`.
- **Answers are compressed with gzip, at its fastest level.** Topcoat uses Brotli or gzip at a middle level, which makes them 10 to 25% smaller and takes three times the processor time for the whole answer. Event streams aren't compressed. Answers under 256 bytes go as they are; in Topcoat that is 32. Files are compressed once. Only the browser script goes in Brotli, made ahead of time at its highest level. For pages, the encoder that Blood has since 0.0.26 is no help: on the website's pages it takes 1.2 to 3 times as long as gzip's middle level, and they come out the same size.
- **`with(...)` holds values, made once for each request** before the page runs. Topcoat makes them once for the app, and takes a function where they depend on the request. In clot they can use the parameters of the page. Routes and layers have no such values, and shards, procedures and parts that are sent late can't read them.
- **What a function reads from around it is in its `needs`:** `Context<X>`, or `Memo` for `#[memoize]`. Topcoat takes both from `cx`.
- **`#[memoize]` keeps only successes,** and doesn't notice when the context has changed since.
- **In a Worker everything comes at once,** because there are no threads: a `suspense` is rendered before the page is sent, and what stays open ends with the first thing it sends. The binding to JavaScript is clot's own, and has the log, the time and random numbers.
- **A client that speaks HTTP/1.0 and asks to keep its connection gets it closed,** because Blood's server would keep it without saying so, and the client would wait.
- **A page takes a `Form` from its query.** Pages answer only GET; `#[page(POST)]` isn't there yet.
- **Messages about bad JSON are worded differently**, because another parser finds the mistake. The status, and the name of the field, are the same.
- **Every file that a view names is built in,** also when nothing uses that view. Topcoat gets rid of those through the Rust linker.
- **`clot dev` looks at the files a few times a second** instead of asking the system to tell. It spends at most a fiftieth of its time on that. It watches what a build reads: the app, the workspace packages it uses, and files that `asset!` names. The app gets no input from the terminal.
- **Mistakes in Blood code are shown at the line in the `.clot` file,** because the compiled file has the same line numbers.
- **`HOST` and `PORT` go before what `clotweb.start(3000)` says.** `HOST` takes an IPv4 address.
- **`clot new` asks for routing by file or explicit,** and has no routing by hand. An app with a database runs its migrations when it starts. The app gets a copy of `clotweb` and of the packages it uses in its folder, because clot isn't published.
- **The language of a page is a service.** A page says `needs { l10n.Here }`, and a layer provides it. Without one the app doesn't compile. In Topcoat it runs, and shows placeholders. In a view, `l10n.Number` and `l10n.DateTime` need `.resolve()`.
- **Plural forms follow Unicode's rules.** Topcoat's library has other ones for some languages, among them Arabic, Lithuanian, Latvian, Belarusian and Maltese. The form also follows the digits that are shown: `1.0` can be another form than `1`.
- **An old language code, such as `iw` for Hebrew,** gets the formats of the current one. Topcoat falls back to neutral ones.
- **clot's Fluent parser is stricter in one place:** `NUMBER($n, useGrouping: false)` is a mistake, because Fluent wants `"false"` in quotes. Topcoat takes it for the name of a message.
- **`t!` finds its messages by module:** its own file's, or those of the nearest module above. Topcoat imports the macro, as in `use super::t`.
- **An OpenAPI document with a mistake is a 500,** and the terminal says why. Topcoat panics.
- **Mail needs a server with TLS 1.3,** the only version Blood's TLS has. An address with `?tls=opportunistic` is refused, because it could send a password unencrypted. A mail gets its date and id when it's sent, unless it has them.
- **`clot fmt` doesn't touch Blood code,** in macros or around them. Topcoat reprints the Rust inside its macros, but Blood has no formatter to follow. An empty block stays `{}`, which Topcoat spreads over three lines.
- **Text without quotes keeps its spaces and lines in `clot fmt`,** because they show on the page. Topcoat has no such text.

## 4. Decisions

You approved the recommendations, then changed decision 1. Decisions 10 to 12 came from packages you suggested.

### Decision 1: how views are written

**Decided: Topcoat's own `view! { }`, in `.clot` files.**

```text
#[page("/")]
fn home() -> View {
    let count = signal(0);
    view! {
        <p>hello world</p>
        <button @click=$(|_e| count.increment())>"+1"</button>
    }
}
```

- A `.clot` file is ordinary Blood plus `view! { }`, `attributes! { }`, `class!( )` and Topcoat's attributes. The `clot` command compiles it to plain Blood.
- Text can be bare, as in HTML, or quoted, as in Topcoat.
- `(value)` is still made safe for HTML automatically, as in Topcoat. `unescaped(...)` opts out.
- Static HTML is joined into single constant writes when the file is compiled, and the `$(...)` JavaScript is produced then too.
- Generated code keeps your line numbers, so Blood's errors point at the right line of the `.clot` file.
- The cost is a build step, and formatter and editor support that we have to write.

### Decision 2: the browser runtime

| Option | For | Against |
|---|---|---|
| **Reuse Topcoat's TypeScript** (recommended) | Already tested, 47 KB built, MIT. Its tests define the markers clot must emit | We follow its format and must keep the licence notice. It models Rust's number types, which need checking against Blood's |
| Write our own | Shaped to Blood | Repeats about 9,000 lines of DOM morphing, navigation and reconnect logic |
| Compile Blood to WebAssembly, as blastro does | Real Blood in the browser, so the two sides can't disagree | A different model: separate interactive islands, not inline expressions. A larger download |
| Datastar or htmx only | Little to build | No inline expressions, so not like-for-like. Both still come later as optional packages |

### Decision 3: how routes are declared

**Decided: Topcoat's `#[page("/")]` and `#[layout]` on functions.** The approved choice was attributes on a service, because that needed no generator. Decision 1 now brings a build step anyway, so routes can look the way they do in Topcoat.

### Decision 4: build on an existing Blood web framework, or directly on `pkg/http`

| Option | For | Against |
|---|---|---|
| **Directly on `pkg/http` and `pkg/html`** (recommended) | Maintained with the language. Streaming, workers and escaping are proven above | We write the dispatcher, layouts, cookies and forms |
| [hyper-blood](https://github.com/tunnckoCoreHQ/hyper-blood) | Strong route and OpenAPI generation, MIT, about 40,000 lines | API-first, not page-first. Created 23 December, still on Blood 0.0.22 |
| [blood-spatter](https://github.com/c17r/blood-spatter) | Pages, templates and a dev server, MIT | Modelled on ASP.NET. Created 25 December, single author |

Recommendation: build directly, and borrow ideas from both with credit.

### Decision 5: the name

My survey found at least 14 Blood repositories already using the name `clot`. One is [an ORM](https://github.com/elcoosp/clot) whose code uses the namespace `clot` throughout. An app that wants both would probably not compile. I haven't tested that.

- **Keep `clot`:** fine for private use, but apps probably couldn't use that ORM.
- **Keep the name, use a distinct namespace** (recommended), such as `clotweb`. The project is still called clot. 
- **Pick another name.**

This is cheap now and expensive once the name is in every file.

### Decision 6: the language inside `$(...)`

**Decided: both closure styles work**, `|e| ...` as in Topcoat and `e => ...` as in Blood.

### Decision 7: translations

**Decided: Fluent files, as in Topcoat,** with a parser and formatter of our own ([pkg/fluent](pkg/fluent), [pkg/l10n](pkg/l10n)). Topcoat's `.ftl` files work as they are, and `clot l10n check` finds missing translations and misspelled arguments.

- **Not taken:** [parla-blood](https://github.com/parlajs/parla-blood), whose files have another format.
- **Numbers, dates and plurals** come from tables that [a script](scripts/l10n_tables.py) makes from ICU4X's data, the library Topcoat uses. They take about 170 KB.

### Decision 8: the database layer

Topcoat itself doesn't need a database. Its templates and examples use the Toasty ORM.

| Option | For | Against |
|---|---|---|
| **`pkg/sql`** (recommended) | Official. SQLite and PostgreSQL behind one interface. Values are always bound, never pasted into the SQL | You write SQL |
| [spatter](https://github.com/rvcas/spatter) on top of it | Typed queries checked by the compiler, plus migrations. MIT | Created 23 December |
| [elcoosp/clot](https://github.com/elcoosp/clot) | Closest to Toasty | The name clash above. PostgreSQL support is marked experimental |

Recommendation: clot depends on `pkg/sql` only. The project template can offer spatter as a choice.

### Decision 9: Blood version

- **Pin 0.0.23 and upgrade on purpose** (recommended). Blood can pin the compiler per project. Upgrade between phases, with the full test suite as the gate.
- **Follow every release:** newest features sooner, but every release can break the build.

Decided: pinned, first to 0.0.23. On 30 December 2026 clot moved to 0.0.28, with the full test suite, the guides and the website's image as the gate. On 1 January 2027 it moved to 0.0.29 in the same way.

What 0.0.28 changed:

- **TLS is now the app's choice.** `mail` and `sql.pg` ask for a `tls.Tls` layer, and `sql.pg` for a `crypto.Crypto` one too: `tls.Unaudited` is written in Blood, `tls.awslc` uses Amazon's AWS-LC.
- **SQLite asks for random numbers,** so its permissions include `.Random`, and tests provide `std.sys.Random.Live`.
- **Permissions in `workspace.blood` name their source:** `Grant { source: .Blood, ... }`.
- **Streams of blood-rpc 0.2.0 don't compile any more.** It takes `std.Storable` in two places there: `Router.stream` and `Client.stream`. Until a new version has it, `blood check` without a folder refuses those two functions of blood-rpc.

What 0.0.29 changed:

- **Taking over a WebSocket's connection can fail,** when it isn't a socket of this machine. clot then closes it and gives its place back.
- **What Blood keeps for each thread is laid out as before,** so the list in [stacks.c](pkg/web/stacks.c) still holds. To check it at the next upgrade, compare `std/rt/mem.blood` in Blood's repository between the two versions.
- **Conditions from `sql.where_all` and its relatives come in brackets.** They mean the same, and nothing in clot compares the text.

### Decision 10: remote procedure calls

**Decided: adopt [blood-rpc](https://github.com/kulterryan/blood-rpc)** (MIT, v0.2.0) as an optional package.

- **Its place:** it complements Topcoat's API routes. It replaces nothing: `#[route]`, `#[procedure]` and real-time server rendering (live regions, the WebSocket connection) are all ported as clot's own features, and an app without blood-rpc has every one of them.
- **What it adds:** Topcoat already has procedures that browser code can call, and an OpenAPI package. blood-rpc adds typed Blood clients for calls between services, standard JSON-RPC with batching, and typed streams. One constant defines each call for both ends.
- **Built:** [examples/rpc](examples/rpc/todos.blood) serves pages and procedures from one port and one store. Putting `#[rpc]` on the layer is all it takes: `main` only starts the app. Typed calls, a rejected input, a typed error and `/openapi.json` all work over a real socket, and a page shows what a procedure added.
- **Browser calls (built):** with `#[rpc]` on the layer that answers, a page calls `rpc.call(ADD, NewTodo { ... }).await` and gets a `Result` with blood-rpc's own error codes and messages. These calls run on clot's workers. The package is [pkg/rpc](pkg/rpc), and an app that doesn't list it carries none of it.
- **Calls from other programs run on threads of their own** (`Options.rpc_workers`, 32). They used to run on the thread that serves all connections, so one slow call held up every page. blood-rpc's own HTTP layer still gives the answers. clot makes a new one for each request, on a worker, because it can't be shared between threads.

  | A page, while other programs make calls that take 1 second | Before | Now |
  |---|---|---|
  | No calls | 2.4 ms | 3.3 ms |
  | 5 callers | 5,914 ms | 2.2 ms |
  | 20 callers | Not measured | 2.2 ms |
  | 60 callers, more than there are threads | Not measured | 1.2 ms |

  These are medians, taken while the Mac was very busy with other work. The differences between the small numbers mean nothing.
- **Checked:** 16 kinds of request get the same answer as from blood-rpc alone, including batches and questions from browsers on other websites. A test keeps it so.
- **Limits:**
  - Its streams are collected in full before sending, so live updates stay with clot.
- **Risk:** it is days old. We pin the tag, and clot works without it.

### Decision 11: bloodcn

**Decided: use [bloodcn](https://github.com/dazacode/bloodcn) (MIT) as a source, not a dependency.** It draws with the GPU and has no HTML or CSS, so its components can't run in a clot page.

- **Taken:** its eight base themes, as `clot ui theme shadcn`, `stone`, `zinc`, `mauve`, `olive`, `mist`, `taupe` and `blood`. `neutral` stays Topcoat's own.
- **Take later:** its accents, and small pure functions such as calendar dates, command filtering and slider snapping.
- **Use as a checklist:** 28 components that Topcoat doesn't have, including calendar, chart, combobox, command, context menu, drawer, slider and toasts. Their HTML would come from shadcn/ui itself.

### Decision 12: a second way to write HTML

**Decided: `view! { }` stays the default, and Blood's own `html"..."` strings work beside it.** A page or component can return either, and each can hold the other.

| | `view! { }` | Blood's `html"..."` | [artery](https://github.com/matthewp/artery) templates |
|---|---|---|---|
| Tags checked | At build time | When it runs, only with `html.strict` | At build time |
| Components, signals, `$(...)`, shards | Yes | No | No signals |
| Writing it | HTML and Blood | A string, in any `.blood` file | HTML with its own `{#each}` and `{#if}`, and one struct for each template |
| 100 links, on this Mac | 13 microseconds | 102 microseconds | Not measured |

- **Not adopted:** artery's templates. They do the same job as `view!`, in a second language for loops and conditions, and without browser behaviour.
- **Borrowed:** artery's typed route parameters. A query value declared as a number is checked before your function runs, and a wrong one gets a 400.

## 5. Libraries

Most of what Topcoat takes from Rust crates is already in Blood's standard library or its official packages. I read the code or signatures of the Blood packages below. I ran only `pkg/http` and `pkg/html`.

### Covered by Blood itself

| Need | Rust crates in Topcoat | Blood |
|---|---|---|
| HTTP server and client | hyper, http, tower, tokio | `pkg/http`, `std.tasks` |
| Route matching | matchit | `pkg/http` router |
| HTML escaping | Topcoat's own | `pkg/html` |
| JSON, forms, query strings | serde, serde_json, serde_urlencoded | `std.json`, `std.url`, `pkg/http` forms |
| Hashing, signing, encryption, passwords | sha2, siphasher, xxhash, argon2 | `std.crypto`, `std.hash` |
| Dates and time zones | time, jiff, httpdate | `std.time`, `pkg/time` (needs the system's zone files) |
| MIME types | mime_guess | `std.mime` |
| Command-line arguments | clap | `std.cli` |
| File watching and walking | notify, ignore, glob | `pkg/watch`, `pkg/walk` |
| TOML editing, three-way merge | toml_edit, diffy | `pkg/toml`, `pkg/diff` |

About a dozen Rust crates need no replacement, because they work around Rust's own rules: syn, quote, proc-macro2, bumpalo, yoke, self_cell, pin-project-lite and similar.

### Needs a community package or our own code

| Need | Options | Recommendation |
|---|---|---|
| Brotli compression (`pkg/brotli` stops at level 6 and doesn't do parts) | [blood-brotli](https://github.com/arch-fan/blood-brotli), MIT, all 12 levels and parts; or gzip only | Done with gzip, using `std.compress`, and with Brotli for the browser script. blood-brotli could do the pages, and hasn't been measured on them yet |
| Multipart uploads | [vein](https://github.com/igbanam/vein)'s `vein.mime`, MIT, whole body in memory; or our own streaming parser | Start from vein's. `pkg/http` can't stream uploads yet, so a streaming parser gains nothing today |
| Sending mail | vein's `vein.mail`, MIT, attachments and STARTTLS; [blood-mail](https://github.com/adonm/blood-mail), Apache-2.0, implicit TLS only | Done: the SMTP part is vein's, copied in at a fixed commit with its licence. The mails themselves are our own code, to come out as Topcoat's do |
| Locale data for numbers and dates | [parla-blood](https://github.com/parlajs/parla-blood), MIT; [BIntl](https://github.com/six-tech/BIntl), about 150 locales but **no licence**; generate from CLDR | Done: generated from CLDR |
| HTML parser for tests | [blood-html](https://github.com/jamesward/blood-html), MIT; [bsoup](https://github.com/dallas-ng/bsoup), MIT, older Blood version | blood-html |
| JavaScript engine for coherence tests | Run `node`; [bless](https://github.com/ryuzcorp/bless), Apache-2.0, written in Blood | `node`, because the point is to compare with a real engine |
| Progress bars and prompts | [progress_bar](https://github.com/satyakwok/progress_bar), MIT; `pkg/terminal` | progress_bar, plus our own confirm and select |

Copying a fixed commit into the repository is safer than depending on these directly. Each is a few days old with almost no users.

### We write these

- the expression compiler and the view syntax
- cookie jars, signed and encrypted, and sessions (done)
- the choice of compression for each answer (done)
- the WebSocket server loop (done)
- cross-site request checks (done)
- JSON Schema generation for OpenAPI (done)
- a Fluent parser and formatter, and the formats of numbers and dates (done)

## 6. Package layout

There are three main packages: `clotweb` ([pkg/web](pkg/web)), the compiler `clotc` ([pkg/compiler](pkg/compiler)) and the command ([pkg/cli](pkg/cli)). The optional ones are `clotrpc` ([pkg/rpc](pkg/rpc)), [htmx](pkg/htmx), [datastar](pkg/datastar), [alpine_ajax](pkg/alpine_ajax), [openapi](pkg/openapi), [l10n](pkg/l10n) with [fluent](pkg/fluent), and [mail](pkg/mail). The components are in [registry/](registry). The table below is where it's heading.

One repository, with separate packages so an app takes only what it needs. The command-line tool stays apart from the runtime because only it needs to start processes and write files.

| Package | Contents | Topcoat crates |
|---|---|---|
| `clotweb` | What an app adds: re-exports and `clotweb.start`. It isn't `clot`, because [an ORM](https://github.com/elcoosp/clot) has that package name | `topcoat` |
| `clotc` | The compiler: `.clot` files to Blood, including `$(...)` to JavaScript | `view/grammar`, `runtime/grammar` |
| `clot.view` | Output, components, attributes, regions | `view`, part of `core` |
| `clot.router` | Routes, layouts, layers, errors, links, forms, uploads, origin checks | `router` |
| `clot.runtime` | Signals, procedures, shards, live regions, the browser script | `runtime` |
| `clot.cookie`, `clot.session`, `clot.metadata` | As named | same |
| `clot.asset`, `clot.font`, `clot.icon`, `clot.tailwind` | As named | same |
| `clot.ui` | 33 components and the theme | `ui` |
| `clot.rpc` | blood-rpc mounted beside pages, and its browser bridge | none |
| `htmx`, `datastar`, `alpine_ajax`, `openapi`, `l10n`, `mail` | Optional extras, under these names already | same |
| `cli` | `clot new`, `add`, `dev`, `check`, `fmt`, `asset`, `ui`, `l10n` | `cli` |
| `examples/`, `demos/admin`, `benchmarks/` | Ports of Topcoat's | same |

## 7. Phases

Topcoat's 29 examples are the parity checklist. A phase is done when its examples run in clot and give the same result in a browser as the Rust version.

### Phase 0: one thin slice (done)

[examples/slice](examples/slice/src/home.clot) has a layout, a component, a counter and a slow region. [examples/runtime](examples/runtime) is Topcoat's counter and show pages.

| Check | Result |
|---|---|
| Topcoat's browser script against clot's output | Works unchanged, with an empty console |
| `counter` and `show` pages against Topcoat's | Identical, apart from random ids, the script's address and attribute order |
| Rendering a 4.3 KB page | 0.89 microseconds (median of 20 samples, `-O3`) |
| 200 visits, 50 at a time, each with a region that waits 1 second | All correct. First byte 7 ms median, 34 ms worst; whole page 1.01 s |

The load test found a serious bug, now fixed: two visitors could share one stream, which crashed the server and could have sent one visitor's region to the other. [server_tests.blood](pkg/web/server_tests.blood) covers it.

### Phase 0b: UI components (port done)

- **Done:** Topcoat's 33 components, its theme, eight more themes from bloodcn, and `clot ui add` and `update`. An update keeps files you've edited; it doesn't merge them yet.
- **Checked:** [examples/ui](examples/ui) is Topcoat's showcase page. Of 1,728 pieces of HTML, 1,719 are the same. The rest are two file addresses and seven signal markers in a different place. The same clicks and typing gave the same results in a browser, and all 749 elements had the same colours in dark mode.
- **Now working too:** the deployments table changes page and the sidebar switches between its styles, both through shards. All six table pages and three sidebar styles I tried came back identical to Topcoat's.
- **Not the same yet:** the Geist font isn't served (phase 6).
- **Next:** a second wave from bloodcn's list of 28 further components.

### Phase 1: views and expressions

- The full `view! { }` syntax: attributes, spreads, conditional classes, keyed loops, children, raw HTML.
- The expression compiler: numbers, text, booleans, options, results, lists, records, conditions, closures and method calls.
- A coherence test suite that runs every expression in Blood and in a JavaScript engine and compares the answers. Start from Topcoat's cases and its `known-mismatches.toml`.
- `clot check`, which compiles every `.clot` file and reports problems without writing anything.
- **Examples:** routerless.

### Phase 2: routing (done)

- **Done:**
  - `#[route]` with one method, several or `*`, beside a page at the same address
  - JSON, form, multipart, text and raw bodies, and types of your own that read a request or make an answer
  - typed values from the address and the query, in pages and layouts too
  - statuses, headers, redirects and errors
  - checks on requests from other websites, and a size limit for each route
  - the right `Allow` header for a wrong method
  - layers around pages, routes, shards and procedures, which can provide services
  - error boundaries, not-found pages, and a page's own status and headers
  - links with `href!`, trailing slashes, and rewrites
  - addresses from the file tree
- **Not there yet:** pages that answer other methods (`#[page(POST)]`), and layers around addresses that nothing answers.
- **Examples:** [routes](examples/routes) holds Topcoat's request-response and path-query-params. [context](examples/context), [error](examples/error) and [module-router](examples/module-router) are Topcoat's, with a members-only area and a page for posts added. Still to come: hello-world and manual-router.

| Check | Result |
|---|---|
| 256 requests to clot and to Topcoat's own examples | 211 the same. 31 differ only in how a parser words a mistake, 9 in what `pkg/http` refuses itself, and 5 because the examples differ on purpose |
| 24 clients for 15 seconds, each checking it gets its own values back, beside 200 uploads that never finish | 15,589 answers, all correct |
| Every page, shard and procedure of the older examples, before and after | The same. Error answers now have Topcoat's texts, and a wrong method gets 405 instead of 404 |
| 38 requests to the error example and to Topcoat's | 37 the same apart from `vary: accept-encoding`. The other is `/a%2Fb`, which `pkg/http` refuses |
| The context, suspense and module-router examples against Topcoat's, 21 addresses | The same, byte for byte apart from random ids, and in the same order when parts arrive late |
| 60 visitors at once for 15 seconds, each with a name that a layer provides, on pages with a late part | 32,751 answers. Nobody got another's name |

### Phase 3: browser interaction (mostly done)

- **Done:**
  - signals, events and two-way binding
  - `#[shard]`, and pages that render again when a signal they read changes
  - `#[procedure]`, `#[record]`, `async` and `.await`
  - calls to blood-rpc from the page
- **Next:** page navigation and prefetch.
- **Examples:** [runtime](examples/runtime), all six of its pages.

| Check | Result |
|---|---|
| Counter, sort and shard pages, rendered again with good, bad and forged input | No differences from Topcoat's answers |
| Procedure and record pages, with 19 kinds of call | Same values, statuses and refusals. Four spellings differ: `<` is sent as `&lt;`, `u64` as `usize`, text is also accepted with a type tag, and one is a flaw in my test |
| The same clicks and typing in a browser | Same page, same requests in the same order |
| 4,000 pages rendered again and 4,000 procedure calls under load | All correct |
| A quick page beside 48 visitors who each wait 100 ms | 0.7 ms with 128 workers, about 320 ms with 12 (one for each core) |

The last row is why clot starts 128 workers. Quick pages were about as fast with either number, between 6,750 and 10,100 a second.

### Phase 4: streaming and live updates (done)

- **Done:**
  - suspense and error boundaries, also for what fails or redirects after the page was sent ([examples/suspense](examples/suspense))
  - `live!` and `emit!`, in pages, shards, components and late parts, one inside another, with failures caught or passed on
  - `connected()`: the page opens a connection, asks for its live parts again over it, and comes back by itself when the connection is lost
  - `Topics`, with which one part of an app tells the others that something changed
  - event streams, with names, JSON, ids to go on from, and something sent while it's quiet
  - WebSockets, with subprotocols, size limits and checks on other websites
- **Examples:** [live](examples/live), [sse](examples/sse) and [websocket](examples/websocket) are Topcoat's.

| Check | Result |
|---|---|
| The live example against Topcoat's: five pages as they arrive, and the chat over the page's connection | The same content in the same order. The headers differ slightly, and Topcoat repeats one marker in later updates |
| The event streams and their home page against Topcoat's, also when a browser comes back | The same |
| The WebSocket example against Topcoat's: messages, refused handshakes and closing | The same |
| The three examples in a Chromium browser | A chat message shows in both tabs within 0.2 seconds. Progress, the error page, the job and the echo work |
| The chat server stopped and started with two tabs open | Both tabs come back by themselves and hear each other again |
| 1,000 idle connections | 19 MB in all, and no measurable CPU |
| 800 visitors who leave halfway through a live page | Everything of theirs is gone, 46 MB, no CPU |
| 10 bad handshakes and 9 kinds of broken message | Refused, or closed with the right code, and others don't notice |
| Quiet connections for more than a minute | They stay open. A browser that no longer answers is let go after 60 seconds |
| Ctrl-C with 1, 5 or 129 chats open | Browsers are told, and it stops in about 2 seconds. A connection that was opened but never used can make it 5 |
| The code in the README's live chapters | Compiled and run as it stands |

The Ctrl-C check found a bug, now fixed: with a chat open, the server closed its connections but usually never ended. [live_tests.blood](pkg/web/live_tests.blood) covers it.

### Phase 5: application state (done)

- **Done:**
  - plain, signed and encrypted cookies, in the same format as Rust's `cookie` crate
  - cookie jars with defaults and overrides for every attribute, and the `__Host-` and `__Secure-` prefixes
  - typed values in a cookie, with `cookie_store`
  - sessions: start, stop, refresh and rotate. The app's database only sees a hash of the token
  - tokens sent another way, such as a bearer header, through a layer of your own
  - page metadata: titles, descriptions, canonical addresses, robots, Open Graph and Twitter tags, from the page and its layouts, also in late parts
  - a base address for the whole app, which metadata and `Href.absolute()` use
  - the database, through `pkg/sql`: SQLite and PostgreSQL, in pages, components, late parts, routes, layers, procedures and blood-rpc
  - services no longer have to be `shareable`, because clot now runs its own worker threads
  - the terminal says why something failed
- **Not there yet:** `#[memoize]`.
- **Examples:** [cookie](examples/cookie), [session](examples/session), [metadata](examples/metadata) and [sql-todo](examples/sql-todo) (toasty-todo) are Topcoat's.

| Check | Result |
|---|---|
| 10 requests to the cookie example and to Topcoat's | The same |
| 22 requests to the session example and to Topcoat's | 21 the same. The other is `%5F%5FHost-session`, which clot refuses on purpose (section 3) |
| Signed, encrypted and prefixed cookies, exchanged with Rust's `cookie` crate | Each side opens the other's |
| 60 visitors at once for 20 seconds, each signed in as someone else, on pages, procedures and late parts, with tokens replaced along the way | 63,771 answers. Nobody got another's name, count or cookie |
| Signing in, reopening the page and signing out in a Chromium browser, and the visit counter | Works. Scripts on the page can't see the session cookie |
| The nine older examples, compiled again | The same generated code |
| 15 requests to the metadata example and to Topcoat's | 14 the same. The other is an address that isn't valid: both answer 400, and clot adds a text |
| 30 requests to the todo example and to Topcoat's | 27 the same. Ticking a todo that is gone is a 500 there and goes back to the list here. The other two are ids no todo can have, `-1` and one too large for a database: each side takes one of them and answers 400 to the other |
| 20 steps on SQLite and the same on PostgreSQL 18: queries, transactions, failures, signing in, a restart | All right on both. The sign-in survives the restart |
| 50 clients reading and writing for 8 seconds | SQLite: 86,764 answers. PostgreSQL: 90,474. None failed and no write was lost |
| 30 clients calling blood-rpc procedures that write to SQLite, from the page and from outside, for 5 seconds | 50,671 rows added, none missing |
| 60 requests at once where 12 fit | 12 answered, 48 refused with a 503 within 2 ms, and all well afterwards |
| The code in the README's metadata and database chapters | Compiled and run as it stands |

### Phase 6: tooling and assets (done)

You chose this order: phase 6 first, then live parts that need no thread while nothing happens (phase 4b), because clot has to carry a public chat.

- **Done:**
  - `asset!`, with files built into the program under names that say what is in them, `clot asset list`, `bundle` and `clean`, and `--asset-host` for a CDN
  - icons from Iconify, through `iconify_icon!` and `iconify.include!`, kept in `icons.json`, and sets of your own
  - fonts, with `font!`, `font_face!`, `fontsource_font!` and `fontsource_font_face!`, from a CDN or served by the app
  - Tailwind CSS, with `tailwind.stylesheet!()`
  - `clot dev`: builds, runs and starts again, while open pages update in place and the old app serves until the new one is ready
  - `clot new`, with questions or flags
  - `clot fmt`, by the rules of `topcoat fmt`
  - `clot lsp`, a language server for `.clot` files, and an extension for VS Code in [editors/vscode](editors/vscode). It doesn't know Blood's types
- **Examples:** [asset](examples/asset), [font](examples/font), [icon](examples/icon) and [tailwind](examples/tailwind) are Topcoat's.

| Check | Result |
|---|---|
| The four examples against Topcoat's | The same pages, apart from the names of the files |
| `clot dev` through a change, a broken view, a type mistake, two quick changes, a crash and Ctrl-C | Each does what it should. A broken build leaves the last good app running, and nothing is left behind afterwards |
| An open page in a Chromium browser while its view changes | It updates in place, and its counter keeps its value |
| Nine kinds of new app, compiled | All right |
| Three of them run with `clot dev`: adding, ticking and deleting todos, with forms and in a browser | Works, and todos are still there after a restart |
| The questions of `clot new` in a terminal, also with Ctrl-C and Ctrl-D halfway | The terminal is as it was, and no half-made app is left |
| `clot fmt` against `topcoat fmt` on two files with every kind of macro | The same, apart from the differences in section 3 |
| `clot fmt` on 30 apps, the UI components among them | Each compiles to the same code as before, and a second run changes nothing |
| `clot lsp` on 32 apps: 150,000 questions, at places all over their files, while they are edited | No crash, and no mistake shown where there is none. An answer usually takes 1 to 3 ms |
| The extension in VS Code: suggestions accepted from the keyboard, hover, Go to Definition, a mistake made and mended, formatting, and a `clot` that is missing or too old | Each does what it should |

The last check found a bug, now fixed: Tailwind also read what clot had generated, so building an app twice gave two different stylesheets.

### Phase 4b: thousands of visitors at once (done)

A public chat needs thousands of open `live!` regions, event streams and WebSockets. About 130 fitted before, because each held a thread while it waited.

- **Done:** each has a small stack of its own, and leaves it when it waits. The thread then goes on with somebody else. App code stays as it was: loops, local variables and several waits in a row all work, also inside `scope` and `provide { std.mem.Arena }`.
- **In an app:** `allow_ffi: true` for `clotweb` in `package.blood`, and `clotweb.Stacks.Small` in `main.blood`. `clot new` writes both. An app without live parts needs neither.
- **Considered and dropped:**
  - more threads: Blood stops at 254
  - running a `live!` again from its start at every change: that isn't what Topcoat does, and it would repeat what the code did before
  - copying stacks aside: anything that points into them breaks

| Check | Mac | Linux, arm64, 2 cores in Docker |
|---|---|---|
| 10,000 WebSockets in one room: until the last one hears a message | 0.19 to 0.35 s | 0.21 to 0.23 s |
| Memory for those 10,000 | 291 to 315 MB | 353 MB |
| 10,000 chat pages with a `live!` | 0.19 to 0.30 s, 720 MB | Not measured |
| 3,000 chat pages that each read SQLite again for every message | 0.08 s, 292 MB | 0.14 to 0.18 s, 180 MB |
| CPU while nobody says anything | None | None |

| Check | Result |
|---|---|
| 10,000 event streams with an event each second, on the Mac | They keep up, for about one core |
| Topcoat's live, event stream and WebSocket examples against clot's | As before phase 4b: the same content, order and timing |
| The same server filled with 2,000 visitors and emptied, six times | Memory stays at 80 MB after the first |
| Ctrl-C with 200 chats open, six times | Stops after 2 seconds each time |
| The web package's tests on Linux arm64 | All pass |
| The tests for small stacks and a room of 2,000 on x86-64 Linux, emulated | All pass, and all hear it |
| A Linux program with memory for only 2,000 stacks and 4,000 visitors | 2,002 stay, the others are turned away, pages go on, and new visitors fit again once those have left |
| The code in the README's live chapters | Compiled and run as it stands |

Not tried: many more than 10,000 visitors at once. A machine can visit itself about 16,000 times, so that takes several.

### Phase 8: optional packages (done)

- **Done:**
  - `htmx`, `datastar` and `alpine_ajax`: what each library's requests say, and the answers it understands
  - `openapi`: a document made from the app's own routes and types
  - `l10n`: Fluent translations with `messages!` and `t!`, the visitor's language, numbers and dates, and `clot l10n check`
  - `mail`: mails whose HTML is a view, sent over SMTP, to files or to memory
  - `clot add` copies them into an app, and `clot new --interaction` starts one with htmx, Datastar or Alpine AJAX
  - in the compiler: `include_bytes!`, `include_str!`, and attributes made of several values
- **Examples:** [htmx](examples/htmx), [datastar](examples/datastar), [alpine-ajax](examples/alpine-ajax), [openapi](examples/openapi), [l10n](examples/l10n) and [mail](examples/mail) are Topcoat's.

| Check against Topcoat | Result |
|---|---|
| 63 requests to the htmx, Datastar, Alpine AJAX and translation examples | The same answers, apart from the wording of three messages about bad JSON |
| The document of the OpenAPI example | The same |
| 1,000 random mails | The same, byte for byte |
| About 117,000 numbers and dates, in random languages | The same, apart from old language codes and a number asked for with no digits at all |
| Random Fluent files and calls, in 14 runs of up to 2,500, almost half of the files broken | The same, apart from the differences in section 3 and the wording of messages. One kind of broken file crashes Topcoat's parser, and clot reports it |
| 45,466 plural forms against ICU | The same, except for Serbian in Latin letters, where ICU's data has a gap |
| Topcoat's own test of `l10n check` | The same findings, in the same places |

| Other check | Result |
|---|---|
| The four examples in a browser, clicked through | They work |
| New apps with each library, compiled and used | They work, with and without the UI components |
| `clot add` with all seven packages in one app | It compiles |
| `clot dev` while a language file is changed, added and broken | The page follows, also for a new file. A broken file leaves the last good app running |
| The code in the README's new chapters | Compiled and run |

A translated text takes about half a microsecond, and one with a number about three, measured while other work was running.

Not tried: a real mail provider. The SMTP client was tested against a server of our own, with and without TLS.

### Phase 9: parity (done)

- **Admin demo:** [demos/admin](demos/admin) is Topcoat's shop admin, with sign-in, orders, products, customers, a dashboard and two languages.
- **Benchmark app:** [benchmarks/apps/clot](benchmarks/apps/clot) is the storefront that Topcoat's suite asks of every framework. The [results](benchmarks/README.md) compare speed, size, memory and build time.
- **Documentation:** 58 guides in [docs](docs/getting_started.md), with the same names as Topcoat's, and [llms.txt](llms.txt) for coding agents.
- **Examples:** [cloudflare-worker](examples/cloudflare-worker), [hello-world](examples/hello-world), [manual-router](examples/manual-router) and [routerless](examples/routerless). That makes all of Topcoat's, a few under another name.
- **In the framework, because the two apps or the guides needed it:**
  - values on pages and layouts (`with(...)`, `context`), `#[memoize]`, and rewrites with a method and a value
  - gzip compression, also of pages that arrive in parts: each part shows as soon as it's there
  - a calculation in `$(...)` can't end the server any more, and clot refuses methods that the browser doesn't have
  - `clotweb.handle` answers one request without a server, and `clot add worker` brings the binding to JavaScript

| Check against Topcoat | Result |
|---|---|
| 15 pages of the admin demo | The same number of elements and texts on each |
| The admin demo in a browser: sign in, search, edit, change language and theme | The same, step for step |
| 14 pages of the storefront | The same elements and texts, apart from ids and file addresses |
| The benchmark suite's own check of every page and answer | It passes |

| Other check | Result |
|---|---|
| The code in all guides, the README and llms.txt | It compiles. `scripts/check_docs.py` does this |
| Requests made to crash an app: sums that are too large or too small, and positions that a list doesn't have | A 500 each, and the app goes on |
| Compressed parts, for 1,908 places where a part can end | Any gzip reader gets the page back, and can show each part before the next comes |
| The Worker's pages in Node and from clot's own server | The same |

Not tried: the Worker on Cloudflare itself.

### Not there yet

These are in Topcoat and not in clot:

- **Routing:** pages for other methods (`#[page(POST)]`), layers without an address, body limits and trusted websites for a whole app, Tower, typed `{*rest}` parts, relative links, serving a folder of files, sitemaps, Unix sockets
- **Requests:** reading a body or an upload bit by bit, the visitor's IP address, splitting a WebSocket in two
- **Views:** generic components, `impl Trait` arguments, lists in `class!`
- **`$(...)`:** `unwrap`, `expect`, `first`, `last`, `get` on a list, loops and 128-bit numbers
- **Tools:** `ui init` and `ui remove`, and merging your changes with a newer component
- **A test suite that compares `$(...)` with a real JavaScript engine.** What clot's tests cover is in [the same on both sides](docs/runtime/coherence.md).

What could come next: Brotli for pages, and a `suspense` that gives its thread to others while it waits.

The website with the guides, [site](site), is at <https://clot-docs.vercel.app>. Vercel builds it from [Dockerfile.vercel](Dockerfile.vercel): `vercel deploy --prod --project clot-docs` in this folder puts the current state online.

## 8. Risks

| Risk | What we do about it |
|---|---|
| Small stacks rely on how Blood 0.0.29 keeps things for each thread | A program doesn't link when a name has changed. Check the list in [stacks.c](pkg/web/stacks.c), and run [stacks_tests.blood](pkg/web/stacks_tests.blood), with every upgrade |
| Blood is pre-alpha: five releases between 22 and 25 December | Pin the version, and upgrade between phases only |
| Server and browser disagree on an expression | The coherence suite from phase 1, before the expression language grows |
| One trap ends the server | A supervisor in `clot start` and `clot dev`, no trapping calls in clot, documented rules for apps |
| Blood's TLS and cryptography are unaudited, by its own description | Put TLS at a reverse proxy. Don't use clot for real accounts or payments until that changes |
| Community packages are days old | Pin exact versions, keep each behind a small interface, and prefer Blood's own packages |
| Topcoat keeps moving | Port from commit `2a3ce694`, and review its changelog between phases |

## 9. Limits of this analysis

- Speed was compared with Topcoat's on the same machine, but while other work was running: see [benchmarks](benchmarks/README.md). The processor time per answer is reliable to about a tenth, and answers a second aren't.
- Community packages were judged from their READMEs and source. Only blood-rpc has been built and run.
- The context7 documentation server wasn't authorised in this session, so research used source code and GitHub.
