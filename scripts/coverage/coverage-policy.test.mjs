import { describe, expect, it } from 'vitest'
import { LAYERS } from '../ci/layers.mjs'
import { excludeGlobs, parseCoveragePolicy } from './coverage-policy.mjs'

const FLOOR = { lines: 99, statements: 98, functions: 99, branches: 93 }

function validPolicy(overrides = {}) {
  return {
    floors: { core: FLOOR },
    testHelperPatterns: ['**/*-test-support.{ts,tsx}', '**/testing/**'],
    exclusions: [
      {
        file: 'src/main.tsx',
        kind: 'build-entry',
        reason: 'The page entry; index.html loads it and only the end-to-end suite runs it.',
      },
      {
        file: 'bridge/react/live-scene-view.tsx',
        kind: 'e2e-only',
        reason: 'The WebGPU canvas glue; only a real browser can run it.',
        proof: 'e2e/tests/scene-live-view-startup.spec.ts',
      },
      {
        file: 'editor/plan/use-opening-editing.ts',
        kind: 'awaiting-tests',
        reason: 'Drag handling that has no unit tests yet.',
        issue: 1234,
      },
    ],
    ...overrides,
  }
}

function withExclusions(exclusions) {
  return validPolicy({ exclusions })
}

describe('parseCoveragePolicy', () => {
  it('accepts a valid policy and lists no problems', () => {
    const raw = validPolicy()

    const { policy, problems } = parseCoveragePolicy(raw)

    expect(problems).toEqual([])
    expect(policy).toEqual(raw)
  })

  it('reports an exclusion that has no reason', () => {
    const { problems } = parseCoveragePolicy(
      withExclusions([{ file: 'src/main.tsx', kind: 'build-entry', reason: '  ' }]),
    )

    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain('src/main.tsx')
    expect(problems[0]).toContain('reason')
  })

  it('reports an exclusion of an unknown kind', () => {
    const { problems } = parseCoveragePolicy(
      withExclusions([{ file: 'src/main.tsx', kind: 'too-hard', reason: 'It is awkward.' }]),
    )

    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain('src/main.tsx')
    expect(problems[0]).toContain('too-hard')
  })

  it('reports a file that is listed twice', () => {
    const entry = { file: 'src/main.tsx', kind: 'build-entry', reason: 'The page entry.' }

    const { problems } = parseCoveragePolicy(withExclusions([entry, { ...entry }]))

    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain('src/main.tsx')
    expect(problems[0]).toContain('duplicate')
  })

  it('reports an e2e-only exclusion that names no proof spec', () => {
    const { problems } = parseCoveragePolicy(
      withExclusions([
        { file: 'bridge/react/live-scene-view.tsx', kind: 'e2e-only', reason: 'Canvas glue.' },
      ]),
    )

    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain('bridge/react/live-scene-view.tsx')
    expect(problems[0]).toContain('proof')
  })

  it.each([
    ['missing', undefined],
    ['zero', 0],
    ['negative', -3],
    ['fractional', 12.5],
    ['text', '1234'],
  ])('reports an awaiting-tests exclusion whose issue number is %s', (_label, issue) => {
    const entry = {
      file: 'editor/plan/use-opening-editing.ts',
      kind: 'awaiting-tests',
      reason: 'Drag handling that has no unit tests yet.',
      issue,
    }

    const { problems } = parseCoveragePolicy(withExclusions([entry]))

    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain('editor/plan/use-opening-editing.ts')
    expect(problems[0]).toContain('issue')
  })

  it.each([
    ['below zero', -1],
    ['above one hundred', 100.5],
  ])('reports a floor that is %s', (_label, lines) => {
    const { problems } = parseCoveragePolicy(validPolicy({ floors: { core: { ...FLOOR, lines } } }))

    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain('core')
    expect(problems[0]).toContain('lines')
  })

  it('reports a floor for a layer that does not exist', () => {
    const { problems } = parseCoveragePolicy(validPolicy({ floors: { scripts: FLOOR } }))

    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain('scripts')
  })

  it.each([
    ['null', null],
    ['an array', []],
    ['text', 'policy'],
    ['a number', 7],
  ])('reports a policy that is %s instead of an object', (_label, raw) => {
    const { problems } = parseCoveragePolicy(raw)

    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain('policy')
    expect(problems[0]).toContain('object')
  })

  it.each([
    ['missing', undefined],
    ['null', null],
    ['an array', []],
    ['text', 'core'],
  ])('reports floors that are %s instead of an object', (_label, floors) => {
    const { problems } = parseCoveragePolicy(validPolicy({ floors }))

    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain('floors')
  })

  it.each([
    ['exclusions', 'missing', undefined],
    ['exclusions', 'null', null],
    ['exclusions', 'an object', {}],
    ['testHelperPatterns', 'missing', undefined],
    ['testHelperPatterns', 'null', null],
    ['testHelperPatterns', 'text', '**/testing/**'],
  ])('reports %s that are %s instead of a list', (field, _label, value) => {
    const { problems } = parseCoveragePolicy(validPolicy({ [field]: value }))

    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain(field)
  })

  it.each([
    ['missing', undefined],
    ['empty', ''],
    ['blank', '   '],
    ['not text', 42],
  ])('reports an exclusion whose file is %s', (_label, file) => {
    const { problems } = parseCoveragePolicy(
      withExclusions([{ file, kind: 'build-entry', reason: 'The page entry.' }]),
    )

    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain('file')
  })

  it('reports a floor metric that is not one of lines, statements, functions, branches', () => {
    const { problems } = parseCoveragePolicy(
      validPolicy({ floors: { core: { ...FLOOR, line: 99 } } }),
    )

    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain('core')
    expect(problems[0]).toContain('line')
  })

  it.each([
    ['null', null],
    ['text', '99'],
    ['an array', []],
  ])('reports the floors of a layer that are %s instead of an object', (_label, metrics) => {
    const { problems } = parseCoveragePolicy(validPolicy({ floors: { core: metrics } }))

    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain('core')
    expect(problems[0]).not.toContain('metric')
  })

  it.each([
    ['null', null],
    ['text', '99'],
    ['a boolean', true],
    ['an array', []],
    ['not a number', Number.NaN],
  ])('reports a floor value that is %s instead of a finite number', (_label, lines) => {
    const { problems } = parseCoveragePolicy(validPolicy({ floors: { core: { ...FLOOR, lines } } }))

    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain('core')
    expect(problems[0]).toContain('lines')
  })

  it.each([
    ['a number', 7],
    ['empty', ''],
    ['blank', '  '],
  ])('reports a test helper pattern that is %s instead of a non-blank string', (_label, item) => {
    const { problems } = parseCoveragePolicy(
      validPolicy({ testHelperPatterns: ['**/testing/**', item] }),
    )

    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain('testHelperPatterns')
  })

  it.each(['tests/**/helpers.ts', 'scripts/testing/**', 'core-extras/testing/**'])(
    'reports a test helper pattern %s that does not start in a layer or src',
    (pattern) => {
      const { problems } = parseCoveragePolicy(
        validPolicy({ testHelperPatterns: ['**/testing/**', pattern] }),
      )

      expect(problems).toEqual([
        `testHelperPatterns[1]: must point into a layer or src: ${pattern}`,
      ])
    },
  )

  it.each([...LAYERS, 'src'])('accepts a test helper pattern that starts in %s', (folder) => {
    const { problems } = parseCoveragePolicy(
      validPolicy({ testHelperPatterns: [`${folder}/**/helpers.ts`] }),
    )

    expect(problems).toEqual([])
  })

  it('tells apart two exclusions that have no file by their position in the list', () => {
    const noFile = { kind: 'build-entry', reason: 'The page entry.' }

    const { problems } = parseCoveragePolicy(withExclusions([noFile, { ...noFile }]))

    expect(problems).toHaveLength(2)
    expect(problems[0]).toContain('exclusions[0]')
    expect(problems[1]).toContain('exclusions[1]')
    expect(problems[0]).not.toEqual(problems[1])
  })
})

describe('excludeGlobs', () => {
  it('lists the test and story globs, then the helper patterns, then the excluded files', () => {
    const policy = validPolicy()

    expect(excludeGlobs(policy)).toEqual([
      '**/*.test.{ts,tsx}',
      '**/*.stories.tsx',
      '**/*-test-support.{ts,tsx}',
      '**/testing/**',
      'src/main.tsx',
      'bridge/react/live-scene-view.tsx',
      'editor/plan/use-opening-editing.ts',
    ])
  })
})
