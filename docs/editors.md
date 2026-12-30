# Editors

In VS Code, an extension colours `.clot` files and knows what can go where. Other editors can use the same knowledge through `clot lsp`.

## VS Code

You need Node.js 22 or later, and `clot` on your `PATH`, as in [getting started](getting_started.md#get-the-command). The extension isn't in the Marketplace yet, so build it from this repository:

```sh
cd editors/vscode
npm install
npm run package
code --install-extension clot.vsix
```

Then open an app's folder. If `clot` isn't on your `PATH`, say where it is in the setting `clot.path`.

| | |
|---|---|
| Colours | Blood, HTML, `$(...)`, and the CSS and JavaScript in a `<style>` or `<script>` |
| Mistakes | What `clot build` would say, while you type |
| Suggestions | Elements, attributes, events, your components and their arguments, `#[...]` and macros |
| Hover | What a component, one of its arguments, a macro or a `#[...]` is for |
| Go to definition | Components, pages and what else your `.clot` files declare |
| Outline | What a file declares |
| Format Document | The same as [`clot fmt`](cli/fmt.md) |

After you build `clot` again, run **Clot: Restart Language Server** from the Command Palette.

To format on each save, add this to your settings:

```json
"[clot]": { "editor.formatOnSave": true }
```

## What it doesn't know

- **Blood's types.** After a dot in Blood code, the suggestions are only words from the file. A type mistake shows when you build, in the terminal of `clot dev`.
- **What a build has to fetch.** The editor downloads nothing. An icon or font that isn't on your computer yet is checked when you build.

## Another editor

`clot lsp` is a language server: it speaks the Language Server Protocol over its input and output. Set it up with:

- **Command:** `clot lsp`
- **Files:** `*.clot`, with the language id `clot`
- **Root:** the folder with `package.blood`

It offers diagnostics, completion, hover, definitions, document symbols and formatting. Colours don't come from the server. An editor that reads TextMate grammars can use `editors/vscode/syntaxes/clot.tmLanguage.json`, which `npm run build` makes.
