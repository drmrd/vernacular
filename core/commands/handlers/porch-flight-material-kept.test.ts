import { describe, expect, it } from 'vitest'
import type { Porch, PorchEdge, PorchSteps } from '../../model/porch'
import { porchParametersOf } from '../../porch/porch-parameters'
import { porchRoofFormChange } from '../../porch/porch-roof-form'
import { porchWithAMasonryAndAPlainFlight } from '../../porch/porch-samples-test-support'
import { stepsFittedTo } from '../../porch/porch-steps-fit'
import { outlineWithSouthLength } from '../../porch/porch-steps-test-support'
import {
  removePorchSteps,
  setPorchOutline,
  setPorchOutlineAndSteps,
  setPorchParameters,
  setPorchRoofForm,
  setPorchSteps,
} from './porch-commands'
import {
  GROUND_FLOOR_ID,
  groundPorches,
  porchDispatcher,
  projectWithPorches,
} from './porch-commands-test-support'

const PORCH_ID = 'porch-sample'
const NARROWER_FLIGHT_MM = 1000
const SHORTER_SOUTH_LENGTH_MM = 3000
const FITTED_MASONRY_POSITION_MM = 1200
const FITTED_PLAIN_POSITION_MM = 2400
const MOVED_OUT_SOUTH_Y_MM = -600
const NEW_DECK_DROP_MM = 300

function flightsOf(porch: Porch): [PorchSteps, PorchSteps] {
  const [first, second] = porch.steps
  if (!first || !second) throw new Error('The porch has two flights')
  return [first, second]
}

/** The south side moved out, which lengthens the sides and leaves the south edge as long. */
function withSouthSideMovedOut(porch: Porch): PorchEdge[] {
  return porch.outline.map((edge) =>
    edge.id === 'south' || edge.id === 'east'
      ? { ...edge, start: { x: edge.start.x, y: MOVED_OUT_SOUTH_Y_MM } }
      : edge,
  )
}

type PorchCommand = Parameters<ReturnType<typeof porchDispatcher>['dispatch']>[0]

/** The porch as stored after one command. */
function storedAfter(porch: Porch, command: PorchCommand): Porch | undefined {
  const project = projectWithPorches({ ground: [porch] })
  porchDispatcher(project).dispatch(command)
  return groundPorches(project)?.[0]
}

describe('the material of a flight through the porch commands', () => {
  it.each(['masonry', 'invented-material'])(
    'keeps a %s flight through a new set of steps that changes its width',
    (material) => {
      const porch = porchWithAMasonryAndAPlainFlight()
      const [first, plain] = flightsOf(porch)
      const steps = [{ ...first, material, width: NARROWER_FLIGHT_MM }, plain]

      const stored = storedAfter(porch, setPorchSteps(GROUND_FLOOR_ID, PORCH_ID, steps))

      expect(stored).toStrictEqual({ ...porch, steps })
    },
  )

  it('keeps both flights as stored when their edge moves outward', () => {
    const porch = porchWithAMasonryAndAPlainFlight()
    const outline = withSouthSideMovedOut(porch)

    const stored = storedAfter(porch, setPorchOutline(GROUND_FLOOR_ID, PORCH_ID, outline))

    expect(stored).toStrictEqual({ ...porch, outline })
  })

  it('keeps both materials when a shorter edge moves both flights', () => {
    const porch = porchWithAMasonryAndAPlainFlight()
    const [masonry, plain] = flightsOf(porch)
    const outline = outlineWithSouthLength(porch, SHORTER_SOUTH_LENGTH_MM)
    const steps = stepsFittedTo(porch, outline)

    const stored = storedAfter(
      porch,
      setPorchOutlineAndSteps(GROUND_FLOOR_ID, PORCH_ID, { outline, steps }),
    )

    expect(stored).toStrictEqual({
      ...porch,
      outline,
      steps: [
        { ...masonry, position: FITTED_MASONRY_POSITION_MM },
        { ...plain, position: FITTED_PLAIN_POSITION_MM },
      ],
    })
  })

  it('keeps the material of the flight that stays when the other one is removed', () => {
    const porch = porchWithAMasonryAndAPlainFlight()
    const [masonry, plain] = flightsOf(porch)

    const stored = storedAfter(porch, removePorchSteps(GROUND_FLOOR_ID, PORCH_ID, plain.id))

    expect(stored).toStrictEqual({ ...porch, steps: [masonry] })
  })

  it('keeps both flights through an edit of the parameters sent with the stored ones', () => {
    const porch = porchWithAMasonryAndAPlainFlight()
    const parameters = { ...porchParametersOf(porch), deckDrop: NEW_DECK_DROP_MM }

    const stored = storedAfter(porch, setPorchParameters(GROUND_FLOOR_ID, PORCH_ID, parameters))

    expect(stored).toStrictEqual({ ...porch, deckDrop: NEW_DECK_DROP_MM })
  })

  it('keeps both flights when the roof takes another form', () => {
    const porch = porchWithAMasonryAndAPlainFlight()
    const change = porchRoofFormChange(porch, 'mansard', 'victorian')

    const stored = storedAfter(porch, setPorchRoofForm(GROUND_FLOOR_ID, PORCH_ID, change))

    expect(stored).toStrictEqual({ ...porch, outline: change.outline, roof: change.roof })
  })
})
