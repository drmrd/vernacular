import { describe, expect, it } from 'vitest'
import { excludeGlobs } from './coverage-policy.mjs'
import { coverageRunArgs, runUnitCoverage } from './coverage-run-args.mjs'

const FLOOR = { lines: 99, statements: 98, functions: 99, branches: 93 }

const POLICY = {
  floors: { core: FLOOR },
  testHelperPatterns: ['**/*-test-support.{ts,tsx}', '**/testing/**'],
  exclusions: [
    {
      file: 'src/main.tsx',
      kind: 'build-entry',
      reason: 'The page entry; index.html loads it and only the end-to-end suite runs it.',
    },
  ],
}

const measuredGlobs = excludeGlobs({ ...POLICY, exclusions: [] })

describe('coverageRunArgs', () => {
  it('asks for a json-summary coverage report before any exclude option', () => {
    const args = coverageRunArgs(POLICY)

    expect(args.slice(0, 2)).toEqual(['--coverage', '--coverage.reporter=json-summary'])
  })

  it('excludes the test and story globs, then the helper patterns, in policy order', () => {
    const args = coverageRunArgs(POLICY)

    expect(args.slice(2)).toEqual(measuredGlobs.map((glob) => `--coverage.exclude=${glob}`))
  })

  it('excludes the helper patterns of the policy', () => {
    const args = coverageRunArgs(POLICY)

    expect(args).toContain('--coverage.exclude=**/testing/**')
  })

  it('keeps the listed exclusion files in the report so the gate can check them', () => {
    const args = coverageRunArgs(POLICY)

    expect(args.join('\n')).not.toContain('src/main.tsx')
  })
})

describe('runUnitCoverage', () => {
  function run(argv, exitCode = 0) {
    const calls = []
    const deps = {
      readPolicy: () => POLICY,
      spawnVitest: (args) => {
        calls.push(args)
        return exitCode
      },
    }
    return { result: runUnitCoverage(argv, deps), calls }
  }

  it('runs the unit project with the coverage args, then the selected paths', async () => {
    const { calls } = run(['core/a.test.ts', 'core/b.test.ts'])

    expect(calls).toEqual([
      ['run', '--project', 'unit', ...coverageRunArgs(POLICY), 'core/a.test.ts', 'core/b.test.ts'],
    ])
  })

  it('runs with no trailing paths when none are selected', async () => {
    const { calls } = run([])

    expect(calls[0]).toEqual(['run', '--project', 'unit', ...coverageRunArgs(POLICY)])
  })

  it('returns the exit code of the vitest run', async () => {
    const { result } = run([], 3)

    expect(await result).toBe(3)
  })
})
