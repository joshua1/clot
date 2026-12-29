// Runs the Worker on this machine with only Node: node serve.mjs [PORT]
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { worker } from "../../pkg/worker/worker.mjs";

const app = worker(await WebAssembly.compile(await readFile(new URL("build/app.wasm", import.meta.url))));
const port = Number(process.argv[2] ?? 4970);

createServer(async (req, res) => {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const body = chunks.length > 0 ? Buffer.concat(chunks) : undefined;
  const headers = Object.entries(req.headers).map(([name, value]) => [name, String(value)]);
  const answer = await app.fetch(new Request(`http://${req.headers.host}${req.url}`, { method: req.method, headers, body }));
  const cookies = answer.headers.getSetCookie();
  answer.headers.delete("set-cookie");
  res.writeHead(answer.status, { ...Object.fromEntries(answer.headers), ...(cookies.length > 0 && { "set-cookie": cookies }) });
  res.end(Buffer.from(await answer.arrayBuffer()));
}).listen(port, "127.0.0.1", () => console.log(`the Worker is on http://127.0.0.1:${port}`));
