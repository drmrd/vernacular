// @vitest-environment node
// readLayerSources reads the layer directories through Node's fs module, which needs the node environment, not the project-wide jsdom.
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'
import { readLayerSources } from './import-graph'

const repositoryRoot = fileURLToPath(new URL('../..', import.meta.url))
// Parsing every source file outlasts the default limit under load.
const SOURCE_SCAN_TIMEOUT_MS = 30_000

const EDITOR_DIRECTORY = 'editor/'
const CAUSE = 'cause'
const ERROR_VARIABLE = /^(err|error|reason|thrown|caught)$/
const TEST_ASSET_PATTERN = /\.(test|spec|stories)\.tsx?$|-test-support\.tsx?$|(^|\/)testing\//

function readsCauseOf(node: ts.Node): boolean {
  if (ts.isPropertyAccessExpression(node)) return node.name.text === CAUSE
  if (ts.isElementAccessExpression(node)) {
    return ts.isStringLiteralLike(node.argumentExpression) && node.argumentExpression.text === CAUSE
  }
  if (ts.isVariableDeclaration(node) && ts.isObjectBindingPattern(node.name)) {
    return destructuresCauseOfAnError(node.name, node.initializer)
  }
  return false
}

// A prop or a record may hold a `cause` of its own (a failed open names its cause), so a
// destructured cause counts only when the value it is read from is named like a thrown error.
function destructuresCauseOfAnError(
  pattern: ts.ObjectBindingPattern,
  initializer: ts.Expression | undefined,
): boolean {
  if (initializer === undefined || !ts.isIdentifier(initializer)) return false
  if (!ERROR_VARIABLE.test(initializer.text)) return false
  return pattern.elements.some((element) => {
    const name = element.propertyName ?? element.name
    return ts.isIdentifier(name) && name.text === CAUSE
  })
}

/**
 * Whether a source reads the `cause` of an error: `error.cause`, `error['cause']`, or a `{ cause }`
 * taken from a value named like an error. Passing `{ cause }` to `new Error(...)` builds a cause and reads none.
 */
function readsErrorCause(text: string): boolean {
  const source = ts.createSourceFile('source.tsx', text, ts.ScriptTarget.Latest, true)
  let found = false
  const visit = (node: ts.Node): void => {
    found ||= readsCauseOf(node)
    ts.forEachChild(node, visit)
  }
  visit(source)
  return found
}

function editorProductionReaders(sources: ReadonlyMap<string, string>): string[] {
  return [...sources]
    .filter(([path]) => path.startsWith(EDITOR_DIRECTORY) && !TEST_ASSET_PATTERN.test(path))
    .filter(([, text]) => readsErrorCause(text))
    .map(([path]) => path)
    .sort()
}

describe('no file in the editor reads the cause of an error', () => {
  it('finds a property read, an element read, and a destructured cause', () => {
    expect(readsErrorCause('const why = error.cause\n')).toBe(true)
    expect(readsErrorCause("const why = error['cause']\n")).toBe(true)
    expect(readsErrorCause('const { cause } = error\n')).toBe(true)
    expect(readsErrorCause('const { cause: why } = error\n')).toBe(true)
    expect(readsErrorCause('const { cause } = props\n')).toBe(false)
  })

  it('finds no read in a comment, in a text, or where a cause is only given to a new error', () => {
    expect(readsErrorCause('// error.cause\nconst text = "error.cause"\n')).toBe(false)
    expect(readsErrorCause("throw new Error('failed', { cause: original })\n")).toBe(false)
  })

  it('skips a test, a story, a test support file, and a testing folder when it lists the readers', () => {
    const sources = new Map([
      ['editor/plan/field.tsx', 'error.cause\n'],
      ['editor/plan/field.test.tsx', 'error.cause\n'],
      ['editor/plan/field.stories.tsx', 'error.cause\n'],
      ['editor/plan/field-test-support.ts', 'error.cause\n'],
      ['editor/testing/field.ts', 'error.cause\n'],
      ['session/field.ts', 'error.cause\n'],
    ])

    expect(editorProductionReaders(sources)).toEqual(['editor/plan/field.tsx'])
  })

  it('holds for every production source of the editor', { timeout: SOURCE_SCAN_TIMEOUT_MS }, () => {
    expect(editorProductionReaders(readLayerSources(repositoryRoot))).toEqual([])
  })
})
