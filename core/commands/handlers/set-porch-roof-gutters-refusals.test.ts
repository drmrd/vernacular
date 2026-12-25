import { describe, expect, it } from 'vitest'
import type { RoofGutter } from '../../model/roof'
import { PORCH_GUTTER, withStoredValues } from '../../porch/porch-gutter-samples-test-support'
import { entryBayPorch } from '../../porch/porch-inside-corner-samples-test-support'
import { samplePorch } from '../../porch/porch-samples-test-support'
import { refusalOf } from './porch-commands-test-support'
import { houseWithPorch, setGutters } from './set-porch-roof-gutters-test-support'

const FRONT_EAST = 'front-east'
const NOTHING_TO_SET = 'A set-porch-roof-gutters command needs a roof side'
const noSide = (edgeId: string) => `Porch porch-sample has no roof side ${edgeId}`

/** The sample porch with a gable at its east end, so one side cannot take a gutter. */
function porchWithEastGable() {
  return withStoredValues(samplePorch(), ['east'], { roofEdge: 'gable' })
}

interface Refusal {
  label: string
  gutters: Record<string, RoofGutter | null>
  rule: string
  message?: string
}

const REFUSALS: Refusal[] = [
  {
    label: 'an empty record',
    gutters: {},
    rule: 'porch/roof-gutters-empty',
    message: NOTHING_TO_SET,
  },
  {
    label: 'an attached edge',
    gutters: { north: PORCH_GUTTER },
    rule: 'porch/no-such-roof-side',
    message: noSide('north'),
  },
  {
    label: 'an unknown id beside a side of the porch',
    gutters: { south: PORCH_GUTTER, nobody: null },
    rule: 'porch/no-such-roof-side',
    message: noSide('nobody'),
  },
  {
    label: 'a gutter for a gable side beside one for an eave',
    gutters: { south: PORCH_GUTTER, east: PORCH_GUTTER },
    rule: 'roof/gutter-on-eave',
    message: 'Only an eave can have a gutter',
  },
  {
    label: 'a gutter wider than a gutter can be',
    gutters: { south: { ...PORCH_GUTTER, width: 601 } },
    rule: 'roof/gutter-width',
  },
  {
    label: 'a gutter as deep as the eave',
    gutters: { south: { ...PORCH_GUTTER, depth: 200 } },
    rule: 'roof/gutter-depth',
  },
]

describe('setPorchRoofGutters when the gutters cannot be set', () => {
  it.each(REFUSALS)('refuses $label and stores nothing', ({ gutters, rule, message }) => {
    const { project, dispatcher } = houseWithPorch(porchWithEastGable())
    const before = structuredClone(project)

    const rejection = refusalOf(dispatcher, setGutters(gutters))

    expect(rejection.rule).toBe(rule)
    if (message !== undefined) expect(rejection.message).toBe(message)
    expect(project).toStrictEqual(before)
    expect(dispatcher.canUndo()).toBe(false)
  })

  it('refuses the second edge of a side as no side of its own', () => {
    const { project, dispatcher } = houseWithPorch(entryBayPorch())
    const before = structuredClone(project)

    const command = setGutters({ [FRONT_EAST]: PORCH_GUTTER }, 'porch-entry-bay')
    const rejection = refusalOf(dispatcher, command)

    expect(rejection.rule).toBe('porch/no-such-roof-side')
    expect(rejection.message).toBe('Porch porch-entry-bay has no roof side front-east')
    expect(project).toStrictEqual(before)
    expect(dispatcher.canUndo()).toBe(false)
  })

  it('refuses a porch that is not on the floor', () => {
    const { project, dispatcher } = houseWithPorch()
    const before = structuredClone(project)

    const rejection = refusalOf(dispatcher, setGutters({ south: PORCH_GUTTER }, 'porch-nobody'))

    expect(rejection.rule).toBe('porch/not-on-floor')
    expect(project).toStrictEqual(before)
    expect(dispatcher.canUndo()).toBe(false)
  })
})
