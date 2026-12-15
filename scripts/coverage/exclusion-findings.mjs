// scripts/coverage/exclusion-findings.mjs
//
// Pure helper that checks each coverage exclusion still earns its place (see
// the coverage policy kinds). Every finding carries a stable `check` code, the
// exclusion's position (null when no entry is involved), the file, and an
// English reason. All facts about the repository come in through `deps`, so
// there is no filesystem access here and no glob matching: the lists of build
// inputs, setup files, helper files, and source files are supplied by the
// caller. The module expects a policy already validated by `parseCoveragePolicy`.

import { layerOf } from '../ci/layers.mjs'
import { percentOf } from './floor-findings.mjs'

const GLOB_CHARACTERS = /[*?[\]{}!]/
const CLAIM_PATTERN = /coverage[- ]excluded/i
const BUILD_PAGE = 'index.html'
const UNIT_TEST_SUFFIXES = ['.test.ts', '.test.tsx', '.browser.test.ts']
const NON_PRODUCT_FILE = /\.(test|spec|stories)\.|^src\/setupTests\.ts$/

/**
 * @param {string} file
 * @returns {boolean}
 */
function isNonProductFile(file) {
  return NON_PRODUCT_FILE.test(file)
}

/**
 * @typedef {import('./coverage-policy.mjs').Exclusion} Exclusion
 * @typedef {{ index: number | null, file: string, check: string, reason: string }} Finding
 * Every path a dep returns or receives is repo-relative; a leading `./` on a
 * returned path is ignored.
 * @typedef {{
 *   exists: (path: string) => boolean,
 *   readText: (path: string) => string,
 *   buildInputs: () => string[],
 *   setupFiles: () => string[],
 *   importersOf: (file: string) => string[],
 *   helperFiles: () => string[],
 *   sourceFiles: () => string[],
 *   fileTotals: Record<string, { lines: { covered: number, total: number } }>,
 *   lineFloors: Record<string, number>,
 *   gatedLayers: string[],
 * }} ExclusionDeps
 */

/**
 * @param {string} path
 * @returns {string}
 */
