# Clot for VS Code

For the `.clot` files of [Clot](https://github.com/joshua1/clot), a web framework for Blood:

- colours for Blood, the HTML in a `view!`, `$(...)`, and the CSS and JavaScript in it
- mistakes while you type
- suggestions for elements, attributes, events, components and their arguments
- descriptions, Go to Definition, an outline and Format Document

It needs the `clot` command. When that isn't on your `PATH`, say where it is in the setting `clot.path`.

After you build `clot` again, run **Clot: Restart Language Server**.

## Work on it

```sh
npm install
npm test               # the grammar, also on every .clot file in the repository
npm run package        # checks everything and makes clot.vsix
code --install-extension clot.vsix
```

- `src/extension.ts` starts `clot lsp`. What that knows is in `pkg/cli/lsp.blood` and `pkg/compiler/suggest.blood`.
- `scripts/grammar.mjs` makes the grammar out of Blood's own and the rules for what Clot adds. To take over a newer one of Blood, replace `syntaxes/blood.tmLanguage.json`.
- `icon.png` is drawn from `icon.svg`, at 256 by 256 pixels.

## Licence

MIT, in `LICENSE`. Blood's grammar is © 2026 Anomaly, also MIT (`syntaxes/LICENSE-blood`). The licences of the packages in the built extension are in `dist/LICENSES.txt`.
