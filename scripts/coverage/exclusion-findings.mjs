// scripts/coverage/exclusion-findings.mjs
//
// Pure helper that checks each coverage exclusion still earns its place (see
// the coverage policy kinds). Every finding carries a stable `check` code, the
// exclusion's position (null when no entry is involved), the file, and an
// English reason. All facts about the repository come in through `deps`, so
// there is no filesystem access here and no glob matching: the lists of build
// inputs, setup files, helper files, and source files are supplied by the
// caller.

import { layerOf } from '../ci/layers.mjs'

const GLOB_CHARACTERS = /[*?[\]{}!]/
const CLAIM_PATTERN = /coverage[- ]excluded/i
const BUILD_PAGE = 'index.html'

/**
 * @typedef {import('./coverage-policy.mjs').Exclusion} Exclusion
 * @typedef {{ index: number | null, file: string, check: string, reason: string }} Finding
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
 * }} ExclusionDeps
 */

/**
 * @param {number | null} index
 * @param {string} file
 * @param {string} check
 * @param {string} reason
 * @returns {Finding[]}
 */
function finding(index, file, check, reason) {
  return [{ index, file, check, reason }]
}

/**
 * @param {Exclusion} entry
 * @param {number} index
 * @param {ExclusionDeps} deps
 * @returns {Finding[]}
 */
function buildEntryFindings(entry, index, deps) {
  const page = deps.readText(BUILD_PAGE)
  const isInput = deps.buildInputs().includes(entry.file)
  const isScript = page.includes(`src="${entry.file}"`) || page.includes(`src="/${entry.file}"`)
  return isInput || isScript
    ? []
    : finding(index, entry.file, 'not-a-build-entry', 'The file is neither a build input nor a script of index.html.')
}

/**
 * @param {Exclusion} entry
 * @param {number} index
 * @param {ExclusionDeps} deps
 * @returns {Finding[]}
 */
function testSetupFindings(entry, index, deps) {
  return deps.setupFiles().includes(entry.file)
    ? []
    : finding(index, entry.file, 'not-a-setup-file', 'The file is not listed in the test setup files.')
}

/**
 * @param {Exclusion} entry
 * @param {number} index
 * @param {ExclusionDeps} deps
 * @returns {Finding[]}
 */
function unitTestFindings(entry, index, deps) {
  const testFile = entry.file.replace(/\.(tsx?)$/, '.test.$1')
  return deps.exists(testFile) ? finding(index, entry.file, 'has-unit-test', 'The file has a co-located unit test.') : []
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
  const percent = (lines.covered * 100) / lines.total
  return percent >= floor
    ? finding(index, entry.file, 'now-covered', 'Measured line coverage reaches the layer floor, so the exclusion is unneeded.')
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
  return lacksProof ? finding(index, entry.file, 'missing-proof', 'The proof spec does not exist.') : []
}

/**
 * @param {Exclusion} entry
 * @param {number} index
 * @param {ExclusionDeps} deps
 * @returns {Finding[]}
 */
function kindFindings(entry, index, deps) {
  if (entry.kind === 'build-entry') {
    return buildEntryFindings(entry, index, deps)
  }
  if (entry.kind === 'test-setup') {
    return testSetupFindings(entry, index, deps)
  }
  return [
    ...proofFindings(entry, index, deps),
    ...unitTestFindings(entry, index, deps),
    ...nowCoveredFindings(entry, index, deps),
  ]
}

/**
 * @param {Exclusion} entry
 * @param {number} index
 * @param {ExclusionDeps} deps
 * @returns {Finding[]}
 */
function entryFindings(entry, index, deps) {
  if (GLOB_CHARACTERS.test(entry.file)) {
    return finding(index, entry.file, 'glob-pattern', 'An exclusion names one file, not a glob pattern.')
  }
  if (!deps.exists(entry.file)) {
    return finding(index, entry.file, 'missing-file', 'The excluded file does not exist.')
  }
  return kindFindings(entry, index, deps)
}

/**
 * @param {ExclusionDeps} deps
 * @returns {Finding[]}
 */
function helperFindings(deps) {
  return deps.helperFiles().flatMap((file) =>
    deps.importersOf(file).length > 0
      ? finding(null, file, 'helper-in-product', 'A product file imports this test helper.')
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
  return deps
    .sourceFiles()
    .filter((file) => !listed.has(file) && CLAIM_PATTERN.test(deps.readText(file)))
    .flatMap((file) =>
      finding(null, file, 'unlisted-claim', 'A comment says the file is coverage-excluded but no exclusion lists it.'),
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
