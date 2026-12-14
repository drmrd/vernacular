// scripts/coverage/gate-report.mjs
//
// Pure formatters for the unit coverage gate's output: the log line for each
// floor reading and the step-summary table of the gated layers. No filesystem
// access.

import { COVERAGE_METRICS, POLICY_PATH } from './coverage-policy.mjs'
import { isMeasured, percentOf } from './floor-findings.mjs'

const DECIMALS = 2

/**
 * @param {import('./floor-findings.mjs').Reading} reading
 * @returns {string}
 */
export function describeReading({ layer, metric, actual, floor }) {
  const percent = actual.toFixed(DECIMALS)
  return floor === null
    ? `${layer} ${metric} is ${percent} percent and has no floor in ${POLICY_PATH}`
    : `${layer} ${metric} is ${percent} percent, below the floor of ${floor}`
}

/**
 * @param {import('./floor-findings.mjs').Reading} reading
 * @returns {string}
 */
export function describeHeadroom({ layer, metric, actual, floor }) {
  return `${layer} ${metric} is ${actual.toFixed(DECIMALS)} percent, ${(actual - Number(floor)).toFixed(DECIMALS)} points above the floor of ${floor}`
}

/**
 * @param {Record<string, Record<string, { covered: number, total: number }>>} totals
 * @param {Record<string, Record<string, number>>} floors
 * @param {string[]} gatedLayers
 * @returns {string}
 */
export function stepSummary(totals, floors, gatedLayers) {
  const rows = gatedLayers
    .filter((layer) => isMeasured(totals, layer))
    .flatMap((layer) =>
      COVERAGE_METRICS.map((metric) => {
        const actual = percentOf(totals[layer][metric])
        const floor = floors[layer]?.[metric]
        const headroom = floor === undefined ? 'n/a' : (actual - floor).toFixed(DECIMALS)
        return `| ${layer} | ${metric} | ${actual.toFixed(DECIMALS)} | ${floor ?? 'none'} | ${headroom} |`
      }),
    )
  return [
    '| Layer | Metric | Percent | Floor | Headroom |',
    '| --- | --- | --- | --- | --- |',
    ...rows,
  ].join('\n')
}