function withoutDotSlash(path) {
  return path.replace(/^\.\//, '')
}

/**
 * @param {string[]} paths
 * @returns {string[]}
 */
function withoutDotSlashAll(paths) {
  return paths.map(withoutDotSlash)
}

/**
 * @param {Finding} finding
 * @returns {Finding[]}
 */
function oneFinding(finding) {
  return [finding]
}

/**
 * @param {Exclusion} entry
 * @param {number} index
 * @param {ExclusionDeps} deps
 * @returns {Finding[]}
 */
function buildEntryFindings(entry, index, deps) {
  const isInput = withoutDotSlashAll(deps.buildInputs()).includes(entry.file)
  const page = isInput ? '' : deps.readText(BUILD_PAGE)
  const isScript = page.includes(`src="${entry.file}"`) || page.includes(`src="/${entry.file}"`)
  return isInput || isScript
    ? []
    : oneFinding({
        index: index,
        file: entry.file,
        check: 'not-a-build-entry',
        reason: 'The file is neither a build input nor a script of index.html.',
      })
}

/**
 * @param {Exclusion} entry
 * @param {number} index
 * @param {ExclusionDeps} deps
 * @returns {Finding[]}
 */
function testSetupFindings(entry, index, deps) {
  return withoutDotSlashAll(deps.setupFiles()).includes(entry.file)
    ? []
    : oneFinding({
        index: index,
        file: entry.file,
        check: 'not-a-setup-file',
        reason: 'The file is not listed in the test setup files.',
      })
}

/**
 * @param {Exclusion} entry
 * @param {number} index
 * @param {ExclusionDeps} deps
 * @returns {Finding[]}
 */
function unitTestFindings(entry, index, deps) {
  const base = entry.file.replace(/\.tsx?$/, '')
  const hasTest = UNIT_TEST_SUFFIXES.some((suffix) => deps.exists(`${base}${suffix}`))
  return hasTest
    ? oneFinding({
        index: index,
        file: entry.file,
        check: 'has-unit-test',
        reason: 'The file has a co-located unit test.',
      })
    : []
}

/**
 * @param {Exclusion} entry
 * @param {number} index
 * @param {ExclusionDeps} deps
 * @returns {Finding[]}
 */
function nowCoveredFindings(entry, index, deps) {
  const lines = deps.fileTotals[entry.file]?.lines
  const floor = deps.lineFloors[layerOf(entry.file) ?? '']
  if (lines === undefined || floor === undefined || lines.total === 0) {
    return []
  }
  return percentOf(lines) >= floor
    ? oneFinding({
        index: index,
        file: entry.file,
        check: 'now-covered',
        reason: 'Measured line coverage reaches the layer floor, so the exclusion is unneeded.',
      })
    : []
}

/**
 * @param {Exclusion} entry
 * @param {number} index
 * @param {ExclusionDeps} deps
 * @returns {Finding[]}
 */
function unmeasuredFindings(entry, index, deps) {
  const layer = layerOf(entry.file) ?? ''
  const isGated = deps.gatedLayers.includes(layer)
  const isMeasured =
    deps.fileTotals[entry.file] !== undefined && deps.lineFloors[layer] !== undefined
  return isGated && !isMeasured
    ? oneFinding({
        index: index,
        file: entry.file,
        check: 'unmeasured',
        reason: 'The file sits in a gated layer but has no coverage totals or no line floor.',
      })
    : []
}

/**
 * @param {Exclusion} entry
 * @param {number} index
 * @param {ExclusionDeps} deps
 * @returns {Finding[]}
 */
function proofFindings(entry, index, deps) {
  const lacksProof = entry.kind === 'e2e-only' && !deps.exists(entry.proof ?? '')
  return lacksProof
    ? oneFinding({
        index: index,
        file: entry.file,
        check: 'missing-proof',
        reason: 'The proof spec does not exist.',
      })
    : []
}

/**
 * @param {Exclusion} entry
 * @param {number} index
 * @param {ExclusionDeps} deps
 * @returns {Finding[]}
 */
function kindFindings(entry, index, deps) {
  switch (entry.kind) {
    case 'build-entry':
      return buildEntryFindings(entry, index, deps)
    case 'test-setup':
      return testSetupFindings(entry, index, deps)
    case 'e2e-only':
    case 'awaiting-tests':
      return [
        ...proofFindings(entry, index, deps),
        ...unitTestFindings(entry, index, deps),
        ...unmeasuredFindings(entry, index, deps),
        ...nowCoveredFindings(entry, index, deps),
      ]
    default:
      return oneFinding({
        index: index,
        file: entry.file,
        check: 'unknown-kind',
        reason: 'The exclusion kind is not one of the known kinds.',
      })
  }
}

/**
 * @param {Exclusion} entry
 * @param {number} index
 * @param {ExclusionDeps} deps
 * @returns {Finding[]}
 */
function entryFindings(entry, index, deps) {
  if (GLOB_CHARACTERS.test(entry.file)) {
    return oneFinding({
      index: index,
      file: entry.file,
      check: 'glob-pattern',
      reason: 'An exclusion names one file, not a glob pattern.',
    })
  }
  if (!deps.exists(entry.file)) {
    return oneFinding({
      index: index,
      file: entry.file,
      check: 'missing-file',
      reason: 'The excluded file does not exist.',
    })
  }
  return kindFindings(entry, index, deps)
}

/**
 * @param {string} file
 * @param {string[]} helpers
 * @param {ExclusionDeps} deps
 * @returns {string[]}
 */
function productImporters(file, helpers, deps) {
  return withoutDotSlashAll(deps.importersOf(file)).filter(
    (importer) => !isNonProductFile(importer) && !helpers.includes(importer),
  )
}

/**
 * @param {ExclusionDeps} deps
 * @returns {Finding[]}
 */
function helperFindings(deps) {
  const helpers = withoutDotSlashAll(deps.helperFiles())
  return helpers.flatMap((file) =>
    productImporters(file, helpers, deps).length > 0
      ? oneFinding({
          index: null,
          file: file,
          check: 'helper-in-product',
          reason: 'A product file imports this test helper.',
        })
      : [],
  )
}

/**
 * @param {Exclusion[]} exclusions
 * @param {ExclusionDeps} deps
 * @returns {Finding[]}
 */
function claimFindings(exclusions, deps) {
  const listed = new Set(exclusions.map((entry) => entry.file))
  return withoutDotSlashAll(deps.sourceFiles())
    .filter(
      (file) =>
        !isNonProductFile(file) && !listed.has(file) && CLAIM_PATTERN.test(deps.readText(file)),
    )
    .flatMap((file) =>
      oneFinding({
        index: null,
        file: file,
        check: 'unlisted-claim',
        reason: 'A comment says the file is coverage-excluded but no exclusion lists it.',
      }),
    )
}

/**
 * @param {Exclusion[]} exclusions
 * @param {ExclusionDeps} deps
 * @returns {Finding[]}
 */
export function exclusionFindings(exclusions, deps) {
  return [
    ...exclusions.flatMap((entry, index) => entryFindings(entry, index, deps)),
    ...helperFindings(deps),
    ...claimFindings(exclusions, deps),
  ]
}
