import { describe, expect, it } from 'vitest'
import { exclusionFindings } from './exclusion-findings.mjs'

const GLOB_METACHARACTERS = ['*', '?', '[', ']', '{', '}', '!']

const BUILD_ENTRY = { file: 'src/main.tsx', kind: 'build-entry', reason: 'The page entry.' }
const TEST_SETUP = { file: 'src/test-setup.ts', kind: 'test-setup', reason: 'Runs before every test.' }
const E2E_ONLY = {
  file: 'bridge/react/live-view.tsx',
  kind: 'e2e-only',
  reason: 'Only the browser suite runs it.',
  proof: 'e2e/tests/live-view.spec.ts',
}
const AWAITING_TESTS = {
  file: 'editor/plan/use-editing.ts',
  kind: 'awaiting-tests',
  reason: 'Tests are tracked in an issue.',
  issue: 1234,
}

/**
 * Dependencies describing a repository in which every exclusion still holds:
 * every file exists, the entry and setup files are wired, and nothing is
 * covered enough to deserve removal from the list.
 */
function healthyRepository(overrides = {}) {
  return {
    exists: () => true,
    readText: () => '',
    buildInputs: () => ['src/main.tsx'],
    setupFiles: () => ['src/test-setup.ts'],
    importersOf: () => [],
    helperFiles: () => [],
    sourceFiles: () => [],
    fileTotals: {},
    lineFloors: { bridge: 90, editor: 90 },
    ...overrides,
  }
}

function existingExcept(...missing) {
  return (path) => !missing.includes(path)
}

function linesCovered(covered, total) {
  return { lines: { covered, total } }
}

