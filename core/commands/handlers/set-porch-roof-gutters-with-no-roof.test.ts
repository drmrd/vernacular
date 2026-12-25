import { describe, expect, it } from 'vitest'
import type { Porch } from '../../model/porch'
import { PORCH_GUTTER, withStoredValues } from '../../porch/porch-gutter-samples-test-support'
import { entryBayPorch } from '../../porch/porch-inside-corner-samples-test-support'
import { DEFAULT_PORCH_ROOF, porchParametersOf } from '../../porch/porch-parameters'
import { porchWithoutRoof } from '../../porch/porch-samples-test-support'
import { porchRoofNodeOf } from '../../scene/porch-reuse-test-support'
import { porchRoofNode } from '../../scene/porch-roof-node'
import { setPorchParameters } from './porch-commands'
import { GROUND_FLOOR_ID, refusalOf } from './porch-commands-test-support'
import {
  houseWithPorch,
  setGutters,
  storedGutters,
  storedPorch,
} from './set-porch-roof-gutters-test-support'

const BAY_ID = 'porch-entry-bay'
const FRONT_WEST = 'front-west'
const FRONT_EAST = 'front-east'

function entryBayWithoutRoof(): Porch {
  const porch = entryBayPorch()
  delete porch.roof
  return porch
}

describe('setPorchRoofGutters on a porch whose roof is off', () => {
  it('stores the gutter, which shows once the roof is back', () => {
    const { project, dispatcher } = houseWithPorch(porchWithoutRoof())

    dispatcher.dispatch(setGutters({ south: PORCH_GUTTER }))
    const [floor] = project.floors
    expect(storedGutters(project)).toStrictEqual({ south: PORCH_GUTTER })
    expect(porchRoofNode(storedPorch(project), floor!)).toBeUndefined()

    const parameters = { ...porchParametersOf(storedPorch(project)), roof: DEFAULT_PORCH_ROOF }
    dispatcher.dispatch(setPorchParameters(GROUND_FLOOR_ID, 'porch-sample', parameters))

    const { floors } = porchRoofNodeOf(storedPorch(project)).gutters
    expect(floors.map((trough) => trough.edgeId)).toEqual(['south'])
  })

  it('refuses a gutter wider than a gutter can be, with no roof body to check', () => {
    const { project, dispatcher } = houseWithPorch(porchWithoutRoof())
    const before = structuredClone(project)

    const tooWide = { ...PORCH_GUTTER, width: 601 }
    const rejection = refusalOf(dispatcher, setGutters({ south: tooWide }))

    expect(rejection.rule).toBe('roof/gutter-width')
    expect(project).toStrictEqual(before)
    expect(dispatcher.canUndo()).toBe(false)
  })

  it('writes and removes the gutter of a side of two edges on both', () => {
    const { project, dispatcher } = houseWithPorch(entryBayWithoutRoof())

    dispatcher.dispatch(setGutters({ [FRONT_WEST]: PORCH_GUTTER }, BAY_ID))
    expect(storedGutters(project)).toStrictEqual({
      [FRONT_WEST]: PORCH_GUTTER,
      [FRONT_EAST]: PORCH_GUTTER,
    })
    dispatcher.dispatch(setGutters({ [FRONT_WEST]: null }, BAY_ID))

    expect(storedPorch(project)).toStrictEqual(entryBayWithoutRoof())
  })

  it('refuses the second edge of a side as no side of its own', () => {
    const { dispatcher } = houseWithPorch(entryBayWithoutRoof())

    const rejection = refusalOf(dispatcher, setGutters({ [FRONT_EAST]: PORCH_GUTTER }, BAY_ID))

    expect(rejection.rule).toBe('porch/no-such-roof-side')
    expect(rejection.message).toBe(`Porch ${BAY_ID} has no roof side front-east`)
  })

  it('leaves a later edge of a side that is no eave without the gutter', () => {
    const porch = withStoredValues(entryBayWithoutRoof(), ['front-east'], { roofEdge: 'gable' })
    const { project, dispatcher } = houseWithPorch(porch)

    dispatcher.dispatch(setGutters({ [FRONT_WEST]: PORCH_GUTTER }, BAY_ID))

    expect(storedGutters(project)).toStrictEqual({ [FRONT_WEST]: PORCH_GUTTER })
  })
})
