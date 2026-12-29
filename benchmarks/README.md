# Benchmarks

Topcoat's benchmark suite asks for the same storefront from every framework. clot's is in [`apps/clot`](apps/clot).

```sh
benchmarks/run.sh verify --only clot       # check every page and answer against the reference app
benchmarks/run.sh run --only clot,topcoat  # measure
```

`run.sh` uses the suite in Topcoat's repository, `../topcoat` or `TOPCOAT`. It needs Rust, `tailwindcss` and, to measure, [oha](https://github.com/hatoo/oha). Results go to `.stage/bench/results`.

## Speed of the storefront

Processor time per answer in microseconds, from 28 December 2026: an Apple M2 Max, four threads each, 16 connections, 9,000 requests (1,500 for the orders), the better of two rounds. Less is better.

| Page | Size | clot | Topcoat | Axum + Maud |
|------|-----:|-----:|--------:|------------:|
| `/health` | 2 B | 30 | 30 | 23 |
| `/about` | 11 KB | 41 | 44 | 31 |
| `/` | 32 KB | 58 | 82 | 62 |
| `/products` | 62 KB | 108 | 126 | 106 |
| `/products/1` | 40 KB | 83 | 104 | 71 |
| `/admin/orders` | 340 KB | 473 | 533 | 487 |
| `/api/products` | 7 KB | 44 | 43 | 43 |

With compression as each framework does it by default (3,000 requests, 500 for the orders). clot uses gzip at its fastest level, Topcoat Brotli at level 4:

| Page | clot | Size | Topcoat | Size |
|------|-----:|-----:|--------:|-----:|
| `/about` | 73 | 3.4 KB | 263 | 3.1 KB |
| `/` | 120 | 5.7 KB | 383 | 5.1 KB |
| `/products` | 163 | 7.3 KB | 497 | 6.0 KB |
| `/admin/orders` | 660 | 28.9 KB | 1,860 | 22.0 KB |
| `/api/products` | 67 | 2.4 KB | 183 | 2.2 KB |

The machine was doing a lot of other work, which is why this table has processor time and not answers a second: those changed by half from one run to the next, and in most of them clot sent fewer than the other two. clot has one thread that moves the bytes of every connection, where the other two share that among all of theirs. Under the suite's own load clot used up to 47 MB of memory and Topcoat 22 MB.

## Two whole apps

The storefront, and the [admin panel](../demos/admin) with its database, sign-in, two languages and UI components. Both are ports of Topcoat's, with the same pages. Release builds on the same Mac, 28 December 2026.

| | clot storefront | Topcoat storefront | clot admin | Topcoat admin |
|---|---:|---:|---:|---:|
| Program | 2.2 MB | 5.6 MB | 7.7 MB | 25.0 MB |
| Without debug names (`strip`) | 2.2 MB | 4.6 MB | 7.7 MB | 18.9 MB |
| The same, zipped | 1.1 MB | 2.1 MB | 3.7 MB | 6.9 MB |
| Files to copy along | None | 84 KB | None | 150 KB |
| Lines of code | 1,273 | 1,920 | 3,313 | 4,346 |
| Characters of code | 41,000 | 47,000 | 92,000 | 99,000 |
| Packages or crates it's built from | 9 | 223 | 9 | 296 |
| Start | 9 ms | 9 ms | 10 ms | 7 ms |
| Memory at rest | 7 MB | 7 MB | 17 MB | 3 MB |
| Most memory under load | 47 MB | 22 MB | 95 MB | 1,077 MB |

Lines are without comments, empty lines, tests and the UI components that are copied in. The admin's first start, which makes and fills the database, takes about 0.1 seconds in both.

### Building the admin

| | clot | Topcoat |
|---|---:|---:|
| Release build from nothing | 37 s | 5 min 51 s |
| Processor time of that | 116 s | 428 s |
| Processor time after a change to one page, `dev` | 4 s | 6 s |
| Processor time after a change to one page, release | 7 s | 77 s |

Cargo used four jobs at a time. Downloads aren't counted.

### Pages of the admin

Each framework compresses in its own usual way. Processor time per page in microseconds, 100 visitors at once, 1,000 requests, the best of three rounds:

| Page | clot | Size | Topcoat | Size |
|---|---:|---:|---:|---:|
| `/` | 2,340 | 9.4 KB | 3,680 | 7.6 KB |
| `/orders` | 2,370 | 12.2 KB | 3,290 | 8.8 KB |
| `/products` | 710 | 10.1 KB | 2,310 | 8.0 KB |
| `/products/1` | 180 | 6.2 KB | 600 | 5.7 KB |
| `/customers` | 1,870 | 10.3 KB | 2,690 | 8.2 KB |
| `/orders?q=zzzz` | 410 | 6.9 KB | 1,000 | 6.4 KB |

Without compression clot takes 1,480 for `/` and Topcoat 3,460. Only for `/orders` Topcoat is quicker then: 1,840 against 2,500.

The first visit to `/login` downloads 80 KB from clot and 79 KB from Topcoat, with the fonts, the stylesheet and the script.

**Where Topcoat is ahead: pages that wait.** Four of these pages wait half a second for the database on purpose. With 100 visitors at once clot sends 124 of them a second and Topcoat 195, because a waiting part of a page holds one of clot's 64 threads for that, and nothing in Topcoat. `region_workers` raises the number, up to about 254 threads in all. Pages that don't wait have no such limit.
