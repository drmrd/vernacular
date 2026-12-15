import { describe, expect, it } from 'vitest'
import { exclusionFindings } from './exclusion-findings.mjs'

const GLOB_METACHARACTERS = ['*', '?', '[', ']', '{', '}', '!']

const BUILD_ENTRY = { file: 'src/main.tsx', kind: 'build-entry', reason: 'The page entry.' }
const TEST_SETUP = {
  file: 'src/test-setup.ts',
  kind: 'test-setup',
  reason: 'Runs before every test.',
}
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
    exists: existingExcept(),
    readText: () => '',
    buildInputs: () => ['src/main.tsx'],
    setupFiles: () => ['src/test-setup.ts'],
    importersOf: () => [],
    helperFiles: () => [],
    sourceFiles: () => [],
    fileTotals: {},
    lineFloors: { bridge: 90, editor: 90 },
    gatedLayers: [],
    ...overrides,
  }
}

const UNIT_TEST_FORM = /\.(?:test\.tsx?|browser\.test\.ts)$/

/** Every path exists except the listed ones and any unit test file, so a case opts in to a test by overriding `exists`. */
function existingExcept(...missing) {
  return (path) => !missing.includes(path) && !UNIT_TEST_FORM.test(path)
}

function linesCovered(covered, total) {
  return { lines: { covered, total } }
}

describe('exclusionFindings', () => {
  it('finds nothing when every exclusion still earns its place', () => {
    const exclusions = [BUILD_ENTRY, TEST_SETUP, E2E_ONLY, AWAITING_TESTS]

    const findings = exclusionFindings(exclusions, healthyRepository())

    expect(findings).toEqual([])
  })

  it('names the index, file, and reason of an entry whose file does not exist', () => {
    const exclusions = [BUILD_ENTRY, TEST_SETUP]

    const findings = exclusionFindings(
      exclusions,
      healthyRepository({ exists: existingExcept('src/test-setup.ts') }),
    )

    expect(findings).toEqual([
      {
        index: 1,
        file: 'src/test-setup.ts',
        check: 'missing-file',
        reason: expect.stringMatching(/\S/),
      },
    ])
  })

  it.each(GLOB_METACHARACTERS)(
    'rejects an entry containing the glob character %s even when a file of that name exists',
    (character) => {
      const file = `bridge/react/live${character}view.tsx`

      const findings = exclusionFindings([{ ...E2E_ONLY, file }], healthyRepository())

      expect(findings).toContainEqual(
        expect.objectContaining({ index: 0, file, check: 'glob-pattern' }),
      )
    },
  )
})

describe('exclusionFindings: build-entry', () => {
  it('finds an entry that is neither a build input nor a script of index.html', () => {
    const deps = healthyRepository({
      buildInputs: () => ['src/other.tsx'],
      readText: () => '<html></html>',
    })

    expect(exclusionFindings([BUILD_ENTRY], deps)).toMatchObject([
      { index: 0, file: 'src/main.tsx', check: 'not-a-build-entry' },
    ])
  })

  it('accepts an entry that is a build input', () => {
    expect(
      exclusionFindings([BUILD_ENTRY], healthyRepository({ buildInputs: () => ['src/main.tsx'] })),
    ).toEqual([])
  })

  it('accepts an entry that index.html loads with a script tag', () => {
    const html = '<body><script type="module" src="/src/main.tsx"></script></body>'
    const deps = healthyRepository({
      buildInputs: () => [],
      readText: (path) => (path === 'index.html' ? html : ''),
    })

    expect(exclusionFindings([BUILD_ENTRY], deps)).toEqual([])
  })
})

describe('exclusionFindings: test-setup', () => {
  it('finds an entry that is not one of the test setup files', () => {
    const deps = healthyRepository({ setupFiles: () => ['src/other-setup.ts'] })

    expect(exclusionFindings([TEST_SETUP], deps)).toMatchObject([
      { index: 0, file: 'src/test-setup.ts', check: 'not-a-setup-file' },
    ])
  })

  it('accepts an entry that is a test setup file', () => {
    expect(
      exclusionFindings(
        [TEST_SETUP],
        healthyRepository({ setupFiles: () => ['src/test-setup.ts'] }),
      ),
    ).toEqual([])
  })
})