describe('exclusionFindings', () => {
  it('finds nothing when every exclusion still earns its place', () => {
    const exclusions = [BUILD_ENTRY, TEST_SETUP, E2E_ONLY, AWAITING_TESTS]

    const findings = exclusionFindings(exclusions, healthyRepository({ exists: existingExcept('bridge/react/live-view.test.tsx', 'editor/plan/use-editing.test.ts') }))

    expect(findings).toEqual([])
  })

  it('names the index, file, and reason of an entry whose file does not exist', () => {
    const exclusions = [BUILD_ENTRY, TEST_SETUP]

    const findings = exclusionFindings(exclusions, healthyRepository({ exists: existingExcept('src/test-setup.ts') }))

    expect(findings).toEqual([
      { index: 1, file: 'src/test-setup.ts', check: 'missing-file', reason: expect.stringMatching(/\S/) },
    ])
  })

  it.each(GLOB_METACHARACTERS)('rejects an entry containing the glob character %s even when a file of that name exists', (character) => {
    const file = `bridge/react/live${character}view.tsx`

    const findings = exclusionFindings([{ ...E2E_ONLY, file }], healthyRepository())

    expect(findings).toContainEqual(expect.objectContaining({ index: 0, file, check: 'glob-pattern' }))
  })

  describe('build-entry', () => {
    it('finds an entry that is neither a build input nor a script of index.html', () => {
      const deps = healthyRepository({ buildInputs: () => ['src/other.tsx'], readText: () => '<html></html>' })

      expect(exclusionFindings([BUILD_ENTRY], deps)).toMatchObject([
        { index: 0, file: 'src/main.tsx', check: 'not-a-build-entry' },
      ])
    })

    it('accepts an entry that is a build input', () => {
      expect(exclusionFindings([BUILD_ENTRY], healthyRepository({ buildInputs: () => ['src/main.tsx'] }))).toEqual([])
    })

    it('accepts an entry that index.html loads with a script tag', () => {
      const html = '<body><script type="module" src="/src/main.tsx"></script></body>'
      const deps = healthyRepository({ buildInputs: () => [], readText: (path) => (path === 'index.html' ? html : '') })

      expect(exclusionFindings([BUILD_ENTRY], deps)).toEqual([])
    })
  })

  describe('test-setup', () => {
    it('finds an entry that is not one of the test setup files', () => {
      const deps = healthyRepository({ setupFiles: () => ['src/other-setup.ts'] })

      expect(exclusionFindings([TEST_SETUP], deps)).toMatchObject([
        { index: 0, file: 'src/test-setup.ts', check: 'not-a-setup-file' },
      ])
    })

    it('accepts an entry that is a test setup file', () => {
      expect(exclusionFindings([TEST_SETUP], healthyRepository({ setupFiles: () => ['src/test-setup.ts'] }))).toEqual([])
    })
  })

  describe.each([
    ['e2e-only', E2E_ONLY],
    ['awaiting-tests', AWAITING_TESTS],
  ])('%s', (_kind, entry) => {
    const unitTest = entry.file.replace(/\.tsx?$/, (extension) => `.test${extension}`)
    const withoutUnitTest = existingExcept(unitTest)

    it('finds an entry that has a co-located unit test', () => {
      expect(exclusionFindings([entry], healthyRepository())).toMatchObject([
        { index: 0, file: entry.file, check: 'has-unit-test' },
      ])
    })

    it('finds an entry whose measured line coverage reached its layer floor', () => {
      const deps = healthyRepository({
        exists: withoutUnitTest,
        fileTotals: { [entry.file]: linesCovered(91, 100) },
      })

      expect(exclusionFindings([entry], deps)).toMatchObject([
        { index: 0, file: entry.file, check: 'now-covered' },
      ])
    })

    it('accepts an entry whose measured line coverage is below its layer floor', () => {
      const deps = healthyRepository({
        exists: withoutUnitTest,
        fileTotals: { [entry.file]: linesCovered(10, 100) },
      })

      expect(exclusionFindings([entry], deps)).toEqual([])
    })
  })

  it('finds an e2e-only entry whose proof spec does not exist', () => {
    const deps = healthyRepository({ exists: existingExcept('e2e/tests/live-view.spec.ts', 'bridge/react/live-view.test.tsx') })

    expect(exclusionFindings([E2E_ONLY], deps)).toMatchObject([
      { index: 0, file: 'bridge/react/live-view.tsx', check: 'missing-proof' },
    ])
  })

  describe('test helper files', () => {
    it('finds a helper file that a product file imports', () => {
      const helper = 'core/testing/make-plan.ts'
      const deps = healthyRepository({
        helperFiles: () => [helper],
        importersOf: (file) => (file === helper ? ['core/plan/build-plan.ts'] : []),
      })

      expect(exclusionFindings([], deps)).toMatchObject([{ index: null, file: helper, check: 'helper-in-product' }])
    })

    it('accepts a helper file that no product file imports', () => {
      const deps = healthyRepository({ helperFiles: () => ['core/testing/make-plan.ts'], importersOf: () => [] })

      expect(exclusionFindings([], deps)).toEqual([])
    })
  })

  describe('coverage-excluded claims in source comments', () => {
    const claim = '// This file is coverage-excluded; only the browser suite runs it.\n'

    function repositoryWithSource(path, text) {
      return healthyRepository({
        sourceFiles: () => [path],
        readText: (requested) => (requested === path ? text : ''),
      })
    }

    it('finds a source file that claims exclusion without an entry', () => {
      const deps = repositoryWithSource('editor/plan/use-wall-keyboard.ts', claim)

      expect(exclusionFindings([], deps)).toMatchObject([
        { index: null, file: 'editor/plan/use-wall-keyboard.ts', check: 'unlisted-claim' },
      ])
    })

    it('matches the claim case-insensitively with a space instead of a hyphen', () => {
      const deps = repositoryWithSource('editor/plan/use-wall-keyboard.ts', '// Coverage excluded.\n')

      expect(exclusionFindings([], deps)).toMatchObject([{ check: 'unlisted-claim' }])
    })

    it('accepts a source file that claims exclusion and has an entry', () => {
      const deps = repositoryWithSource(AWAITING_TESTS.file, claim)
      const withoutUnitTest = { ...deps, exists: existingExcept('editor/plan/use-editing.test.ts') }

      expect(exclusionFindings([AWAITING_TESTS], withoutUnitTest)).toEqual([])
    })
  })
})
