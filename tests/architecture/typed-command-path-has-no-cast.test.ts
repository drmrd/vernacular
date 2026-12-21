// @vitest-environment node
// The source files are read from disk through Node's fs module, which needs the node environment, not the project-wide jsdom.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

const repositoryRoot = fileURLToPath(new URL('../..', import.meta.url))

/** The files that carry a command from its dispatch to its handler and into the history. */
const COMMAND_PATH_FILES = [
  'core/commands/command.ts',
  'core/commands/command-registry.ts',
  'core/commands/dispatcher.ts',
  'core/commands/history.ts',
  'core/commands/room-record-binding.ts',
]

/** The text of each type assertion of a source, `as const` excepted. */
function typeAssertions(text: string): string[] {
  const source = ts.createSourceFile('source.ts', text, ts.ScriptTarget.Latest, true)
  const found: string[] = []
  const visit = (node: ts.Node): void => {
    const asserts = ts.isAsExpression(node) || ts.isTypeAssertionExpression(node)
    if (asserts && !ts.isConstTypeReference(node.type)) found.push(node.getText())
    ts.forEachChild(node, visit)
  }
  visit(source)
  return found
}

describe('the path of a command to its handler', () => {
  it('counts a type assertion of either form and no constant assertion', () => {
    const text = 'const a = b as string\nconst c = <number>d\nconst e = [1] as const\n'

    expect(typeAssertions(text)).toEqual(['b as string', '<number>d'])
  })

  it.each(COMMAND_PATH_FILES)('is typed by the command map with no assertion in %s', (path) => {
    expect(typeAssertions(readFileSync(`${repositoryRoot}/${path}`, 'utf8'))).toEqual([])
  })
})
