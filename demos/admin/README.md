# Admin panel

Backroom is a demo of an admin app for an online store. Staff sign in, move orders along, edit products and look up
customers. It keeps its data in SQLite, signs people in with a session cookie, and uses clot's UI components. It
speaks English and German. It's a port of Topcoat's `demos/admin`: the pages have the same markup, and it starts
with the same accounts, products, customers and orders.

From the root of this repository:

```sh
./scripts/dev.sh
./bin/clot dev --in demos/admin
```

Then open <http://localhost:4960>. The sign-in page shows the accounts and their password. When it starts, the app
brings the tables up to date and fills them if they're empty. The database is `data.db` in the folder you start it
from; delete it to begin again.

The sales and visitors on the dashboard are made up from the current time, and have nothing to do with the orders in
the database. Reading the database takes half a second on purpose, so you can see the placeholders.

## Where to look

| Path | What it has |
| --- | --- |
| [`main.blood`](main.blood) | Starts the app, with the services it needs. |
| [`src/app.clot`](src/app.clot) | The document around every page, and the layer that picks the language of a request. |
| [`src/app/_common.clot`](src/app/_common.clot) | Amounts, names of roles and other text that several pages share. |
| [`src/app/language.clot`](src/app/language.clot), [`theme.clot`](src/app/theme.clot) | The menus for the language and for dark mode, and the routes that remember the choice. |
| [`src/app/login.clot`](src/app/login.clot) | The sign-in form. A wrong password rewrites to the page, with what was typed. |
| [`src/app/_admin.clot`](src/app/_admin.clot) | Checks who is signed in. The sidebar and the breadcrumbs, which pages fill with `with(...)`. |
| [`src/app/_admin/_dashboard.clot`](src/app/_admin/_dashboard.clot) | Cards that update themselves with `live!`, and the orders that wait for somebody. |
| [`src/app/_admin/orders.clot`](src/app/_admin/orders.clot) | Search, filters and pages, in a shard that renders again as you type. |
| [`src/app/_admin/orders/order_id.clot`](src/app/_admin/orders/order_id.clot) | One order, and its next status, with a dialog before anything final. |
| [`src/app/_admin/products.clot`](src/app/_admin/products.clot), [`product_id.clot`](src/app/_admin/products/product_id.clot) | Products, and the form that edits one, with an error next to each field. |
| [`src/app/_admin/customers.clot`](src/app/_admin/customers.clot), [`customer_id.clot`](src/app/_admin/customers/customer_id.clot) | Customers, what they spent and what they ordered. |
| [`src/features/`](src/features) | Tables as structs, queries, checks, made-up statistics, and what the cookies remember. |
| [`src/seed.blood`](src/seed.blood) | The accounts, products, customers and orders it starts with. |
| [`src/components/`](src/components) | The charts and the pagination, which are the demo's own. |
| [`src/ui/`](src/ui) | Components from the registry, unchanged. |

## Translations

Every page has its texts in an `l10n` folder next to it, such as `src/app/_admin/orders/l10n/`, as
[Fluent](https://projectfluent.org/) files. To add a language, add a file next to each of them and its name to
`locales()` in [`src/features/locale.clot`](src/features/locale.clot). This says what is still missing:

```sh
./bin/clot l10n check --in demos/admin
```

## Changing a table

Add a migration to the end of `migrations()` in [`src/db.blood`](src/db.blood) and never change one that has run.
It runs when the app starts.

## Updating the components

`./bin/clot ui update --in demos/admin` brings the components in `src/ui` up to date with the registry and leaves
alone what you changed. `./scripts/dev.sh` does this too, and says if the theme is no longer the registry's.

## Tests

```sh
blood test demos/admin/src/app_tests.blood demos/admin/src/features_tests.blood
```

`app_tests.blood` asks for whole pages with `clotweb.ask`, without opening a port: who sees what, what forms refuse,
and that somebody who isn't signed in can't find out which orders exist.