describe.each([
  ['e2e-only', E2E_ONLY],
  ['awaiting-tests', AWAITING_TESTS],
])('exclusionFindings: %s', (_kind, entry) => {
  it('finds an entry that has a co-located unit test', () => {
    expect(exclusionFindings([entry], healthyRepository({ exists: () => true }))).toMatchObject([
      { index: 0, file: entry.file, check: 'has-unit-test' },
    ])
  })

  it('finds an entry whose measured line coverage reached its layer floor', () => {
    const deps = healthyRepository({
      fileTotals: { [entry.file]: linesCovered(91, 100) },
    })

    expect(exclusionFindings([entry], deps)).toMatchObject([
      { index: 0, file: entry.file, check: 'now-covered' },
    ])
  })

  it('finds an entry whose measured line coverage exactly equals its layer floor', () => {
    const deps = healthyRepository({
      fileTotals: { [entry.file]: linesCovered(90, 100) },
    })

    expect(exclusionFindings([entry], deps)).toMatchObject([
      { index: 0, file: entry.file, check: 'now-covered' },
    ])
  })

  it('does not call an entry covered when it has no executable lines', () => {
    const deps = healthyRepository({
      fileTotals: { [entry.file]: linesCovered(0, 0) },
    })

    expect(exclusionFindings([entry], deps)).toEqual([])
  })

  it('accepts an entry whose measured line coverage is below its layer floor', () => {
    const deps = healthyRepository({
      fileTotals: { [entry.file]: linesCovered(10, 100) },
    })

    expect(exclusionFindings([entry], deps)).toEqual([])
  })
})

describe.each([
  ['e2e-only', 'editor/use-x.ts', 'editor/use-x.test.tsx'],
  ['awaiting-tests', 'editor/use-x.ts', 'editor/use-x.test.tsx'],
  ['e2e-only', 'editor/y.tsx', 'editor/y.test.ts'],
  ['awaiting-tests', 'editor/y.tsx', 'editor/y.test.ts'],
  ['e2e-only', 'editor/z.ts', 'editor/z.browser.test.ts'],
  ['awaiting-tests', 'editor/z.ts', 'editor/z.browser.test.ts'],
])('exclusionFindings: co-located test for a %s entry', (kind, file, testFile) => {
  it(`finds ${file} when ${testFile} exists`, () => {
    const entry = {
      file,
      kind,
      reason: 'Excluded for now.',
      proof: 'e2e/tests/x.spec.ts',
      issue: 1,
    }
    const deps = healthyRepository({
      exists: (path) => path === file || path === testFile || path === 'e2e/tests/x.spec.ts',
    })

    expect(exclusionFindings([entry], deps)).toMatchObject([
      { index: 0, file, check: 'has-unit-test' },
    ])
  })
})

describe('exclusionFindings: unknown kinds', () => {
  it('finds an entry whose kind is not one of the known kinds', () => {
    const entry = { file: 'src/main.tsx', kind: 'mystery', reason: 'Nobody knows.' }

    expect(exclusionFindings([entry], healthyRepository())).toMatchObject([
      { index: 0, file: 'src/main.tsx', check: 'unknown-kind' },
    ])
  })
})

describe('exclusionFindings: gated layers', () => {
  const file = 'editor/plan/use-wall-keyboard.ts'
  const listed = {
    file,
    kind: 'awaiting-tests',
    reason: 'Tests are tracked in an issue.',
    issue: 1,
  }

  it('finds a listed file in a gated layer that has no coverage totals', () => {
    const deps = healthyRepository({ gatedLayers: ['editor'], fileTotals: {} })

    expect(exclusionFindings([listed], deps)).toMatchObject([
      { index: 0, file, check: 'unmeasured' },
    ])
  })

  it('finds a listed file in a gated layer whose layer has no line floor', () => {
    const deps = healthyRepository({
      gatedLayers: ['editor'],
      sourceFiles: () => [file],
      fileTotals: { [file]: linesCovered(5, 10) },
      lineFloors: { bridge: 90 },
    })

    expect(exclusionFindings([listed], deps)).toMatchObject([
      { index: 0, file, check: 'unmeasured' },
    ])
  })

  it('accepts a listed file in a gated layer that has totals and a line floor', () => {
    const deps = healthyRepository({
      gatedLayers: ['editor'],
      sourceFiles: () => [file],
      fileTotals: { [file]: linesCovered(5, 10) },
    })

    expect(exclusionFindings([listed], deps)).toEqual([])
  })

  it('ignores an unmeasured listed file in a layer that is not gated', () => {
    const deps = healthyRepository({ gatedLayers: ['bridge'], fileTotals: {} })

    expect(exclusionFindings([listed], deps)).toEqual([])
  })
})

