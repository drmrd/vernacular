// @vitest-environment node
// ESLint's lintText reads files through Node's fs module, which needs the node environment, not the project-wide jsdom.
import { fileURLToPath } from 'node:url'
import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'
import { filesImportingLayer, readLayerSources } from './import-graph'
import { lintConfig } from './lint-config-module'

const repositoryRoot = fileURLToPath(new URL('../..', import.meta.url))
const config = lintConfig

const LINT_TIMEOUT_MS = 30_000
// Reading about 1,500 source files to scan their imports outlasts the default limit under load.
const SOURCE_SCAN_TIMEOUT_MS = 30_000
const LAYER_RULE = 'boundaries/dependencies'
const SAMPLE_BRIDGE_FILE = 'bridge/sample.ts'
const SAMPLE_EDITOR_FILE = 'editor/sample.tsx'

const committedConfig = new ESLint()

type Statement = 'value import' | 'type import'

function importSample(specifier: string, statement: Statement): string {
  return statement === 'type import'
    ? `import type { Imported } from '${specifier}'\nexport type Value = Imported\n`
    : `import { Imported } from '${specifier}'\nexport const value = Imported\n`
}

interface SampleImport {
  filePath: string
  specifier: string
  statement: Statement
}

async function layerRuleReported(eslint: ESLint, sample: SampleImport): Promise<boolean> {
  const code = importSample(sample.specifier, sample.statement)
  const [result] = await eslint.lintText(code, { filePath: sample.filePath })
  return result?.messages.some((message) => message.ruleId === LAYER_RULE) ?? false
}

const unlistedImporters = [SAMPLE_BRIDGE_FILE, SAMPLE_EDITOR_FILE]
const statements: Statement[] = ['value import', 'type import']
const unlistedCases = unlistedImporters.flatMap((filePath) =>
  statements.map((statement) => ({ filePath, statement })),
)

describe('bridge and editor reach storage only through session', () => {
  describe('under the committed lint config', () => {
    it.each(unlistedCases)(
      'rejects $filePath for a $statement of storage',
      { timeout: LINT_TIMEOUT_MS },
      async ({ filePath, statement }) => {
        const sample = { filePath, specifier: '../storage', statement }
        expect(await layerRuleReported(committedConfig, sample)).toBe(true)
      },
    )
  })
})

describe('the files of bridge and editor', () => {
  it.each(['editor/plan/', 'bridge/', 'editor/library/'])(
    'no file under %s imports storage',
    { timeout: SOURCE_SCAN_TIMEOUT_MS },
    (folder) => {
      const importers = filesImportingLayer(
        readLayerSources(repositoryRoot),
        ['bridge', 'editor'],
        'storage',
      )
      expect(importers.filter((file) => file.startsWith(folder))).toEqual([])
    },
  )

  it('the lint exception list allows no import of storage from bridge or editor', () => {
    expect(config.lintExceptions.filter((entry) => 'allowImportOf' in entry)).toEqual([])
  })
})
