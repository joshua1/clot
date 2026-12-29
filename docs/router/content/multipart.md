# Forms with files

`multipart/form-data` is how a browser sends a form that has files in it. A [route](../route.md) takes one with a `Multipart` parameter.

```blood
#[page("/photos/new")]
fn new_photo() -> View {
    view! {
        <form method="post" action=(href!(upload)) enctype="multipart/form-data">
            <input name="title">
            <input type="file" name="photo">
            <button>"Send"</button>
        </form>
    }
}

#[route(POST "/photos", with(BodyLimit.max(20 * 1024 * 1024)))]
fn upload(form: Multipart) -> str fails { Error } {
    let title = ""
    let size: u64 = 0
    for field in form.fields {
        match field.name {
            Some("title") => title = field.text()
            Some("photo") => size = field.bytes.len()
            _ => {}
        }
    }
    if size == 0 { fail bad_request("choose a photo") }
    "$title has $size bytes"
}
```

`fields` has every field and file in the order they were sent:

| Of a field | What it is |
|---|---|
| `name` | The `name` of the input |
| `file_name` | What the file is called on the visitor's computer. `None` for a field that isn't a file |
| `content_type` | The type the browser says the file has |
| `bytes` | What is in it |
| `text()` | The same, as text |

**`file_name` and `content_type` come from the visitor**, who can send anything. Don't use the name as a path on your server, and look at the bytes before you trust the type.

The form is read into memory as a whole, and is part of the [body limit](../content.md#the-body-limit) of 2 MB. Give a route that takes files a limit of its own, as above.

A body that isn't `multipart/form-data`, or that stops early, is answered with a 400. With `Option<Multipart>`, a request without such a body gives `None`.
