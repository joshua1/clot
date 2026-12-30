# Manual setup

Set up an app by writing its files yourself. To have one generated, follow [getting started](getting_started.md).

## Create a project

An app has a copy of the packages of clot it's built with. Start with `clotweb`, which every app needs:

```sh
mkdir -p hello/src hello/clot
cp -R path/to/clot/pkg/web hello/clot/web
cd hello
```

`package.blood` names the app and what it depends on. The capabilities are what Blood lets those packages do, such as use the network:

```text
Package {
    name: "hello"
    entry: "hello.main"
    deps: [
        Dep { name: "clotweb", caps: [.Clock, .Env, .Fs, .Net, .Process, .Random, .Scheduler] }
        Dep { name: "http", source: .Blood, caps: [.Clock, .Fs, .Net, .Process, .Random, .Scheduler] }
    ]
}
```

`workspace.blood` says where the packages are:

```text
Workspace {
    members: [".", "clot/*"]
    toolchain: "0.0.28"
    grants: [
        Grant { source: .Blood, via: ["http", "schedule"], caps: [.Clock] }
        Grant { source: .Blood, via: ["http", "tls"], caps: [.Fs] }
        Grant { source: .Blood, via: ["http", "tls.io"], caps: [.Fs, .Net] }
    ]
}
```

Then have Blood fetch its own packages, once:

```sh
blood pkg lock
```

## Add a page

Write `src/app.clot`:

```blood
module_router!()

#[page]
fn home() -> View {
    view! {
        <!DOCTYPE html>
        <html>
            <head>
                <title>"Hello world"</title>
                dev.script()
            </head>
            <body>hello(name: "World")</body>
        </html>
    }
}

#[component]
fn hello(name: str) -> View {
    view! { <h1>"Hello, " (name) "!"</h1> }
}
```

The first line of the file, above these, is `namespace hello`. `module_router!()` gives pages their addresses from where their files are, so `home` in `src/app.clot` is at `/`. `hello` is a component, and `dev.script()` lets `clot dev` update the open page.

`main.blood` starts the app. It also begins with `namespace hello`:

```blood main
pub fn main() fails { std.sys.IoError, http.RouteConflict } {
    provide { std.sys.Host, std.tasks.PoolTasks, APP.clotapp.Live } { clotweb.start(3000)? }
}
```

`APP.clotapp.Live`, with the name of your app in place of `APP`, is what clot makes of your pages. `std.sys.Host` and `std.tasks.PoolTasks` are Blood's: files, network and clock, and threads.

For a page at `/about`, add `src/app/about.clot` with a `#[page]` in it. [Module routing](router/module.md) has the rest.

## Run it

```sh
clot dev
```

Open <http://127.0.0.1:3000>. You should see **Hello, World!**.

## Add more

- `clot add` copies packages that not every app needs, such as [mail](mail.md) and [translations](l10n.md).
- `clot ui add` copies [interface components](ui.md).
- An app with a [`live!`](view/live.md), an [event stream](router/content/sse.md) or a [WebSocket](router/content/websocket.md) provides `clotweb.Stacks.Small` and `clotweb.Topics.Memory` too: see [threads](threads.md).
- A [database](database.md) is a package of Blood's and a layer in `main.blood`.
