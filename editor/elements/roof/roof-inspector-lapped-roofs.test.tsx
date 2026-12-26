import { afterEach, describe, expect, it } from 'vitest'
import { cleanup } from '@testing-library/react'
import type { RoofEdgeKind } from '../../../core'
import { hip, withSides } from '../../../core/roof/ends-joining-another-roof-test-support'
import {
  chooseForm,
  expectPressed,
  renderRoofInspector,
  storedKinds,
} from './roof-inspector-two-plane-test-support'

afterEach(cleanup)

// The sides of each roof, in south, east, north, west order.
const GABLES_ON_EAST_AND_WEST: RoofEdgeKind[] = ['eave', 'gable', 'eave', 'gable']

describe('Roof inspector form buttons on a roof that laps another roof by 100 mm', () => {
  it('gables both ends of the back range of a double-pile house', async () => {
    const back = hip('back', [400, 4400, 9600, 8100])
    const front = hip('front', [-100, -100, 10100, 4500])
    const { session } = renderRoofInspector(back, { otherRoofs: [front] })

    await chooseForm('Gable')

    expect(storedKinds(session.getProject())).toEqual(GABLES_ON_EAST_AND_WEST)
    expectPressed('Gable')
  })

  it('keeps the gable above a deeper lean-to on a press on the pressed "Gable"', async () => {
    const house = withSides(hip('house', [-100, -100, 8000, 6100]), {
      east: 'gable',
      west: 'gable',
    })
    const leanTo = hip('lean-to', [7900, -600, 10600, 6600])
    const { session } = renderRoofInspector(house, { otherRoofs: [leanTo] })
    expectPressed('Gable')

    await chooseForm('Gable')

    expect(storedKinds(session.getProject())).toEqual(GABLES_ON_EAST_AND_WEST)
    expectPressed('Gable')
    expect(session.canUndo()).toBe(false)
  })
})
