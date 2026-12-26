import { describe, expect, it } from 'vitest'
import { PORCH_KIND_ID, type Point, type Porch } from '../../../core'
import {
  bayFlight,
  flightPlace,
  flightPlaces,
  foldedBayPorch,
  FOUR_FLIGHTS,
} from '../../../core/porch/porch-folded-bay-test-support'
import { exampleBuildingWalls } from '../../../core/porch/porch-inside-corner-samples-test-support'
import { createEditorSession } from '../../../session/testing'
import { pressedPoint, sendMove, startMove, type HandleMove } from '../../plan/handle-move'
import { porchHandleEditing } from './porch-handles'
import { projectWithPorchAt } from './porch-handles-test-support'

const BAY_FRONT = 'South edge 2'
const EAST_FRONT = 'South edge 3'
const UP: Point = { x: 0, y: 100 }
const SHIFT_UP: Point = { x: 0, y: 1000 }
const FLIGHTS_ON_THE_FRONTS = FOUR_FLIGHTS.filter(({ edgeId }) => edgeId !== 'bay-west')
/** A flight on the middle of the west side of a bay 1300 deep. */
const BAY_SIDE_FLIGHT = bayFlight('bay-west', 650)

const FLIGHTS_ON_THE_FRONT_LINE = [
  flightPlace('bay-front-steps', { x: 4500, y: -2400 }),
  flightPlace('east-front-steps', { x: 8000, y: -2400 }),
  flightPlace('west-front-steps', { x: 1500, y: -2400 }),
]

/** Presses of an arrow key on a handle of the porch, as the handle keys make them, without a plan. */
function porchUnderPresses(porch: Porch) {
  const session = createEditorSession(projectWithPorchAt(porch, exampleBuildingWalls()))
  const ref = { kind: PORCH_KIND_ID, id: porch.id }
  const press = (label: string, step: Point, heldFrom?: HandleMove): HandleMove => {
    const handles = porchHandleEditing.handlesOf(session.getProject(), ref)
    const handle = handles.find((candidate) => candidate.label === label)
    if (handle === undefined) throw new Error(`The porch has no handle "${label}"`)
    const move =
      heldFrom ?? startMove(session, { ref, editing: porchHandleEditing, handles }, handle)
    sendMove(session, move, pressedPoint(move, handle.point, step))
    return move
  }
  const storedPorch = (): Porch => session.getProject().floors[0]!.porches![0]!
  return { session, press, storedPorch }
}

const startOf = ({ outline }: Porch, id: string) => outline.find((edge) => edge.id === id)?.start

describe('a press of an arrow key that pushes the entry bay of a porch in', () => {
  it('moves the bay front one step while the porch rules allow the bay', () => {
    const { press, storedPorch } = porchUnderPresses(
      foldedBayPorch(FLIGHTS_ON_THE_FRONTS, { bayFront: -2800 }),
    )

    press(BAY_FRONT, UP)

    expect(storedPorch().outline).toHaveLength(8)
    expect(startOf(storedPorch(), 'bay-front')?.y).toBeCloseTo(-2700)
  })

  it('folds the bay flat within a held run whose one undo brings back the flight on its side', () => {
    const porch = foldedBayPorch([...FLIGHTS_ON_THE_FRONTS, BAY_SIDE_FLIGHT], { bayFront: -3700 })
    const { session, press, storedPorch } = porchUnderPresses(porch)
    const run = press(BAY_FRONT, SHIFT_UP)
    expect(startOf(storedPorch(), 'bay-front')?.y).toBeCloseTo(-2700)

    press(BAY_FRONT, UP, run)

    expect(storedPorch().outline).toHaveLength(4)
    expect(flightPlaces(storedPorch())).toEqual(FLIGHTS_ON_THE_FRONT_LINE)
    session.undo()
    expect(storedPorch()).toEqual(porch)
    expect(session.canUndo()).toBe(false)
  })

  it('folds the bay flat when a Shift press would step over the line of the porch front', () => {
    const { press, storedPorch } = porchUnderPresses(
      foldedBayPorch(FLIGHTS_ON_THE_FRONTS, { bayFront: -2900 }),
    )

    press(BAY_FRONT, SHIFT_UP)

    expect(storedPorch().outline).toHaveLength(4)
    expect(flightPlaces(storedPorch())).toEqual(FLIGHTS_ON_THE_FRONT_LINE)
  })
})

describe('a press of an arrow key on a porch side that stands level with another side', () => {
  it('gives the reason for the refusal and leaves the porch as it was', () => {
    const porch = foldedBayPorch(FOUR_FLIGHTS, { front: -600 })
    const { session, press, storedPorch } = porchUnderPresses(porch)

    const { refusal } = press(EAST_FRONT, UP)

    expect(refusal).toBe('The column line must keep every porch edge at least one pier width long')
    expect(storedPorch()).toEqual(porch)
    expect(session.canUndo()).toBe(false)
  })
})
