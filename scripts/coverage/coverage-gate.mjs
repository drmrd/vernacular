// scripts/coverage/coverage-gate.mjs
//
// Unit coverage gate. Reads the Vitest json-summary report, sums it per layer
// with the policy exclusions applied, and fails (exit 1) when a gated layer is
// below a floor, has no floor, was not measured, or when an exclusion no longer
// earns its place. Bad input exits 2 and writes no step summary. All
// filesystem and process access comes in through `deps`; the code at the end
// wires the real ones when the file runs as a script.

import { execFileSync } from 'node:child_process'
import { appendFileSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, matchesGlob } from 'node:path'
import { fileURLToPath } from 'node:url'

import { LAYERS } from '../ci/layers.mjs'
import { EXTRA_TEST_DIRS } from '../ci/select-tests.mjs'
import { COVERAGE_METRICS, parseCoveragePolicy, POLICY_PATH } from './coverage-policy.mjs'
import { exclusionFindings } from './exclusion-findings.mjs'
import { floorFindings } from './floor-findings.mjs'
import { ViteFactsNeeded, runWithLazyViteFacts } from './gate-process.mjs'
import { describeHeadroom, describeReading, stepSummary } from './gate-report.mjs'
import { layerTotals, relativeEntries } from './layer-totals.mjs'
import { helperFilesOf, importIndex, trackedSourcesOf, viteFacts } from './repository-facts.mjs'

const VALUE_FLAGS = ['--summary', '--layers']
const SWITCH_FLAGS = ['--all', '--write-floors']
const EXIT_CLEAN = 0
const EXIT_FINDINGS = 1
const EXIT_BAD_INPUT = 2

/**
 * @typedef {{
 *   root: string,
 *   readJson: (path: string) => any,
 *   writePolicy: (policy: import('./coverage-policy.mjs').CoveragePolicy) => void,
 *   writeStepSummary: (markdown: string) => void,
 *   log: (line: string) => void,
 *   logError: (line: string) => void,
 *   matchGlob: (path: string, pattern: string) => boolean,
 *   repository: Omit<import('./exclusion-findings.mjs').ExclusionDeps, 'fileTotals' | 'lineFloors' | 'gatedLayers' | 'helperFiles'>,
 * }} GateDeps
 */

class BadInput extends Error {}

/**
 * @param {string[]} argv
 * @param {string} flag
 * @returns {string | undefined}
 */
function flagValue(argv, flag) {
  const index = argv.indexOf(flag)
  return index === -1 ? undefined : argv[index + 1]
}

/**
 * @param {string[]} argv
 * @param {number} index
 * @returns {boolean}
 */
function isFlagValue(argv, index) {
  return VALUE_FLAGS.includes(argv[index - 1])
}

/**
 * @param {string[]} argv
 * @returns {void}
 */
function rejectUnexpectedArguments(argv) {
  const unknown = argv.filter(
    (argument, index) =>
      argument.startsWith('--') &&
      !isFlagValue(argv, index) &&
      ![...VALUE_FLAGS, ...SWITCH_FLAGS].includes(argument),
  )
  if (unknown.length > 0) {
    throw new BadInput(`Unknown option: ${unknown.join(', ')}`)
  }
  const stray = argv.filter(
    (argument, index) => !argument.startsWith('--') && !isFlagValue(argv, index),
  )
  if (stray.length > 0) {
    throw new BadInput(`Unexpected argument: ${stray.join(', ')}`)
  }
}

/**
 * @param {string[]} argv
 * @returns {string[]}
 */
function gatedLayersOf(argv) {
  if (argv.includes('--all')) {
    return [...LAYERS]
  }
  const paths = flagValue(argv, '--layers')
  if (paths === undefined) {
    throw new BadInput('Pass --layers "<paths>" or --all.')
  }
  const names = paths
    .split(/\s+/)
    .filter((path) => path !== '')
    .map((path) => path.split('/')[0])
    .filter((name) => !EXTRA_TEST_DIRS.includes(name))
  const unknown = names.filter((name) => !LAYERS.includes(name))
  if (unknown.length > 0) {
    throw new BadInput(`Not a layer: ${unknown.join(', ')}`)
  }
  return names
}