describe('exclusionFindings: paths with a leading ./', () => {
  it('accepts a test-setup entry when the setup files are listed with a ./ prefix', () => {
    const entry = {
      file: 'src/setupTests.ts',
      kind: 'test-setup',
      reason: 'Runs before every test.',
    }
    const deps = healthyRepository({ setupFiles: () => ['./src/setupTests.ts'] })

    expect(exclusionFindings([entry], deps)).toEqual([])
  })

  it('accepts a build-entry when the build inputs are listed with a ./ prefix', () => {
    const entry = { file: 'index.html', kind: 'build-entry', reason: 'The page.' }
    const deps = healthyRepository({
      buildInputs: () => ['./index.html'],
      readText: (path) => {
        if (path === 'index.html') throw new Error('index.html must not be read')
        return ''
      },
    })

    expect(exclusionFindings([entry], deps)).toEqual([])
  })
})

describe('exclusionFindings: e2e-only proof', () => {
  it('finds an e2e-only entry whose proof spec does not exist', () => {
    const deps = healthyRepository({
      exists: existingExcept('e2e/tests/live-view.spec.ts', 'bridge/react/live-view.test.tsx'),
    })

    expect(exclusionFindings([E2E_ONLY], deps)).toMatchObject([
      { index: 0, file: 'bridge/react/live-view.tsx', check: 'missing-proof' },
    ])
  })
})

describe('exclusionFindings: test helper files', () => {
  it('finds a helper file that a product file imports', () => {
    const helper = 'core/testing/make-plan.ts'
    const deps = healthyRepository({
      helperFiles: () => [helper],
      importersOf: (file) => (file === helper ? ['core/plan/build-plan.ts'] : []),
    })

    expect(exclusionFindings([], deps)).toMatchObject([
      { index: null, file: helper, check: 'helper-in-product' },
    ])
  })

  it('ignores importers that are tests, stories, or other helper files', () => {
    const helper = 'core/testing/make-plan.ts'
    const deps = healthyRepository({
      helperFiles: () => [helper, 'core/testing/other-helper.ts'],
      importersOf: (file) =>
        file === helper
          ? [
              'core/plan/build-plan.test.ts',
              'core/plan/build-plan.stories.tsx',
              'core/testing/other-helper.ts',
            ]
          : [],
    })

    expect(exclusionFindings([], deps)).toEqual([])
  })

  it('still finds a helper file imported by one product file among test importers', () => {
    const helper = 'core/testing/make-plan.ts'
    const deps = healthyRepository({
      helperFiles: () => [helper],
      importersOf: () => ['core/plan/build-plan.test.ts', 'core/plan/build-plan.ts'],
    })

    expect(exclusionFindings([], deps)).toMatchObject([
      { index: null, file: helper, check: 'helper-in-product' },
    ])
  })

  it('ignores an importer that is another helper file listed without a ./ prefix', () => {
    const helper = 'core/testing/make-plan.ts'
    const deps = healthyRepository({
      helperFiles: () => [helper, 'core/testing/other-helper.ts'],
      importersOf: (file) => (file === helper ? ['./core/testing/other-helper.ts'] : []),
    })

    expect(exclusionFindings([], deps)).toEqual([])
  })

  it('accepts a helper file that no product file imports', () => {
    const deps = healthyRepository({
      helperFiles: () => ['core/testing/make-plan.ts'],
      importersOf: () => [],
    })

    expect(exclusionFindings([], deps)).toEqual([])
  })
})

describe('exclusionFindings: coverage-excluded claims in source comments', () => {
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

  it.each([
    'editor/plan/use-wall-keyboard.test.ts',
    'editor/plan/wall-view.test.tsx',
    'editor/plan/wall-view.browser.test.ts',
  ])('does not read a test file, %s, for a claim of exclusion', (testFile) => {
    const deps = repositoryWithSource(testFile, claim)

    expect(exclusionFindings([], deps)).toEqual([])
  })

  it('accepts a listed source file that makes no claim', () => {
    const deps = repositoryWithSource(AWAITING_TESTS.file, '// Plain source.\n')

    expect(exclusionFindings([AWAITING_TESTS], deps)).toEqual([])
  })

  it('accepts a listed source file that sourceFiles names with a ./ prefix', () => {
    const file = 'editor/x.ts'
    const deps = healthyRepository({
      sourceFiles: () => ['./editor/x.ts'],
      readText: (path) => (path === file || path === `./${file}` ? claim : ''),
    })
    const findings = exclusionFindings([{ ...AWAITING_TESTS, file }], deps)

    expect(findings).toEqual([])
  })

  it('accepts a helper file that has no entry and makes no claim', () => {
    const helper = 'core/testing/make-plan.ts'
    const deps = healthyRepository({ helperFiles: () => [helper], sourceFiles: () => [helper] })

    expect(exclusionFindings([], deps)).toEqual([])
  })

  it('accepts a source file that claims exclusion and has an entry', () => {
    const deps = repositoryWithSource(AWAITING_TESTS.file, claim)

    expect(exclusionFindings([AWAITING_TESTS], deps)).toEqual([])
  })
})
