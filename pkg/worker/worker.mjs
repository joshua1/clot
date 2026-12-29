// The JavaScript half of `worker`: gives each request a Worker gets to the app, which Blood compiled to WebAssembly.
//
//     import app from "./build/app.wasm";
//     import { worker } from "./clot/worker/worker.mjs";
//     export default worker(app);

const encoder = new TextEncoder();
const decoder = new TextDecoder();

/** The `fetch` handler of the app in `module`, a `WebAssembly.Module`. */
export function worker(module) {
  let app, answer;

  const bytes = (at, length) => new Uint8Array(app.memory.buffer, at >>> 0, length >>> 0);
  const text = (at, length) => decoder.decode(bytes(at, length));

  // What pkg/worker/worker.blood asks for.
  const host = {
    clot_answer(status, headers, headersLength, body, bodyLength) {
      // The app frees both when this returns.
      answer = { status, headers: text(headers, headersLength), body: bytes(body, bodyLength).slice() };
    },
    clot_log: (at, length) => console.error(text(at, length)),
    clot_now: () => Date.now(),
    clot_random: (at, length) => void crypto.getRandomValues(bytes(at, length)),
    close: () => 0,
  };

  function start() {
    const env = {};
    for (const { name } of WebAssembly.Module.imports(module)) {
      env[name] = host[name] ?? (() => { throw new Error(`the app uses ${name}, which a Worker doesn't have`); });
    }
    app = new WebAssembly.Instance(module, { env }).exports;
    app.__wasm_call_ctors?.();
  }

  /** Copies `data` to where the app can read it. */
  function lend(data) {
    if (data.length === 0) return 0;
    const at = app.blood_alloc(data.length, 16) >>> 0;
    if (at === 0) throw new Error("the app is out of memory");
    bytes(at, data.length).set(data);
    return at;
  }

  function ask(head, body) {
    if (!app) start();
    answer = undefined;
    try {
      const [headAt, bodyAt] = [lend(head), lend(body)];
      app.clot_fetch(headAt, head.length, bodyAt, body.length);
      if (headAt) app.blood_free(headAt, head.length);
      if (bodyAt) app.blood_free(bodyAt, body.length);
    } catch (error) {
      // What stopped halfway can't go on, so the next request gets a new one.
      app = undefined;
      console.error("clot: the app stopped:", error);
      return { status: 500, headers: "content-type: text/plain", body: encoder.encode("internal server error") };
    }
    return answer;
  }

  return {
    async fetch(request) {
      const url = new URL(request.url);
      const head = [`${request.method} ${url.pathname}${url.search}`, `host: ${url.host}`];
      for (const [name, value] of request.headers) if (name !== "host") head.push(`${name}: ${value}`);
      const body = request.body ? new Uint8Array(await request.arrayBuffer()) : new Uint8Array();

      const { status, headers, body: page } = ask(encoder.encode(head.join("\n")), body);
      const all = new Headers();
      for (const line of headers.split("\n")) {
        const colon = line.indexOf(":");
        // There can be several `set-cookie`.
        if (colon > 0) all.append(line.slice(0, colon), line.slice(colon + 1).trim());
      }
      const empty = request.method === "HEAD" || status === 204 || status === 205 || status === 304;
      return new Response(empty ? null : page, { status, headers: all });
    },
  };
}
