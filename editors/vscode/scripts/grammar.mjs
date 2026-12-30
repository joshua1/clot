// Makes syntaxes/clot.tmLanguage.json out of Blood's own grammar and the rules for what Clot adds.
//
// They have to be one grammar. Blood's rules for brackets include `$self`, and only in the same
// grammar does that bring Clot's rules along, however deep a `view! { }` or `$(...)` stands.
//
// The rules follow pkg/compiler: nodes.blood for a view, attrs.blood for a tag, lex.blood for both.
import { readFileSync, writeFileSync } from 'node:fs'

const syntaxes = new URL('../syntaxes/', import.meta.url)
const blood = JSON.parse(readFileSync(new URL('blood.tmLanguage.json', syntaxes), 'utf8'))

const use = (...names) => names.map((name) => ({ include: `#${name}` }))
/** `{ 1: 'a.b' }` as TextMate writes captures. A name can hold several scopes. */
const scopes = (names) => Object.fromEntries(Object.entries(names).map(([i, name]) => [i, { name }]))

// Pieces of patterns. A group's inside is matched on one line, up to four brackets deep.
const group = (open, close, depth = 3) => {
  const plain = `[^${open}${close}\\n]`
  return depth === 0 ? `${open}${plain}*${close}` : `${open}(?>${plain}|${group(open, close, depth - 1)})*${close}`
}
const quoted = '"(?>\\\\.|[^"\\\\\\n])*"'
const paren = group('\\(', '\\)')
const word = '[A-Za-z_]\\w*'
/** Names of elements and attributes: `my-widget`, `xlink:href`, `x-on:click.prevent`. */
const name = '[A-Za-z_][\\w.:-]*'
// `if` is also a word that text can hold. It starts Blood when a `{` follows, on this line or, when
// the line stops halfway, on a later one.
const head = `(?>${quoted}|${paren}|[^"(){};\\n])*`
const goes_on = '[^{};\\n]*[(\\[,=&|][ \\t]*$'
const branch = (words) => `\\b(${words})\\b(?=\\s+(?:${head}\\{|${goes_on}))`
const loop = `\\b(for)\\b(?=\\s+[^{};\\n]*\\bin\\b(?:${head}\\{|${goes_on}))`
const binding = '\\b(let)\\b(?=\\s+[^=;\\n]+=(?!=))'
const control = [branch('if|match'), loop, binding].join('|').replace(/\\b\((?!\?)/g, '\\b(?:')
/** The pattern of a `match` arm, up to its `=>`. */
const arm = `(?=[^\\s<,}])(?>'(?:\\\\.|[^'\\\\])'|${quoted}|${paren}|${group('\\{', '\\}')}|${group('\\[', '\\]')}|=(?!>)|[^"(){}\\[\\],;=\\n])+=>`

const block = (contents) => ({
  begin: '\\{',
  beginCaptures: scopes({ 0: 'punctuation.section.block.begin.clot' }),
  end: '\\}',
  endCaptures: scopes({ 0: 'punctuation.section.block.end.clot' }),
  patterns: contents,
})
/** `match x { pattern => ..., }` around nodes or attributes. */
const match_around = (contents) => ({
  begin: branch('match'),
  beginCaptures: scopes({ 1: 'keyword.control.clot' }),
  end: '(?<=\\})|(?=\\})',
  patterns: [
    block([
      ...use('view-comment'),
      {
        begin: `(?:^|(?<=[{},]))\\s*(?=${arm})`,
        end: '=>',
        endCaptures: scopes({ 0: 'keyword.operator.arrow.clot' }),
        patterns: use('code'),
      },
      { match: ',', name: 'punctuation.separator.clot' },
      ...contents,
    ]),
    ...use('head'),
  ],
})

/** Text without quotes, up to what ends it. In a component's brackets a `)` does too. */
const bare_text = (also) => ({
  match: `(?=\\S)(?:[^\\s<{}($${also}]|<(?![A-Za-z_/!(])|\\$(?!\\()|[ \\t]+(?!//|${control}|$))+`,
  name: 'meta.text.clot',
  captures: { 0: { patterns: use('entity') } },
})
/** What a view holds. The order counts: bare text is whatever nothing else is. */
const nodes = (text) => [
  ...use('view-comment', 'html-comment', 'doctype', 'script', 'style', 'end-tag', 'start-tag', 'quoted', 'runtime-expression', 'attribute-mark'),
  ...use('nodes-match', 'branch', 'let', 'jump', 'component', 'value', 'nodes-block', text),
]

/** A `<script>` or `<style>`, whose text is another language, unless it starts with a quote or a bracket. */
const raw_element = (tag, language, scope) => ({
  begin: `(<)(${tag})(?=[\\s>/(])`,
  beginCaptures: scopes({ 1: 'punctuation.definition.tag.begin.clot', 2: 'entity.name.tag.clot' }),
  end: `(?<=/>)|(</)(${tag})\\s*(>)`,
  endCaptures: scopes({ 1: 'punctuation.definition.tag.begin.clot', 2: 'entity.name.tag.clot', 3: 'punctuation.definition.tag.end.clot' }),
  patterns: [
    {
      begin: '\\G',
      end: '/?>',
      endCaptures: scopes({ 0: 'punctuation.definition.tag.end.clot' }),
      patterns: use('attributes'),
    },
    ...use('quoted', 'value'),
    {
      begin: `(?=\\S)(?!</${tag})`,
      end: `(?=</${tag}\\b)`,
      name: `meta.embedded.block.${language}`,
      contentName: scope,
      patterns: [{ include: scope }],
    },
  ],
})

/** `#[page("/posts/{id}")]`. What stands in braces in an address is a parameter. */
const mark = (words, inside) => ({
  begin: `(#\\[)\\s*(${words})\\b`,
  beginCaptures: scopes({ 1: 'punctuation.definition.attribute.begin.clot', 2: 'entity.name.function.decorator.clot' }),
  end: '\\]',
  endCaptures: scopes({ 0: 'punctuation.definition.attribute.end.clot' }),
  name: 'meta.attribute.clot',
  patterns: inside,
})
const address = [
  {
    begin: '\\(',
    end: '\\)',
    patterns: [
      {
        begin: '"',
        end: '"',
        name: 'string.quoted.double.clot',
        patterns: [{ match: '\\{\\*?\\w+\\}', name: 'variable.parameter.address.clot' }],
      },
      { begin: '\\[', end: '\\]', patterns: use('method', 'code') },
      ...use('method'),
      ...use('code'),
    ],
  },
]

const rules = {
  /** What Clot adds to Blood, wherever Blood stands. */
  clot: {
    patterns: [
      {
        begin: '\\b(view|emit)(!)\\s*(\\{)',
        beginCaptures: scopes({ 1: 'entity.name.function.macro.clot', 2: 'entity.name.function.macro.clot', 3: 'punctuation.section.block.begin.clot' }),
        end: '\\}',
        endCaptures: scopes({ 0: 'punctuation.section.block.end.clot' }),
        contentName: 'meta.view.clot',
        patterns: use('nodes'),
      },
      {
        begin: '\\b(attributes)(!)\\s*(\\{)',
        beginCaptures: scopes({ 1: 'entity.name.function.macro.clot', 2: 'entity.name.function.macro.clot', 3: 'punctuation.section.block.begin.clot' }),
        end: '\\}',
        endCaptures: scopes({ 0: 'punctuation.section.block.end.clot' }),
        contentName: 'meta.attributes.clot',
        patterns: use('attributes'),
      },
      {
        begin: '(?:\\b(font_face)(!)|(@font-face))\\s*(\\{)',
        beginCaptures: scopes({ 1: 'entity.name.function.macro.clot', 2: 'entity.name.function.macro.clot', 3: 'keyword.control.at-rule.clot', 4: 'punctuation.section.block.begin.clot' }),
        end: '\\}',
        endCaptures: scopes({ 0: 'punctuation.section.block.end.clot' }),
        patterns: [...use('macro'), { include: 'source.css#rule-list-innards' }],
      },
      ...use('macro', 'runtime-expression', 'attribute-mark'),
      { match: '\\basync\\b(?=\\s*\\|)|(?<=\\.)await\\b', name: 'keyword.control.clot' },
    ],
  },
  macro: {
    match: `\\b((?:${word}\\.)*${word})(!)(?=\\s*[({\\[])`,
    captures: scopes({ 1: 'entity.name.function.macro.clot', 2: 'entity.name.function.macro.clot' }),
  },
  'attribute-mark': { patterns: [mark('page|route|layout|layer|shard|procedure|rpc', address), mark(word, use('code'))] },
  method: { match: '\\b(?:GET|HEAD|POST|PUT|PATCH|DELETE|OPTIONS)\\b|\\*', name: 'constant.language.method.clot' },
  /** Blood with its brackets paired. */
  code: { patterns: [...use('paren-group', 'bracket-group', 'brace-group'), { include: '$self' }] },
  /** Blood up to a `{`, as in `if ... {`. */
  head: { patterns: use('common-leading', 'paren-group', 'bracket-group', 'keyword-control', 'common-trailing') },
  value: {
    begin: '\\(',
    beginCaptures: scopes({ 0: 'punctuation.section.embedded.begin.clot' }),
    end: '\\)',
    endCaptures: scopes({ 0: 'punctuation.section.embedded.end.clot' }),
    name: 'meta.embedded.expression.clot',
    patterns: use('code'),
  },
  'runtime-expression': {
    begin: '\\$\\(',
    beginCaptures: scopes({ 0: 'punctuation.section.embedded.begin.clot' }),
    end: '\\)',
    endCaptures: scopes({ 0: 'punctuation.section.embedded.end.clot' }),
    name: 'meta.embedded.runtime.clot',
    patterns: use('code'),
  },

  nodes: { patterns: nodes('text') },
  'nodes-in-call': { patterns: nodes('text-in-call') },
  'nodes-block': block(use('nodes')),
  'nodes-match': match_around(use('nodes')),
  text: bare_text(''),
  'text-in-call': bare_text(')'),
  entity: { match: '&(?:#\\d+|#[xX][0-9a-fA-F]+|[A-Za-z][A-Za-z0-9]*);', name: 'constant.character.entity.clot' },
  quoted: {
    patterns: [
      { include: '#raw-string' },
      {
        begin: '"',
        end: '"',
        name: 'string.quoted.double.clot',
        patterns: [{ match: '\\\\(?:[ntr"\'\\\\]|$|u\\{[0-9a-fA-F]+\\})', name: 'constant.character.escape.clot' }],
      },
    ],
  },
  'view-comment': { match: '(?<![^\\s{}(),;>])//.*', name: 'comment.line.double-slash.clot' },
  'html-comment': { begin: '<!--', end: '-->', name: 'comment.block.html.clot' },
  doctype: {
    match: '(<!)([A-Za-z]+)([^>]*)(>)',
    name: 'meta.tag.doctype.clot',
    captures: scopes({ 1: 'punctuation.definition.tag.begin.clot', 2: 'entity.name.tag.clot', 3: 'entity.other.attribute-name.clot', 4: 'punctuation.definition.tag.end.clot' }),
  },
  script: raw_element('script', 'javascript', 'source.js'),
  style: raw_element('style', 'css', 'source.css'),
  'start-tag': {
    begin: `(<)(?:(${name})|(?=\\())`,
    beginCaptures: scopes({ 1: 'punctuation.definition.tag.begin.clot', 2: 'entity.name.tag.clot' }),
    end: '/?>',
    endCaptures: scopes({ 0: 'punctuation.definition.tag.end.clot' }),
    name: 'meta.tag.clot',
    patterns: use('attributes'),
  },
  'end-tag': {
    begin: `(</)(${name})?`,
    beginCaptures: scopes({ 1: 'punctuation.definition.tag.begin.clot', 2: 'entity.name.tag.clot' }),
    end: '>|(?=[<{}])',
    endCaptures: scopes({ 0: 'punctuation.definition.tag.end.clot' }),
    name: 'meta.tag.clot',
    patterns: use('value'),
  },
  /** `card(title: "Hi", <p>"Content"</p>)`: named arguments in Blood, then nodes. */
  component: {
    begin: `((?:${word}(?:\\.|::))*)(${word})(\\()`,
    beginCaptures: scopes({ 1: 'entity.name.namespace.clot', 2: 'support.class.component.clot', 3: 'punctuation.section.arguments.begin.clot' }),
    end: '\\)',
    endCaptures: scopes({ 0: 'punctuation.section.arguments.end.clot' }),
    patterns: [
      {
        begin: `\\b(${word})\\s*(:)(?!:)`,
        beginCaptures: scopes({ 1: 'variable.parameter.clot', 2: 'punctuation.separator.key-value.clot' }),
        end: ',|(?=\\))',
        endCaptures: scopes({ 0: 'punctuation.separator.clot' }),
        patterns: use('code'),
      },
      { match: ',', name: 'punctuation.separator.clot' },
      ...use('nodes-in-call'),
    ],
  },
  branch: {
    patterns: [
      { match: '\\belse\\b(?=\\s*(?:\\{|if\\b))', name: 'keyword.control.clot' },
      {
        begin: `(?:${branch('if')}|${loop})`,
        beginCaptures: scopes({ 1: 'keyword.control.clot', 2: 'keyword.control.clot' }),
        end: '(?=[{}])',
        patterns: use('head'),
      },
    ],
  },
  // It ends at its `;`, or with its line when the next one doesn't carry it on.
  let: {
    begin: binding,
    beginCaptures: scopes({ 1: 'keyword.other.clot' }),
    end: ';|(?=\\})|^(?!\\s*(?:[.)\\],+*/|=?:]|&&))',
    patterns: use('code'),
  },
  jump: { match: '\\b(break|continue)\\s*;', captures: scopes({ 1: 'keyword.control.clot' }) },

  attributes: {
    patterns: [
      ...use('view-comment', 'quoted', 'runtime-expression', 'value', 'attributes-match', 'branch', 'let', 'attributes-block'),
      { match: "'[^']*'", name: 'string.quoted.single.clot' },
      {
        match: `(@)(${name})`,
        captures: scopes({ 1: 'punctuation.attribute-shorthand.event.clot', 2: 'entity.other.attribute-name.event.clot' }),
      },
      {
        match: `(:)(${name})`,
        captures: scopes({ 1: 'punctuation.attribute-shorthand.bind.clot', 2: 'entity.other.attribute-name.bind.clot' }),
      },
      { match: name, name: 'entity.other.attribute-name.clot' },
      { match: '=', name: 'punctuation.separator.key-value.clot' },
    ],
  },
  'attributes-block': block(use('attributes')),
  'attributes-match': match_around(use('attributes')),
}

// Blood reads the heads of `if` and `match` with these too, so Clot's rules come along there.
blood.repository['common-leading'].patterns.unshift(...use('clot'))
for (const rule in rules) if (rule in blood.repository) throw new Error(`Blood's grammar has a rule called ${rule} as well`)
const grammar = { ...blood, name: 'Clot', scopeName: 'source.clot', repository: { ...blood.repository, ...rules } }
writeFileSync(new URL('clot.tmLanguage.json', syntaxes), `${JSON.stringify(grammar, null, 2)}\n`)
