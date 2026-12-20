// @vitest-environment node
// readLayerSources reads the layer directories through Node's fs module, which needs the node environment, not the project-wide jsdom.
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'
import { readLayerSources } from './import-graph'

const repositoryRoot = fileURLToPath(new URL('../..', import.meta.url))

const STATEFUL_DERIVER = 'createSceneGraphDeriver'
const SESSION_DIRECTORY = 'session/'
const TEST_ASSET_PATTERN = /\.(test|spec|stories)\.tsx?$|-test-support\.tsx?$|(^|\/)testing\//

/** Whether a source calls `name`. A mention in a comment, an import, or an export is no call. */
function callsFunction(text: string, name: string): boolean {
  const source = ts.createSourceFile('source.ts', text, ts.ScriptTarget.Latest, true)
  let found = false
  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
      found ||= node.expression.text === name
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  return found
}

/** The production sources that call `name`, which are all but tests, test support, and stories. */
function productionCallers(sources: ReadonlyMap<string, string>, name: string): string[] {
  return [...sources]
    .filter(([path, text]) => !TEST_ASSET_PATTERN.test(path) && callsFunction(text, name))
    .map(([path]) => path)
    .sort()
}

describe('the one stateful scene graph deriver', () => {
  it('finds a call, and no mention in a comment, an import, or an export', () => {
    expect(
      callsFunction('const { derive } = createSceneGraphDeriver(kinds)\n', STATEFUL_DERIVER),
    ).toBe(true)
    expect(
      callsFunction('const derive = createSceneGraphDeriver(kinds).derive\n', STATEFUL_DERIVER),
    ).toBe(true)
    expect(
      callsFunction(
        "// createSceneGraphDeriver(kinds)\nimport { createSceneGraphDeriver } from './d'\n",
        STATEFUL_DERIVER,
      ),
    ).toBe(false)
    expect(callsFunction("export { createSceneGraphDeriver } from './d'\n", STATEFUL_DERIVER)).toBe(
      false,
    )
  })

  it('skips a test, a test support file, and a testing folder when it lists the callers', () => {
    const sources = new Map([
      ['engine/view.ts', 'createSceneGraphDeriver()\n'],
      ['engine/view.test.ts', 'createSceneGraphDeriver()\n'],
      ['engine/view-test-support.ts', 'createSceneGraphDeriver()\n'],
      ['engine/testing/view.ts', 'createSceneGraphDeriver()\n'],
    ])

    expect(productionCallers(sources, STATEFUL_DERIVER)).toEqual(['engine/view.ts'])
  })

  it('is built by no production source outside the session layer', () => {
    const outsideTheSession = productionCallers(
      readLayerSources(repositoryRoot),
      STATEFUL_DERIVER,
    ).filter((path) => !path.startsWith(SESSION_DIRECTORY))

    expect(outsideTheSession).toEqual([])
  })

  it('is built by the session, so that the rule above guards something', () => {
    const inTheSession = productionCallers(
      readLayerSources(repositoryRoot),
      STATEFUL_DERIVER,
    ).filter((path) => path.startsWith(SESSION_DIRECTORY))

    expect(inTheSession).not.toEqual([])
  })
})
