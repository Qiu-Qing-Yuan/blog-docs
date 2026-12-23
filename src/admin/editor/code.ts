/** 代码块的语言列表和配色；语言名写进 Markdown，必须是博客高亮器（Shiki）认识的名字 */
import { HighlightStyle, LanguageDescription, syntaxHighlighting } from '@codemirror/language'
import { languages as all } from '@codemirror/language-data'
import { EditorView } from '@codemirror/view'
import { tags as t } from '@lezer/highlight'

const NAMES: [name: string, source: string, alias?: string[]][] = [
  ['bash', 'Shell', ['sh', 'shell', 'zsh']],
  ['java', 'Java'],
  ['javascript', 'JavaScript', ['js', 'mjs']],
  ['typescript', 'TypeScript', ['ts']],
  ['python', 'Python', ['py']],
  ['vue', 'Vue'],
  ['jsx', 'JSX'],
  ['tsx', 'TSX'],
  ['html', 'HTML'],
  ['css', 'CSS'],
  ['scss', 'SCSS'],
  ['less', 'LESS'],
  ['json', 'JSON'],
  ['yaml', 'YAML', ['yml']],
  ['xml', 'XML'],
  ['sql', 'SQL'],
  ['nginx', 'Nginx', ['conf']],
  ['docker', 'Dockerfile', ['dockerfile']],
  ['properties', 'Properties files', ['ini']],
  ['toml', 'TOML'],
  ['markdown', 'Markdown', ['md']],
  ['go', 'Go'],
  ['rust', 'Rust', ['rs']],
  ['c', 'C'],
  ['cpp', 'C++', ['c++']],
  ['csharp', 'C#', ['c#', 'cs']],
  ['php', 'PHP'],
  ['kotlin', 'Kotlin', ['kt']],
  ['swift', 'Swift'],
  ['powershell', 'PowerShell', ['ps1']],
  ['lua', 'Lua'],
  ['diff', 'diff'],
  ['latex', 'LaTeX', ['tex']]
]

export const languages = NAMES.flatMap(([name, source, alias = []]) => {
  const base = all.find((language) => language.name === source)
  return base ? [LanguageDescription.of({ name, alias: [name, ...alias], load: () => base.load() })] : []
})

const token = (name: string) => `var(--astro-code-token-${name})`

export const codeTheme = [
  EditorView.theme({
    '&': { backgroundColor: 'transparent', color: 'var(--ink)', fontSize: '0.86rem' },
    '.cm-scroller': { fontFamily: 'var(--mono)', lineHeight: '1.8', fontVariantLigatures: 'none' },
    '.cm-content': { caretColor: 'var(--mark)', padding: '0' },
    '.cm-line': { padding: '0' },
    '.cm-gutters': { display: 'none' },
    '.cm-activeLine': { backgroundColor: 'transparent' },
    '.cm-cursor': { borderLeftColor: 'var(--mark)' },
    '&.cm-focused .cm-selectionBackground, .cm-selectionBackground': { backgroundColor: 'color-mix(in oklab, var(--gold) 34%, transparent) !important' }
  }),
  syntaxHighlighting(HighlightStyle.define([
    { tag: [t.comment, t.meta], color: token('comment') },
    { tag: [t.keyword, t.operatorKeyword, t.modifier, t.controlKeyword, t.tagName], color: token('keyword') },
    { tag: [t.string, t.special(t.string), t.regexp, t.attributeValue], color: token('string') },
    { tag: [t.function(t.variableName), t.function(t.propertyName), t.className, t.typeName, t.attributeName], color: token('function') },
    { tag: [t.number, t.bool, t.null, t.atom, t.constant(t.variableName)], color: token('constant') },
    { tag: [t.punctuation, t.operator, t.bracket], color: token('punctuation') },
    { tag: [t.link, t.url], color: token('link') },
    { tag: t.heading, color: 'var(--mark)', fontWeight: '600' }
  ]))
]
