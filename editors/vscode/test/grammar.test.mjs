import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import oniguruma from 'vscode-oniguruma'
import textmate from 'vscode-textmate'

const wasm = readFileSync(createRequire(import.meta.url).resolve('vscode-oniguruma/release/onig.wasm'))
await oniguruma.loadWASM(wasm)
const registry = new textmate.Registry({
  onigLib: Promise.resolve({ createOnigScanner: (p) => new oniguruma.OnigScanner(p), createOnigString: (s) => new oniguruma.OnigString(s) }),
  // JavaScript and CSS come with VS Code. Something has to stand in for them here, or their rules are left out.
  loadGrammar: async (scopeName) => scopeName === 'source.clot'
    ? textmate.parseRawGrammar(readFileSync(new URL('../syntaxes/clot.tmLanguage.json', import.meta.url), 'utf8'), 'clot.json')
    : { scopeName, patterns: [{ match: '\\w+', name: 'word' }], repository: { 'rule-list-innards': { patterns: [{ match: '[\\w-]+', name: 'property' }] } } },
})
const grammar = await registry.loadGrammar('source.clot')

/** Each token with its scopes, and how deep the rules are nested at the start of each line. */
function read(text) {
  let stack = textmate.INITIAL
  const tokens = []
  const depths = []
  for (const line of text.split('\n')) {
    depths.push(stack.depth)
    const read = grammar.tokenizeLine(line, stack)
    for (const t of read.tokens) tokens.push([line.slice(t.startIndex, t.endIndex), t.scopes.slice(1).join(' ')])
    stack = read.ruleStack
  }
  return { tokens, depths: [...depths, stack.depth] }
}
/** The scopes of the first token that is exactly `piece`, after the first `after`. */
function scope(text, piece, after = '') {
  const { tokens } = read(text)
  let from = 0
  if (after) from = tokens.findIndex(([t]) => t.includes(after))
  const found = tokens.slice(from).find(([t]) => t.trim() === piece)
  assert(found, `no token \`${piece}\` in ${JSON.stringify(tokens)}`)
  return found[1]
}
const has = (text, piece, wanted, after) => assert.match(scope(text, piece, after), new RegExp(wanted.replaceAll('.', '\\.')), `\`${piece}\` in ${text}`)
const lacks = (text, piece, unwanted, after) => assert.doesNotMatch(scope(text, piece, after), new RegExp(unwanted.replaceAll('.', '\\.')), `\`${piece}\` in ${text}`)
const view = (inside) => `fn a() -> View { view! { ${inside} } }`