/**
 * @param {GateDeps} deps
 * @param {string} path
 * @param {string} description
 * @returns {any}
 */
function readInput(deps, path, description) {
  try {
    return deps.readJson(path)
  } catch (error) {
    throw new BadInput(
      `Cannot read ${description} ${path}: ${error instanceof Error ? error.message : String(error)}`,
    )
  }
}

/**
 * @param {any} totals
 * @returns {boolean}
 */
function hasNumericTotals(totals) {
  return typeof totals?.covered === 'number' && typeof totals?.total === 'number'
}

/**
 * @param {unknown} summary
 * @param {string} summaryPath
 * @returns {void}
 */
function checkSummaryShape(summary, summaryPath) {
  if (typeof summary !== 'object' || summary === null || Array.isArray(summary)) {
    throw new BadInput(
      `The coverage summary ${summaryPath} must be a JSON object keyed by file path.`,
    )
  }
  for (const [path, entry] of Object.entries(summary)) {
    const missing = COVERAGE_METRICS.find((metric) => entry?.[metric] === undefined)
    if (missing !== undefined) {
      throw new BadInput(`The coverage summary entry ${path} has no ${missing} totals.`)
    }
    const malformed = COVERAGE_METRICS.find((metric) => !hasNumericTotals(entry[metric]))
    if (malformed !== undefined) {
      throw new BadInput(`The coverage summary entry ${path} has no numeric ${malformed} totals.`)
    }
  }
}

/**
 * @param {Record<string, Record<string, number>>} floors
 * @returns {Record<string, number>}
 */
function lineFloorsOf(floors) {
  return Object.fromEntries(
    Object.entries(floors)
      .filter(([, metrics]) => typeof metrics.lines === 'number')
      .map(([layer, metrics]) => [layer, metrics.lines]),
  )
}

/**
 * What the gate has decided and what it must say about it. Computing it only
 * reads through `deps`, so it can be rerun; `emit` is the one step that writes.
 *
 * @typedef {{
 *   lines: string[],
 *   markdown: string | undefined,
 *   headroomLines: string[],
 *   raisedPolicy: import('./coverage-policy.mjs').CoveragePolicy | undefined,
 *   failed: boolean,
 * }} Verdict
 */

/**
 * @param {string[]} argv
 * @param {GateDeps} deps
 * @returns {Verdict}
 */
function computeVerdict(argv, deps) {
  rejectUnexpectedArguments(argv)
  const summaryPath = flagValue(argv, '--summary')
  if (summaryPath === undefined) {
    throw new BadInput('Pass --summary <path>.')
  }
  const gatedLayers = gatedLayersOf(argv)
  if (gatedLayers.length === 0) {
    const lines = ['No layer gated: the --layers list names only directories outside the layers.']
    return { lines, markdown: undefined, headroomLines: [], raisedPolicy: undefined, failed: false }
  }
  const summary = readInput(deps, summaryPath, 'the coverage summary')
  checkSummaryShape(summary, summaryPath)
  const { policy, problems } = parseCoveragePolicy(readInput(deps, POLICY_PATH, 'the policy'))
  if (problems.length > 0) {
    throw new BadInput(`${POLICY_PATH} has problems:\n${problems.join('\n')}`)
  }
  const totals = layerTotals(summary, deps.root, policy)
  const result = floorFindings(totals, policy.floors, gatedLayers)
  const exclusions = exclusionFindings(policy.exclusions, {
    ...deps.repository,
    helperFiles: () =>
      helperFilesOf(deps.repository.sourceFiles(), policy.testHelperPatterns, deps.matchGlob),
    fileTotals: relativeEntries(summary, deps.root),
    lineFloors: lineFloorsOf(policy.floors),
    gatedLayers,
  })
  const raising = argv.includes('--write-floors')
  return {
    lines: [
      ...result.findings.map(describeReading),
      ...result.unmeasured.map((layer) => `${layer} has no coverage measurements`),
      ...exclusions.map(({ file, check, reason }) => `${file}: ${check}: ${reason}`),
    ],
    markdown: stepSummary(totals, policy.floors, gatedLayers),
    headroomLines: raising ? result.headroom.map(describeHeadroom) : [],
    raisedPolicy: raising ? { ...policy, floors: result.raisedFloors } : undefined,
    failed: result.findings.length + result.unmeasured.length + exclusions.length > 0,
  }
}

