// @vitest-environment node
// readLayerSources reads the layer directories through Node's fs module, which needs the node environment, not the project-wide jsdom.
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'
import { readLayerSources } from './import-graph'

const repositoryRoot = fileURLToPath(new URL('../..', import.meta.url))
// Parsing every source file outlasts the default limit under load.
const SOURCE_SCAN_TIMEOUT_MS = 30_000

const READ_LAYERS = ['session/', 'app/']
const WORKING_READER = 'getProject'
const TEST_ASSET_PATTERN = /\.(test|spec|stories)\.tsx?$|-test-(support|kit)\.tsx?$|(^|\/)testing\//

/**
 * The files of the session and the app that read the working document, the one that shows the
 * steps of an open transaction. Each of them needs the steps: the list of used assets must not let
 * an asset go that a step uses, the leave warning asks whether a transaction is open, and the
 * three screens show or compare the project that the person is editing. Every other reader, the saves, the record, and every export, reads the
 * committed document with `getCommittedProject`.
 */
const WORKING_DOCUMENT_READERS = [
  'app/app.tsx',
  'app/projects-screen.tsx',
  'app/use-before-unload-guard.ts',
  'app/use-workspace-state.ts',
  'session/flows/asset-users.ts',
]

/** Whether a source reads the working document: a property access or a call of `getProject`. */
function readsWorkingDocument(text: string): boolean {
  const source = ts.createSourceFile('source.tsx', text, ts.ScriptTarget.Latest, true)
  let found = false
  const visit = (node: ts.Node): void => {
    found ||= ts.isPropertyAccessExpression(node) && node.name.text === WORKING_READER
    ts.forEachChild(node, visit)
  }
  visit(source)
  return found
}

function workingDocumentReaders(sources: ReadonlyMap<string, string>): string[] {
  return [...sources]
    .filter(([path]) => READ_LAYERS.some((layer) => path.startsWith(layer)))
    .filter(([path]) => !TEST_ASSET_PATTERN.test(path))
    .filter(([, text]) => readsWorkingDocument(text))
    .map(([path]) => path)
    .sort()
}

describe('the files that read the working document of a session', () => {
  it('finds a read through a property access, and no read in a comment, a text, or a committed read', () => {
    expect(readsWorkingDocument('const project = handle.session.getProject()\n')).toBe(true)
    expect(readsWorkingDocument('// session.getProject()\nconst text = "getProject"\n')).toBe(false)
    expect(readsWorkingDocument('session.getCommittedProject()\n')).toBe(false)
  })

  it('skips a test, a story, a test support file, and a testing folder when it lists the readers', () => {
    const sources = new Map([
      ['app/screen.tsx', 'session.getProject()\n'],
      ['app/screen.test.tsx', 'session.getProject()\n'],
      ['app/screen-test-support.ts', 'session.getProject()\n'],
      ['session/handle/handle-test-kit.ts', 'session.getProject()\n'],
      ['session/testing/kit.ts', 'session.getProject()\n'],
      ['editor/plan/field.tsx', 'session.getProject()\n'],
    ])

    expect(workingDocumentReaders(sources)).toEqual(['app/screen.tsx'])
  })

  it(
    'in the session and the app are only the files on the short list',
    { timeout: SOURCE_SCAN_TIMEOUT_MS },
    () => {
      expect(workingDocumentReaders(readLayerSources(repositoryRoot))).toEqual(
        WORKING_DOCUMENT_READERS,
      )
    },
  )
})
