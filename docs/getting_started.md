# Getting started

Make an app with `clot new` and run it. To set one up without the generator, see [manual setup](manual_setup.md).

## Get the command

You need [Blood](https://blood-lang.org) 0.0.29. clot isn't published yet, so build its command from its repository:

```sh
git clone https://github.com/joshua1/clot.git
cd clot
./scripts/dev.sh
```

This makes `bin/clot`. Put that folder on your `PATH`, so you can run `clot` anywhere.

For colours, suggestions and mistakes while you type, [set up your editor](editors.md).

## Create an app

```sh
clot new hello-world --recommended
cd hello-world
```

The app has module routing, clot's browser runtime, Tailwind CSS, the UI components, icons, a font, and a todo list that keeps its items in a SQLite database.

Leave out `--recommended` to be asked about each of these, or use `--minimal` for a small app without a database. See [the options of `clot new`](cli/new.md).

## Run the app

```sh
clot dev
```

Open <http://127.0.0.1:3000>. The pages are in `src/app.clot` and `src/app/`. After a change, `clot dev` builds the app again and brings open pages up to date; what someone typed and what signals hold stays. When something is wrong, the terminal shows the line in your file, and the last version that worked goes on running. `r` builds again, and Ctrl-C stops.

The tables of the database come from `migrations()` in `main.blood`, which run when the app starts. The data is in `data.db`.

`HOST` and `PORT` choose another address:

```sh
HOST=0.0.0.0 PORT=8080 clot dev
```

## Why the code says `clotweb`

The framework is called clot, and its main package is `clotweb`. You see that name in `main.blood`, as in `clotweb.start(3000)`, and in front of some functions, such as `clotweb.cookies()`. In `.clot` files many names work without it, such as `Cookies` and `Metadata`.

The package isn't called `clot` because [an ORM for Blood](https://github.com/elcoosp/clot), a separate project, already uses that name. Blood doesn't let an app depend on two packages with the same name, so clot's has one of its own.

## Where to go next

Read about [routing](router.md) and [views](view.md), or choose a topic from the [list of guides](../README.md#guides). When the app is ready for others, see [going live](going_live.md).
