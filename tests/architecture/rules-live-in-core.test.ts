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
const TEST_ASSET_PATTERN = /\.(test|spec|stories)\.tsx?$|-test-support\.tsx?$|(^|\/)testing\//

/**
 * The limits of the project rules. A function in `core/` decides each of these rules, so the
 * editor may show a limit or clamp to it, and compares nothing against it.
 */
const RULE_LIMITS = [
  'MAXIMUM_ROOF_PITCH',
  'MAXIMUM_ROOF_OVERHANG_MM',
  'MINIMUM_ROOF_EDGES',
  'MINIMUM_ROOF_EDGE_LENGTH_MM',
  'MIN_OPENING_WIDTH_MM',
]

/** Questions wider than the rule that replaced them, so asking one is a refusal of its own. */
const REFUSALS_WITH_NO_RULE = ['isRoofCovered']

const COMPARISONS = new Set([
  ts.SyntaxKind.LessThanToken,
  ts.SyntaxKind.LessThanEqualsToken,
  ts.SyntaxKind.GreaterThanToken,
  ts.SyntaxKind.GreaterThanEqualsToken,
])

function eachNode(root: ts.Node, visit: (node: ts.Node) => void): void {
  visit(root)
  ts.forEachChild(root, (child) => eachNode(child, visit))
}

function mentionsAny(node: ts.Node, names: ReadonlySet<string>): boolean {
  let found = false
  eachNode(node, (child) => {
    found ||= ts.isIdentifier(child) && names.has(child.text)
  })
  return found
}

/** The limits, with each variable of the source that is worked out from one of them. */
function limitNames(source: ts.SourceFile): Set<string> {
  const names = new Set(RULE_LIMITS)
  eachNode(source, (node) => {
    if (!ts.isVariableDeclaration(node) || !ts.isIdentifier(node.name)) return
    if (node.initializer && mentionsAny(node.initializer, names)) names.add(node.name.text)
  })
  return names
}

function comparedLimit(node: ts.Node, limits: ReadonlySet<string>): string | undefined {
  if (!ts.isBinaryExpression(node) || !COMPARISONS.has(node.operatorToken.kind)) return undefined
  const side = [node.left, node.right].find((operand) => mentionsAny(operand, limits))
  return side?.getText()
}

function askedRefusal(node: ts.Node): string | undefined {
  if (!ts.isCallExpression(node) || !ts.isIdentifier(node.expression)) return undefined
  const name = node.expression.text
  return REFUSALS_WITH_NO_RULE.includes(name) ? name : undefined
}

/** What a source compares against a rule limit, and which unruled refusals it asks for. */
function ownRefusals(text: string): string[] {
  const source = ts.createSourceFile('source.tsx', text, ts.ScriptTarget.Latest, true)
  const limits = limitNames(source)
  const found: string[] = []
  eachNode(source, (node) => {
    const refusal = comparedLimit(node, limits) ?? askedRefusal(node)
    if (refusal !== undefined) found.push(refusal)
  })
  return found
}

function editorRefusals(sources: ReadonlyMap<string, string>): string[] {
  return [...sources]
    .filter(([path]) => path.startsWith(EDITOR_DIRECTORY) && !TEST_ASSET_PATTERN.test(path))
    .flatMap(([path, text]) => ownRefusals(text).map((refusal) => `${path}: ${refusal}`))
    .sort()
}

describe('the project rules are decided in core', () => {
  it('finds a comparison against a limit and against a value worked out from one', () => {
    expect(ownRefusals('const ok = pitch <= MAXIMUM_ROOF_PITCH\n')).toEqual(['MAXIMUM_ROOF_PITCH'])
    expect(
      ownRefusals(
        'const shown = Number(format(MIN_OPENING_WIDTH_MM))\nif (typed < shown) stop()\n',
      ),
    ).toEqual(['shown'])
  })

  it('finds a question that no rule asks', () => {
    expect(ownRefusals('if (isRoofCovered(body, roofs)) return\n')).toEqual(['isRoofCovered'])
  })

  it('passes over a clamp, a limit given to a function, a comment, and a text', () => {
    const shown = [
      'const width = Math.max(typed, MIN_OPENING_WIDTH_MM)',
      'resize({ minWidth: MIN_OPENING_WIDTH_MM })',
      '// pitch <= MAXIMUM_ROOF_PITCH',
      "const text = 'pitch <= MAXIMUM_ROOF_PITCH'",
    ].join('\n')

    expect(ownRefusals(shown)).toEqual([])
  })

  it('lists the refusals of production sources in the editor only', () => {
    const own = 'if (pitch > MAXIMUM_ROOF_PITCH) stop()\n'
    const sources = new Map([
      ['editor/plan/field.ts', own],
      ['editor/plan/field.test.ts', own],
      ['editor/testing/field.ts', own],
      ['core/roof/field.ts', own],
    ])

    expect(editorRefusals(sources)).toEqual(['editor/plan/field.ts: MAXIMUM_ROOF_PITCH'])
  })

  it('holds no refusal of its own in the editor', { timeout: SOURCE_SCAN_TIMEOUT_MS }, () => {
    expect(editorRefusals(readLayerSources(repositoryRoot))).toEqual([])
  })
})
