// scripts/coverage/layer-totals.mjs
//
// Pure helper that sums the unit coverage summary per layer. Keys of the
// summary are absolute file paths; files outside the root, outside the seven
// layers, matching a test helper pattern, or named by an exclusion are left
// out, so the totals describe the code the coverage policy gates. Glob
// matching uses a small local matcher because the path matcher built into
// Node 22 is still experimental and no matcher is a direct dependency. No
// filesystem access.

import { LAYERS } from '../ci/layers.mjs'

const METRICS = ['lines', 'statements', 'functions', 'branches']
const TOTAL_KEY = 'total'

/**
 * @typedef {{ covered: number, total: number }} Tally
 * @typedef {Record<string, Tally>} LayerTotals
 */

/**
 * @param {string} text
 * @returns {string}
 */
function escapeRegex(text) {
  return text.replace(/[.+^$()|[\]\\]/g, '\\$&')
}

/**
 * Translates `**`, `*`, `?` and `{a,b}` into a regular expression source.
 * @param {string} glob
 * @returns {string}
 */
function globSource(glob) {
  return escapeRegex(glob)
    .replace(/\*\*\//g, '\u0000')
    .replace(/\*\*/g, '\u0001')
    .replace(/\*/g, '[^/]*')
    .replace(/\?/g, '[^/]')
    .replace(/\{([^}]*)\}/g, (_match, choices) => `(?:${choices.split(',').join('|')})`)
    .replace(/\u0000/g, '(?:.*/)?')
    .replace(/\u0001/g, '.*')
}

/**
 * @param {string} glob
 * @returns {(file: string) => boolean}
 */
function globMatcher(glob) {
  const pattern = new RegExp(`^${globSource(glob)}$`)
  return (file) => pattern.test(file)
}

/**
 * @param {import('./coverage-policy.mjs').CoveragePolicy} policy
 * @returns {(file: string) => boolean}
 */
function isDropped(policy) {
  const matchers = [
    ...policy.testHelperPatterns,
    ...policy.exclusions.map((entry) => entry.file),
  ].map(globMatcher)
  return (file) => matchers.some((matches) => matches(file))
}

/**
 * @returns {Record<string, LayerTotals>}
 */
function emptyTotals() {
  return {}
}

/**
 * @param {LayerTotals | undefined} totals
 * @param {Record<string, { covered: number, total: number }>} fileMetrics
 * @returns {LayerTotals}
 */
function addFile(totals, fileMetrics) {
  const sum = totals ?? Object.fromEntries(METRICS.map((metric) => [metric, { covered: 0, total: 0 }]))
  for (const metric of METRICS) {
    sum[metric].covered += fileMetrics[metric].covered
    sum[metric].total += fileMetrics[metric].total
  }
  return sum
}

/**
 * Sums the per-file coverage summary per layer.
 * @param {Record<string, Record<string, { covered: number, total: number }>>} summary
 * @param {string} root absolute repository root
 * @param {import('./coverage-policy.mjs').CoveragePolicy} policy
 * @returns {Record<string, LayerTotals>}
 */
export function layerTotals(summary, root, policy) {
  const dropped = isDropped(policy)
  const prefix = `${root}/`
  const totals = emptyTotals()
  for (const [path, fileMetrics] of Object.entries(summary)) {
    if (path === TOTAL_KEY || !path.startsWith(prefix)) {
      continue
    }
    const relative = path.slice(prefix.length)
    const layer = relative.split('/')[0]
    if (LAYERS.includes(layer) && !dropped(relative)) {
      totals[layer] = addFile(totals[layer], fileMetrics)
    }
  }
  return totals
}
