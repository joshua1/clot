# Formatting

`clot fmt` lays out what is in `view!` and clot's other macros. The Blood code around them stays as you wrote it, and so do spaces that show on the page.

```sh
clot fmt                        # every .clot file here
clot fmt src/app.clot src/ui    # only these files and folders
```

`--check` changes nothing. It names each file that needs laying out, and exits with status 1 if there is one:

```sh
clot fmt --check
```

`--macros` lays out only the macros you name:

```sh
clot fmt --macros view,class
```

A file with a mistake in it is left alone. The mistake is reported, and the command exits with status 1.

## In an editor

In VS Code, [the extension](../editors.md) does this with Format Document. In another editor, use its [language server](../editors.md#another-editor), or this command.

`--stdin` reads a file from its input and writes the result to its output:

```sh
clot fmt --stdin < src/app.clot
```

With `--check` as well, it writes nothing and only sets the exit status. In Neovim with `conform.nvim`:

```lua
require("conform").setup({
	formatters = { clot = { command = "clot", args = { "fmt", "--stdin" } } },
	formatters_by_ft = { clot = { "clot" } },
})
```
