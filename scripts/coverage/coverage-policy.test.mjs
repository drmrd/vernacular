import { describe, expect, it } from 'vitest'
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
    const { problems } = parseCoveragePolicy(
      validPolicy({ floors: { core: { ...FLOOR, lines } } }),
    )

    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain('core')
    expect(problems[0]).toContain('lines')
  })

  it('reports a floor for a layer that does not exist', () => {
    const { problems } = parseCoveragePolicy(validPolicy({ floors: { scripts: FLOOR } }))

    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain('scripts')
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
