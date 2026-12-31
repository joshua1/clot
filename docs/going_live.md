# Going live

An app is one program with everything in it: pages, stylesheets, images, fonts and icons.

```sh
clot build
blood build myapp.main -o myapp
HOST=0.0.0.0 PORT=80 ./myapp
```

Copy that program to the server. Have something start it again if it ends, such as systemd. Build it on the kind of system it will run on, or for another with Blood's `--target`.

`HOST` and `PORT` in the environment go before what `clotweb.start(3000)` says. Without `HOST` the app listens only on the machine it runs on, which is right behind a proxy on that machine. [`clotweb.Options`](router.md) has the rest: threads, connections and how long a stop may take.

## What a proxy is for

The app speaks HTTP/1.1 without encryption. Put a proxy such as Caddy or nginx in front of it for HTTPS and HTTP/2. A proxy adds headers of its own, and clot takes 100 with each request: [`max_headers`](router.md#options) changes that. The app also has to know how visitors reach it, for links that have to be whole addresses:

```blood main
pub fn main() fails { std.sys.IoError, http.RouteConflict, clotweb.BadBaseUrl } {
    provide { std.sys.Host, std.tasks.PoolTasks, clotweb.BaseUrl.Is("https://example.com"), APP.clotapp.Live } { clotweb.start(3000)? }
}
```

## Compression

Answers are compressed with gzip for browsers that take it, and files only once. clot's own browser script goes in Brotli, which is 8% smaller. A page with a `suspense` or a `live!` is compressed part by part. Event streams go as they are. A proxy that compresses can do it instead:

```blood main
pub fn main() fails { std.sys.IoError, http.RouteConflict } {
    let options = clotweb.Options { compression: clotweb.Compression.disable() }
    provide { std.sys.Host, std.tasks.PoolTasks, APP.clotapp.Live } { clotweb.start(3000, options)? }
}
```

`clotweb.Compression { level: .Balanced }` makes answers a little smaller and takes about two and a half times as long for it.

## A CDN for the files

`clot build --asset-host https://cdn.example.com` has pages load the app's files from there, and `clot asset bundle` writes those files to `dist/assets` for you to upload. See [files and images](asset.md).

## A Cloudflare Worker

`clot add worker` brings what an app needs to run in a Worker, compiled to WebAssembly. The [cloudflare-worker example](../examples/cloudflare-worker) shows how, and what a Worker doesn't have.

Other hosts can use what that is built on. `clotweb.handle` answers one request, without a server or another thread:

```blood main
/// `head` is `GET /about`, and then a line such as `host: example.com` for each header.
pub fn answer(head: str, body: [u8]) -> clotweb.Handled needs { std.sys.Stdio } {
    provide { APP.clotapp.Live } { clotweb.handle(head, body) }
}
```
