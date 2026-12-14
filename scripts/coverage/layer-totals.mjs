// scripts/coverage/layer-totals.mjs
//
// Pure helper that sums the unit coverage summary per layer. Keys of the
// summary are absolute file paths; files outside the root, outside the seven
// layers, or whose repo-relative path equals an exclusion entry are left out,
// so the totals describe the code the coverage policy gates. There is no glob
// matcher here: a second matcher would disagree with the one Vitest uses, and
// Vitest already dropped the test helper files before it wrote the summary, so
// the helper patterns are not applied. A trailing slash on the root makes no
// difference. No filesystem access.

import { LAYERS } from '../ci/layers.mjs'
import { COVERAGE_METRICS } from './coverage-policy.mjs'

/**
 * @typedef {{ covered: number, total: number }} Tally
 * @typedef {Record<string, Tally>} LayerTotals
 */

/**
 * @param {LayerTotals | undefined} totals
 * @param {Record<string, { covered: number, total: number }>} fileMetrics
 * @returns {LayerTotals}
 */
function addFile(totals, fileMetrics) {
  const sum =
    totals ??
    Object.fromEntries(COVERAGE_METRICS.map((metric) => [metric, { covered: 0, total: 0 }]))
  for (const metric of COVERAGE_METRICS) {
    sum[metric].covered += fileMetrics[metric].covered
    sum[metric].total += fileMetrics[metric].total
  }
  return sum
}

/**
 * The summary entries of the files under the root, keyed by repo-relative path.
 * @template Entry
 * @param {Record<string, Entry>} summary
 * @param {string} root absolute repository root
 * @returns {Record<string, Entry>}
 */
export function relativeEntries(summary, root) {
  const prefix = `${root.replace(/\/+$/, '')}/`
  return Object.fromEntries(
    Object.entries(summary)
      .filter(([path]) => path.startsWith(prefix))
      .map(([path, entry]) => [path.slice(prefix.length), entry]),
  )
}

/**
 * Sums the per-file coverage summary per layer.
 * @param {Record<string, Record<string, { covered: number, total: number }>>} summary
 * @param {string} root absolute repository root
 * @param {import('./coverage-policy.mjs').CoveragePolicy} policy
 * @returns {Record<string, LayerTotals>}
 */
export function layerTotals(summary, root, policy) {
  const excluded = new Set(policy.exclusions.map((entry) => entry.file))
  const totals = {}
  for (const [relative, fileMetrics] of Object.entries(relativeEntries(summary, root))) {
    const layer = relative.split('/')[0]
    if (LAYERS.includes(layer) && !excluded.has(relative)) {
      totals[layer] = addFile(totals[layer], fileMetrics)
    }
  }
  return totals
}
