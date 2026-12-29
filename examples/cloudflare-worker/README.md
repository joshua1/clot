# Cloudflare Worker

An app that runs on Cloudflare Workers. Blood compiles it to WebAssembly, and `index.mjs` hands it each request, so no server is started.

```sh
./build.sh          # compile it to build/app.wasm
node serve.mjs      # try it with only Node, on http://127.0.0.1:4970
npx wrangler dev    # or in Cloudflare's own runtime, on this machine
npx wrangler deploy # send it to your Cloudflare account
```

`build.sh` needs `wasm-ld`: from LLVM (`brew install lld`), or the one that comes with Rust. The same app also has a server of its own, so `clot dev` works while you build it.

For your own app, `clot add worker` brings the package. Then, from this folder:

1. Copy `build.sh`, `wrangler.toml` and `index.mjs`, and have `index.mjs` load `./clot/worker/worker.mjs`.
2. Copy the function `fetch` to your `main.blood`, with the name of your app in it.
3. Add `ffi: Ffi { symbols: ["clot_fetch"] }` to your `package.blood`, which lets JavaScript call that function.

## What a Worker has

`worker.Edge` gives the app Cloudflare's log, the time and random numbers. Pages, layouts, forms, routes, shards, procedures, cookies and files built into the app work as they do elsewhere. These don't:

- **No threads.** What is in a `suspense` is rendered before the page is sent, not after.
- **Nothing stays open.** `live!`, event streams and WebSockets end with the first thing they send.
- **Nothing is kept between requests.** Each one gets the app's layers anew, so a memory session is gone with the answer. Blood can't wait for Cloudflare's KV or D1 either, as those answer later.
