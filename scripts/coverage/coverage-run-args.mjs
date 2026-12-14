// scripts/coverage/coverage-run-args.mjs
//
// Runs the unit project of Vitest with the coverage options the gate can read:
// a json-summary report that leaves out the test, story, and helper globs but
// keeps the files on the policy's exclusion list, because the gate drops those
// from the layer sums itself and checks that each one still earns its place.
// Process access comes in through `deps`; the code at the end wires the real
// ones when the file runs as a script.

import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { excludeGlobs, parseCoveragePolicy, POLICY_PATH } from './coverage-policy.mjs'

const EXIT_BAD_INPUT = 2

/**
 * @param {import('./coverage-policy.mjs').CoveragePolicy} policy
 * @returns {string[]}
 */
export function coverageRunArgs(policy) {
  return [
    '--coverage',
    '--coverage.reporter=json-summary',
    ...excludeGlobs({ ...policy, exclusions: [] }).map((glob) => `--coverage.exclude=${glob}`),
  ]
}

/**
 * @typedef {{
 *   readPolicy: () => import('./coverage-policy.mjs').CoveragePolicy,
 *   spawnVitest: (args: string[]) => Promise<number>,
 * }} RunDeps
 */

/**
 * @param {string[]} argv
 * @param {RunDeps} deps
 * @returns {Promise<number>}
 */
export function runUnitCoverage(argv, deps) {
  const policy = deps.readPolicy()
  return deps.spawnVitest(['run', '--project', 'unit', ...coverageRunArgs(policy), ...argv])
}

// Run only when invoked directly, never when imported by a test.
const invokedPath = process.argv[1]
const isDirectInvocation =
  invokedPath !== undefined && fileURLToPath(import.meta.url) === invokedPath

if (isDirectInvocation) {
  const readPolicy = () => {
    const { policy, problems } = parseCoveragePolicy(JSON.parse(readFileSync(POLICY_PATH, 'utf8')))
    if (problems.length > 0) {
      throw new Error(`${POLICY_PATH} has problems: ${problems.join('; ')}`)
    }
    return policy
  }
  const spawnVitest = (args) =>
    new Promise((resolve, reject) => {
      const child = spawn('pnpm', ['exec', 'vitest', ...args], { stdio: 'inherit' })
      child.on('error', reject)
      child.on('close', (code) => resolve(code ?? 1))
    })
  try {
    process.exitCode = await runUnitCoverage(process.argv.slice(2), { readPolicy, spawnVitest })
  } catch (error) {
    console.error(`coverage run failed: ${error instanceof Error ? error.message : String(error)}`)
    process.exitCode = EXIT_BAD_INPUT
  }
}