/**
 * @param {Verdict} verdict
 * @param {GateDeps} deps
 * @returns {number}
 */
function emit(verdict, deps) {
  verdict.lines.forEach((line) => deps.log(line))
  if (verdict.markdown !== undefined) {
    deps.writeStepSummary(verdict.markdown)
  }
  verdict.headroomLines.forEach((line) => deps.log(line))
  if (verdict.raisedPolicy !== undefined) {
    deps.writePolicy(verdict.raisedPolicy)
  }
  return verdict.failed ? EXIT_FINDINGS : EXIT_CLEAN
}

/**
 * @param {string[]} argv
 * @param {GateDeps} deps
 * @returns {number}
 */
export function runCoverageGate(argv, deps) {
  try {
    return emit(computeVerdict(argv, deps), deps)
  } catch (error) {
    if (!(error instanceof BadInput)) {
      throw error
    }
    deps.logError(error.message)
    return EXIT_BAD_INPUT
  }
}

// Run only when invoked directly, never when imported by a test.
const invokedPath = process.argv[1]
const isDirectInvocation =
  invokedPath !== undefined && fileURLToPath(import.meta.url) === invokedPath

if (isDirectInvocation) {
  const root = process.cwd()
  const texts = new Map()
  const readText = (path) => {
    if (!texts.has(path)) {
      texts.set(path, readFileSync(join(root, path), 'utf8'))
    }
    return texts.get(path)
  }
  // Scanned on first use, so bad input exits 2 before the repository is read.
  let sourceFiles, importers
  const listSources = () =>
    (sourceFiles ??= trackedSourcesOf(
      execFileSync('git', ['ls-files', '*.ts', '*.tsx'], { cwd: root, encoding: 'utf8' }).split(
        '\n',
      ),
    ))
  const indexImports = () =>
    (importers ??= importIndex(new Map(listSources().map((path) => [path, readText(path)]))))
  const loadedFacts = (facts) => {
    if (facts === undefined) {
      throw new ViteFactsNeeded()
    }
    return facts
  }
  const realDeps = (facts) => ({
    root,
    readJson: (path) => JSON.parse(readText(path)),
    writePolicy: (policy) =>
      writeFileSync(join(root, POLICY_PATH), `${JSON.stringify(policy, null, 2)}\n`),
    writeStepSummary: (markdown) =>
      process.env.GITHUB_STEP_SUMMARY === undefined
        ? process.stdout.write(`${markdown}\n`)
        : appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${markdown}\n`),
    log: (line) => process.stdout.write(`${line}\n`),
    logError: (line) => process.stderr.write(`${line}\n`),
    // node:path matchesGlob stands in until the owner approves picomatch as the one shared matcher.
    matchGlob: matchesGlob,
    repository: {
      exists: (path) => statSync(join(root, path), { throwIfNoEntry: false })?.isFile() === true,
      readText,
      buildInputs: () => loadedFacts(facts).buildInputs,
      setupFiles: () => loadedFacts(facts).setupFiles,
      importersOf: (file) => indexImports().get(file) ?? [],
      sourceFiles: listSources,
    },
  })
  class ViteConfigLoadFailure extends Error {}
  const loadViteFacts = async () => {
    try {
      const { loadConfigFromFile } = await import('vite')
      const loaded = await loadConfigFromFile({ command: 'build', mode: 'test' }, undefined, root)
      return viteFacts(loaded?.config ?? {}, root)
    } catch (error) {
      throw new ViteConfigLoadFailure(
        `Cannot load the Vite config: ${error instanceof Error ? error.message : String(error)}`,
      )
    }
  }
  try {
    process.exitCode = await runWithLazyViteFacts(process.argv.slice(2), runCoverageGate, {
      deps: realDeps,
      loadViteFacts,
    })
  } catch (error) {
    if (error instanceof ViteConfigLoadFailure) {
      console.error(error.message)
      process.exitCode = EXIT_BAD_INPUT
    } else {
      console.error(error)
      process.exitCode = EXIT_FINDINGS
    }
  }
}
