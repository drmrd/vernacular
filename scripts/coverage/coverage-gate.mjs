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
import { COVERAGE_METRICS, parseCoveragePolicy } from './coverage-policy.mjs'
import { exclusionFindings } from './exclusion-findings.mjs'
import { floorFindings, percentOf } from './floor-findings.mjs'
import { layerTotals, relativeEntries } from './layer-totals.mjs'
import { helperFilesOf, importIndex, trackedSourcesOf, viteFacts } from './repository-facts.mjs'

const POLICY_PATH = 'coverage-policy.json'
const VALUE_FLAGS = ['--summary', '--layers']
const SWITCH_FLAGS = ['--all', '--write-floors']
const DECIMALS = 2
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
 *   repository: Omit<import('./exclusion-findings.mjs').ExclusionDeps, 'fileTotals' | 'lineFloors' | 'gatedLayers'>,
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
 * @returns {void}
 */
function rejectUnknownOptions(argv) {
  const unknown = argv.filter(
    (argument, index) =>
      argument.startsWith('--') &&
      !VALUE_FLAGS.includes(argv[index - 1]) &&
      ![...VALUE_FLAGS, ...SWITCH_FLAGS].includes(argument),
  )
  if (unknown.length > 0) {
    throw new BadInput(`Unknown option: ${unknown.join(', ')}`)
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
    throw new BadInput(`Cannot read ${description} ${path}: ${error instanceof Error ? error.message : String(error)}`)
  }
}

/**
 * @param {unknown} summary
 * @param {string} summaryPath
 * @returns {void}
 */
function checkSummaryShape(summary, summaryPath) {
  if (typeof summary !== 'object' || summary === null || Array.isArray(summary)) {
    throw new BadInput(`The coverage summary ${summaryPath} must be a JSON object keyed by file path.`)
  }
  for (const [path, entry] of Object.entries(summary)) {
    const missing = COVERAGE_METRICS.find((metric) => entry?.[metric] === undefined)
    if (missing !== undefined) {
      throw new BadInput(`The coverage summary entry ${path} has no ${missing} totals.`)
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
 * @param {import('./floor-findings.mjs').Reading} reading
 * @returns {string}
 */
function describeReading({ layer, metric, actual, floor }) {
  const percent = actual.toFixed(DECIMALS)
  return floor === null
    ? `${layer} ${metric} is ${percent} percent and has no floor in ${POLICY_PATH}`
    : `${layer} ${metric} is ${percent} percent, below the floor of ${floor}`
}

/**
 * @param {import('./floor-findings.mjs').Reading} reading
 * @returns {string}
 */
function describeHeadroom({ layer, metric, actual, floor }) {
  return `${layer} ${metric} is ${actual.toFixed(DECIMALS)} percent, ${(actual - Number(floor)).toFixed(DECIMALS)} points above the floor of ${floor}`
}

/**
 * @param {Record<string, Record<string, { covered: number, total: number }>>} totals
 * @param {Record<string, Record<string, number>>} floors
 * @param {string[]} gatedLayers
 * @returns {string}
 */
function stepSummary(totals, floors, gatedLayers) {
  const rows = gatedLayers
    .filter((layer) => totals[layer] !== undefined)
    .flatMap((layer) =>
      COVERAGE_METRICS.map((metric) => {
        const actual = percentOf(totals[layer][metric])
        const floor = floors[layer]?.[metric]
        const headroom = floor === undefined ? 'n/a' : (actual - floor).toFixed(DECIMALS)
        return `| ${layer} | ${metric} | ${actual.toFixed(DECIMALS)} | ${floor ?? 'none'} | ${headroom} |`
      }),
    )
  return ['| Layer | Metric | Percent | Floor | Headroom |', '| --- | --- | --- | --- | --- |', ...rows].join('\n')
}

/**
 * @param {string[]} argv
 * @param {GateDeps} deps
 * @returns {number}
 */
function evaluate(argv, deps) {
  rejectUnknownOptions(argv)
  const summaryPath = flagValue(argv, '--summary')
  if (summaryPath === undefined) {
    throw new BadInput('Pass --summary <path>.')
  }
  const gatedLayers = gatedLayersOf(argv)
  if (gatedLayers.length === 0) {
    deps.log('No layer gated: the --layers list names only directories outside the layers.')
    return EXIT_CLEAN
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
    fileTotals: relativeEntries(summary, deps.root),
    lineFloors: lineFloorsOf(policy.floors),
    gatedLayers,
  })
  result.findings.forEach((reading) => deps.log(describeReading(reading)))
  result.unmeasured.forEach((layer) => deps.log(`${layer} has no coverage measurements`))
  exclusions.forEach(({ file, check, reason }) => deps.log(`${file}: ${check}: ${reason}`))
  deps.writeStepSummary(stepSummary(totals, policy.floors, gatedLayers))
  if (argv.includes('--write-floors')) {
    result.headroom.forEach((reading) => deps.log(describeHeadroom(reading)))
    deps.writePolicy({ ...policy, floors: result.raisedFloors })
  }
  const failed = result.findings.length + result.unmeasured.length + exclusions.length > 0
  return failed ? EXIT_FINDINGS : EXIT_CLEAN
}

/**
 * @param {string[]} argv
 * @param {GateDeps} deps
 * @returns {number}
 */
export function runCoverageGate(argv, deps) {
  try {
    return evaluate(argv, deps)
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
const isDirectInvocation = invokedPath !== undefined && fileURLToPath(import.meta.url) === invokedPath

if (isDirectInvocation) {
  const root = process.cwd()
  const readText = (path) => readFileSync(join(root, path), 'utf8')
  // Scanned on first use, so bad input exits 2 before the repository is read.
  let sourceFiles, importers
  const listSources = () =>
    (sourceFiles ??= trackedSourcesOf(execFileSync('git', ['ls-files', '*.ts', '*.tsx', '*.mjs'], { cwd: root, encoding: 'utf8' }).split('\n')))
  const indexImports = () => (importers ??= importIndex(new Map(listSources().map((path) => [path, readText(path)]))))
  const { loadConfigFromFile } = await import('vite')
  const loaded = await loadConfigFromFile({ command: 'build', mode: 'test' }, undefined, root)
  const { buildInputs, setupFiles } = viteFacts(loaded?.config ?? {}, root)
  process.exitCode = runCoverageGate(process.argv.slice(2), {
    root,
    readJson: (path) => JSON.parse(readText(path)),
    writePolicy: (policy) => writeFileSync(join(root, POLICY_PATH), `${JSON.stringify(policy, null, 2)}\n`),
    writeStepSummary: (markdown) =>
      process.env.GITHUB_STEP_SUMMARY === undefined
        ? process.stdout.write(`${markdown}\n`)
        : appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${markdown}\n`),
    log: (line) => process.stdout.write(`${line}\n`),
    logError: (line) => process.stderr.write(`${line}\n`),
    repository: {
      exists: (path) => statSync(join(root, path), { throwIfNoEntry: false })?.isFile() === true,
      readText,
      buildInputs: () => buildInputs,
      setupFiles: () => setupFiles,
      importersOf: (file) => indexImports().get(file) ?? [],
      // node:path matchesGlob stands in until the owner approves picomatch as the one shared matcher.
      helperFiles: () =>
        helperFilesOf(listSources(), parseCoveragePolicy(JSON.parse(readText(POLICY_PATH))).policy.testHelperPatterns, matchesGlob),
      sourceFiles: listSources,
    },
  })
}
