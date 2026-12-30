import { afterEach, describe, expect, it } from 'vitest'
import { cleanup } from '@testing-library/react'
import { twoPlaneRoofPresetFor, type Roof, type RoofEdgeKind } from '../../../core'
import { hip, withSides } from '../../../core/roof/ends-joining-another-roof-test-support'
import {
  chooseForm,
  expectPressed,
  renderRoofInspector,
  storedKinds,
} from './roof-inspector-two-plane-test-support'

afterEach(cleanup)

// The sides of each roof, in south, east, north, west order.
const GABLES_ON_BOTH_ENDS: RoofEdgeKind[] = ['gable', 'eave', 'gable', 'eave']
const GABLE_ON_THE_SOUTH_END: RoofEdgeKind[] = ['gable', 'eave', 'eave', 'eave']

const mainRoof = (): Roof => hip('main', [0, 0, 12000, 8000])

/**
 * A cross gable that ends half a meter past the ridge of the main roof. A plain gable there is
 * hidden under the main roof; the steep lower slope of a mansard or a gambrel would rise above it.
 */
const crossGable = (): Roof => hip('wing', [4000, -3000, 8000, 4500])

describe('Roof inspector shape change on a cross gable that ends past the ridge', () => {
  it('gables both ends of a mansard on a press on "Gable", and reads "Gable" at once', async () => {
    const mansard = { ...crossGable(), ...twoPlaneRoofPresetFor('edwardian', 'mansard') }
    const { session } = renderRoofInspector(mansard, { otherRoofs: [mainRoof()] })

    await chooseForm('Gable')

    expect(storedKinds(session.getProject())).toEqual(GABLES_ON_BOTH_ENDS)
    expectPressed('Gable')
  })

  it('leaves an eave on the end that a gambrel would lift out of the main roof', async () => {
    const gabled = withSides(crossGable(), { south: 'gable', north: 'gable' })
    const { session } = renderRoofInspector(gabled, { otherRoofs: [mainRoof()] })

    await chooseForm('Gambrel')

    expect(storedKinds(session.getProject())).toEqual(GABLE_ON_THE_SOUTH_END)
    expectPressed('Gambrel')
  })
})
