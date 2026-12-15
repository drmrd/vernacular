import { describe, expect, it } from 'vitest'
import { floorFindings } from './floor-findings.mjs'

const METRICS = ['lines', 'statements', 'functions', 'branches']

function tally(percent) {
  return { covered: Math.round(percent * 10), total: 1000 }
}

function totalsAt(percentByMetric) {
  return Object.fromEntries(METRICS.map((metric) => [metric, tally(percentByMetric[metric])]))
}

function evenly(percent) {
  return totalsAt({ lines: percent, statements: percent, functions: percent, branches: percent })
}

function floorsAt(value) {
  return Object.fromEntries(METRICS.map((metric) => [metric, value]))
}

describe('floorFindings', () => {
  it('returns findings, headroom, and raisedFloors, all empty when nothing is gated', () => {
    expect(floorFindings({}, {}, [])).toEqual({
      findings: [],
      headroom: [],
      raisedFloors: {},
      unmeasured: [],
    })
  })

  it('reports a finding naming the layer, metric, actual percent, and floor for each metric below its floor', () => {
    const totals = { core: totalsAt({ lines: 94, statements: 99, functions: 99, branches: 80 }) }
    const floors = { core: floorsAt(95) }

    const { findings } = floorFindings(totals, floors, ['core'])

    expect(findings).toEqual([
      { layer: 'core', metric: 'lines', actual: 94, floor: 95 },
      { layer: 'core', metric: 'branches', actual: 80, floor: 95 },
    ])
  })

  it('computes the actual percent as covered over total times 100', () => {
    const totals = { core: { ...evenly(100), lines: { covered: 1, total: 4 } } }

    const { findings } = floorFindings(totals, { core: floorsAt(30) }, ['core'])

    expect(findings).toEqual([{ layer: 'core', metric: 'lines', actual: 25, floor: 30 }])
  })

  it('reports no finding for a metric exactly at its floor or above it', () => {
    const totals = { core: evenly(95), editor: evenly(99) }
    const floors = { core: floorsAt(95), editor: floorsAt(95) }

    const { findings } = floorFindings(totals, floors, ['core', 'editor'])

    expect(findings).toEqual([])
  })

  it('skips layers that are not gated even when they are below their floors', () => {
    const totals = { core: evenly(10), editor: evenly(10) }
    const floors = { core: floorsAt(95), editor: floorsAt(95) }

    const { findings, headroom, raisedFloors } = floorFindings(totals, floors, ['core'])

    expect(findings.map((finding) => finding.layer)).toEqual(['core', 'core', 'core', 'core'])
    expect(headroom).toEqual([])
    expect(raisedFloors.editor).toEqual(floorsAt(95))
  })

  it('skips a gated layer that is absent from the totals', () => {
    const result = floorFindings({}, { core: floorsAt(95) }, ['core'])

    expect(result.findings).toEqual([])
    expect(result.unmeasured).toEqual(['core'])
  })

  it('skips a gated layer whose total line count is 0', () => {
    const totals = { core: { ...evenly(0), lines: { covered: 0, total: 0 } } }

    const result = floorFindings(totals, { core: floorsAt(95) }, ['core'])

    expect(result.findings).toEqual([])
    expect(result.headroom).toEqual([])
    expect(result.unmeasured).toEqual(['core'])
  })

  it('lists no unmeasured layers when every gated layer has lines to measure', () => {
    const { unmeasured } = floorFindings({ core: evenly(95) }, { core: floorsAt(95) }, ['core'])

    expect(unmeasured).toEqual([])
  })

  it('lists unmeasured layers in the order of the gated layers', () => {
    const totals = {
      engine: { ...evenly(0), lines: { covered: 0, total: 0 } },
      editor: evenly(95),
    }

    const { unmeasured } = floorFindings(totals, {}, ['engine', 'editor', 'core'])

    expect(unmeasured).toEqual(['engine', 'core'])
  })

  it('computes an exact percent so 57 covered of 100 meets a floor of 57', () => {
    const totals = { core: { ...evenly(100), lines: { covered: 57, total: 100 } } }

    const { findings, raisedFloors } = floorFindings(totals, { core: floorsAt(57) }, ['core'])

    expect(findings).toEqual([])
    expect(raisedFloors.core.lines).toBe(57)
  })

  it('counts a metric with nothing to measure as fully covered, so it is no finding', () => {
    const totals = { core: { ...evenly(95), branches: { covered: 0, total: 0 } } }

    const { findings } = floorFindings(totals, { core: floorsAt(95) }, ['core'])

    expect(findings).toEqual([])
  })

  it('keeps the floor of a metric with nothing to measure unchanged in raisedFloors', () => {
    const totals = { core: { ...evenly(95), branches: { covered: 0, total: 0 } } }

    const { raisedFloors } = floorFindings(totals, { core: floorsAt(50) }, ['core'])

    expect(raisedFloors.core.branches).toBe(50)
  })

  it('suggests the whole-point actual as the floor for a gated layer that has no floor yet', () => {
    const { raisedFloors } = floorFindings({ engine: evenly(91.5) }, {}, ['engine'])

    expect(raisedFloors).toEqual({ engine: floorsAt(91) })
  })

  it('leaves an ungated layer with no floors entry out of raisedFloors', () => {
    const totals = { core: evenly(90), editor: evenly(90) }

    const { raisedFloors } = floorFindings(totals, { core: floorsAt(50) }, ['core'])

    expect(Object.keys(raisedFloors)).toEqual(['core'])
  })

  it('reports each metric of a gated layer with no floors entry as a finding with a null floor', () => {
    const totals = { engine: evenly(90) }

    const { findings } = floorFindings(totals, {}, ['engine'])

    expect(findings).toEqual(
      METRICS.map((metric) => ({ layer: 'engine', metric, actual: 90, floor: null })),
    )
  })

  it('reports a metric missing from a gated layer floors as a finding with a null floor', () => {
    const totals = { core: evenly(90) }
    const partialFloors = { lines: 50, statements: 50, functions: 50 }

    const { findings } = floorFindings(totals, { core: partialFloors }, ['core'])

    expect(findings).toEqual([{ layer: 'core', metric: 'branches', actual: 90, floor: null }])
  })

  it('lists headroom for each metric that beats its floor by 1 point or more', () => {
    const totals = { core: totalsAt({ lines: 96, statements: 95.5, functions: 99, branches: 95 }) }

    const { findings, headroom } = floorFindings(totals, { core: floorsAt(95) }, ['core'])

    expect(findings).toEqual([])
    expect(headroom).toEqual([
      { layer: 'core', metric: 'lines', actual: 96, floor: 95 },
      { layer: 'core', metric: 'functions', actual: 99, floor: 95 },
    ])
  })

  it('suggests raised floors rounded down to a whole point for metrics that beat their floors', () => {
    const totals = {
      core: totalsAt({ lines: 98.7, statements: 95, functions: 99, branches: 95.9 }),
    }

    const { raisedFloors } = floorFindings(totals, { core: floorsAt(95) }, ['core'])

    expect(raisedFloors).toEqual({
      core: { lines: 98, statements: 95, functions: 99, branches: 95 },
    })
  })

  it('never lowers a floor in raisedFloors, even when the metric is below it', () => {
    const totals = { core: evenly(80), editor: evenly(97) }
    const floors = { core: floorsAt(95), editor: floorsAt(90) }

    const { raisedFloors } = floorFindings(totals, floors, ['core', 'editor'])

    expect(raisedFloors).toEqual({ core: floorsAt(95), editor: floorsAt(97) })
  })
})