test('Blood around the views', () => {
  has('pub fn home() -> View needs { Todos } {', 'fn', 'storage.type.blood')
  has('let a = "hi ${name.len()}"', 'len', 'entity.name.function.blood')
  has('@derive(std.Json)', 'derive', 'entity.name.attribute.blood')
  has('if href!(home).is_current(req) { 1 }', 'href', 'macro.clot')
})
test('marks and macros', () => {
  has('#[page("/posts/{id}")]', 'page', 'decorator.clot')
  has('#[page("/posts/{id}")]', '{id}', 'variable.parameter.address.clot')
  has('#[route([PUT, PATCH] "/a")]', 'PATCH', 'constant.language.method.clot')
  has('#[key(post.id)]', 'key', 'decorator.clot')
  has('const A: Icons = iconify.include!("feather")', 'iconify.include', 'macro.clot')
  has('let c = class!("a", "b" if on else "c")', 'else', 'keyword.control')
  has('let c = class!("a", "b" if on else "c")', 'c', 'string.quoted', 'else')
})
test('tags and attributes', () => {
  const tag = view('<my-widget data-id=(id) disabled @click.once=$(|e: Event| go(e)) :value=$(a.get()) class="x">')
  has(tag, 'my-widget', 'entity.name.tag.clot')
  has(tag, 'data-id', 'attribute-name.clot')
  has(tag, 'disabled', 'attribute-name.clot')
  has(tag, 'click.once', 'attribute-name.event.clot')
  has(tag, 'Event', 'meta.embedded.runtime.clot entity.name.type.blood')
  has(tag, 'value', 'attribute-name.bind.clot')
  has(tag, 'x', 'string.quoted.double.clot')
  has(view('<input type="button" for="email" if="x">'), 'if', 'attribute-name.clot')
  has(view('</p>'), 'p', 'entity.name.tag.clot')
  has(view('<(tag) (attr)="ready">"Hi"</(tag)>'), 'attr', 'meta.tag.clot meta.embedded.expression.clot')
  has(view('<!DOCTYPE html>'), 'html', 'meta.tag.doctype.clot')
})
test('text is text', () => {
  has(view("<p>Don't panic: this is for you if you like</p>"), "Don't panic: this is for you if you like", 'meta.text.clot')
  lacks(view("<p>Don't panic: this is for you if you like</p>"), "Don't panic: this is for you if you like", 'keyword')
  has(view('<p>Hi &amp; bye :)</p>'), '&amp;', 'constant.character.entity.clot')
  has(view('<p>Hi &amp; bye :)</p>'), 'p', 'entity.name.tag', 'bye')
  has(view('<p>See https://a.example (now)</p>'), 'See https://a.example', 'meta.text.clot')
  has(view('<p>It costs $5 < 6</p>'), 'It costs $5 < 6', 'meta.text.clot')
  has(view('"Hello, ${not} (a) value"'), 'Hello, ${not} (a) value', 'string.quoted.double.clot')
  has(view('<p>a</p> // note'), '// note } }', 'comment.line')
  has(view('<!-- a <b> --> <i>'), 'i', 'entity.name.tag')
})
test('values', () => {
  has(view('(user.name)'), 'name', 'meta.embedded.expression.clot')
  has(view('(if on { "a" } else { "b" }) text'), 'text', 'meta.view.clot meta.text.clot')
  has(view('$(count.get()) more'), 'get', 'meta.embedded.runtime.clot entity.name.function.blood')
  has(view('$(count.get()) more'), 'more', 'meta.text.clot')
  has('let f = $(async |_e| go().await)', 'async', 'keyword.control.clot')
  has('let f = $(async |_e| go().await)', 'await', 'keyword.control.clot')
})
test('control flow in a view', () => {
  const branches = view('if let .Some(u) = user { <b>(u)</b> } else if on { yes } else { no }')
  has(branches, 'if', 'keyword.control')
  has(branches, 'let', 'keyword.other')
  has(branches, 'b', 'entity.name.tag')
  has(branches, 'else', 'keyword.control')
  has(branches, 'yes', 'meta.text.clot')
  has(branches, 'no', 'meta.text.clot', 'yes')
  has(view('for x in xs { <li>(x)</li> break; }'), 'in', 'keyword.control')
  has(view('for x in xs { <li>(x)</li> break; }'), 'break', 'keyword.control')
  const arms = view('match s { .Draft => <i>"Draft"</i>, .Out { title } => { <a>(title)</a> } "x" if on => "y", _ => plain } <u>')
  has(arms, '.Draft', 'enummember.blood')
  has(arms, 'i', 'entity.name.tag')
  has(arms, '.Out', 'enummember.blood')
  has(arms, 'if', 'keyword.control', '.Out')
  has(arms, 'plain', 'meta.text.clot')
  has(arms, 'u', 'entity.name.tag')
  has(view('let title = post.title.trim();\n<h1>'), 'trim', 'entity.name.function.blood')
  has(view('let title = post.title\n    .trim()\n<h1>'), 'h1', 'entity.name.tag')
  has(view('let title = post.title\n    .trim()\n<h1>'), 'trim', 'entity.name.function.blood')
})
test('control flow in a tag', () => {
  const tag = view('<a if on { class="x" } else { id="y" } match s { .Open => title="z", _ => hidden } for (n, v) in all { (n)=(v) } let h = "/a"; href=(h)>text')
  has(tag, 'class', 'attribute-name.clot')
  has(tag, 'id', 'attribute-name.clot')
  has(tag, '.Open', 'enummember.blood')
  has(tag, 'title', 'attribute-name.clot')
  has(tag, 'hidden', 'attribute-name.clot')
  has(tag, 'href', 'attribute-name.clot')
  has(tag, 'text', 'meta.view.clot meta.text.clot')
})
test('components', () => {
  const call = view('ui.card(title: "Hi", on: xs.len() > 1, <p>some text</p> badge(label: "New") more) after')
  has(call, 'card', 'support.class.component.clot')
  has(call, 'title', 'variable.parameter.clot')
  has(call, 'len', 'entity.name.function.blood')
  has(call, 'p', 'entity.name.tag.clot')
  has(call, 'some text', 'meta.text.clot')
  has(call, 'badge', 'support.class.component.clot')
  has(call, 'more', 'meta.text.clot')
  has(call, 'after', 'meta.view.clot meta.text.clot')
})
test('scripts and styles hold their own language', () => {
  has(view('<style>p > a { color: red }</style> <b>'), 'color', 'meta.embedded.block.css source.css')
  has(view('<style>p > a { color: red }</style> <b>'), 'b', 'entity.name.tag')
  has(view('<script type="module">if (a < b) { go("}") }</script> <i>'), 'go', 'meta.embedded.block.javascript source.js')
  has(view('<script type="module">if (a < b) { go("}") }</script> <i>'), 'i', 'entity.name.tag')
  has(view('<script src="/a.js"></script> <b>'), 'b', 'entity.name.tag')
  has(view('<script>(unescaped(code))</script> <b>'), 'unescaped', 'meta.embedded.expression.clot')
})
test('views in values in views', () => {
  const deep = view('panel(attrs: attributes! { class="x" }, body: view! { <p>(live! { emit! { <i>deep</i> } })</p> }, <b>)</b>') // the `)` closes `panel(`
  has(deep, 'class', 'meta.attributes.clot entity.other.attribute-name.clot')
  has(deep, 'i', 'entity.name.tag')
  has(deep, 'deep', 'meta.text.clot')
  has(deep, 'b', 'entity.name.tag', 'deep')
})

test('every .clot file here nests as the compiler reads it', () => {
  const root = fileURLToPath(new URL('../../../', import.meta.url))
  const files = ['examples', 'demos', 'registry', 'templates', 'benchmarks/apps'].flatMap((folder) =>
    readdirSync(`${root}${folder}`, { recursive: true }).filter((f) => f.endsWith('.clot')).map((f) => `${folder}/${f}`))
  assert(files.length > 100)
  const wrong = []
  for (const file of files) {
    const text = readFileSync(root + file, 'utf8')
    const { depths } = read(text)
    // A declaration that isn't at the outermost level means that a rule before it never ended.
    text.split('\n').forEach((line, i) => { if (/^(#\[|@|pub |priv |fn |struct |enum |const |impl )/.test(line) && depths[i] !== depths[0]) wrong.push(`${file}:${i + 1}`) })
    if (depths.at(-1) !== depths[0]) wrong.push(`${file}: end`)
  }
  assert.deepEqual(wrong, [])
})
