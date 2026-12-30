# Harbor Market: clot

The Harbor Market storefront of Topcoat's benchmark suite, written with clot. Markup, copy and class strings are the same as in Topcoat's own version, and all 47 checks of the suite pass.

## Stack

| Piece | Version |
|-------|---------|
| clot from this repository | workspace members |
| Blood, with its own `http` package | 0.0.28 |
| Tailwind CSS standalone CLI, run by `clot build` | 4.3.2 (the suite's shell has 4.3.3) |
| Client-side behavior | Topcoat's browser runtime, about 50 KB, served by `clotweb` |

## Running

```sh
clot build
mkdir -p bin && blood build harbor.main -o bin/harbor
PORT=3000 BENCH_DATA_DIR=../../../../topcoat/benchmarks/data bin/harbor
```

[`run.sh`](../../run.sh) runs the suite itself on it.

## Settings

- **Threads.** `BENCH_THREADS=N` gives clot `N - 1` workers, at least one: a thread of its own moves the bytes, and it counts. Unset or `0` keeps clot's default of 128 workers, which is meant for apps that wait for a database.
- **Compression.** clot compresses with gzip at its fastest level by default. `BENCH_COMPRESSION=on` keeps that, `off` passes `Compression.disable()`.
- **Logging.** clot logs nothing per request.

## Layout

- `src/app.clot` and `src/app/`: the routes, with module routing. `app.clot` holds the root layout and the home page, `products.clot` the listing, `products/product_id.clot` a product, `admin/orders.clot` the orders, `api/` the JSON routes and `not_found.clot` the page for unknown addresses.
- `src/components/`: one file for each component.
- `src/data/`: the dataset, the indexes built at startup, and the service `Shop` the pages ask.
- `src/format.blood`, `src/cart.clot`: money, counts and dates, and the cart's cookie and signal.
- `src/app_tests.blood`: requests answered without a server.

## Judgment calls

- **The shop is a service.** Topcoat's version lends pages references into the store. A Blood service can't lend what its layer holds, so `Shop` answers with copies of the rows a page shows, as a database would.
- **Titles.** The product page takes its id as `str` and looks it up itself, so that its error page has the right title. The listing's title comes from `with(Metadata…)`.
- **Mistaken parameters.** A listing parameter that doesn't fit, or appears twice, gives the 422 page inside the layout.
- **The cart.** The layout and the product page both call `cart_signal()`, a plain function that declares the signal, and get the same one. Writing the cookie uses `raw!`, as in Topcoat's version.
- **Formatters.** Blood's standard library has no formatter for `Mar 5, 2025` or `$1,299.00`, so `format.blood` has small ones of its own.
