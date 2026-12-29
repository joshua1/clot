# `segment!`

With [module routing](module.md), `segment!` changes the part that a file adds to the address. Files without it add their own name, with hyphens in place of underscores. The file with `module_router!()` is always `/`.

## Options

`segment!` takes one or both of these, separated by a comma:

- `rename: "name"` is the text to use instead of the file's name. It's used as it is, so nothing in it becomes a hyphen.
- `kind:` says what the part is:

| Kind | The part |
|---|---|
| `Static` | Text. This is what files usually are |
| `Group` | Nothing in the address, while [layouts and layers](module.md#groups) still count it. This is what files are whose name starts with `_` |
| `Param` | Any value, as `{name}` |
| `CatchAll` | The rest of the address, as `{*name}` |

The setting is for the file and for the folder beside it with the same name.

## Examples

Another name. In `src/app/blog_posts.clot`, this gives `/articles` instead of `/blog-posts`:

<!-- hidden
module_router!()
-->
```blood
segment!(rename: "articles")
```

A group whose name doesn't start with `_`. In `src/app/marketing.clot`, this leaves `marketing` out of the address, so `src/app/marketing/pricing.clot` is at `/pricing`:

<!-- hidden
module_router!()
-->
```blood
segment!(kind: Group)
```

A name that starts with `_` and isn't a group. In `src/app/_internal.clot`, this gives `/internal`:

<!-- hidden
module_router!()
-->
```blood
segment!(kind: Static)
```

A part that varies. In `src/app/users/id.clot`, this gives `/users/{id}`:

<!-- hidden
module_router!()
-->
```blood
segment!(kind: Param)
```

It's the same as `module_param!(id)`, and pages read the value the same way, as a parameter called `id`. [`module_param!`](module_param.md) is the shorter one when the name differs from that of the file: `segment!(kind: Param, rename: "post_id")` is `module_param!(post_id)`.

A file has one `segment!` or one `module_param!`, not both.
