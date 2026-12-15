// scripts/coverage/floor-findings.mjs
//
// Pure helper that compares per-layer unit coverage with the policy floors. It
// reports every gated metric below its floor (a missing floor counts as a
// finding with a null floor), every gated metric at least one point above its
// floor, the floors raised to the whole-percent actuals, and the gated layers
// that were skipped because nothing measured them. A floor is never lowered,
// and layers outside the gated list keep their floors. A metric with nothing to
// cover counts as fully covered but leaves its floor alone. No filesystem
// access.

import { COVERAGE_METRICS } from './coverage-policy.mjs'

const HEADROOM_POINTS = 1
const PERCENT = 100

/**
 * @typedef {{ layer: string, metric: string, actual: number, floor: number | null }} Reading
 */

/**
 * @param {{ covered: number, total: number }} tally
 * @returns {number}
 */
export function percentOf(tally) {
  return tally.total === 0 ? PERCENT : (tally.covered * PERCENT) / tally.total
}

/**
 * @param {Record<string, Record<string, { covered: number, total: number }>>} totals
 * @param {string} layer
 * @returns {boolean}
 */
export function isMeasured(totals, layer) {
  return totals[layer] !== undefined && totals[layer].lines.total !== 0
}

/**
 * @param {Record<string, Record<string, { covered: number, total: number }>>} totals
 * @param {Record<string, Record<string, number>>} floors
 * @param {string[]} gatedLayers
 * @returns {Reading[]}
 */
function readings(totals, floors, gatedLayers) {
  return gatedLayers
    .filter((layer) => isMeasured(totals, layer))
    .flatMap((layer) =>
      COVERAGE_METRICS.map((metric) => ({
        layer,
        metric,
        actual: percentOf(totals[layer][metric]),
        floor: floors[layer]?.[metric] ?? null,
      })),
    )
}

/**
 * @param {Record<string, Record<string, number>>} floors
 * @param {Reading[]} measured
 * @param {Record<string, Record<string, { covered: number, total: number }>>} totals
 * @returns {Record<string, Record<string, number>>}
 */
function raise(floors, measured, totals) {
  const raised = structuredClone(floors)
  for (const { layer, metric, actual, floor } of measured) {
    if (totals[layer][metric].total === 0) continue
    raised[layer] ??= {}
    raised[layer][metric] = Math.max(floor ?? 0, Math.floor(actual))
  }
  return raised
}

/**
 * @param {Record<string, Record<string, { covered: number, total: number }>>} totals
 * @param {Record<string, Record<string, number>>} floors
 * @param {string[]} gatedLayers
 * @returns {{ findings: Reading[], headroom: Reading[], raisedFloors: Record<string, Record<string, number>>, unmeasured: string[] }}
 */
export function floorFindings(totals, floors, gatedLayers) {
  const measured = readings(totals, floors, gatedLayers)
  return {
    findings: measured.filter(({ actual, floor }) => floor === null || actual < floor),
    headroom: measured.filter(
      ({ actual, floor }) => floor !== null && actual - floor >= HEADROOM_POINTS,
    ),
    raisedFloors: raise(floors, measured, totals),
    unmeasured: gatedLayers.filter((layer) => !isMeasured(totals, layer)),
  }
}
