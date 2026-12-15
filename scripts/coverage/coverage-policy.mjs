// scripts/coverage/coverage-policy.mjs
//
// Pure helpers for the coverage policy (`coverage-policy.json`): validate its
// shape (the input is untrusted JSON, so a malformed policy yields problems and
// never throws) and derive the coverage exclude globs from it. No filesystem
// access.

import { LAYERS } from '../ci/layers.mjs'
import { SOURCE_ROOTS } from './repository-facts.mjs'

export const POLICY_PATH = 'coverage-policy.json'
const MAX_PERCENT = 100
export const COVERAGE_METRICS = ['lines', 'statements', 'functions', 'branches']
const EXCLUSION_KINDS = ['build-entry', 'test-setup', 'e2e-only', 'awaiting-tests']
const TEST_AND_STORY_GLOBS = ['**/*.test.{ts,tsx}', '**/*.stories.tsx']
const WILDCARD_CHARACTERS = /[*?{[]/

/**
 * @typedef {{ file: string, kind: string, reason: string, proof?: string, issue?: number }} Exclusion
 * @typedef {{
 *   floors: Record<string, Record<string, number>>,
 *   testHelperPatterns: string[],
 *   exclusions: Exclusion[],
 * }} CoveragePolicy
 */

/**
 * @param {unknown} value
 * @returns {boolean}
 */
function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * @param {unknown} value
 * @returns {boolean}
 */
function isBlank(value) {
  return typeof value !== 'string' || value.trim() === ''
}

/**
 * @param {Exclusion} entry
 * @returns {string[]}
 */
function kindProblems(entry) {
  if (entry.kind === 'e2e-only' && isBlank(entry.proof)) {
    return [`${entry.file}: an e2e-only exclusion needs a proof spec path`]
  }
  if (entry.kind === 'awaiting-tests' && !Number.isInteger(entry.issue)) {
    return [`${entry.file}: an awaiting-tests exclusion needs an issue number`]
  }
  if (entry.kind === 'awaiting-tests' && entry.issue <= 0) {
    return [`${entry.file}: an awaiting-tests exclusion needs a positive issue number`]
  }
  return []
}

/**
 * @param {Exclusion[]} exclusions
 * @param {number} index
 * @returns {string[]}
 */
function duplicateProblems(exclusions, index) {
  const { file } = exclusions[index]
  const isRepeat = exclusions.findIndex((entry) => entry.file === file) < index
  return isRepeat ? [`${file}: duplicate exclusion`] : []
}

/**
 * @param {Exclusion} entry
 * @returns {string[]}
 */
function exclusionProblems(entry) {
  const problems = []
  if (isBlank(entry.reason)) {
    problems.push(`${entry.file}: reason is empty`)
  }
  if (!EXCLUSION_KINDS.includes(entry.kind)) {
    problems.push(`${entry.file}: unknown kind ${entry.kind}`)
    return problems
  }
  return [...problems, ...kindProblems(entry)]
}

/**
 * @param {unknown} value
 * @returns {boolean}
 */
function isPercent(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= MAX_PERCENT
}

/**
 * @param {Record<string, Record<string, number>>} floors
 * @returns {string[]}
 */
function floorProblems(floors) {
  return Object.entries(floors).flatMap(([layer, metrics]) => {
    if (!LAYERS.includes(layer)) {
      return [`floors: ${layer} is not a layer`]
    }
    if (!isRecord(metrics)) {
      return [`floors: ${layer} must be an object of floor values`]
    }
    return Object.entries(metrics).flatMap(([metric, value]) => {
      if (!COVERAGE_METRICS.includes(metric)) {
        return [`${layer}: unknown metric ${metric}`]
      }
      return isPercent(value)
        ? []
        : [
            `floors: ${layer} ${metric} is ${String(value)}, not a number between 0 and ${MAX_PERCENT}`,
          ]
    })
  })
}

/**
 * @param {string[]} patterns
 * @returns {string[]}
 */
function patternProblems(patterns) {
  return patterns.flatMap((pattern, index) => {
    if (isBlank(pattern)) {
      return [`testHelperPatterns[${index}]: must be a non-blank string`]
    }
    const firstSegment = pattern.split('/')[0]
    return WILDCARD_CHARACTERS.test(firstSegment) || SOURCE_ROOTS.includes(firstSegment)
      ? []
      : [`testHelperPatterns[${index}]: must point into a layer or src: ${pattern}`]
  })
}

/**
 * @param {unknown} raw
 * @returns {string[]}
 */
function shapeProblems(raw) {
  if (!isRecord(raw)) {
    return ['policy: must be an object']
  }
  const problems = []
  if (!isRecord(raw.floors)) {
    problems.push('floors: must be an object')
  }
  for (const field of ['exclusions', 'testHelperPatterns']) {
    if (!Array.isArray(raw[field])) {
      problems.push(`${field}: must be a list`)
    }
  }
  return problems
}

/**
 * @param {unknown} entry
 * @returns {boolean}
 */
function hasFile(entry) {
  return isRecord(entry) && !isBlank(entry.file)
}

/**
 * @param {Exclusion[]} exclusions
 * @returns {string[]}
 */
function allExclusionProblems(exclusions) {
  const named = exclusions.filter(hasFile)
  return [
    ...exclusions.flatMap((entry, index) =>
      hasFile(entry) ? [] : [`exclusions[${index}]: file is missing or blank`],
    ),
    ...named.flatMap((entry, index) => {
      const duplicates = duplicateProblems(named, index)
      return duplicates.length > 0 ? duplicates : exclusionProblems(entry)
    }),
  ]
}

/**
 * Validates untrusted policy JSON. Returns every problem found and never throws.
 * `policy` is a valid CoveragePolicy only when `problems` is empty; callers
 * must check `problems` before they use it.
 * @param {unknown} raw
 * @returns {{ policy: CoveragePolicy, problems: string[] }}
 */
export function parseCoveragePolicy(raw) {
  // Unchecked cast: the shape is verified below, and only an empty `problems` vouches for it.
  const policy = /** @type {CoveragePolicy} */ (raw)
  const malformed = shapeProblems(raw)
  if (malformed.length > 0) {
    return { policy, problems: malformed }
  }
  return {
    policy,
    problems: [
      ...floorProblems(policy.floors),
      ...patternProblems(policy.testHelperPatterns),
      ...allExclusionProblems(policy.exclusions),
    ],
  }
}

/**
 * @param {CoveragePolicy} policy
 * @returns {string[]}
 */
export function excludeGlobs(policy) {
  return [...unmeasuredGlobs(policy), ...policy.exclusions.map((entry) => entry.file)]
}

/**
 * The globs of test, story, and helper files, which are never measured.
 * @param {CoveragePolicy} policy
 * @returns {string[]}
 */
export function unmeasuredGlobs(policy) {
  return [...TEST_AND_STORY_GLOBS, ...policy.testHelperPatterns]
}
