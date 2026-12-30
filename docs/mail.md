# Mail

Write the HTML of a mail as a view, and send it to a mail server, to a file while you build the app, or to memory in a test.

```sh
clot add mail
```

## Say where mail goes

A *transport* takes the mails of your app. You pick one in `main.blood`, and the code that sends mail stays the same whichever it is. This one writes each mail to a file:

<!-- clot
#[route(POST "/welcome")]
fn welcome() -> str needs { mail.Transport } fails { mail.Error } {
    let _ = mail.send(mail.Mail.builder().from(mail.Mailbox.new("a@example.com")?).to([mail.Mailbox.new("b@example.com")?]).text("Hi").build()?)?
    "sent"
}
-->
```blood main
pub fn main() fails { std.sys.IoError, http.RouteConflict } {
    provide {
        std.sys.Host, std.tasks.PoolTasks
        mail.FileTransport("outbox")
        APP.clotapp.Live
    } { clotweb.start(3000)? }
}
```

Write the name of your app in place of `APP`.

## Write and send a mail

`mail.Mail.builder()` puts a mail together, and `mail.send` hands it to the transport. A function that sends says `needs { mail.Transport }`:

```blood
@derive(http.Query)
struct NewUser { name: str, address: str }

#[route(POST "/welcome")]
fn welcome(Form(user): Form<NewUser>) -> str needs { mail.Transport } fails { mail.Error } {
    let message = mail.Mail.builder()
        .from(mail.Mailbox.named("Acme", "welcome@example.com")?)
        .to([mail.Mailbox.named(user.name, user.address)?])
        .subject("Welcome, ${user.name}!")
        .html(view! {
            <h1>"Welcome, " (user.name) "!"</h1>
            <p>"Your account is ready."</p>
        })
        .build()?

    let _ = mail.send(message)?
    "sent"
}
```

- **Addresses:** `Mailbox.new` takes an address, and `Mailbox.named` a name with it. `Mailbox.parse` reads `Ada Lovelace <ada@example.com>`.
- **Who gets it:** `to`, `cc`, `bcc` and `reply_to` take a list, and add to what is there when you call them again.
- **Plain text** is made from the HTML, for mail programs that show no HTML. `.text("...")` replaces it with your own words, and `.without_text()` leaves it out.
- **The view** has to be complete, because a mail is sent whole. A `suspense` or `live!` in it is an error.
- **Links** need the whole address: `href!(home).absolute()` gives it, with the [address of your app](metadata.md#canonical-address).

`mail.send` gives a receipt when the transport has taken the mail. That doesn't say that it arrived. `receipt.message_id()` is the id of the mail. Pass it to `in_reply_to` and `references` of a later one, and mail programs show both as one conversation.

`build` fails when the mail has no sender, nobody to go to, or nothing in it. `send` fails when the transport doesn't take it. Both failures are a `mail.Error`. If you let it through, as above, the visitor gets a 500 and the terminal says why. `mail.Error.NotSent` has a field `later`, which says whether it can help to try again.

## Attach files

`mail.Attachment.new` is a file to download. `mail.Attachment.inline` is one that the HTML shows, by the name after `cid:`:

```blood
const LOGO: Vec<u8> = include_bytes!("ferris.png")

fn invoice(to: mail.Mailbox, pdf: Vec<u8>) -> mail.Mail fails { mail.Error } {
    mail.Mail.builder()
        .from(mail.Mailbox.new("billing@example.com")?)
        .to([to.clone()])
        .subject("Your invoice")
        .html(view! {
            <img src="cid:logo" alt="Acme">
            <p>"The invoice is attached."</p>
        })
        .attachments([
            mail.Attachment.inline("logo", "image/png", LOGO),
            mail.Attachment.new("invoice.pdf", "application/pdf", pdf),
        ])
        .build()?
}
```

## Transports

### A mail server

`mail.SmtpTransport` sends mail over SMTP. Here the settings come from the environment, so the password isn't in the code:

<!-- clot
#[route(POST "/welcome")]
fn welcome() -> str needs { mail.Transport } fails { mail.Error } {
    let _ = mail.send(mail.Mail.builder().from(mail.Mailbox.new("a@example.com")?).to([mail.Mailbox.new("b@example.com")?]).text("Hi").build()?)?
    "sent"
}
-->
```blood main
pub fn main() fails { std.sys.IoError, http.RouteConflict, mail.Error } {
    provide { std.sys.Host, std.tasks.PoolTasks } {
        let address = std.sys.Env.var("SMTP_URL") ?? "smtp://localhost:1025"
        provide {
            tls.Unaudited
            mail.SmtpTransport(mail.Smtp.from_url(address)?)
            APP.clotapp.Live
        } { clotweb.start(3000)? }
    }
}
```

| In code | As an address | Port | Encryption |
|---|---|---|---|
| `mail.Smtp.relay("smtp.example.com")` | `smtps://me:secret@smtp.example.com` | 465 | From the start |
| `mail.Smtp.starttls("smtp.example.com")` | `smtp://me:secret@smtp.example.com?tls=required` | 587 | After the server is asked for it. Without it, nothing is sent |
| `mail.Smtp.unencrypted("localhost")` | `smtp://localhost` | 25 | None. Only for a server on your own computer |

In code, `.credentials("me", "secret")` adds the name and password, and `.port(2525)` another port. In an address, letters such as `@` in a password are written as `%40`.

`tls.Unaudited` is the encryption, written in Blood. As its name says, nobody has audited it yet. Blood also has `tls.awslc`, which uses Amazon's AWS-LC: [its README](https://github.com/anomalyco/blood/tree/v0.0.28/pkg/tls/awslc) says what to add to `package.blood`. Both need a mail server that knows TLS 1.3.

`mail.send` waits until the server has answered, up to 60 seconds for each step. `.timeout(...)` changes that. The visitor waits too, so send mail from elsewhere if a page has to be quick.

### Files

`mail.FileTransport("outbox")` writes each mail to a file in that folder, with the time in its name. Mail programs open these `.eml` files.

### Memory, for tests

`mail.MemoryTransport` keeps the mails, and `mail.Sent.all()` returns them:

```blood main
test "a mail is sent" {
    provide { std.sys.Clock.Fixed, std.sys.Random.Live, mail.MemoryTransport } {
        let message = mail.Mail.builder()
            .from(mail.Mailbox.new("ada@example.com")?)
            .to([mail.Mailbox.new("bob@example.com")?])
            .text("Hi")
            .build()?
        let _ = mail.send(message)?

        let sent = mail.Sent.all()
        assert sent.len() == 1
        assert sent[0].recipients() == ["bob@example.com"]
    }
}
```

To test a whole route this way, provide it together with your app, as in the tests of [examples/mail](../examples/mail).

### Your own

For anything else, such as the API of a mail provider, write a layer of `mail.Transport`. `stamped()` gives the mail its date and id, and `formatted()` is the whole mail as text, for services that take it that way:

```blood main
pub layer PrintedMail: mail.Transport needs { std.sys.Stdio, std.sys.Clock, std.sys.Random } {
    fn send(m: mail.Mail) -> mail.Receipt fails { mail.Error } {
        let ready = m.clone().stamped()?
        // Give it to your provider here.
        std.sys.Stdio.eprintln(ready.formatted())
        mail.Receipt.new(ready.message_id() ?? "")
    }
}
```
