# Creating an app

`clot new` makes an app with the features you choose. For a walk from installing to your first edit, see [getting started](../getting_started.md).

## Answer its questions

```sh
clot new my-app
```

It asks which features to include, writes the app, and says what to run next. Without a folder it asks for that too. The folder may not exist yet, not even empty.

The app is named after its folder. `--name` gives it another name:

```sh
clot new apps/web --name myapp
```

It starts a Git repository, unless the folder is already inside one. `--no-git` leaves that out.

## Use a preset

A preset answers every question:

```sh
clot new my-app --recommended
clot new my-app --minimal
```

`--recommended` takes module routing, a SQLite database, clot's browser runtime, Tailwind CSS, the UI components, icons, a font and a todo list. `--minimal` takes module routing and a plain stylesheet.

## Choose features

An option goes before a preset. Without a preset, `clot new` asks only what you haven't said.

```sh
clot new my-app --recommended --database none      # the todo list, kept in memory
clot new my-app --minimal --interaction runtime    # small, with the browser runtime
```

| Option | Choices |
| --- | --- |
| `--routing` | `module`: addresses follow from the files. `explicit`: each page says its own |
| `--database` | `sqlite`, `none` |
| `--interaction` | `runtime`, `htmx`, `datastar`, `alpine-ajax`, `none` |
| `--tailwind`, `--no-tailwind` | Tailwind CSS, or a plain stylesheet |
| `--icons` | `iconify`, `none` |
| `--font` | `fontsource`, `none` |
| `--font-family` | The font's name at Fontsource |
| `--ui`, `--no-ui` | The UI components, which need Tailwind CSS and icons |
| `--example`, `--no-example` | The todo list |

Features that need each other have to be changed together:

```sh
clot new my-app --recommended --no-tailwind --no-ui
```

## Use it in scripts

`--no-interactive` never asks. What isn't said is then a mistake, unless a preset says it:

```sh
clot new my-app --minimal --no-interactive --no-git
```

The same happens where there is no terminal to ask in.

## What you get

| Path | |
| --- | --- |
| `src/app.clot`, `src/app/` | Pages, layouts and routes |
| `main.blood` | Starts the app, with the services it needs |
| `styles.css` | The stylesheet |
| `gen/` | What `clot build` makes of the pages. Don't edit it |
| `clot/` | The packages of clot the app is built with |
| `package.blood`, `workspace.blood` | What the app depends on |

Other packages come with [`clot add`](../../README.md#start-an-app).
