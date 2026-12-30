// Writes dist/LICENSES.txt: the licences of the packages that esbuild put into dist/extension.js.
import { readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";

const inputs = Object.keys(JSON.parse(readFileSync("dist/meta.json", "utf8")).inputs);
const folders = new Set(inputs.map((path) => path.match(/^.*node_modules\/(?:@[^/]+\/)?[^/]+(?=\/)/)?.[0]).filter(Boolean));
const texts = [...folders].sort().map((folder) => {
  const { name, version } = JSON.parse(readFileSync(`${folder}/package.json`, "utf8"));
  const file = readdirSync(folder).find((f) => /^licen[cs]e(\.(md|txt))?$/i.test(f));
  if (!file) throw new Error(`${name} has no licence file`);
  return `${name} ${version}\n\n${readFileSync(`${folder}/${file}`, "utf8").trim()}\n`;
});
writeFileSync("dist/LICENSES.txt", `dist/extension.js contains these packages.\n\n${texts.join(`\n${"-".repeat(72)}\n\n`)}`);
rmSync("dist/meta.json");
