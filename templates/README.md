# TITLE

A clot application: pages in [Blood](https://github.com/anomalyco/blood), written as HTML.

## Development

Start the development server, which rebuilds the app when you edit it and brings open pages up to date:

```sh
clot dev
```

Then open <http://127.0.0.1:3000>. Another port: `PORT=4000 clot dev`.
//? database

The database is the file `data.db`. Its tables come from `migrations()` in `main.blood`, which run when the app starts.
//? end

## Production

```sh
clot build
blood build NAME.main -o NAME
HOST=0.0.0.0 PORT=80 ./NAME
```

The program has the app's files in it, so it's all you need to copy.

## Project structure

| Path | Contents |
| --- | --- |
//? module
| `src/app.clot`, `src/app/` | The route tree: pages and routes, with addresses that follow from where the files are. |
//? else
| `src/app.clot`, `src/app/` | Pages, layouts and routes. Each says its own address. |
//? end
//? ui
| `src/ui/` | Interface components. They're yours to change; `clot ui add` brings more. |
//? end
| `styles.css` | THE_STYLES |
//? example
| `todo.blood` | The todo list, for the pages to use. |
//? end
| `main.blood` | Starts the app, with the services it needs. |
| `gen/` | What `clot build` makes of the pages. Don't edit it. |
| `clot/` | The packages of clot this app is built with. |
